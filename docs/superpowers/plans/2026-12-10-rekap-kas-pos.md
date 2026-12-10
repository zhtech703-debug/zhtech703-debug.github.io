# Rekap Kas & Kolom Pos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ZhKas bisa mencatat, mengimpor, menampilkan, dan mengekspor rekap kas 6 kolom (tanggal, judul, kategori/pos, pemasukan, pengeluaran, keterangan) dan memasukkan 41 transaksi dari file `01 Nov 2026 - 10 Des 2026.xlsx`.

**Architecture:** Tambah `pos` opsional pada transaksi yang sudah ada, tanpa ledger kedua. Parser XLSX/CSV baru membaca tabel rekap dengan header di baris mana pun, lalu memakai `importTransactions` yang sudah ada. Satu modul laporan menghitung total periode dan dipakai oleh layar Rekap Kas serta ekspor Excel/PDF.

**Tech Stack:** React 19, Vite 8, Tailwind 4, Node built-in test runner (`node --test`), `fflate` (sudah terpasang) untuk baca/tulis ZIP XLSX. Tanpa dependensi baru.

**Spec:** `docs/superpowers/specs/2026-12-10-rekap-kas-pos-design.md`

## Global Constraints

- Semua pemrosesan lokal: tidak ada request jaringan, unggahan, atau layanan cloud baru.
- Tanpa dependensi runtime baru; XLSX dibaca dengan `fflate` + parser XML minimal.
- Versi state tetap `2`; `pos` opsional. Backup lama tanpa `pos` harus tetap valid.
- `pos` maksimal 60 karakter; `name` 60; `note` 200.
- `pos` disimpan apa adanya (case-preserving), pencocokan/filter case-insensitive.
- Data asli (nama orang, nominal file) tidak boleh masuk repo, test, fixture, docs, atau commit. Test memakai data sintetis.
- UI mengikuti komponen dan gaya yang sudah ada di `src/components/SheetKit.jsx`.
- `npm test` dan `npm run build` harus lulus di akhir setiap task.

## Review Focus

- **Tanggal XLSX serial atau string:** transaksi 02 Nov 2026 tidak boleh bergeser menjadi 01/03 Nov karena timezone atau epoch Excel. Test di Task 2.
- **Dua baris identik kecuali keterangan:** dua baris di tanggal yang sama dengan nama dan pos sama harus tetap dua transaksi, bukan satu. Test di Task 1 dan Task 2.
- **Backup lama tanpa `pos`:** restore backup versi sebelumnya tidak boleh gagal atau menghapus transaksi. Test di Task 1.
- **Baris dengan pemasukan dan pengeluaran sekaligus:** harus dilewati dengan alasan, bukan dijumlahkan atau dipilih salah satu. Test di Task 2.
- **Batas akhir rentang tanggal:** transaksi pukul 23:59 pada tanggal akhir harus ikut; rentang terbalik harus ditolak. Test di Task 3.

---

## Execution Setup

Repo `zhkas` sedang berada di branch `promo/foldable-liquid-glass-2026-11-28` dengan pekerjaan video yang belum di-commit. Jangan mengubah atau membersihkan file tersebut.

- [ ] **Step 1: Buat worktree terpisah dari `main`**

Run:
```powershell
git -C 'C:\Users\Administrator\Documents\Default Project\zhkas' worktree add 'C:\Users\Administrator\Documents\Default Project\zhkas-rekap-kas' -b feat/rekap-kas-pos main
```

- [ ] **Step 2: Pasang dependensi di worktree**

Run:
```powershell
npm install
```
Expected: selesai tanpa error, `node_modules` terbentuk di worktree.

- [ ] **Step 3: Pastikan baseline lulus**

Run:
```powershell
npm test
npm run build
```
Expected: semua test lulus dan build menghasilkan `dist/`.

Semua path di bawah relatif terhadap root worktree `zhkas-rekap-kas`.

---

### Task 1: Kolom `pos` dan kunci anti-duplikat

**Files:**
- Modify: `src/lib/store.jsx` (fungsi `createTransaction`)
- Modify: `src/lib/backup.js` (`normalizeBackup`)
- Modify: `src/lib/transactionKey.js`
- Test: `tests/backup.test.js` (tambahan)
- Test: `tests/transactionKey.test.js` (baru)

**Interfaces:**
- Consumes: tidak ada.
- Produces:
  - `createTransaction(input)` menghasilkan objek dengan `pos: string` (selalu ada, `""` bila kosong).
  - `normalizeBackup(raw).transactions[i].pos: string` (maks. 60 karakter).
  - `transactionKey(transaction)` memakai `pos` dan `note` di samping field lama.

- [ ] **Step 1: Tulis test backup yang gagal**

Tambahkan ke `tests/backup.test.js`:

```js
test("backup menyimpan pos dan tetap menerima backup lama", () => {
  const payload = buildBackup({
    accounts: [],
    budgets: {},
    transactions: [
      {
        id: "T1",
        name: "Item contoh",
        category: "makan",
        amount: 30000,
        type: "expense",
        date: new Date(2026, 10, 4),
        account: "Kas Operasional",
        note: "tes",
        pos: "pos contoh a",
      },
    ],
  });

  assert.equal(payload.transactions[0].pos, "pos contoh a");
  assert.equal(
    normalizeBackup(payload).transactions[0].pos,
    "pos contoh a",
  );

  const legacy = JSON.parse(JSON.stringify(payload));
  delete legacy.transactions[0].pos;
  assert.equal(normalizeBackup(legacy).transactions[0].pos, "");

  legacy.transactions[0].pos = "x".repeat(80);
  assert.equal(normalizeBackup(legacy).transactions[0].pos.length, 60);
});
```

- [ ] **Step 2: Tulis test kunci duplikat yang gagal**

Buat `tests/transactionKey.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { transactionKey } from "../src/lib/transactionKey.js";

const base = {
  date: new Date(2026, 11, 2, 0, 0),
  name: "item contoh",
  amount: 125000,
  account: "Kas Operasional",
  type: "expense",
  pos: "pos contoh a",
  note: "petugas satu",
};

test("pos dan note membedakan dua baris yang mirip", () => {
  assert.notEqual(
    transactionKey(base),
    transactionKey({ ...base, note: "petugas dua" }),
  );
  assert.notEqual(
    transactionKey(base),
    transactionKey({ ...base, pos: "pos contoh b" }),
  );
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run:
```powershell
node --test tests/backup.test.js tests/transactionKey.test.js
```
Expected: FAIL karena `pos` belum ada / kunci belum membedakan `note`.

- [ ] **Step 4: Implementasi**

Di `src/lib/store.jsx`, dalam `createTransaction`, tambahkan tepat setelah `note`:

```js
pos: String(input.pos ?? "").trim().slice(0, 60),
```

Di `src/lib/backup.js`, dalam objek transaksi pada `normalizeBackup`, tambahkan:

```js
pos: String(transaction?.pos ?? "").trim().slice(0, 60),
```

Di `src/lib/transactionKey.js`, ubah array kunci menjadi:

```js
return [
  getDateKey(date),
  date.getHours(),
  date.getMinutes(),
  transaction.name.trim().toLowerCase(),
  Math.round(transaction.amount),
  transaction.account.toLowerCase(),
  transaction.type,
  String(transaction.pos ?? "").trim().toLowerCase(),
  String(transaction.note ?? "").trim().toLowerCase(),
].join("|");
```

`serialize`, `revive`, dan `buildBackup` sudah memakai spread objek, jadi `pos` ikut otomatis. Jangan menambah field lain.

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run:
```powershell
node --test tests/backup.test.js tests/transactionKey.test.js
npm test
```
Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/store.jsx src/lib/backup.js src/lib/transactionKey.js tests/backup.test.js tests/transactionKey.test.js
git commit -m "feat: add optional pos to transactions and duplicate key"
```

---

### Task 2: Parser rekap XLSX/CSV

**Files:**
- Create: `src/lib/rekap.js`
- Create: `tests/helpers/xlsx.js`
- Create: `tests/rekap.test.js`

**Interfaces:**
- Consumes: `parseCsv`, `parseAmount`, `parseDate` dari `src/lib/csv.js`.
- Produces:
  - `readRekapTable({ fileName: string, bytes: Uint8Array }): { rows: Array<Array<string | number>> }`
  - `findRekapHeader(rows): { index: number, columns: { date: number, name: number, pos: number, income: number, expense: number, note: number } } | null`
  - `buildRekapRows({ rows, headerIndex, columns, categoryMode = "auto", defaultCategory = "belanja" }): Array<Candidate>`
  - `guessPosCategory(name: string, pos: string): string`
  - `excelSerialToDate(serial: number): Date | null`
  - `Candidate = { rowNumber: number, valid: boolean, reason: string, date: Date | null, name: string, pos: string, amount: number, type: "income" | "expense", category: string, note: string }`

- [ ] **Step 1: Buat helper XLSX sintetis**

Buat `tests/helpers/xlsx.js`. Helper ini membuat ZIP XLSX minimal tanpa file asli:

```js
import { strToU8, zipSync } from "fflate";

// cell: string (inline), number (numeric), atau { t: "s", v: string } (shared string)
export function buildXlsxBytes(rows) {
  // Kumpulkan shared strings, bangun sheet XML dengan ref A1, B1, ...
  // Wajib menghasilkan: [Content_Types].xml, _rels/.rels,
  // xl/workbook.xml, xl/_rels/workbook.xml.rels,
  // xl/sharedStrings.xml, xl/worksheets/sheet1.xml
  // Sel string biasa memakai t="inlineStr"; angka memakai <v>; {t:"s"} memakai t="s".
}
```

Nama kolom mengikuti urutan baris; tidak perlu style.

- [ ] **Step 2: Tulis test parser yang gagal**

Buat `tests/rekap.test.js`:

```js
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

test("serial Excel tidak bergeser satu hari", () => {
  assert.equal(excelSerialToDate(46328).toISOString().slice(0, 10), "2026-11-02");
  assert.equal(excelSerialToDate(46365).toISOString().slice(0, 10), "2026-12-09");
});
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run:
```powershell
node --test tests/rekap.test.js
```
Expected: FAIL karena `src/lib/rekap.js` belum ada.

- [ ] **Step 4: Implementasi `src/lib/rekap.js`**

Buat modul dengan fungsi berikut:

- `readRekapTable({ fileName, bytes })`
  - `.xlsx`: `unzipSync(bytes)`; ambil worksheet pertama dari `xl/workbook.xml` + `xl/_rels/workbook.xml.rels`, fallback `xl/worksheets/sheet1.xml`; baca `xl/sharedStrings.xml`; parse `<row>`/`<c>`; dukung `t="s"`, `t="inlineStr"`, `t="str"`, angka `<v>`, dan sel kosong.
  - Selain `.xlsx`: `new TextDecoder().decode(bytes)` lalu `parseCsv`, hasilnya `[headers, ...rows]`.
  - Kembalikan `{ rows }` berupa array 2D, nilai string atau number.
- `decodeXml(text)`: ubah `&amp; &lt; &gt; &quot; &apos;` dan entitas numerik.
- `findRekapHeader(rows)`
  - Normalisasi header: lowercase, buang non-alfanumerik.
  - Alias: date `tanggal/tgl/date`; name `judul/uraian/nama/name`; pos `kategori/pos/category`; income `pemasukan/masuk/kredit/income`; expense `pengeluaran/keluar/debit/expense`; note `keterangan/catatan/note/memo`.
  - Pindai maksimal 30 baris pertama; pilih baris dengan skor alias terbanyak; valid bila `date` dan salah satu `income`/`expense` ditemukan dan total minimal 4 kolom.
- `buildRekapRows({ rows, headerIndex, columns, categoryMode, defaultCategory })`
  - Iterasi baris setelah `headerIndex`.
  - `date`: number → `excelSerialToDate`; string → `parseDate`.
  - `name`: trim 60; `pos`: trim 60; `note`: trim 200.
  - `income`/`expense` lewat `parseAmount`; abaikan nilai ≤ 0.
  - Tolak dengan alasan: tanggal tidak dikenali, judul kosong, kedua nominal kosong, atau kedua nominal terisi.
  - `type`: `income` bila pemasukan > 0, selain itu `expense`.
  - `category`: `guessPosCategory(name, pos)` pada mode `auto`, selain itu `defaultCategory`.
- `guessPosCategory(name, pos)`
  - Gabungkan `name` dan `pos` lowercase.
  - `/(kopi|fooding|food|makan|catering|roti|kue)/` → `makan`
  - `/(jamuan|entertain)/` → `hiburan`
  - `/(service kendaraan|bbm|bensin|parkir|transport)/` → `transport`
  - default `belanja`.
- `excelSerialToDate(serial)`
  - Tolak non-finite atau di luar 1..2.958.465.
  - Epoch `Date.UTC(1899, 11, 31)` untuk serial < 61, selain itu `Date.UTC(1899, 11, 30)`.
  - Kembalikan `new Date(y, m, d)` dari komponen UTC agar tanggal lokal tidak bergeser.

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run:
```powershell
node --test tests/rekap.test.js
npm test
```
Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/rekap.js tests/helpers/xlsx.js tests/rekap.test.js
git commit -m "feat: parse rekap kas from xlsx and csv"
```

---

### Task 3: Laporan rekap dan ekspor

**Files:**
- Create: `src/lib/rekapReport.js`
- Modify: `src/lib/reports.js` (`EXPORT_VARIANTS`, `resolveExportRange`, `createExport`, `buildReportModel`)
- Create: `tests/rekapReport.test.js`

**Interfaces:**
- Consumes: transaksi dengan `pos` dari Task 1.
- Produces:
  - `buildRekapReport({ transactions, start, end }): { income: number, expense: number, difference: number, rows: RekapRow[] }`
  - `RekapRow = { id, date, name, pos, income, expense, note, category, account }`
  - `resolveExportRange(range, transactions, now)` menerima string lama atau objek `{ start: Date, end: Date, label?: string }`.
  - `createExport({ format: "excel", variant: "rekap", data, range })` menghasilkan `{ fileName, mime, bytes, summary }`.

- [ ] **Step 1: Tulis test laporan yang gagal**

Buat `tests/rekapReport.test.js`:

```js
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

test("ekspor Excel rekap memuat header dan total", () => {
  const result = createExport({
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
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run:
```powershell
node --test tests/rekapReport.test.js
```
Expected: FAIL karena `rekapReport.js` dan varian `rekap` belum ada.

- [ ] **Step 3: Implementasi `src/lib/rekapReport.js`**

```js
export function buildRekapReport({ transactions, start, end }) {
  // filter start <= date <= end; urut tanggal naik
  // rows: { id, date, name, pos, income, expense, note, category, account }
  // income/expense per baris 0 bila bukan tipenya
  // kembalikan income, expense, difference = income - expense, rows
}
```

Gunakan `startOfDay`/`endOfDay` dari `src/lib/analytics.js` bila perlu, atau bandingkan dengan `start`/`end` yang sudah dinormalisasi pemanggil.

- [ ] **Step 4: Tambah varian dan ekspor**

Di `src/lib/reports.js`:

1. Tambahkan objek berikut sebagai elemen pertama `EXPORT_VARIANTS.excel` dan `EXPORT_VARIANTS.pdf`:

```js
{
  id: "rekap",
  title: "Rekap kas",
  description: "Tabel 6 kolom: tanggal, judul, kategori, pemasukan, pengeluaran, keterangan.",
}
```

2. `resolveExportRange`: di paling atas, dukung objek:

```js
if (range && typeof range === "object" && range.start && range.end) {
  return {
    id: "custom",
    label: range.label ?? `${localDateStamp(range.start)} - ${localDateStamp(range.end)}`,
    start: startOfDay(range.start),
    end: endOfDay(range.end),
  };
}
```

3. Tambahkan `buildExcelRekap(data, range)` sebelum `buildExcelMutation`:
   - `const resolved = resolveExportRange(range, data.transactions);`
   - `const report = buildRekapReport({ transactions: data.transactions, start: resolved.start, end: resolved.end });`
   - Baris sheet:
     - `[{ value: "REKAP KAS", kind: "title" }]`
     - `[`Periode ${resolved.label}`]`
     - `[]`
     - `["Pemasukan", { value: report.income, kind: "currency" }]`
     - `["Pengeluaran", { value: report.expense, kind: "currency" }]`
     - `["Selisih", { value: report.difference, kind: "currency" }]`
     - `[]`
     - header 6 kolom dengan `kind: "header"`
     - baris data: tanggal `localDateStamp`, nama, pos, pemasukan atau `""`, pengeluaran atau `""`, catatan
     - baris `["TOTAL", "", "", { value: report.income, kind: "currency" }, { value: report.expense, kind: "currency" }, ""]`
   - `buildXlsx([{ name: "Rekap Kas", columns: [12, 30, 32, 14, 14, 40], rows, freezeRows: 10 }])`
   - `fileName: officeFileName("rekap-kas", "xlsx")`, `mime` XLSX, `summary: `${report.rows.length} transaksi``.

4. `createExport`: tambahkan sebelum cabang monthly:
```js
if (variant === "rekap") return buildExcelRekap(data, range);
```

5. `buildReportModel`: tambahkan cabang `else if (variant === "rekap")` sebelum `else` terakhir:
   - `const resolved = resolveExportRange(range, data.transactions, now);`
   - `const report = buildRekapReport(...)`.
   - `title = "Rekap Kas"; subtitle = `Periode ${resolved.label}`;`
   - `sections`: tabel ringkasan (Pemasukan/Pengeluaran/Selisih) dan tabel detail 6 kolom (`Tanggal`, `Judul`, `Kategori`, `Pemasukan`, `Pengeluaran`, `Keterangan`), dengan `money()` untuk nominal dan `""` bila nol.

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run:
```powershell
node --test tests/rekapReport.test.js
npm test
npm run build
```
Expected: PASS dan build sukses.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/rekapReport.js src/lib/reports.js tests/rekapReport.test.js
git commit -m "feat: build rekap kas report and export"
```

---

### Task 4: Form dan detail menampilkan pos

**Files:**
- Modify: `src/components/AddTransactionSheet.jsx`
- Modify: `src/components/DetailSheet.jsx`

**Interfaces:**
- Consumes: `pos` dari Task 1, `transactions` dari `useFinance`.
- Produces: input pos di form; baris "Pos" di detail hanya bila `transaction.pos` tidak kosong.

- [ ] **Step 1: Tambah state dan input di form**

Di `AddTransactionSheet`:
- Ambil `transactions` dari `useFinance()`.
- Tambah `const [pos, setPos] = useState("");`.
- Reset `setPos("")` di efek `open`.
- Hitung saran:
```js
const posOptions = useMemo(
  () => [...new Set(transactions.map((item) => item.pos).filter(Boolean))].sort(),
  [transactions],
);
```
- Kirim `pos` ke `addTransaction({ ... pos })`.
- Tambah input setelah field "Nama transaksi":
  - Label `Pos / kategori`
  - Placeholder `Contoh: cpc sortir denom 20rb BSI langsa`
  - `maxLength={60}`
  - `list="tx-pos-options"` dan `<datalist id="tx-pos-options">` berisi `posOptions`.
  - Gaya mengikuti field nama (border, background, label eyebrow).

- [ ] **Step 2: Tampilkan pos di detail**

Di `DetailSheet`, setelah `DetailRow` kategori dan sebelum sumber dana:

```jsx
{transaction.pos ? (
  <DetailRow icon={Tag} label="Pos" value={transaction.pos} />
) : null}
```

Gunakan ikon yang sudah diimpor; jangan menambah dependensi ikon baru.

- [ ] **Step 3: Verifikasi build**

Run:
```powershell
npm run build
```
Expected: build sukses tanpa error JSX.

- [ ] **Step 4: Verifikasi manual**

Jalankan dev server, buka form "Catat transaksi", isi judul, pos, nominal, simpan, lalu buka detail transaksi. Expected: pos tersimpan dan tampil; transaksi lama tanpa pos tidak menampilkan baris kosong.

- [ ] **Step 5: Commit**

```powershell
git add src/components/AddTransactionSheet.jsx src/components/DetailSheet.jsx
git commit -m "feat: record and show transaction pos"
```

---

### Task 5: Layar impor rekap

**Files:**
- Create: `src/components/ImportRekapSheet.jsx`
- Modify: `src/App.jsx`
- Modify: `src/components/Transactions.jsx`

**Interfaces:**
- Consumes:
  - `readRekapTable`, `findRekapHeader`, `buildRekapRows` dari Task 2.
  - `transactionKey` dari Task 1.
  - `useFinance()`: `accounts`, `transactions`, `importTransactions`, `addAccount`.
- Produces: `<ImportRekapSheet open onClose />`; prop `onImportRekap` pada `Transactions`.

- [ ] **Step 1: Buat komponen impor**

Buat `ImportRekapSheet` memakai `SheetShell`, `AccountPicker`, `PillGroup`, `SubmitButton`, `CancelButton`, `ErrorNote`, `InfoNote`.

State: `fileName`, `parsed`, `account`, `categoryMode` (`auto`/`manual`), `defaultCategory`, `error`, `result`.

Alur:
- Input file menerima `.xlsx,.csv,.txt`, maks. 4 MB; baca `await file.arrayBuffer()` → `Uint8Array`.
- `readRekapTable({ fileName, bytes })` → `findRekapHeader` → bila null, tampilkan error "Header TANGGAL/JUDUL/KATEGORI/PEMASUKAN/PENGELUARAN/KETERANGAN tidak ditemukan."
- `buildRekapRows` → tandai duplikat:
```js
const existing = new Set(transactions.map(transactionKey));
const candidates = built.map((row) => ({
  ...row,
  duplicate:
    row.valid &&
    existing.has(
      transactionKey({
        ...row,
        account,
        note: row.note || (row.type === "income" ? "Pemasukan dicatat manual" : "Pengeluaran dicatat manual"),
      }),
    ),
}));
```
- Tampilkan ringkasan: siap / duplikat / dilewati, dan pratinjau 6 baris pertama dengan tanggal, judul, pos, nominal.
- Rekening: bila belum ada akun bernama `Kas Operasional`, tampilkan tombol "Buat Kas Operasional" yang memanggil:
```js
addAccount({ bank: "Kas Operasional", balance: 0 });
```
  Setelah akun muncul di `accounts`, pilih otomatis. Tampilkan peringatan: "Saldo awal Rp0. Setelah impor saldo menjadi minus sebesar total pengeluaran; ubah saldo awal di Kartu bila perlu."
- Tombol impor:
```js
importTransactions(
  candidates
    .filter((row) => row.valid && !row.duplicate)
    .map((row) => ({
      name: row.name,
      amount: row.amount,
      type: row.type,
      category: row.category,
      account,
      note: row.note || (row.type === "income" ? "Pemasukan dicatat manual" : "Pengeluaran dicatat manual"),
      date: row.date,
      pos: row.pos,
    })),
);
```
- Hasil: jumlah diimpor, duplikat, dilewati; tombol "Selesai" menutup sheet.

- [ ] **Step 2: Pasang di App**

Di `App.jsx`:
- Import `ImportRekapSheet`.
- Tambah state `const [rekapImportOpen, setRekapImportOpen] = useState(false);`.
- Tambah `openRekapImport` yang menutup sheet lain dan membuka importer.
- Teruskan `onImportRekap={openRekapImport}` ke `<Transactions />`.
- Mount `<ImportRekapSheet open={rekapImportOpen} onClose={() => setRekapImportOpen(false)} />` di dekat `ImportCsvSheet`.

- [ ] **Step 3: Tambah tombol di header Transaksi**

Di `Transactions.jsx`:
- Tambah prop `onImportRekap`.
- Import `FileUp` dari `lucide-react`.
- Di header, di samping pill jumlah hari, tambah tombol:
```jsx
<button type="button" onClick={onImportRekap} className="...">
  <FileUp size={12} strokeWidth={1.9} />
  Impor rekap
</button>
```
Gaya mengikuti pill header yang ada (border putih tipis, teks 9px).

- [ ] **Step 4: Verifikasi build dan alur**

Run:
```powershell
npm run build
```
Expected: build sukses.

Manual:
- Buka tab Transaksi → "Impor rekap".
- Pilih file `.xlsx` sintetis 3 baris.
- Pastikan pratinjau dan rekening tampil.
- Impor, lalu cek 3 transaksi muncul dan totalnya sesuai.
- Impor file yang sama lagi; pastikan ketiganya terdeteksi duplikat dan tidak bertambah.

- [ ] **Step 5: Commit**

```powershell
git add src/components/ImportRekapSheet.jsx src/App.jsx src/components/Transactions.jsx
git commit -m "feat: import rekap kas from xlsx and csv"
```

---

### Task 6: Layar Rekap Kas dan rentang khusus

**Files:**
- Create: `src/components/RekapKasSheet.jsx`
- Modify: `src/components/Recap.jsx`
- Modify: `src/App.jsx`
- Modify: `src/components/ExportSheet.jsx`

**Interfaces:**
- Consumes: `buildRekapReport` dari Task 3, `createExport` varian `rekap`.
- Produces: `<RekapKasSheet open onClose onNotify />`; prop `onOpenRekap` pada `Recap`.

- [ ] **Step 1: Buat `RekapKasSheet`**

Memakai `SheetShell`.
- Periode: `month`, `all`, `custom` lewat `PillGroup`.
- Untuk `custom`: dua `<input type="date">` (mulai, selesai), default awal bulan sampai hari ini. Tolak bila mulai > selesai.
- Hitung:
```js
const range = resolveExportRange(
  period === "custom" ? { start: customStart, end: customEnd } : period,
  transactions,
);
const report = buildRekapReport({ transactions, start: range.start, end: range.end });
```
- Ringkasan tiga kartu: Pemasukan, Pengeluaran, Selisih.
- Tabel dengan `overflow-x-auto`, header 6 kolom, baris dari `report.rows`, kolom pemasukan/pengeluaran kosong bila 0. Tampilkan `pos` di kolom KATEGORI.
- Tombol "Ekspor Excel" memanggil:
```js
const result = await createExport({
  format: "excel",
  variant: "rekap",
  data: finance,
  range: { start: range.start, end: range.end, label: range.label },
});
await saveBytes({ fileName: result.fileName, bytes: result.bytes, mime: result.mime, title: "Rekap Kas", text: "Rekap kas ZhKas", preferShare: isIOS() });
```
- Tampilkan `onNotify` pada sukses/gagal; jangan menambah toast baru.

- [ ] **Step 2: Pasang di Recap dan App**

Di `Recap.jsx`:
- Tambah prop `onOpenRekap`.
- Tambah kartu/tombol "Rekap Kas" dengan deskripsi "Tabel tanggal, judul, kategori, pemasukan, pengeluaran, keterangan." di bawah pill periode.
- Tombol memanggil `onOpenRekap`.

Di `App.jsx`:
- Import `RekapKasSheet`.
- State `rekapOpen`.
- Teruskan `onOpenRekap={() => setRekapOpen(true)}` ke `<Recap />`.
- Mount `<RekapKasSheet open={rekapOpen} onClose={() => setRekapOpen(false)} onNotify={notify} />`.

- [ ] **Step 3: Rentang khusus di ExportSheet**

Di `ExportSheet.jsx`:
- Tambah `RANGES` entry `{ id: "custom", label: "Khusus" }`.
- State `customStart`, `customEnd` (string `YYYY-MM-DD`, default awal bulan dan hari ini).
- Tampilkan dua input tanggal bila `range === "custom"`.
- Saat generate:
```js
const rangeArg =
  range === "custom"
    ? {
        start: parseDateInput(customStart),
        end: parseDateInput(customEnd),
        label: `${customStart} - ${customEnd}`,
      }
    : range;
```
- Bila tanggal tidak valid atau mulai > selesai, tampilkan error dan jangan generate.
- Perbarui teks `InfoNote` untuk varian `rekap`.

- [ ] **Step 4: Verifikasi**

Run:
```powershell
node --test tests/rekapReport.test.js
npm test
npm run build
```
Expected: PASS dan build sukses.

Manual:
- Buka Recap → Rekap Kas.
- Pilih "Semua": total harus sama dengan jumlah transaksi.
- Pilih "Khusus" 01/11/2026–10/12/2026: total sesuai.
- Ekspor Excel, buka file, cek header dan total.
- Di ExportSheet, pilih format Excel → varian "Rekap kas" → rentang khusus; pastikan file terbentuk.

- [ ] **Step 5: Commit**

```powershell
git add src/components/RekapKasSheet.jsx src/components/Recap.jsx src/components/ExportSheet.jsx src/App.jsx
git commit -m "feat: add rekap kas view and custom range export"
```

---

### Task 7: Masukkan data asli, verifikasi, dan backup

**Files:**
- Create: `scripts/import-rekap.mjs`
- Create: `docs/REKAP-KAS.md`
- No data file is committed.

**Interfaces:**
- Consumes: `readRekapTable`, `findRekapHeader`, `buildRekapRows` dari Task 2; `buildBackup` dari Task 1.
- Produces: backup JSON di luar repo; dokumentasi cara pakai.

- [ ] **Step 1: Buat skrip impor satu kali**

Buat `scripts/import-rekap.mjs` yang menerima argumen:

```powershell
node scripts/import-rekap.mjs "<path-file.xlsx>" --out "<path-backup.json>"
```

Perilaku:
- Baca file, panggil parser, filter kandidat valid.
- Buat akun `Kas Operasional` dengan `id: "ACC-KAS-OPERASIONAL"`, `balance: 0`, `theme: "slate"`, `kind: "Kas Operasional"`, `cardType: "Debit"`, `cardNumber: "•••• 0000"`, `holder: "PEMILIK"`, `expiry: "--/--"`, `network: "GPN"`.
- Buat transaksi dengan `id: "ZHK-REKAP-0001"` dst., `source: "import"`, `status: "Berhasil"`, `account: "Kas Operasional"`, `accountId` yang sama, `pos` dan `note` dari parser, dan note default yang sama dengan importer.
- `buildBackup({ accounts: [account], budgets: {}, transactions, debts: [], settings: ... })` lalu tulis JSON ke `--out`.
- Cetak ringkasan `{ count, income, expense }` dan path output.
- Jangan menulis file apa pun bila `--out` tidak diberikan.

- [ ] **Step 2: Jalankan pada file asli**

Run:
```powershell
node scripts/import-rekap.mjs "C:\Users\Administrator\Downloads\01 Nov 2026 - 10 Des 2026.xlsx" --out "C:\Users\Administrator\Downloads\zhkas-backup-rekap-2026-12-10.json"
```
Expected: `count: 41`, `income: 0`, `expense: 8325000`.

- [ ] **Step 3: Verifikasi independen**

Baca kembali JSON dengan Python dan pastikan:
- `len(transactions) == 41`
- total `amount` untuk `type == "expense"` == `8325000`
- tidak ada transaksi `income`
- tidak ada dua transaksi dengan (tanggal, nama, nominal, pos, keterangan) identik — bukti tidak ada baris yang saling menimpa
- semua `pos` tidak kosong

Run:
```powershell
python -c "import json,datetime; d=json.load(open(r'C:\Users\Administrator\Downloads\zhkas-backup-rekap-2026-12-10.json',encoding='utf-8')); t=d['transactions']; e=[x for x in t if x['type']=='expense']; local=lambda v: datetime.datetime.fromisoformat(v.replace('Z','+00:00')).astimezone().date(); print(len(t), sum(x['amount'] for x in e), sum(1 for x in t if x['type']=='income')); print(len({(str(local(x['date'])), x['name'], x['amount'], x['pos'], x['note']) for x in t})); print(sum(1 for x in t if not x.get('pos')))"
```
Expected: `41 8325000 0`, `41`, `0`.

- [ ] **Step 4: Masukkan ke browser mesin ini**

Jalankan `npm run dev`, buka app di browser. Sebelum restore, cek apakah `localStorage` sudah berisi transaksi:
- Bila kosong: buka Data → Pulihkan → pilih file backup → konfirmasi. Verifikasi 41 transaksi dan total.
- Bila sudah berisi data: jangan restore (akan mengganti semua data). Gunakan "Impor rekap" dengan file asli, pilih rekening Kas Operasional, lalu verifikasi. Backup tetap dibuat untuk perangkat bersih.

- [ ] **Step 5: Verifikasi tampilan dan ekspor**

- Buka Rekap → Rekap Kas, pilih rentang 01/11/2026–10/12/2026.
- Pastikan Pemasukan Rp0, Pengeluaran Rp8.325.000, Selisih −Rp8.325.000, 41 baris.
- Ekspor Excel, baca ulang dengan `openpyxl`, bandingkan jumlah baris dan total.
- Cek detail satu transaksi menampilkan pos.

- [ ] **Step 6: Dokumentasi**

Buat `docs/REKAP-KAS.md` berisi:
- Cara mencatat transaksi dengan pos.
- Cara impor `.xlsx`/`.csv` 6 kolom.
- Cara membuka Rekap Kas dan mengekspor.
- Peringatan saldo awal Kas Operasional.
- Catatan bahwa data hanya lokal dan backup harus disimpan aman.
- Tanpa nama orang atau nominal asli.

- [ ] **Step 7: Audit privasi dan test penuh**

Run:
```powershell
npm test
npm run build
git status --short
```
Expected: test/build lulus; `git status` tidak memuat file `.xlsx` asli, backup JSON, atau screenshot berisi data asli.

Grep repo untuk memastikan tidak ada data asli:
```powershell
git grep -n -E "8325000|8\.325\.000" -- . ':!docs/superpowers/specs' ':!docs/superpowers/plans'
```
Expected: tidak ada hasil di file yang di-commit. (Nominal total boleh muncul di spec/plan karena itu keputusan desain, bukan data mentah; nama orang tidak boleh muncul sama sekali.)

- [ ] **Step 8: Commit**

```powershell
git add scripts/import-rekap.mjs docs/REKAP-KAS.md
git commit -m "docs: add rekap kas workflow and import script"
```

- [ ] **Step 9: Deploy (hanya setelah approval)**

Setelah human partner menyetujui, merge `feat/rekap-kas-pos` ke `main` dan biarkan workflow Pages berjalan. Verifikasi `https://zhtech703-debug.github.io` memuat kolom pos sebelum memulihkan backup di HP.

---

## Self-Review Notes

- Spec coverage: `pos` (Task 1, 4), impor XLSX/CSV (Task 2, 5), rekap + ekspor (Task 3, 6), data asli + backup + privasi (Task 7), deploy (Task 7 step 9).
- Kunci duplikat memuat `pos` dan `note`; test mengunci kasus dua baris yang identik kecuali keterangan.
- Semua nominal dan nama di test bersifat sintetis; file asli hanya dibaca oleh skrip di Task 7 dan outputnya ditulis ke Downloads.
- Tidak ada dependensi baru; `fflate` sudah ada.
- Path dan nama fungsi konsisten: `readRekapTable`, `findRekapHeader`, `buildRekapRows`, `buildRekapReport`, `resolveExportRange`, varian `rekap`.
