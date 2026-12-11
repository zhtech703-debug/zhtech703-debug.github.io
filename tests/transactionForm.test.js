import test from "node:test";
import assert from "node:assert/strict";
import { missingTransactionFields } from "../src/lib/transactionForm.js";

test("tidak ada kolom yang kurang saat form lengkap", () => {
  assert.deepEqual(
    missingTransactionFields({ amount: 500_000, name: "Saiful", account: "Kas" }),
    [],
  );
});

test("menyebut nominal dan nama yang belum terisi", () => {
  const missing = missingTransactionFields({ amount: 0, name: "   ", account: "Kas" });
  assert.deepEqual(
    missing.map((item) => item.key),
    ["amount", "name"],
  );
});

test("sumber dana kosong ikut dilaporkan", () => {
  const missing = missingTransactionFields({ amount: 500_000, name: "Saiful", account: "" });
  assert.deepEqual(
    missing.map((item) => item.key),
    ["account"],
  );
});
