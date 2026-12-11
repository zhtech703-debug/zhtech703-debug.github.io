# Pinjaman → Catatan Hutang Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Saat nama/catatan/pos transaksi memuat kata pinjaman, tawarkan pencatatan sebagai piutang atau hutang dan simpan satu catatan hutang + satu transaksi kas tertaut.

**Architecture:** Deteksi murni di `src/lib/debtKeywords.js`. `AddTransactionSheet` menampilkan kartu konfirmasi dan, bila arah dipilih, memanggil `addDebt` (bukan `addTransaction`). `App` menutup sheet dan menampilkan toast lewat prop baru `onDebtSaved`.

**Tech Stack:** React 19, Vite, Tailwind, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-11-pinjaman-routing-design.md`

## Global Constraints

- Tidak ada perubahan model data atau store; `addDebt({ recordCash: true, account })` sudah membuat transaksi kas sekali.
- Rute hutang tidak boleh juga memanggil `addTransaction`.
- Validasi kolom tetap: nominal > 0, nama terisi, sumber dana terisi, tanggal tidak di masa depan.
- Bahasa UI Indonesia, nada singkat seperti teks yang sudah ada.

## Review Focus

- Teks biasa yang memuat "pinjaman" (mis. nama toko) hanya menawarkan, tidak memaksa.
- Nama kosong tetap memblokir simpan karena dipakai sebagai lawan transaksi.
- Memilih "Simpan biasa" tidak boleh memunculkan tawaran lagi sampai sheet dibuka ulang.
- Saldo negatif dan alur simpan biasa tidak boleh berubah.
- Catatan yang diedit setelah memilih arah tidak boleh diam-diam membatalkan pilihan.

---

### Task 1: Deteksi kata kunci hutang

**Files:**
- Create: `src/lib/debtKeywords.js`
- Test: `tests/debtKeywords.test.js`

**Interfaces:**
- Produces: `detectDebtKeyword({ name, note, pos }) → { matched: string|null, suggested: "receivable"|"payable"|null }`

- [ ] **Step 1: Write the failing test**

```js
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
});

test("teks biasa tidak terdeteksi", () => {
  assert.equal(detectDebtKeyword({ name: "Kopi Kenangan", note: "bayar kas" }).matched, null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/debtKeywords.test.js`
Expected: FAIL karena modul belum ada.

- [ ] **Step 3: Implement `src/lib/debtKeywords.js`**

Normalisasi teks gabungan `name + note + pos` ke huruf kecil dan spasi. Urutan aturan: arah eksplisit dulu (`piutang`, `meminjamkan`, `pinjaman keluar` → receivable; `hutang`, `utang`, `terima pinjaman`, `dapat pinjaman`, `pinjaman masuk` → payable), lalu kata ambigu (`pinjaman`, `pinjam`, `talangan`, `kredit`). Kembalikan kata yang cocok dan saran arah.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/debtKeywords.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/debtKeywords.js tests/debtKeywords.test.js
git commit -m "feat: detect loan keywords in transaction text"
```

### Task 2: Kartu konfirmasi dan simpan sebagai hutang

**Files:**
- Modify: `src/components/AddTransactionSheet.jsx`
- Modify: `src/App.jsx`
- Test: manual browser verification (Step 5)

**Interfaces:**
- Consumes: `detectDebtKeyword`, `addDebt(input)` dari `useFinance`, `DEBT_DIRECTIONS` dari `src/lib/debts.js`.
- Produces: prop `onDebtSaved(debt)` pada `AddTransactionSheet`.

- [ ] **Step 1: Tambah state dan deteksi**

Di `AddTransactionSheet`, tambah `debtRoute` dengan nilai `null | "receivable" | "payable" | "dismissed"`. Hitung `debtSignal = detectDebtKeyword({ name, note, pos })`. Reset `debtRoute` ke `null` saat sheet dibuka dan saat scan baru dimulai.

- [ ] **Step 2: Tampilkan kartu**

Sisipkan kartu setelah blok tanggal/catatan, tampil saat `debtSignal.matched && debtRoute === null`:
- judul `Terdeteksi "<kata>"`;
- tiga tombol: `Piutang — uang keluar`, `Hutang — uang masuk`, `Simpan biasa`;
- tombol arah menandai saran dari `debtSignal.suggested` tetapi tetap bisa memilih yang lain;
- `Simpan biasa` mengisi `debtRoute = "dismissed"`.

Saat arah sudah dipilih, ganti kartu dengan ringkasan: `Akan dicatat sebagai Piutang/Hutang <nama> · <nominal>` plus tombol `Ubah` (kembali `null`) dan `Jadikan biasa` (`dismissed`).

- [ ] **Step 3: Simpan lewat `addDebt`**

Di `handleSubmit`, setelah validasi kolom dan tanggal, jika `debtRoute` berisi arah:
```js
const debt = addDebt({
  direction: debtRoute,
  counterparty: name,
  amount,
  date: previewDate,
  note,
  recordCash: true,
  account,
});
if (!debt) { setError("Catatan hutang belum bisa disimpan. Cek kembali datanya."); return; }
onDebtSaved?.(debt);
return;
```
Jangan panggil `addTransaction` pada cabang ini.

- [ ] **Step 4: Toast di `App.jsx`**

Impor `DEBT_DIRECTIONS`, tambah:
```js
function handleDebtSaved(debt) {
  closeAddSheet();
  const meta = DEBT_DIRECTIONS[debt.direction];
  notify(`${meta.label} ${debt.counterparty} ${formatRupiah(debt.amount)} dicatat · saldo disesuaikan.`);
}
```
Teruskan `onDebtSaved={handleDebtSaved}` ke `AddTransactionSheet`.

- [ ] **Step 5: Verifikasi browser**

Dengan dev server `http://localhost:5173/`, buka `Catat cepat`, isi nama `Saiful Bahri`, nominal `500000`, catatan `pinjaman`. Pastikan kartu muncul; pilih Piutang, simpan. Cek:
- sheet tertutup dan toast menyebut Piutang;
- saldo rekening turun Rp500.000;
- tab Hutang memuat catatan `Saiful Bahri` Rp500.000;
- hanya satu transaksi kas baru (bukan dua).

Ulangi dengan Hutang: saldo naik Rp500.000.

- [ ] **Step 6: Commit**

```bash
git add src/components/AddTransactionSheet.jsx src/App.jsx
git commit -m "feat: route loan notes into debt records"
```

### Task 3: Rilis 1.1.0

**Files:**
- Modify: `android/app/build.gradle` (lokal, tidak di-commit)
- Modify: `public/apk/zhkas-trial-debug.apk`

- [ ] **Step 1:** Jalankan `npm.cmd test` dan `npm.cmd run build`; semua tes lulus.
- [ ] **Step 2:** Naikkan `versionCode 11`, `versionName "1.1.0"`, salin `dist` ke `android/app/src/main/assets/public` (hapus `assets/public/apk`), build `assembleDebug`.
- [ ] **Step 3:** Verifikasi APK memuat `*.traineddata`, tanpa `traineddata.gz` dan tanpa `assets/public/apk/`.
- [ ] **Step 4:** Salin APK ke `public/apk/zhkas-trial-debug.apk`, commit, push.
- [ ] **Step 5:** Buat release GitHub `v1.1.0` dengan aset `zhkas-v1.1.0-debug.apk`, tunggu Pages deploy sukses.
