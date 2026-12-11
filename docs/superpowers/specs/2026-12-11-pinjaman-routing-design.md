# Desain: deteksi "pinjaman" → Catatan Hutang

Tanggal: 11 Desember 2026
Status: menunggu persetujuan

## Tujuan

Saat struk atau catatan transaksi memuat kata seperti "pinjaman", aplikasi
menawarkan untuk mencatatnya sebagai **piutang** (uang keluar) atau **hutang**
(uang masuk), bukan sekadar transaksi biasa. Saldo rekening ikut menyesuaikan
satu kali saja, tanpa hitung ganda.

## Keputusan yang sudah dipilih

- Cara kerja: kartu konfirmasi setelah scan / saat catatan berubah.
- Deteksi berlaku untuk hasil scan dan catatan yang diketik manual.
- Saldo rekening ikut disesuaikan otomatis.

## Alur pengguna

1. Pengguna scan struk BSI. OCR mengisi nominal `Rp500.000`, nama
   `Saiful Bahri`, catatan `pinjaman`.
2. Di bawah kolom catatan muncul kartu:

   > **Terdeteksi "pinjaman"**
   > Catat sebagai apa?
   > [Piutang — uang keluar] [Hutang — uang masuk] [Simpan biasa]

3. Pengguna memilih salah satu. Kartu berubah menjadi ringkasan:

   > Piutang ke Saiful Bahri · Rp500.000  [Ubah] [Jadikan biasa]

4. Tekan **Simpan transaksi** → dibuat satu catatan hutang dan satu transaksi
   kas tertaut (kalau sumber dana tersedia). Tidak ada transaksi biasa tambahan.
5. Toast: `Piutang Saiful Bahri Rp500.000 dicatat · saldo disesuaikan.`

## Aturan deteksi

Modul baru `src/lib/debtKeywords.js`, fungsi `detectDebtKeyword({ name, note, pos })`.

| Kata kunci | Arah yang disarankan |
|---|---|
| `piutang`, `meminjamkan`, `pinjaman keluar` | `receivable` (uang keluar) |
| `hutang`, `utang`, `dapat pinjaman`, `terima pinjaman` | `payable` (uang masuk) |
| `pinjaman`, `pinjam`, `talangan`, `kredit` | ambigu — pengguna memilih |

- Pencocokan kata utuh, tidak peka huruf besar/kecil.
- Kata di `name`, `note`, dan `pos` digabung sebelum dicocokkan.
- Kalau arah sudah jelas dari kata kunci, tombol arah tersebut ditandai
  sebagai saran, tetapi pengguna tetap bisa memilih yang lain.

## Perubahan teknis

### `src/lib/debtKeywords.js` (baru)

```js
export function detectDebtKeyword({ name, note, pos })
// → { matched: "pinjaman"|"piutang"|"hutang"|null,
//     suggested: "receivable"|"payable"|null }
```

### `src/components/AddTransactionSheet.jsx`

- State `debtRoute`: `null | "receivable" | "payable" | "dismissed"`.
- Kartu konfirmasi muncul selama kata kunci terdeteksi dan `debtRoute === null`.
- Memilih arah → `debtRoute = arah`. "Simpan biasa" → `dismissed`
  (tidak muncul lagi sampai sheet dibuka ulang).
- Saat submit dengan `debtRoute` berisi arah:
  - validasi kolom yang sama seperti sekarang (nominal, nama, sumber dana);
  - panggil `addDebt({ direction, counterparty: name, amount, date, note, recordCash: true, account })`;
  - **jangan** panggil `addTransaction`;
  - kirim hasil lewat prop baru `onDebtSaved(debt)`.
- Kalau `debtRoute` kosong/dismissed: perilaku lama (transaksi biasa).
- Reset `debtRoute` setiap sheet dibuka; setelah scan baru, deteksi dihitung ulang.

### `src/App.jsx`

- Tambah `handleDebtSaved(debt)`:
  - tutup sheet;
  - toast `Piutang/Hutang <nama> <nominal> dicatat · saldo disesuaikan.`
- Teruskan `onDebtSaved` ke `AddTransactionSheet`.

### Store

Tidak ada perubahan model. `addDebt` sudah mendukung `recordCash` dan
`applyDebtCash`, membuat transaksi kas bertipe `hutang` satu kali.

## Kasus tepi

- **Kata kunci muncul di nama toko biasa** ("Toko Pinjaman"): kartu hanya
  menawarkan, tidak memaksa; "Simpan biasa" menutup tawaran.
- **Nama kosong**: kartu tetap tampil, tetapi simpan tetap diblokir dengan
  pesan "nama transaksi" karena nama dipakai sebagai lawan transaksi.
- **Sumber dana kosong**: simpan diblokir dan pengguna diarahkan ke bagian
  sumber dana, sama seperti alur saat ini.
- **Tanggal masa depan**: pesan error yang sama seperti transaksi biasa.
- **Pengguna mengganti catatan setelah memilih arah**: pilihan arah tetap
  dihormati sampai diubah manual, supaya tidak ada perubahan senyap.
- **Saldo rekening negatif**: tidak terkait; sudah diperbaiki di rilis 1.0.9.

## Tes

- `tests/debtKeywords.test.js`:
  - `pinjaman` → ambigu;
  - `piutang` / `meminjamkan` → receivable;
  - `hutang` / `terima pinjaman` → payable;
  - teks tanpa kata kunci → null.
- Verifikasi browser: scan struk BSI, pilih Piutang, simpan, cek saldo turun
  `Rp500.000` dan catatan muncul di tab Hutang; ulangi untuk Hutang (saldo naik).
- Regresi: transaksi biasa tanpa kata kunci tetap tersimpan seperti sekarang.

## Rilis

- `versionCode 11`, `versionName 1.1.0`.
- APK baru + mirror `apk/zhkas-trial-debug.apk`, release GitHub `v1.1.0`.
