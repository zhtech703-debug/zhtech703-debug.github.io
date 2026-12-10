import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRekapRows,
  excelSerialToDate,
  findRekapHeader,
  readRekapTable,
} from "../src/lib/rekap.js";
import { buildXlsxBytes } from "./helpers/xlsx.js";

const HEADER = ["TANGGAL", "JUDUL", "KATEGORI", "PEMASUKAN", "PENGELUARAN", "KETERANGAN"];

function table(rows) {
  return [
    ["01 Nov 2026 - 10 Des 2026"],
    ["Pemasukan", 0],
    ["Pengeluaran", 0],
    [],
    HEADER,
    ...rows,
  ];
}

test("header terdeteksi setelah blok ringkasan", () => {
  const rows = table([]);
  const header = findRekapHeader(rows);
  assert.equal(header.index, 4);
  assert.deepEqual(header.columns, {
    date: 0, name: 1, pos: 2, income: 3, expense: 4, note: 5,
  });
});

test("41 baris sintetis terbaca dengan total benar", () => {
  const data = Array.from({ length: 41 }, (_, i) => [
    `2026-11-${String((i % 28) + 1).padStart(2, "0")}`,
    i % 2 ? "item contoh b" : "item contoh a",
    i % 2 ? "pos contoh b" : "pos contoh a",
    null,
    100000,
    `baris ${i}`,
  ]);
  const rows = table(data);
  const header = findRekapHeader(rows);
  const candidates = buildRekapRows({ rows, ...header });
  const valid = candidates.filter((row) => row.valid);
  assert.equal(valid.length, 41);
  assert.equal(valid.reduce((sum, row) => sum + row.amount, 0), 4100000);
  assert.equal(valid.filter((row) => row.type === "income").length, 0);
});

test("dua baris sama kecuali keterangan tetap dua kandidat", () => {
  const rows = table([
    ["2026-12-02", "item contoh", "pos contoh a", null, 125000, "petugas satu"],
    ["2026-12-02", "item contoh", "pos contoh a", null, 125000, "petugas dua"],
  ]);
  const header = findRekapHeader(rows);
  const valid = buildRekapRows({ rows, ...header }).filter((row) => row.valid);
  assert.equal(valid.length, 2);
  assert.notEqual(valid[0].note, valid[1].note);
});

test("baris pemasukan dan pengeluaran sekaligus dilewati", () => {
  const rows = table([["2026-12-02", "ambigu", "lain", 1000, 2000, ""]]);
  const header = findRekapHeader(rows);
  const row = buildRekapRows({ rows, ...header })[0];
  assert.equal(row.valid, false);
  assert.match(row.reason, /pemasukan dan pengeluaran/i);
});

test("XLSX shared string dan tanggal serial terbaca", () => {
  const bytes = buildXlsxBytes([
    ["TANGGAL", "JUDUL", "KATEGORI", "PEMASUKAN", "PENGELUARAN", "KETERANGAN"],
    [{ t: "n", v: 46328 }, { t: "s", v: "Item contoh" }, "pos contoh", null, 50000, ""],
  ]);
  const { rows } = readRekapTable({ fileName: "rekap.xlsx", bytes });
  const header = findRekapHeader(rows);
  const [row] = buildRekapRows({ rows, ...header });
  assert.equal(row.date.getFullYear(), 2026);
  assert.equal(row.date.getMonth(), 10);
  assert.equal(row.date.getDate(), 2);
  assert.equal(row.name, "Item contoh");
});

test("CSV bentuk rekap terbaca", () => {
  const csv = [
    "TANGGAL,JUDUL,KATEGORI,PEMASUKAN,PENGELUARAN,KETERANGAN",
    "02/11/2026,item contoh,pos contoh,,100000,",
  ].join("\n");
  const { rows } = readRekapTable({
    fileName: "rekap.csv",
    bytes: new TextEncoder().encode(csv),
  });
  const header = findRekapHeader(rows);
  const [row] = buildRekapRows({ rows, ...header });
  assert.equal(row.valid, true);
  assert.equal(row.amount, 100000);
});

test("CSV summary-first terbaca walau baris ringkasan lebih pendek", () => {
  const csv = [
    "REKAP KAS",
    "Pemasukan,0",
    "Pengeluaran,125000",
    "",
    "TANGGAL,JUDUL,KATEGORI,PEMASUKAN,PENGELUARAN,KETERANGAN",
    "02/12/2026,item contoh,pos contoh a,,125000,catatan",
  ].join("\n");
  const { rows } = readRekapTable({
    fileName: "rekap.csv",
    bytes: new TextEncoder().encode(csv),
  });
  const header = findRekapHeader(rows);
  assert.ok(header);
  const [row] = buildRekapRows({ rows, ...header });
  assert.equal(row.valid, true);
  assert.equal(row.amount, 125000);
  assert.equal(row.pos, "pos contoh a");
});

test("buildRekapRows menerima headerIndex sesuai signature", () => {
  const rows = table([["2026-12-02", "item contoh", "pos contoh a", null, 125000, ""]]);
  const header = findRekapHeader(rows);
  const candidates = buildRekapRows({
    rows,
    headerIndex: header.index,
    columns: header.columns,
  });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].valid, true);
});

test("serial Excel tidak bergeser satu hari", () => {
  const november = excelSerialToDate(46328);
  assert.equal(november.getFullYear(), 2026);
  assert.equal(november.getMonth(), 10);
  assert.equal(november.getDate(), 2);
  const december = excelSerialToDate(46365);
  assert.equal(december.getFullYear(), 2026);
  assert.equal(december.getMonth(), 11);
  assert.equal(december.getDate(), 9);
});
