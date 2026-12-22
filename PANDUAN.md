# Memasang KasKu di iPhone

Perlu laptop sekitar 15 menit untuk langkah 1 dan 2. Setelah itu cukup iPhone.

## 1. Siapkan Google Sheet (database)

1. Buka https://sheets.new dan beri nama, misalnya "Keuangan KasKu".
2. Pilih menu **Ekstensi > Apps Script**. Hapus isi yang ada, lalu tempel seluruh isi `apps-script/Code.gs`. Simpan.
3. Di pilihan fungsi bagian atas, pilih **siapkan**, lalu klik **Run**. Google meminta izin. Karena skrip ini milik Anda sendiri dan belum diverifikasi Google, muncul peringatan: klik **Advanced**, lalu **Go to … (unsafe)**, lalu **Allow**.
4. Klik **Deploy > New deployment**, pilih jenis **Web app**, lalu isi:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Klik **Deploy** dan salin **Web app URL** yang berakhiran `/exec`.
6. Kembali ke Sheet dan muat ulang halamannya. Pilih menu **KasKu > Lihat token**, lalu salin tokennya. Ada dua: **SUAMI** untuk HP suami dan **ISTRI** untuk HP istri.

"Anyone" berarti alamatnya bisa dihubungi dari internet, tetapi data hanya terbuka dengan token. Perlakukan token seperti kata sandi. Bila bocor, pilih **KasKu > Ganti token suami** atau **Ganti token istri**, lalu sambungkan ulang HP orang itu saja.

## 2. Taruh aplikasinya di internet

iPhone hanya bisa memasang aplikasi web dari alamat https. Cara gratis lewat GitHub:

Kodenya sudah ada di https://github.com/dashboardpipin-ux/kasku, jadi tinggal menyalakan GitHub Pages:

1. Akun GitHub gratis hanya bisa memakai Pages di repositori publik. Buka **Settings > General**, gulir ke **Danger Zone**, lalu pilih **Change visibility > Change to public**. Kode dan `point.md` menjadi bisa dibaca siapa saja, tetapi data keuangan dan token Anda tidak ada di sana. Lewati langkah ini bila akun Anda GitHub Pro.
2. Buka **Settings > Pages**. Pada Source pilih **Deploy from a branch**, lalu branch `main` dan folder `/docs`. Klik **Save**.
3. Tunggu sekitar satu menit. Alamatnya: https://dashboardpipin-ux.github.io/kasku/

## 3. Pasang di iPhone

1. Buka alamat itu di **Safari**.
2. Tekan tombol **Bagikan**, lalu **Tambah ke Layar Utama**.
3. Buka KasKu dari Layar Utama, bukan dari Safari. Keduanya menyimpan data secara terpisah.
4. Masuk ke **Menu > Pengaturan > Hubungkan Google Sheet**, lalu isi alamat `/exec` dan token.
5. Ulangi di HP pasangan dengan alamat `/exec` yang sama dan token miliknya. KasKu lalu menandai otomatis siapa yang mencatat dan mengunggah.

Google Sheet cukup dibuat sekali, di akun Google salah satu dari Anda. Pasangan tidak perlu akun Google untuk memakai KasKu. Agar pasangan bisa membuka Sheet atau folder Drive secara langsung, bagikan lewat tombol Share di Google.

**Catatan terkunci.** Transaksi, lampiran, catatan finansial, utang piutang, dan jual beli investasi hanya bisa diubah atau dihapus oleh pembuatnya. Akun, kategori, label, anggaran, tagihan, simpanan, dan kartu tetap dikelola bersama. Kunci ini berlaku di aplikasi. Orang yang punya akses edit ke Google Sheet tetap bisa mengubah isinya langsung di sana, dan perubahannya ditandai "Google Sheet".

## Bila Code.gs versi lama sudah telanjur dipasang

1. Ganti isi Apps Script dengan `Code.gs` terbaru, simpan, lalu jalankan **siapkan** sekali lagi. Token lama menjadi token suami.
2. Pilih **Deploy > Manage deployments > Edit > New version > Deploy**.
3. Di HP, hubungkan ulang lewat Pengaturan > Ubah sambungan.

## Tambahan opsional

- **SMS bank otomatis:** KasKu > Menu > Notifikasi > Cara otomatis.
- **Email pengingat harian:** di Google Sheet, menu KasKu > Nyalakan email pengingat harian.
- **Asisten AI bebas:** buat kunci API di https://platform.claude.com (berbayar sesuai pemakaian). Di Apps Script, buka **Project Settings > Script Properties**, tambahkan `ANTHROPIC_API_KEY` beserta kuncinya, lalu sambungkan ulang KasKu. Model bawaannya Claude Opus 5.6, yang mensyaratkan data disimpan Anthropic selama 30 hari. Model bisa diganti di baris `MODEL` pada `Code.gs`.

## Bila mengubah kode

- `Code.gs`: setelah diubah, pilih **Deploy > Manage deployments > Edit > New version**. Alamatnya tetap sama.
- Folder `docs`: naikkan angka `kasku-3` di `docs/sw.js`. Tanpa itu iPhone tetap memakai versi lama.
- Uji: `node tests/calc.test.js`, lalu `node tests/e2e.js alur`, `light`, dan `dark`.
