# VocabNesia — Learn. Play. Remember.

## Kompetisi dan Android 1.1.0

Buka [Kompetisi](https://vocabnesia.github.io/#kompetisi) dari navigasi atau halaman Permainan. Modul ini melengkapi aplikasi web 4.30.0. Dari 3.064 entri lama, 3.000 berada di IELTS dan 64 di General Vocabulary.

[Laporan implementasi dan pengujian](docs/COMPETITION_RELEASE.md) · [Mode demo](docs/COMPETITION_DEMO.md) · [API](docs/COMPETITION_API.md) · [Pemasangan Supabase](docs/COMPETITION_BACKEND.md)

Mode demo dapat digunakan tanpa akun. Kompetisi resmi membutuhkan konfigurasi server dan autentikasi terverifikasi.

Kamus dan platform belajar kosakata Inggris–Indonesia independen dengan 24.064 entri: 3.064 entri lama, 3.000 Science, dan masing-masing 3.000 untuk Technology, Engineering, Mathematics, Humanities, Arts, serta Social Sciences. Seluruh 18.000 istilah baru kini memiliki draf definisi Indonesia hasil terjemahan mesin dan dapat dipakai untuk latihan. Draf tetap perlu diperiksa; semua CEFR, definisi bidang, dan penempatan kategori belum disetujui editor. Aplikasi memiliki tujuh permainan, progres lokal, pencarian berindeks, bulk import, pengelola kategori, level pengguna Beginner–Proficient, dan antarmuka dalam 14 bahasa. Aplikasi tersedia di https://vocabnesia.github.io/.

## Pengayaan leksikal V3.5

Pipeline `python3 tools/enrich_v35.py` menambahkan pelafalan AS hasil konversi CMUdict, relasi Open English WordNet (OEWN) yang dapat dicocokkan tanpa ambiguitas, derivasi langsung, dan kolokasi OANC/Lingevo. Tiap entri menyimpan provenance dan status cakupan. Pipeline mempertahankan ID, arti Indonesia, progres, contoh, sumber asli, dan urutan 3.064 entri. Angka cakupan serta aturan pencocokan tercatat di `docs/LEXICAL_ENRICHMENT_AUDIT.json`.

| Data | Entri dengan hasil |
|---|---:|
| IPA AS, konversi CMUdict | 2.833 / 3.064 |
| IPA UK | 0 / 3.064 |
| Synset OEWN yang tidak ambigu | 936 / 3.064 |
| Sinonim OEWN | 595 / 3.064 |
| Antonim langsung OEWN | 122 / 3.064 |
| Derivasi langsung OEWN | 428 / 3.064 |
| Kolokasi OANC/Lingevo | 1.456 / 3.064 |

Data kosong tetap ditandai statusnya; pipeline tidak memilih sense secara tebak-tebakan dan tidak menyimpulkan antonim. Data kolokasi berasal dari statistik korpus otomatis dan belum ditinjau editor.

## Sumber dan atribusi

- Open English WordNet edisi 2025: CC BY 4.0. Atribusikan Princeton WordNet dan Open English WordNet; lisensi disertakan di `sources/oewn/`.
- CMUdict: BSD-3-Clause; notice lengkap disertakan di `sources/cmudict/LICENSE`. Bentuk IPA adalah hasil konversi deterministik dari ARPAbet CMUdict, bukan IPA asli dan bukan pelafalan UK.
- Lingevo Word Partners dari Open American National Corpus: izin OANC mengizinkan redistribusi termasuk komersial dengan kredit kepada Lingevo dan OANC. Data diperoleh dari `https://lingevo.com/resources/`; pola POS/dependency otomatis, sehingga kolokasi perlu tinjauan editorial sebelum dipakai sebagai rekomendasi normatif.

Arsip proyek V4.0 menyertakan `sources/README.md`, license notices, dataset snapshot, pipeline, dan audit. Lihat `docs/LEXICAL_ENRICHMENT_AUDIT.json` untuk atribusi, hash file, metode, dan batasan. Sumber kata lama tetap berstatus seperti di data asal; pengayaan ini tidak memverifikasi ulang definisi, terjemahan, atau hak atas contoh yang sudah ada.

## Data lokal dan kompatibilitas

Data pengguna tetap tersimpan di IndexedDB pada perangkat ini. V4.0 menambahkan akun email opsional, dan V4.30 menambahkan Google Sign-In melalui Supabase Auth. Sinkronisasi snapshot terenkripsi saat transit tetap opsional dan berjalan melalui proyek Supabase pilihan pemilik. Browser hanya memakai publishable key dengan RLS dan hak minimum; jangan pernah menempelkan secret/service_role key. Konflik antara perangkat dan cloud memerlukan pilihan eksplisit, sementara salinan lokal diunduh sebelum pemulihan atau penggantian. Konfigurasi tidak disediakan oleh VocabNesia; siapkan proyek Supabase dan jalankan `supabase/schema.sql` sesuai `docs/CLOUD_SYNC.md`. Tanpa langkah tersebut aplikasi tetap berfungsi lokal. V3.5 menaikkan IndexedDB ke schema 3 untuk membangun ulang token pencarian dengan medan leksikal baru. V3.6 memakai schema 4 dan menambahkan Category Manager. Seluruh 3.064 ID seed lama memakai kategori koleksi `IELTS`; kategori tematik sebelumnya tetap tersimpan sebagai metadata lama/tag. Migrasi hanya menyentuh kata seed dengan ID dan lema yang cocok, tidak menambahkan ulang kata yang pernah dihapus, serta mempertahankan progres, favorit, XP, riwayat, sumber, dan pengayaan. Perubahan kategori pribadi yang dapat dibedakan dari kategori seed lama dipertahankan; nilai kategori yang sama persis dengan sumber lama dianggap kategori warisan dan dipindahkan ke IELTS. JSON backup V3.4/V3.5 tetap dapat dipulihkan. Lihat `docs/CATEGORY_MANAGER.md` untuk kebijakan lengkap.

Bulk import menerima CSV, TSV, TXT, JSON, Excel, dan teks tempel dengan preview, validasi, deduplikasi, riwayat, dan undo aman. Category Manager juga dapat mengimpor ke kategori terpilih, mengekspor per kategori ke CSV/JSON/Excel, serta memperbarui kata massal memakai form Excel ber-ID stabil dan preview atomik. Nilai kosong pada form update berarti tidak berubah; __CLEAR__ mengosongkan kolom opsional. Progres belajar dan provenance dilindungi. Ekspor JSON penuh berbeda dari bulk import: pemulihan cadangan mengganti seluruh state setelah konfirmasi. Detail: docs/CATEGORY_DATA_TOOLS.md.

Category Manager mendukung kategori kosong yang tersimpan, tambah/rename, pilihan kategori default untuk kata baru, edit kategori pada form kata, filter, pilihan dan pemindahan massal dari hasil pencarian, serta impor ke kategori yang terdaftar atau kategori baru. Hapus kategori meminta konfirmasi dan memindahkan katanya ke kategori lain atau tanpa kategori.
Pengguna dapat memilih **Mulai dari nol** di Data & pengaturan untuk mengosongkan kata dan kategori aktif. Aplikasi mengunduh cadangan JSON lengkap terlebih dahulu; jadwal review dihapus, sementara XP, aktivitas, target dan riwayat impor dipertahankan. Jika akun cloud aktif, reset ikut disinkronkan setelah diterima. Lihat `docs/FRESH_START.md`.

Daily Challenge menyajikan lima soal pilihan ganda dari kosakata yang tersedia, memprioritaskan kata yang jatuh tempo, menghindari soal tujuh hari terakhir bila pilihan cukup, dan menyimpan tantangan serta jawaban agar sesi dapat dilanjutkan. Penyelesaian memberi bonus 25 XP satu kali per hari. Lihat docs/DAILY_CHALLENGE.md.

Crossword Puzzle membuat satu kisi dari satu kata mendatar dan hingga lima kata menurun yang benar-benar berpotongan. Petunjuk menampilkan arti Indonesia; untuk Science tersedia kelas kata, topik, dan definisi tambahan yang disaring dari bocoran jawaban. Terjemahan dan lema ambigu tidak dipakai berulang. Jawaban memperbarui progres dan SRS biasa. Lihat docs/CROSSWORD_PUZZLE.md.
Semua 3.064 entri seed lama menampilkan label CEFR A1–C2 dan bisa difilter di kamus; 3.000 entri Science memakai estimasi bertanda jelas dan juga bisa difilter. Level yang cocok dengan CEFR-J/Octanove ditandai sebagai rujukan; entri lainnya ditandai sebagai perkiraan dan tidak diklaim sebagai penilaian resmi. ID, arti, kategori, dan progres kosakata tidak berubah. Metode, atribusi, sumber, serta keterbatasan: `docs/CEFR_CLASSIFICATION.md`.
Menu Permainan memfilter kumpulan, kategori, dan CEFR. Seluruh 24.064 kata kini siap masuk ke latihan: 3.064 entri lama, 3.000 Science, dan 18.000 draf terjemahan untuk enam koleksi baru. Status total dan siap latihan tetap dihitung terpisah; draf mesin diberi penanda tinjauan pada kartu kamus. Lihat `docs/GAME_FILTERS.md` dan `docs/OTHER_CATEGORIES_3000_RESEARCH.md`.
Menu Permainan menyediakan pilihan jumlah kata per sesi: 5, 10, 20, lalu kelipatan 10 sampai 2.560. Pilihan terakhir disimpan di browser; jika kumpulan lebih kecil, sesi hanya mengambil kata yang tersedia. Crossword Puzzle tetap memakai ukuran kisi sendiri.
Sebelum memulai permainan, pengguna dapat memilih tanpa batas waktu, stopwatch, atau timer hitung mundur berdurasi 1–60 menit. Timer mengakhiri sesi saat waktunya habis; progres jawaban yang sudah dinilai tetap disimpan. Lihat `docs/GAME_TIMERS.md`.

Dashboard statistik menampilkan kosakata dikuasai/dipelajari, streak, waktu aktif mingguan, akurasi dengan filter 7/30 hari atau semua waktu, level penguasaan berbasis streak, forecast SRS, heatmap enam bulan, target harian, kategori/POS, dan kata sulit untuk latihan cepat. Waktu aktif dan jam akurasi mulai dikumpulkan pada versi ini; riwayat sebelumnya tidak direka ulang. Lihat docs/STATISTICS_DASHBOARD.md.

## Koleksi Science — V4.6

Aplikasi memuat 3.000 istilah kandidat Science baru (`SCI-0001`–`SCI-3000`) dengan arti Indonesia, POS, tag subtopik, definisi Inggris, sumber/provenance, dan level CEFR perkiraan. Kata-kata lama tidak berubah; versi seed 6 menambahkan entri secara aditif, melewati ID/kata yang sudah ada, mempertahankan data lokal dan tidak menghidupkan kembali kata yang dihapus. Semua arti, definisi, dan CEFR Science masih berstatus tinjauan; 3.000 contoh dan usage belum tersedia. Jangan perlakukan bank ini sebagai materi editorial final. Detail, distribusi subtopik, sumber, lisensi, dan batasan di `docs/SCIENCE_3000_RESEARCH.md`; hitungan/migrasi di `docs/SCIENCE_3000_INTEGRATION_AUDIT.json`.

## Koleksi Technology, Engineering, Mathematics, Humanities, Arts, Social Sciences — V4.8

Kamus aktif memuat 3.000 kandidat untuk setiap koleksi: Technology (`TEC-0001`–`TEC-3000`), Engineering (`ENG-0001`–`ENG-3000`), Mathematics (`MAT-0001`–`MAT-3000`), Humanities (`HUM-0001`–`HUM-3000`), Arts (`ART-0001`–`ART-3000`), dan Social Sciences (`SOC-0001`–`SOC-3000`). Seed V8 memasukkannya secara aditif dan mempertahankan kata, kategori pribadi, progres, favorit, XP, aktivitas, serta pengayaan yang sudah ada. Kandidat memiliki definisi Inggris, ID synset Open English WordNet 2025, kelas kata, kategori/topik, kecocokan bidang, serta level CEFR yang ditandai sebagai rujukan atau perkiraan. Draf terjemahan definisi Indonesia tersedia di `data/subject-translation-drafts-v1.js` dan membuat kata dapat dilatih; label “Draf mesin · perlu ditinjau” tetap tampil. Contoh Inggris/Indonesia masih belum tersedia. Penugasan kategori otomatis belum ditinjau ahli; 11.202/18.000 kandidat menggunakan kecocokan konteks definisi yang perlu diprioritaskan untuk review. Lihat `docs/OTHER_CATEGORIES_3000_RESEARCH.md`, `docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json`, dan enam pasang CSV/JSON di `data/category_drafts/`.

## Proyek dan pemeriksaan

- Blueprint: `docs/BLUEPRINT.md`
- Daily Challenge: `docs/DAILY_CHALLENGE.md`
- Crossword Puzzle: `docs/CROSSWORD_PUZZLE.md`
- Jumlah kata per sesi: `docs/SESSION_SIZING.md`
- Timer dan stopwatch permainan: `docs/GAME_TIMERS.md`
- Klasifikasi CEFR: `docs/CEFR_CLASSIFICATION.md`
- Filter kategori dan level untuk permainan: `docs/GAME_FILTERS.md`
- Audit kualitas latihan Science: `docs/SCIENCE_GAMES_QA_2026-12-01.md`
- Dashboard statistik: `docs/STATISTICS_DASHBOARD.md`
- Akun & sinkronisasi cloud: `docs/CLOUD_SYNC.md` dan `supabase/schema.sql`
- Kebijakan kategori dan migrasi: `docs/CATEGORY_MANAGER.md`
- Riset dan audit koleksi Science: `docs/SCIENCE_3000_RESEARCH.md`, `docs/SCIENCE_3000_INTEGRATION_AUDIT.json`, `data/science/`
- Audit data IELTS lama: `docs/LEXICAL_ENRICHMENT_AUDIT.json`
- Pipeline pengayaan: `tools/enrich_v35.py`
- Database master: `data/vocabulary.json`, `data/vocabulary.csv`, `data/vocabnesia.sqlite`
- Panduan lokal: `docs/INDEXEDDB.md`, `docs/BULK_IMPORT.md`, `docs/WEB_WORKERS.md`, `docs/QA.md`

Untuk membuka lokal, jalankan `python3 -m http.server 8000` dari folder proyek. Pengujian smoke memakai Chromium dan IndexedDB simulator; belum menggantikan uji native pada browser/perangkat nyata, kuota, dan penggunaan offline di origin produksi.


## Detail kategori dan level — V4.8

Setiap kandidat di enam kategori memiliki kelas kata, kategori/topik, definisi Inggris, sumber/synset, metode pencocokan kategori, dan label CEFR pada kartu kamus. Distribusi CEFR aktif: A1 296, A2 332, B1 497, B2 423, C1 9.209, dan C2 7.243. Dari label level tersebut, 1.548 cocok kata+kelas kata dengan CEFR-J 1.5, 230 cocok dengan Octanove C1/C2 1.0, dan 16.222 adalah perkiraan kosakata bidang khusus. Label sumber/perkiraan dan catatan tinjauan ditampilkan pada kartu. CEFR yang cocok di daftar umum tetap memerlukan pemeriksaan terhadap sense teknis/akademik.

Draf definisi Indonesia untuk 18.000 entri dipasok oleh asset statis `data/subject-translation-drafts-v1.js`; peta ini tidak ditulis ke IndexedDB/cloud snapshot dan hanya diterapkan pada ID+lema bawaan yang cocok. Perubahan arti pribadi tetap menang, entri yang telah dihapus tidak dipulihkan, dan progres/favorit/XP/riwayat tidak berubah. Contoh dan terjemahan contoh masih kosong; CEFR 16.222 istilah adalah estimasi dan seluruh draf terjemahan memerlukan tinjauan. Lihat `docs/OTHER_CATEGORIES_3000_RESEARCH.md`, `docs/CEFR_CLASSIFICATION.md`, dan `docs/QA.md`.
