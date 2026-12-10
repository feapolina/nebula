import assert from "node:assert/strict";
import test from "node:test";
import { registrationDirection } from "../src/app/quick-game-registration.ts";

test("a deliberate swipe chooses its dominant direction", () => {
  assert.equal(registrationDirection(12, -100), "up");
  assert.equal(registrationDirection(100, 12), "right");
  assert.equal(registrationDirection(-12, 100), "down");
  assert.equal(registrationDirection(-100, -12), "left");
});

test("short and ambiguous movements do not choose a direction", () => {
  assert.equal(registrationDirection(25, 10), null);
  assert.equal(registrationDirection(90, -100), null);
});
