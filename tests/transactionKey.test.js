import test from "node:test";
import assert from "node:assert/strict";
import { transactionKey } from "../src/lib/transactionKey.js";

const base = {
  date: new Date(2026, 11, 2, 0, 0),
  name: "extra fooding",
  amount: 150000,
  account: "Kas Operasional",
  type: "expense",
  pos: "backup restok tambahan",
  note: "petugas satu",
};

test("pos dan note membedakan dua baris yang mirip", () => {
  assert.notEqual(
    transactionKey(base),
    transactionKey({ ...base, note: "petugas dua" }),
  );
  assert.notEqual(
    transactionKey(base),
    transactionKey({ ...base, pos: "backup restok tambahan malam" }),
  );
});
