# Point diskusi: aplikasi keuangan KasKu
Terakhir diperbarui: 22 Desember 2026

## Permintaan
- Aplikasi keuangan yang bisa dipasang di iOS, database sederhana di Google Sheet, semirip mungkin dengan aplikasi money tracker.
- 28 cakupan: transaksi tanpa batas, akun, budget, laporan, simpanan & goals, utang piutang, lampiran Drive, check-in, laporan lanjutan, label, tagihan, langganan, garansi/expired, koreksi, catatan, pajak, kalender, asisten AI, keinginan, kartu & paylater, notification tracker, aset, saham & US stock, obligasi & emas, kripto, makro harian, dukungan prioritas.
- Setiap poin diskusi dicatat di file ini agar bisa dilanjutkan di akun lain.

## Keputusan
1. Bentuknya aplikasi web (PWA) yang dipasang lewat Safari > Tambah ke Layar Utama. Alasan: tanpa Mac, tanpa App Store, tanpa biaya developer Apple.
2. Data disimpan di HP dulu (IndexedDB), lalu disinkronkan ke Google Sheet lewat Apps Script dengan token rahasia. Bila bentrok, versi terbaru menang.
3. Nama sementara: KasKu. Aplikasi acuan spesifik belum disebut, jadi dipakai pola umum money tracker.
4. Semua dalam rupiah; saham AS dicatat dalam USD lalu dikonversi.
5. JavaScript tanpa framework dan tanpa proses build.

6. Dipakai berdua, suami dan istri (22 Desember 2026). Setiap orang punya token sendiri, jadi KasKu tahu siapa yang mencatat, mengunggah, dan terakhir mengubah. Keduanya bisa melihat semua data. Ada saringan per orang di Transaksi, Laporan, dan Pencarian. Check-in dihitung per orang.
7. Catatan pasangan dikunci: transaksi, lampiran, catatan finansial, utang piutang, dan jual beli investasi hanya bisa diubah pembuatnya. Data bersama (akun, kategori, label, anggaran, tagihan, simpanan, kartu) boleh diubah keduanya. Ditegakkan di Apps Script. Mengedit langsung di Google Sheet tidak terkunci.

## Keterbatasan iOS dan sumber data
- iOS tidak mengizinkan aplikasi membaca notifikasi lain. Penggantinya: Pintasan meneruskan SMS bank, atau tempel teks.
- Tidak ada pengingat di layar kunci. Penggantinya: pengingat dalam aplikasi dan email harian.
- Harga dari Google Finance dan CoinGecko. Obligasi, BI Rate, dan inflasi diisi manual. Harga emas adalah harga dunia, bukan Antam.
- Asisten AI bebas butuh kunci API Anthropic berbayar. Tanpa kunci tetap bisa mencatat dari kalimat dan menjawab pertanyaan dasar.
- Dukungan prioritas berupa FAQ dan laporan masalah, karena tidak ada tim dukungan.

## Status
- [x] Semua modul dibuat. Kode di docs/ (aplikasi) dan apps-script/Code.gs (penghubung).
- [x] Uji rumus (15 kelompok) dan uji browser ukuran iPhone 13 lulus, termasuk sinkron HP suami dan istri dan 5.000 transaksi, memakai tiruan Google Sheet.
- [ ] Belum diuji: akun Google asli, iPhone fisik, harga Google Finance asli, dan jawaban AI asli.
- [x] Kode diunggah ke https://github.com/dashboardpipin-ux/kasku (branch main).
- [ ] GitHub Pages belum dinyalakan (langkah 2 di PANDUAN.md). Akun gratis perlu mengubah repositori menjadi publik.

## Langkah berikutnya
1. Ikuti PANDUAN.md, lalu laporkan bila ada yang gagal.
2. Sebutkan aplikasi acuan (nama atau tangkapan layar) bila tampilan ingin lebih mirip.

## Cara melanjutkan di akun lain
Hubungkan repositori GitHub di atas (atau unggah kasku.zip dan point.md), lalu tulis: "Lanjutkan proyek ini, baca point.md dulu."
