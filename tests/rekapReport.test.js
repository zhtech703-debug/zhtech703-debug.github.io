import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { buildRekapReport } from "../src/lib/rekapReport.js";
import { createExport, resolveExportRange } from "../src/lib/reports.js";

const transactions = [
  { id: "1", date: new Date(2026, 10, 2, 0, 0), name: "Masuk", pos: "modal", type: "income", amount: 100000, category: "pemasukan", account: "Kas Operasional", note: "" },
  { id: "2", date: new Date(2026, 10, 3, 23, 59), name: "Keluar A", pos: "kopi", type: "expense", amount: 40000, category: "makan", account: "Kas Operasional", note: "" },
  { id: "3", date: new Date(2026, 10, 4, 0, 0), name: "Keluar B", pos: "kantor", type: "expense", amount: 60000, category: "belanja", account: "Kas Operasional", note: "" },
  { id: "4", date: new Date(2026, 11, 11, 0, 0), name: "Luar", pos: "lain", type: "expense", amount: 999, category: "belanja", account: "Kas Operasional", note: "" },
];

test("total, selisih, urutan, dan batas akhir hari", () => {
  const report = buildRekapReport({
    transactions,
    start: new Date(2026, 10, 1),
    end: new Date(2026, 10, 4),
  });
  assert.equal(report.income, 100000);
  assert.equal(report.expense, 100000);
  assert.equal(report.difference, 0);
  assert.equal(report.rows.length, 3);
  assert.equal(report.rows[0].name, "Masuk");
  assert.equal(report.rows[2].name, "Keluar B");
});

test("rentang objek dipakai apa adanya", () => {
  const resolved = resolveExportRange(
    { start: new Date(2026, 10, 1), end: new Date(2026, 11, 10), label: "01 Nov - 10 Des" },
    transactions,
  );
  assert.equal(resolved.label, "01 Nov - 10 Des");
  assert.equal(resolved.start.getDate(), 1);
  assert.equal(resolved.end.getHours(), 23);
});

test("ekspor Excel rekap memuat header dan total", async () => {
  const result = await createExport({
    format: "excel",
    variant: "rekap",
    data: { transactions },
    range: { start: new Date(2026, 10, 1), end: new Date(2026, 11, 10) },
  });
  const files = unzipSync(result.bytes);
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  for (const needle of ["TANGGAL", "JUDUL", "KATEGORI", "PEMASUKAN", "PENGELUARAN", "KETERANGAN", "TOTAL"]) {
    assert.ok(sheet.includes(needle), `missing ${needle}`);
  }
  assert.match(result.fileName, /^zhkas-rekap-kas-.*\.xlsx$/);
});
