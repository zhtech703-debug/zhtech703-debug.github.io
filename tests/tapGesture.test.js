import test from "node:test";
import assert from "node:assert/strict";
import { isTapGesture } from "../src/lib/tapGesture.js";

test("ketukan singkat tanpa geser dianggap tap", () => {
  assert.equal(isTapGesture({ offset: 0, elapsedMs: 120 }), true);
  assert.equal(isTapGesture({ offset: 6, elapsedMs: 300 }), true);
});

test("geseran untuk mengganti kartu bukan tap", () => {
  assert.equal(isTapGesture({ offset: 48, elapsedMs: 120 }), false);
  assert.equal(isTapGesture({ offset: -30, elapsedMs: 900 }), false);
  assert.equal(isTapGesture({ offset: 2, elapsedMs: 900 }), false);
});
