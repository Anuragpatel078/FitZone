import assert from "node:assert/strict";
import test from "node:test";
import { SetupError, validateSetup } from "../services/initialSetup.service.js";

const fixture = {
  ownerName: " Club Admin ", email: "Admin@Example.test", gymName: "Local Gym",
  line1: "1 Example Street", city: "City", state: "State", postalCode: "000001", country: "India",
};

test("setup only accepts intended owner and billing fields", () => {
  const result = validateSetup({ ...fixture, password: "ignored", role: "user", owner: "untrusted" });
  assert.deepEqual(result.owner, { email: "admin@example.test", name: "Club Admin" });
  assert.equal(result.gym.owner, undefined);
  assert.equal(result.gym.address.postalCode, "000001");
});

test("setup refuses incomplete, malformed and injected input", () => {
  for (const field of Object.keys(fixture)) {
    for (const value of [null, "  ", "a\nb", {}, "x".repeat(255)]) {
      assert.throws(() => validateSetup({ ...fixture, [field]: value }), SetupError);
    }
  }
  assert.throws(() => validateSetup({ ...fixture, email: "not-an-address" }), SetupError);
});
