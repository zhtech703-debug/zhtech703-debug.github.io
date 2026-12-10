# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Individu (pengguna personal, Indonesia) yang ingin mencatat pemasukan/pengeluaran, saldo rekening/dompet, budget, dan hutang/piutang dari browser HP/desktop. Digunakan cepat, sering di mobile, tanpa setup akun.

## Product Purpose
ZhKas adalah PWA pencatat keuangan pribadi offline-first. Tujuannya: uang rapi, pikiran tenang — semua catatan penting terlihat dalam satu pandangan. Sukses = pengguna bisa mencatat, memantau, dan mengekspor rekap tanpa koneksi server atau akun.

## Positioning
Lokal-only (localStorage), tanpa login/koneksi bank/OTP/langganan. Data bisa di-backup/pulihkan (JSON) dan diekspor (Excel/PDF/CSV) langsung dari perangkat.

## Operating Context
Dipakai di browser (PWA iOS/Android/desktop). Input cepat saat transaksi terjadi; review rekap harian/bulanan; impor rekap kas 6 kolom (tanggal, judul, kategori/pos, pemasukan, pengeluaran, keterangan); ekspor untuk arsip.

## Capabilities and Constraints
- Rekening/kartu/dompet, transaksi (income/expense), kategori + pos opsional, budget bulanan per kategori, hutang/piutang.
- Impor CSV/rekap XLSX/CSV; ekspor Excel/PDF; backup/pulihkan JSON.
- Data lokal di perangkat; tidak ada unggahan otomatis. Tanpa dependensi backend.
- Bahasa UI: Indonesia. Mata uang: IDR.

## Brand Commitments
Nama: ZhKas. Tagline/nada: "Uang rapi. Pikiran tenang." / "Personal Finance". Aset: ikon PWA yang ada. (Arah visual redesign sesi ini: iOS Liquid Glass, varian Clear, kalibrasi optik; dikonfirmasi user.)

## Evidence on Hand
Kode aplikasi ZhKas di repo ini (React 19 + Vite + Tailwind 4). Tidak ada testimoni/klaim komersial; jangan mengarang.

## Product Principles
- Kejelasan dulu: angka, status, dan aksi utama harus terbaca cepat.
- Lokal & aman rasa: privasi lewat lokal-only, bukan klaim keamanan berlebihan.
- Cepat dicatat: aksi utama (catat/impor/lihat rekap) minim gesekan.
- Ringkas tapi hangat: padat informasi tanpa terasa kaku/teknis.
- Konsisten: satu sistem visual untuk seluruh layar.

## Accessibility & Inclusion
Target WCAG AA praktis untuk teks/kontras; target sentuh nyaman di mobile; hormati reduced-motion/reduced-transparency bila diterapkan.
