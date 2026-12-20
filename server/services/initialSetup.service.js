import mongoose from "mongoose";
import Gym from "../models/Gym.js";
import User from "../models/User.js";
import { hashPassword } from "../utils/password.js";
import passwordValidator from "../utils/passwordValidator.js";

export class SetupError extends Error {}

const text = (value, field, max = 100) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max
    || /[<>\u0000-\u001f\u007f]/.test(value)) {
    throw new SetupError(`Invalid ${field}.`);
  }
  return value.trim();
};

export function validateSetup(input) {
  const email = text(input.email, "owner email", 254).toLowerCase();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) {
    throw new SetupError("Invalid owner email.");
  }
  return {
    owner: { email, name: text(input.ownerName, "owner name") },
    gym: {
      name: text(input.gymName, "gym name", 150),
      address: {
        line1: text(input.line1, "street address", 200),
        city: text(input.city, "city"),
        state: text(input.state, "state"),
        postalCode: text(input.postalCode, "postal code", 20),
        country: text(input.country, "country"),
      },
    },
  };
}

const marker = { _id: "initial-owner-gym-v1" };

async function checkInstallation(db, email, session) {
  const options = { session, projection: { _id: 1 } };
  if (
    await db.collection("installation").findOne(marker, options)
    || await db.collection(Gym.collection.name).findOne({}, options)
    || await db.collection(User.collection.name).findOne({
      $or: [{ role: "owner" }, { email }],
    }, { ...options, collation: { locale: "en", strength: 2 } })
  ) {
    throw new SetupError("Installation, gym, owner or email already exists. Nothing was overwritten.");
  }
}

export async function setupInitial(input, { apply = false, password, confirmation } = {}) {
  const { owner, gym } = validateSetup(input);
  const { db } = mongoose.connection;
  const hello = await db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    throw new SetupError("A transaction-capable replica set or sharded cluster is required.");
  }
  await checkInstallation(db, owner.email);
  if (apply !== true) return { created: false };

  if (confirmation !== db.databaseName) throw new SetupError("Database name did not match.");
  const failure = passwordValidator(password);
  if (failure) throw new SetupError(failure);
  const hashed = await hashPassword(password);
  // Only apply mode may create indexes. Protect against a simultaneous registration.
  await User.collection.createIndex({ email: 1 }, { unique: true });
  await mongoose.connection.transaction(async (session) => {
    await checkInstallation(db, owner.email, session);
    // This fixed primary key serializes even two different owner/gym submissions.
    await db.collection("installation").insertOne({ ...marker, createdAt: new Date() }, { session });
    const account = new User({
      ...owner, password: hashed, role: "owner", isActive: true,
    });
    await account.save({ session });
    await new Gym({ ...gym, owner: account._id }).save({ session });
  });
  return { created: true };
}
