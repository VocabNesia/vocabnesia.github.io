# Akun dan sinkronisasi cloud V4.0

VocabNesia tetap berjalan sebagai aplikasi lokal. Fitur akun memakai Supabase Auth dan satu dokumen backup JSON per pengguna. Penggunaan cloud opsional; proyek Supabase dan pengaturan emailnya dikelola pemilik proyek.

## Menyiapkan Supabase

1. Buat proyek Supabase. Di **Project Settings → API Keys**, salin **Project URL** dan **publishable key**. `anon` key lama juga dapat digunakan. Jangan pernah menaruh `secret` atau `service_role` key di browser atau di repository.
2. Buka **SQL Editor** proyek, lalu jalankan seluruh isi `supabase/schema.sql`. Ini membuat tabel dengan Row Level Security aktif, kebijakan baca per akun, serta fungsi tulis atomik yang hanya bisa dipanggil pengguna terautentikasi.
3. Di pengaturan **Authentication → URL Configuration**, tetapkan Site URL ke URL VocabNesia yang dipakai pengguna (misalnya `https://vocabnesia.github.io`) dan tambahkan alamat itu ke Redirect URLs. Tambahkan juga URL pengembangan yang Anda gunakan bila perlu.
4. Periksa pengaturan email confirmation. Bila konfirmasi email aktif, pengguna perlu membuka email konfirmasi sebelum masuk. Supabase perlu konfigurasi pengiriman email yang memadai untuk penggunaan publik.
5. Buka **Data & pengaturan → Akun & sinkronisasi cloud**, masukkan Project URL dan publishable key lalu simpan. Setelah itu, buat akun atau masuk dengan email. Untuk Google Sign-In, aktifkan provider Google sesuai bagian di bawah.

URL dan publishable key tersimpan di localStorage browser untuk situs ini. Jangan gunakan nilai secret. Tabel cloud hanya memberi izin baca untuk baris milik `auth.uid()`; penulisan harus melewati RPC yang memeriksa revisi. Kunci publishable memang dapat dibaca dari frontend, sehingga RLS dan hak minimum database adalah batas keamanan utamanya. Untuk detail kunci dan RLS, lihat [Supabase: Securing your data](https://supabase.com/docs/guides/database/secure-data) dan [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Google Sign-In

Google Sign-In memakai **Supabase Auth**, jadi login tidak membutuhkan Google Client ID di dalam kode aplikasi. Pemilik proyek perlu mengaktifkan provider Google pada proyek Supabase:

1. Di [Google Auth Platform](https://console.cloud.google.com/auth/overview), pilih/buat proyek dan lengkapi konfigurasi audiens serta branding aplikasi. Buat OAuth Client ID bertipe **Web application**.
2. Tambahkan origin situs (contoh `https://vocabnesia.github.io`) ke **Authorized JavaScript origins**. Salin **Authorized redirect URI** yang ditampilkan pada provider Google di Supabase—umumnya `https://<project-ref>.supabase.co/auth/v1/callback`—ke Google Auth Platform sebagai redirect URI.
3. Di Supabase, buka **Authentication → Sign In / Providers → Google**, aktifkan provider, lalu isi Client ID dan Client Secret dari Google. Secret hanya disimpan di Supabase, jangan di repo, aplikasi, atau field publishable key. Ikuti [panduan resmi Supabase untuk Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).
4. Di Supabase **Authentication → URL Configuration**, atur Site URL dan Redirect URLs ke URL aplikasi yang digunakan, misalnya `https://vocabnesia.github.io/`. URL `redirectTo` harus cocok dengan daftar allowlist; lihat [panduan redirect URL Supabase](https://supabase.com/docs/guides/auth/redirect-urls). Tambahkan URL lokal/dev hanya jika memang dipakai.
5. Di aplikasi, simpan Project URL dan publishable key seperti langkah persiapan Supabase di atas. Buka **Data & pengaturan → Akun & sinkronisasi cloud → Masuk dengan Google**.

Setelah Google mengembalikan pengguna ke aplikasi, Supabase memulihkan sesi login. Database belajar tetap di IndexedDB pada browser ini, termasuk saat keluar. Login Google sendiri tidak menghapus database lokal. Jika proyek sinkronisasi sudah dikonfigurasi, sesi login memulai perilaku sinkronisasi yang dijelaskan di bawah; untuk akun cloud yang sudah berisi data tanpa baseline lokal, aplikasi meminta pilihan sebelum mengganti snapshot. Tanpa konfigurasi proyek Supabase dan provider Google, login Google belum dapat digunakan.

## Perilaku sinkronisasi

- Database IndexedDB tetap menjadi sumber lokal. Penyimpanan akun tidak menghapus atau mengubah data pada saat keluar akun.
- Perangkat pertama yang masuk ke akun tanpa baris cloud mengunggah salinan lokal ke revisi 1.
- Perangkat yang belum pernah tersambung ke akun yang sudah berisi data akan diminta memilih. **Pulihkan dari cloud** mengunduh cadangan data lokal sebelum menggantinya. **Pakai data perangkat ini** meminta konfirmasi dan mengunduh cadangan cloud sebelum mengunggah lokal.
- Setelah sinkronisasi awal, perubahan lokal saja diunggah dengan revisi yang diharapkan. Perubahan cloud saja diunduh bila hash lokal masih sama dengan snapshot terakhir. Jika keduanya berubah, aplikasi meminta pilihan eksplisit dan tidak menggabungkan field secara spekulatif.
- Setiap tulis menggunakan compare-and-swap di transaksi Postgres. Jika revisi berubah di antara pemeriksaan dan penulisan, server menolak perubahan dan aplikasi meminta pemeriksaan ulang.
- Penyimpanan lokal dan cloud disalin sebagai satu snapshot penuh, termasuk kata, kategori, favorit, review/SRS, aktivitas, target, tantangan, waktu belajar, dan riwayat impor. Menghapus kata dari snapshot yang disinkronkan juga berlaku pada salinan akun setelah perubahan itu diterima; ekspor backup tetap dianjurkan.
- Sinkronisasi otomatis menunggu 1,6 detik setelah penyimpanan lokal berhasil. Tombol **Sinkronkan sekarang** menjalankan pemeriksaan langsung.
- Penghapusan akun dan snapshot cloud mengikuti penghapusan pengguna Auth (baris memiliki foreign key `ON DELETE CASCADE`). Sampai ada alur penghapusan akun di aplikasi, pengelolaan/penghapusan akun dilakukan pemilik proyek melalui Supabase Auth dashboard.

## Batasan dan privasi

Draf terjemahan 18.000 definisi kategori subject dimuat dari asset rilis statis dan tidak ditulis ke snapshot akun; pemetaan hanya berlaku untuk ID+lema bawaan yang masih ada. Arti pengguna yang tersimpan tetap menjadi prioritas. Data JSON akun dikirim melalui HTTPS ke proyek Supabase yang Anda pilih dan dibatasi 20 MB per snapshot. Token login dikelola oleh Supabase JS di browser. Pada perangkat bersama, keluar dari akun setelah belajar; data lokal tetap dapat dibuka oleh siapa pun yang menggunakan profil browser yang sama. VocabNesia tidak mempunyai backend sendiri, tidak memiliki kredensial proyek Supabase pengguna, dan tidak dapat menjamin konfigurasi email, retensi, backup, wilayah, atau ketersediaan project yang dipilih.

Supabase JS dimuat dari CDN saat konfigurasi cloud dipakai, jadi fitur lokal tetap dapat berjalan tanpa SDK atau koneksi cloud. Pendaftaran dan pemulihan sandi memerlukan URL redirect yang diizinkan di konfigurasi Auth Supabase. Tautan pemulihan membuka VocabNesia dan menampilkan form untuk menetapkan sandi baru.
