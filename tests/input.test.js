import test from "node:test";
import assert from "node:assert/strict";
import { classifyGesture } from "../src/input/inputs.js";

test("a short tap confirms", () => {
  assert.deepEqual(classifyGesture(4, 6, 120), { type: "confirm" });
});

test("small or long gestures are ignored", () => {
  assert.equal(classifyGesture(12, 8, 500), null);
  assert.equal(classifyGesture(25, 4, 100), null);
});

test("horizontal swipes choose one horizontal tile", () => {
  assert.deepEqual(classifyGesture(-80, 20, 180), {
    type: "move",
    dx: -1,
    dLane: 0,
  });
});

test("vertical swipes choose one lane", () => {
  assert.deepEqual(classifyGesture(12, -90, 180), {
    type: "move",
    dx: 0,
    dLane: 1,
  });
});
