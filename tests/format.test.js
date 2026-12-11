import test from "node:test";
import assert from "node:assert/strict";
import { formatRupiah, formatRupiahParts } from "../src/lib/format.js";

test("formatRupiahParts memisahkan prefix dan angka untuk saldo positif", () => {
  assert.deepEqual(formatRupiahParts(4_035_000), {
    negative: false,
    prefix: "Rp",
    body: "4.035.000",
  });
  assert.equal(
    `${formatRupiahParts(4_035_000).prefix}${formatRupiahParts(4_035_000).body}`,
    formatRupiah(4_035_000),
  );
});

test("formatRupiahParts tetap utuh saat saldo negatif", () => {
  const parts = formatRupiahParts(-4_035_000);
  assert.equal(parts.negative, true);
  assert.equal(parts.body, "4.035.000");
  assert.equal(parts.prefix, "−Rp");
  // Regresi: dulu kartu memakai formatRupiah(...).slice(2) sehingga
  // "-Rp4.035.000" menjadi "p4.035.000" dan tampil "Rpp4.035.000".
  assert.notEqual(parts.body, "p4.035.000");
  assert.match(`${parts.prefix}${parts.body}`, /^−Rp4\.035\.000$/);
});

test("formatRupiahParts menangani nol", () => {
  assert.deepEqual(formatRupiahParts(0), {
    negative: false,
    prefix: "Rp",
    body: "0",
  });
});
