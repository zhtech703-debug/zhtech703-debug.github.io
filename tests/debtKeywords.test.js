import test from "node:test";
import assert from "node:assert/strict";
import { detectDebtKeyword } from "../src/lib/debtKeywords.js";

test("pinjaman tanpa arah jelas", () => {
  assert.deepEqual(detectDebtKeyword({ note: "pinjaman" }), {
    matched: "pinjaman",
    suggested: null,
  });
});

test("kata yang menunjukkan arah", () => {
  assert.equal(detectDebtKeyword({ note: "piutang usaha" }).suggested, "receivable");
  assert.equal(detectDebtKeyword({ note: "saya meminjamkan uang" }).suggested, "receivable");
  assert.equal(detectDebtKeyword({ note: "hutang bulan lalu" }).suggested, "payable");
  assert.equal(detectDebtKeyword({ note: "terima pinjaman" }).suggested, "payable");
  assert.equal(detectDebtKeyword({ note: "pinjaman masuk" }).suggested, "payable");
});

test("teks biasa tidak terdeteksi", () => {
  assert.equal(detectDebtKeyword({ name: "Kopi Kenangan", note: "bayar kas" }).matched, null);
  assert.equal(detectDebtKeyword({}).matched, null);
});
