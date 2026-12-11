import test from "node:test";
import assert from "node:assert/strict";
import {
  registerBackHandler,
  consumeBackHandler,
  hasBackHandler,
  clearBackHandlers,
} from "../src/lib/backStack.js";

test.afterEach(() => clearBackHandlers());

test("handler kosong tidak mengonsumsi tombol kembali", () => {
  assert.equal(hasBackHandler(), false);
  assert.equal(consumeBackHandler(), false);
});

test("handler terakhir yang didaftarkan berjalan lebih dulu", () => {
  const calls = [];
  registerBackHandler(() => calls.push("pertama"));
  registerBackHandler(() => calls.push("kedua"));

  assert.equal(consumeBackHandler(), true);
  assert.deepEqual(calls, ["kedua"]);

  assert.equal(consumeBackHandler(), true);
  assert.deepEqual(calls, ["kedua", "pertama"]);

  assert.equal(consumeBackHandler(), false);
});

test("handler yang dibatalkan tidak lagi berjalan", () => {
  const calls = [];
  const unregister = registerBackHandler(() => calls.push("dibatalkan"));
  registerBackHandler(() => calls.push("aktif"));
  unregister();

  assert.equal(consumeBackHandler(), true);
  assert.deepEqual(calls, ["aktif"]);
  assert.equal(consumeBackHandler(), false);
});
