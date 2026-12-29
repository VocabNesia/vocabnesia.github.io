# VocabNesia · Kompetisi dan Android 1.1.0

## Integrasi dan status

Basis web 4.30.0 di commit 82b52de. Aplikasi HTML dan JavaScript memakai IndexedDB skema 4, service worker, dan Supabase opsional. Navigasi lama membangun ulang elemen saat layar berubah. Modul ES dipasang dari cloud-sync.js setelah skrip utama siap, lalu bridge.js memasang kembali tombol Kompetisi. Tidak ada perubahan pada index.html, kamus 24.064 entri, penyimpanan progres maupun tabel sinkronisasi lama.

APK TWA com.vocabnesia.app versi 1.1.0, kode 2, API minimal 24 dan target 36 membuka https://vocabnesia.github.io/#kompetisi. Koneksi internet diperlukan pada pemuatan awal. APK memakai sertifikat debug lokal yang sama dengan versi 1.0.0. Belum ada pengaitan Digital Asset Links dengan sertifikat produksi sehingga bilah browser dapat muncul.

## Peta perubahan

- cloud-sync.js menambah adaptor RPC terautentikasi, sw.js memperbarui cache, README.md menghubungkan panduan.
- competition/app.js mengatur rute, pemulihan sesi, jam, pendaftaran, mode, dan ronde. competition/home.js dan arena.css menyediakan dasbor, rekomendasi latihan lokal dan jadwal. competition/bridge.js membaca statistik lokal dan meneruskan ringkasan permainan lama ke simulasi saja.
- competition/views.js dan views.css menyediakan papan peringkat, podium, teman, kelas, tim, profil, liga, grafik, pencapaian, notifikasi, inventaris, hadiah dan Hall of Fame. Papan membandingkan anggota kelompok secara individu. Pembaruan otomatis memakai polling 25 detik saat halaman aktif dan tidak sedang diisi.
- competition/admin.js mengatur musim, liga, hadiah virtual, audit, peninjauan dan ekspor JSON dengan alasan tindakan. Hak resmi diperiksa ulang di database.
- competition/engine.js dan demo.js menerapkan [aturan simulasi dan formula](COMPETITION_DEMO.md). [Kontrak RPC](COMPETITION_API.md) memisahkan mode demo dari mode resmi. Modul kompetisi menggunakan bahasa Indonesia.
- supabase/competition.sql, supabase/competition-cron.sql dan tools/competition-bank.cjs memasang skema privat, seleksi soal, perhitungan server dan siklus mingguan. Lihat [langkah migrasi dan konfigurasi](COMPETITION_BACKEND.md). Kredensial database dan kunci istimewa tidak disertakan dalam aplikasi.
- Musim melalui UPCOMING, REGISTRATION_OPEN, LIVE, ENDED, UNDER_REVIEW, FINALIZED, REWARDS_AVAILABLE dan ARCHIVED. Admin dapat membatalkan sebelum final. Percobaan terpakai saat ronde dimulai. Tinjauan perlu diselesaikan sebelum hadiah dibagikan. Persentil dibulatkan ke atas dan hanya satu tingkat hadiah diberikan.

## Bukti pengujian lokal

- 17 tes pada node --test tests/demo_competition.mjs lulus. 22 skrip tests/*_smoke.js lulus setelah perbaikan konteks VM pada category_manager, ielts_3000, science_seed dan subject_categories_v9 yang belum memuat konstanta migrasi lama. Pengujian mencakup kategori, level, mutu soal, tantangan harian, TTS dan statistik.
- tests/sql-competition.cjs di PGlite lulus dengan migrasi dua kali, RLS, hak akses, pergantian musim, manipulasi skor, idempotensi, tinjauan, hadiah dan arsip. Importir menghasilkan 23.791 soal, dengan sampel latihan dari sembilan koleksi. Ini pemeriksaan otomatis. Terjemahan mesin masih perlu tinjauan editorial.
- tests/sql-concurrency.cjs menjalankan PostgreSQL 19.0 lewat socket privat dengan tiga koneksi terpisah. Dua permintaan bersamaan menghasilkan satu ronde aktif, satu jawaban diterima, dan satu entri ledger hadiah senilai 1.000 koin. Sediakan modul pg dan PG_BIN menuju direktori bin PostgreSQL untuk menjalankan ulang.
- tests/competition-browser.cjs di Chrome melalui Playwright lulus pada desktop dan viewport 390 × 844. Delapan tab, mode gelap, reload, latihan, peringatan pindah tab, 20 soal, penahanan otomatis, persetujuan admin, finalisasi, klaim, pemisahan mode saat server belum dikonfigurasi, tautan Permainan, serta mode demo offline setelah cache. Sediakan modul playwright, CHROME_PATH dan direktori CAPTURE untuk tangkapan layar opsional.
- Gradle assembleDebug dan lintDebug berhasil dengan Java 17. Android Lint mencatat 0 galat dan 13 peringatan untuk orientasi, aset tidak terpakai dan ikon identik. Ada peringatan kompatibilitas Gradle 9. apksigner memverifikasi tanda tangan v2. SHA-256 APK adalah 55c8bd6da59f9bc22bf244b3e633284c33d8329918610aca0dcfb9a4b68573b0.

## Publikasi dan pemeriksaan sebelum produksi

Gabungkan perubahan web ke main, periksa workflow Pages dan buka URL kompetisi dari sesi baru. Untuk pembaruan PWA, tutup tab lama setelah sesi selesai. Proyek Android dalam arsip terpisah dapat dibangun dengan ./gradlew assembleDebug lintDebug setelah ANDROID_HOME dan JAVA_HOME disiapkan.

- [x] Isolasi mode lokal, validasi SQL lokal, pengujian antarmuka dan pembuatan APK debug.
- [ ] Pasang migrasi, bank soal dan pg_cron di Supabase tujuan. Tetapkan admin terverifikasi. Masukkan URL dan publishable key di Data, masuk ke akun lalu pilih mode resmi. Uji OAuth, PostgREST, kegagalan jaringan dan dua perangkat nyata sebelum mengundang pemain.
- [ ] Validasi beban polling, retensi log dan privasi. Pengukuran tingkat kesalahan API, audit aksesibilitas menyeluruh, validasi seluruh soal dan pelokalan antarmuka kompetisi masih perlu dilengkapi. Divisi awal hanya Open. Hadiah uang, voucher, surel dan push tidak diaktifkan.
- [ ] Instal di perangkat fisik, uji pembaruan data, validasi tautan aplikasi dan siapkan AAB bertanda tangan rilis jika hendak masuk Play Store.
