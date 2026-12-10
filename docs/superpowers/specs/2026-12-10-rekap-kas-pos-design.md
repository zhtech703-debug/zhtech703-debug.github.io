# ZhKas — Rekap Kas & Kolom Pos (Design)

Tanggal: 2026-12-10
Status: **Menunggu persetujuan human partner**

## Intent & why

Ada rekap kas operasional `01 Nov 2026 - 10 Des 2026.xlsx` berisi 41 transaksi, seluruhnya pengeluaran Rp8.325.000, dalam bentuk tabel:

```
TANGGAL | JUDUL | KATEGORI | PEMASUKAN | PENGELUARAN | KETERANGAN
```

ZhKas belum bisa menampung bentuk itu: `KATEGORI` tidak punya tempat, `JUDUL` dan `KETERANGAN` tidak bisa dipisah saat impor, dan tidak ada rekap Pemasukan / Pengeluaran / Selisih per periode. Tujuannya: data file ini masuk ke ZhKas, dan cara mencatat di aplikasi mengikuti tabel yang sama untuk seterusnya.

## Goals

- Tambah kolom opsional `pos` pada transaksi, berisi `KATEGORI` dari tabel.
- Form "Catat transaksi" bisa mengisi tanggal, judul, pos, tipe, nominal, keterangan, dan rekening — satu lawan satu dengan tabel.
- Impor `.xlsx` dan `.csv` bentuk tabel ini, termasuk melewati blok ringkasan di atas header dan mendeteksi header di baris mana pun.
- Tampilkan dan ekspor "Rekap Kas": tabel 6 kolom + ringkasan Pemasukan / Pengeluaran / Selisih untuk rentang tanggal.
- Masukkan 41 baris ke rekening baru **Kas Operasional**; verifikasi 41 transaksi dan total Rp8.325.000.
- Sediakan backup JSON untuk dipulihkan di HP.

## Non-goals / anti-goals

- Tidak membuat modul buku kas kedua atau mengubah transaksi pribadi yang sudah ada.
- Tidak menjadikan `pos` sebagai kategori budget; kategori budget tetap 6 kategori lama.
- Tidak mengubah APK Android, tidak menyentuh video promo foldable.
- Tidak mengunggah data ke server, tidak menambah layanan cloud.
- Tidak menyimpan data asli (nama orang, nominal) di dalam repo.

## Constraints

- Aplikasi tetap offline: semua pemrosesan di browser, penyimpanan `localStorage`.
- Tidak menambah dependensi runtime. `fflate` sudah dipakai untuk membuat XLSX; paket yang sama dipakai untuk membaca ZIP XLSX. Parser XML ditulis minimal tanpa `DOMParser` agar bisa diuji di Node.
- Versi state tetap `2`. `pos` opsional, sehingga backup lama tanpa `pos` tetap valid.
- `pos` maksimal 60 karakter, di-trim, case-preserving; filter/pencocokan case-insensitive.
- `JUDUL` tetap memakai batas `name` 60 karakter; `KETERANGAN` memakai batas `note` 200 karakter.
- Data asli hanya boleh berada di `localStorage`, file backup di luar repo, dan file Excel sumber. Test memakai data sintetis.

## Data model

Tambahan pada transaksi:

```js
{
  id, name, category, amount, type, date, account, note,
  pos: "" // opsional, teks bebas dari KATEGORI
}
```

Titik perubahan:

- `src/lib/store.jsx`
  - `createTransaction`: `pos: String(input.pos ?? "").trim().slice(0, 60)`
  - `serialize` / `revive`: teruskan `pos` apa adanya.
  - `importTransactions`: tidak berubah, memakai `createTransaction`.
- `src/lib/backup.js`
  - `buildBackup`: `pos` ikut tersimpan.
  - `normalizeBackup`: `pos` dibaca dengan batas 60 karakter; backup lama tanpa `pos` menjadi `""`.
- `src/lib/transactionKey.js`
  - **Perubahan penting:** kunci duplikat ditambah `pos` dan `note`.
  - Alasan: di file asli ada dua baris pada tanggal dan pos yang sama, dengan nominal sama, dan hanya `KETERANGAN` (nama petugas) yang berbeda. Tanpa `note`, impor akan membuang salah satunya. Isi baris asli tidak ditulis di repo; test memakai data sintetis.
- `src/lib/reports.js` / `src/lib/office.js`
  - Ekspor dan rekap memakai `pos`; tidak mengubah kategori.

## Impor rekap

Modul baru `src/lib/rekap.js` (pure ESM, bisa diuji Node):

- `readXlsxTable(bytes)` → `{ headers, rows }`
  - `unzipSync` dari `fflate`.
  - Baca `xl/workbook.xml` + rels untuk worksheet pertama.
  - Baca `xl/sharedStrings.xml` (string bersama) dan `t="inlineStr"`.
  - Sel numerik dikembalikan sebagai angka; konversi serial tanggal dilakukan di lapisan berikutnya.
- `findRekapHeader(rows)` → indeks baris header.
  - Cocokkan minimal 4 dari 6 nama kolom: `TANGGAL/TGL`, `JUDUL/URAIAN`, `KATEGORI/POS`, `PEMASUKAN/MASUK`, `PENGELUARAN/KELUAR`, `KETERANGAN/CATATAN`.
  - Header boleh berada setelah blok ringkasan (file ini di baris 6).
- `buildRekapRows({ rows, headerIndex, account, categoryMode, defaultCategory })`
  - `TANGGAL` → `date` (string lewat `parseDate`, angka lewat konversi serial Excel 1900).
  - `JUDUL` → `name`.
  - `KATEGORI` → `pos`.
  - `PEMASUKAN` > 0 → `income`; `PENGELUARAN` > 0 → `expense`.
  - `KETERANGAN` → `note`.
  - Baris tanpa tanggal/judul dilewati dengan alasan.
  - Baris dengan kedua nominal kosong atau keduanya terisi dilewati dengan alasan.
  - Kategori aplikasi ditebak dari `JUDUL + pos`:
    - `kopi`, `fooding`, `food`, `makan`, `catering`, `roti`, `kue` → `makan`
    - `jamuan`, `entertain` → `hiburan`
    - `service kendaraan`, `bbm`, `bensin`, `parkir`, `transport` → `transport`
    - `keperluan kantor`, `peralatan`, `aksesoris`, `cat`, `kebersihan`, `anti gores`, `belanja` → `belanja`
    - sisanya → `belanja`
  - Mode `auto` (default) atau `manual` dengan satu kategori untuk semua baris, mengikuti pola impor CSV yang ada.

UI baru `src/components/ImportRekapSheet.jsx`:

- Menerima `.xlsx` dan `.csv` (maks. 4 MB).
- Menampilkan pratinjau 6 kolom asli + hasil pemetaan, jumlah siap/duplikat/dilewati.
- Pilihan rekening; bila `Kas Operasional` belum ada, dibuat dengan saldo awal Rp0 dan UI memberi peringatan bahwa saldo akan menjadi −Rp8.325.000.
- Pilihan kategori otomatis atau satu kategori manual.
- Tombol "Impor N transaksi" memakai `importTransactions` yang sudah ada.
- Titik masuk: tombol "Impor rekap" di header layar Transaksi (prop `onImportRekap` dari `App.jsx`).

## Rekap Kas

Modul baru `src/lib/rekapReport.js`:

```js
buildRekapReport({ transactions, start, end }) => {
  income, expense, difference, rows: [...]
}
```

- Hanya transaksi dalam rentang tanggal.
- Urut tanggal naik (seperti tabel sumber).
- `rows` berisi `{ date, name, pos, income, expense, note, category, account }`.

UI baru `src/components/RekapKasSheet.jsx`:

- Dibuka dari kartu "Rekap Kas" di layar Recap.
- Pilihan periode: bulan ini, semua data, atau rentang tanggal khusus.
- Ringkasan atas: Pemasukan, Pengeluaran, Selisih.
- Tabel 6 kolom dengan scroll horizontal; kolom Pemasukan/Pengeluaran kosong bila nol.
- Tombol ekspor memakai varian laporan di bawah.

Ekspor:

- `EXPORT_VARIANTS.excel` dan `EXPORT_VARIANTS.pdf` mendapat varian `rekap`.
- Laporan Excel meniru file sumber: judul periode, blok Pemasukan/Pengeluaran/Selisih, header 6 kolom, baris, dan total di bawah.
- `ExportSheet` mendapat opsi rentang `custom` (dua input tanggal) agar periode 01 Nov – 10 Des bisa direproduksi persis.

## Alur memasukkan data

1. Implementasi dan test selesai.
2. Jalankan dev server, buka app di browser mesin ini.
3. Buat rekening `Kas Operasional` (saldo awal Rp0).
4. Impor file asli lewat `ImportRekapSheet`, verifikasi 41 baris dan Rp8.325.000.
5. Ekspor backup JSON ke folder Downloads (di luar repo).
6. Setelah disetujui, merge dan deploy ke `https://zhtech703-debug.github.io` agar HP bisa memulihkan backup dengan kolom `pos` utuh.
   - Catatan: versi lama yang belum diperbarui akan mengabaikan `pos` saat memulihkan. Deploy dulu, baru pulihkan di HP.

## Verification

Unit test (Node, data sintetis):

- `tests/rekap.test.js`
  - XLSX buatan test sendiri (`zipSync` + XML minimal) dengan shared strings, inline string, dan tanggal serial.
  - Header terdeteksi walau ada blok ringkasan di atas.
  - 41 baris → 41 kandidat valid; total pengeluaran 8.325.000; pemasukan 0.
  - Dua baris dengan nominal, tanggal, dan `pos` sama tetapi `note` berbeda **tidak** dianggap duplikat.
  - Baris dengan pemasukan dan pengeluaran sekaligus dilewati.
  - CSV bentuk tabel yang sama juga terbaca.
- `tests/backup.test.js`
  - `pos` bertahan pada build/normalize backup.
  - Backup lama tanpa `pos` tetap valid dan menghasilkan `pos: ""`.
- `tests/report.test.js`
  - Total rekap, urutan tanggal, dan selisih benar.
- `tests/transactionKey.test.js` (baru)
  - Perbedaan `note`/`pos` menghasilkan kunci berbeda.

Verifikasi nyata:

- Impor file asli di dev server; cek jumlah 41 dan total 8.325.000.
- Ekspor Rekap Kas, lalu baca ulang dengan `openpyxl` dan bandingkan total serta jumlah baris.
- Cek `git status` tidak memuat file data asli.
- Cek tidak ada nama/nominal asli yang masuk ke test, fixture, docs, atau commit.

## Risks

- **Parser XLSX:** varian file bisa berbeda (merged cells, format tanggal). Mitigasi: dukung shared/inline string dan serial tanggal; sediakan fallback CSV; test dengan XLSX sintetis.
- **Kunci duplikat berubah:** impor CSV lama yang punya `note` berbeda kini lebih longgar. Mitigasi: tambahan bersifat aditif dan diuji.
- **`pos` hilang di versi lama:** mitigasi urutan deploy sebelum restore di HP.
- **Saldo minus:** rekening baru mulai dari Rp0. Mitigasi: peringatan di UI impor; pengguna bisa mengubah saldo awal di layar Kartu.
- **Data pribadi:** nama orang dan nominal tidak boleh masuk repo. Mitigasi: fixture sintetis, backup di Downloads, audit `git status` dan grep.

## Rollout

- Branch baru `feat/rekap-kas-pos` dari `main`, bukan dari branch video promo.
- Commit terpisah: model + kunci duplikat, parser/impor, rekap/ekspor, UI.
- Deploy ke Pages hanya setelah approval dan verifikasi lokal.
