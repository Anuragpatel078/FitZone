import assert from "node:assert/strict";
import test from "node:test";
import { normalizePhoneNumber } from "../utils/phone.js";
import { parseContactSubmission } from "../validators/contact.validator.js";
import { parseMemberProfileUpdate } from "../validators/member.validator.js";
import { parseMemberProfileBody } from "../validators/memberProfile.validator.js";
import { parseSettingsGymUpdate } from "../validators/settings.validator.js";

test("phone normalization enforces the same digit and character bounds", () => {
  assert.equal(normalizePhoneNumber(" +1 (415) 555-2671 "), "+1 (415) 555-2671");
  assert.equal(normalizePhoneNumber("1234567"), "1234567");
  assert.equal(normalizePhoneNumber("123456"), null);
  assert.equal(normalizePhoneNumber("1234567890123456"), null);
  assert.equal(normalizePhoneNumber("12345AB"), null);
  assert.equal(normalizePhoneNumber("+1 (415) 555-2671"), "+1 (415) 555-2671");
  assert.equal(normalizePhoneNumber("+1 (2 3 4 5 6 7 8 9 0)"), null);
});

test("registration profile and settings validators share phone validation", () => {
  assert.equal(parseMemberProfileUpdate({ phone: "+1 415 555 2671" }).phone, "+1 415 555 2671");
  assert.equal(parseMemberProfileBody({ phone: "+1 415 555 2671" }).phone, "+1 415 555 2671");
  assert.equal(
    parseSettingsGymUpdate({ contactInfo: { phone: "+1 415 555 2671" } })["contactInfo.phone"],
    "+1 415 555 2671"
  );
  assert.throws(() => parseMemberProfileUpdate({ phone: "12" }), { statusCode: 400 });
  assert.throws(() => parseMemberProfileBody({ phone: "12" }), { statusCode: 400 });
  assert.throws(
    () => parseSettingsGymUpdate({ contactInfo: { phone: "12" } }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseContactSubmission(
      { name: "Aarav Patel", email: "aarav@example.test", phone: "12", subject: "Visit", message: "Please send times." },
      "contact_attempt_123456"
    ),
    { statusCode: 400 }
  );
});
