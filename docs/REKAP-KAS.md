# Rekap Kas (6 Kolom)

Fitur ini menambah kolom **Pos** pada transaksi dan mendukung rekap kas dengan format:

`TANGGAL | JUDUL | KATEGORI | PEMASUKAN | PENGELUARAN | KETERANGAN`

## Mencatat transaksi

1. Buka tab **Transaksi** lalu tekan tombol tambah.
2. Isi **Nama transaksi** (judul), **Pos / kategori** (opsional), nominal, rekening, tanggal, dan catatan.
3. Simpan. Kolom **Pos** tersimpan bersama transaksi dan ikut masuk backup.

## Impor rekap (.xlsx / .csv)

1. Buka tab **Transaksi** → **Impor rekap**.
2. Pilih file `.xlsx` atau `.csv` yang punya header tabel 6 kolom.
3. Periksa pratinjau (baris siap / duplikat / dilewati), pilih rekening.
4. Tekan **Impor**. Baris duplikat (tanggal, nama, nominal, rekening, pos, keterangan sama) dilewati otomatis.

Catatan:
- Header tabel bisa berada di bawah blok ringkasan; baris ringkasan di atas header diabaikan.
- Jika kolom pemasukan dan pengeluaran terisi bersamaan pada satu baris, baris itu dilewati.
- Rekening **Kas Operasional** bisa dibuat dari layar impor. Saldo awalnya Rp0; setelah impor saldo bisa menjadi minus sebesar total pengeluaran. Sesuaikan saldo awal di menu **Kartu** bila perlu.

## Melihat dan mengekspor Rekap Kas

1. Buka tab **Rekap** → **Rekap Kas**.
2. Pilih periode (Bulan ini / Semua / Khusus).
3. Periksa total Pemasukan, Pengeluaran, dan Selisih.
4. Tekan **Ekspor Excel** untuk mengunduh file rekap periode tersebut.

Di layar **Ekspor**, pilih format Excel/PDF lalu varian **Rekap kas** untuk mengekspor dengan rentang tanggal (termasuk Khusus).

## Backup dan pemulihan

- Data disimpan lokal di perangkat (localStorage). Tidak ada unggahan otomatis.
- Simpan file backup JSON di tempat aman. Backup berisi data keuangan Anda.
- Untuk memulihkan di HP: pastikan aplikasi di HP sudah versi terbaru (yang mendukung kolom Pos), lalu buka **Data** → **Pulihkan** dan pilih file backup.
- Jangan menyimpan file backup/data asli di dalam repository.
