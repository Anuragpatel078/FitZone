import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { createNotificationService } from "../services/notification.service.js";
import { parseNotificationId } from "../validators/notification.validator.js";

const memberId = new mongoose.Types.ObjectId();
const otherMemberId = new mongoose.Types.ObjectId();
const ownerId = new mongoose.Types.ObjectId();
const gymId = new mongoose.Types.ObjectId();
const notificationId = new mongoose.Types.ObjectId();

const createQuery = (value) => ({
  select() {
    return this;
  },
  lean: async () => value,
});

test("notification schema has efficient user/read and gym indexes", () => {
  assert.equal(
    Notification.schema.indexes().some(
      ([keys]) => keys.user === 1 && keys.isRead === 1 && keys.createdAt === -1
    ),
    true
  );
  assert.equal(
    Notification.schema.indexes().some(
      ([keys]) => keys.gym === 1 && keys.createdAt === -1
    ),
    true
  );
  assert.equal(Notification.schema.path("sourceKey").options.sparse, true);
});

test("notification creation deduplicates retries and isolates duplicate-key errors", async () => {
  const records = new Map();
  let createCalls = 0;
  const NotificationModel = {
    findOne(filter) {
      const record = records.get(filter.sourceKey) ?? null;
      return createQuery(record);
    },
    async create(document) {
      createCalls += 1;
      if (records.has(document.sourceKey)) {
        throw Object.assign(new Error("duplicate"), { code: 11000 });
      }
      const record = { _id: notificationId, isRead: false, createdAt: new Date(), ...document };
      records.set(document.sourceKey, record);
      return record;
    },
  };
  const service = createNotificationService({
    NotificationModel,
  });
  const event = {
    user: memberId,
    gym: gymId,
    sourceKey: "payment-completed:payment-1",
    title: "Payment confirmed",
    message: "Membership is active.",
    type: "payment",
  };

  await service.createOnce(event);
  await service.createOnce(event);
  assert.equal(records.size, 1);
  assert.equal(createCalls, 1);
});

test("member notification listing, unread count, and mark operations are user-scoped", async () => {
  const records = [{
    _id: notificationId,
    user: memberId,
    title: "Membership active",
    message: "Your membership is active.",
    type: "membership",
    isRead: false,
    createdAt: new Date(),
  }];
  const NotificationModel = {
    async countDocuments(filter) {
      return records.filter((record) =>
        String(record.user) === String(filter.user)
        && (filter.isRead === undefined || record.isRead === filter.isRead)
      ).length;
    },
    find(filter) {
      const matches = records.filter((record) =>
        String(record.user) === String(filter.user)
      );
      return {
        select() {
          return this;
        },
        sort() {
          return this;
        },
        skip() {
          return this;
        },
        limit() {
          return this;
        },
        lean: async () => matches,
      };
    },
    findOne(filter) {
      const record = records.find((candidate) =>
        String(candidate._id) === String(filter._id)
        && String(candidate.user) === String(filter.user)
      ) ?? null;
      return createQuery(record);
    },
    findOneAndUpdate(filter, update) {
      const record = records.find((candidate) =>
        String(candidate._id) === String(filter._id)
        && String(candidate.user) === String(filter.user)
        && candidate.isRead === false
      ) ?? null;
      if (record) {
        record.isRead = update.$set.isRead;
      }
      return createQuery(record);
    },
    async updateMany(filter) {
      let modifiedCount = 0;
      for (const record of records) {
        if (String(record.user) === String(filter.user) && record.isRead === false) {
          record.isRead = true;
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
    },
  };
  const service = createNotificationService({
    NotificationModel,
  });

  const listed = await service.listForMember(memberId, { page: 1, limit: 20 });
  assert.equal(listed.unreadCount, 1);
  assert.equal(listed.notifications.length, 1);

  await assert.rejects(
    service.markMemberOneRead(otherMemberId, notificationId),
    { statusCode: 404 }
  );

  const marked = await service.markMemberOneRead(memberId, notificationId);
  assert.equal(marked.changed, true);
  assert.equal(marked.notification.isRead, true);

  assert.equal(
    (await service.markMemberAllRead(memberId)).modifiedCount,
    0
  );
});

test("owner notification access excludes records outside owned gyms", async () => {
  const ownedGymId = gymId;
  const foreignGymId = new mongoose.Types.ObjectId();
  const ownedRecord = {
    _id: notificationId,
    user: ownerId,
    gym: ownedGymId,
    title: "Payment received",
    message: "A payment was completed.",
    type: "payment",
    isRead: false,
    createdAt: new Date(),
  };
  const foreignRecord = {
    _id: new mongoose.Types.ObjectId(),
    user: memberId,
    gym: foreignGymId,
    title: "Private",
    message: "Private notification.",
    type: "payment",
    isRead: false,
    createdAt: new Date(),
  };
  const NotificationModel = {
    async countDocuments(filter) {
      const records = [ownedRecord];
      if (filter.user === ownerId && !filter.$or) {
        return records.length;
      }
      return 0;
    },
    find(filter) {
      assert.deepEqual(filter, { user: ownerId });
      return {
        select() {
          return this;
        },
        sort() {
          return this;
        },
        skip() {
          return this;
        },
        limit() {
          return this;
        },
        lean: async () => [ownedRecord],
      };
    },
  };
  const GymModel = {
    find: () => ({
      select() {
        return this;
      },
      lean: async () => [{ _id: ownedGymId }],
    }),
  };
  const service = createNotificationService({ NotificationModel, GymModel });

  const listed = await service.listForOwner(ownerId, { page: 1, limit: 20 });
  assert.equal(listed.notifications.length, 1);
  assert.equal(listed.unreadCount, 1);
  assert.equal(
    listed.notifications.some((entry) =>
      String(entry.id) === String(foreignRecord._id)
    ),
    false
  );
});

test("notification IDs and database failures return safe API errors", async () => {
  assert.throws(
    () => parseNotificationId("../bad"),
    { statusCode: 400 }
  );

  const NotificationModel = {
    countDocuments() {
      throw new Error("private database details");
    },
    find: () => {
      throw new Error("private database details");
    },
  };
  const service = createNotificationService({ NotificationModel });
  await assert.rejects(
    service.listForMember(memberId, { page: 1, limit: 20 }),
    { statusCode: 503 }
  );
});

test("two owners and two members keep separate read state for the same gym", async () => {
  const ids = [ownerId, new mongoose.Types.ObjectId(), memberId, otherMemberId];
  const rows = ids.map((user) => ({
    user, gym: gymId, _id: new mongoose.Types.ObjectId(), isRead: false,
  }));
  const match = (filter) => rows.filter((r) =>
    Object.entries(filter).every(([key, value]) => r[key] === value));
  const service = createNotificationService({ NotificationModel: {
    find(filter) {
      const query = createQuery(match(filter));
      query.sort = query.skip = query.limit = () => query;
      return query;
    },
    countDocuments: (filter) => match(filter).length,
    findOne: (filter) => createQuery(match(filter)[0]),
    findOneAndUpdate(filter) {
      const row = match(filter)[0];
      if (row) row.isRead = true;
      return createQuery(row);
    },
    updateMany(filter) {
      const selected = match(filter);
      selected.forEach((row) => { row.isRead = true; });
      return { modifiedCount: selected.length };
    },
  } });
  for (const user of ids.slice(0, 2)) {
    const list = await service.listForOwner(user, { page: 1, limit: 10 });
    assert.equal(list.unreadCount, 1);
    assert.deepEqual(list.notifications.map((n) => n.id), [String(match({ user })[0]._id)]);
    for (const foreign of rows.filter((row) => row.user !== user)) {
      await assert.rejects(service.markOwnerOneRead(user, foreign._id), { statusCode: 404 });
    }
    assert.equal((await service.markOwnerAllRead(user)).modifiedCount, 1);
  }
  assert.deepEqual(rows.map((row) => row.isRead), [true, true, false, false]);
});
