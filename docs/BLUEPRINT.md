# VocabNesia — Learn. Play. Remember.
## Blueprint pengembangan | V4.5 | 29 November 2026

### 1. Visi dan posisi produk
Kamus pembelajaran Inggris–Indonesia yang mengubah kata temuan sehari-hari menjadi sesi retrieval practice. Target: pelajar, mahasiswa, profesional dan pengguna umum Indonesia; bahasa Inggris sehari-hari, akademik dan bisnis. Platform independen. Ukur keberhasilan dari kebiasaan belajar, retensi kata 7/30 hari dan kualitas data, bukan klaim kenaikan band.

### 2. Alur pengguna dan lingkup beta
Beranda → cari kata dalam Kamus → tambah/edit kata (arti wajib, definisi, contoh, kolokasi, variasi ejaan opsional) → pilih koleksi harian/pribadi/favorit/jatuh tempo/sulit/semua → latihan → umpan balik → pengulangan. Progres mencatat kata unik harian, akurasi, XP, level, streak dan achievement. Target default 10 kata, dapat diubah 1–200. Mode terang/gelap; responsif. Tidak perlu akun. Cadangan JSON dan ekspor CSV. Audio browser bila didukung.

### 3. Database dan tata kelola
CSV dan Anki identik 2.840 entri. 400 entri starter, 176 overlap, hasil 3.064 kata unik. ID starter dipertahankan untuk kata yang overlap; ID VN-xxxx untuk entri baru. Arti/kelas kata berbeda pada starter disimpan dalam legacy_meaning_id/legacy_pos; arti CSV diutamakan pada database baru. Kategori lama dipertahankan bila ada; lainnya dikelompokkan menurut buku sumber atau sumber belum terverifikasi. 200 entri CSV eksplisit Source unverified; rujukan lama masih perlu dicek. 224 entri hanya starter belum mempunyai definisi dan contoh lengkap. V3.5 menambah pelafalan AS yang ditandai sebagai konversi CMUdict serta relasi OEWN dan kolokasi OANC/Lingevo dengan status/provenance per entri. Pengayaan baru tidak mengesahkan sumber, definisi, contoh, atau terjemahan lama. Lihat `docs/LEXICAL_ENRICHMENT_AUDIT.json` untuk cakupan dan batasan.

Database master: SQLite (vocabulary), JSON, CSV; aplikasi web memakai seed JSON tertanam dan IndexedDB per origin pada V3.2, bukan akses langsung SQLite. Kunci id stabil, word unik; definisi, contoh, kategori, sumber, status verifikasi, alternatif ejaan. User state: words, reviews (attempts, correct, streak, due, last), activity (tanggal, attempts, correct, ids), goal. Ekspor backup menyimpan state. V2 legacy key dibaca bila V3 belum ada; backup lama digabung dengan seed V3 tanpa menimpa data pribadi. Uji migrasi riil sebelum upgrade; ekspor V2 terlebih dahulu. Data dapat hilang bila browser dibersihkan; tidak tersinkron antar perangkat. Jangan mengunggah backup pribadi ke repo publik.

### 4. Gamifikasi dan pedagogi
Enam permainan: flashcard (penilaian sendiri), tebak arti, tebak kata, ketik kata, cocokkan, susun huruf. Kata baru otomatis masuk koleksi hari ini. XP 10 benar dan 2 salah; level = 1 + floor(XP/250). Streak menghitung hari latihan beruntun termasuk kemarin bila hari ini belum latihan. Achievement First Step, 100 XP, 3-day streak, Word Collector (20 kata pribadi), Master 20 (20 kata dengan 3 benar beruntun). Salah jatuh tempo hari ini; benar 1, 3, 7, 14, 30 hari. Tidak ada penalti kehilangan XP, leaderboard, atau skor band palsu. XP adalah indikator aktivitas, bukan penguasaan bahasa; flashcard self-report. Gamifikasi lokal tidak anti-cheat. Achievement dihitung dari kondisi terkini, bukan permanen.

### 5. Arsitektur dan distribusi
Static HTML/CSS/JS tanpa build dependency, manifest web app, service worker cache shell, aset SVG dan ikon PNG 192/512. HTTPS/localhost diperlukan untuk service worker; file HTML bisa dibuka lokal pada browser yang mengizinkan, tetapi instalasi PWA dan offline cache memerlukan hosting. SQLite untuk pengelolaan master/editor, JSON seed untuk runtime. Repository yang disarankan VocabNesia/vocabnesia.github.io, branch main, Pages root. Jangan mengganti repositori lama tanpa backup. Upload folder proyek (bukan ZIP) ke repository, Settings → Pages → Deploy from a branch → main /(root). Verifikasi HTTPS, cache offline dan manifest, smoke test mobile. URL target https://vocabnesia.github.io/ hanya setelah publikasi berhasil. Folder proyek: https://drive.google.com/drive/folders/1KCtbwCq0AVkV_O6O6VyCdl7FFtZo9AsP.

### 6. Roadmap dan acceptance gates
- V3.0 beta: integrasi 3.064 entri, brand, enam mode, progres lokal. Gate: unik, SQLite integrity ok, JS syntax, smoke test seluruh mode, aksesibilitas, backup/reload, PWA offline, migrasi V2 dan audit lisensi.
- V3.1 (2–4 minggu, estimasi): telaah sumber 200+ entri, kamus multi-sense, kategori topik, contoh terjemahan yang direview, batch import CSV dengan preview dan dedupe. Gate: 100% perubahan tercatat dan reviewer menyetujui.
- V3.2 (4–8 minggu): IndexedDB dengan migrasi versioned, algoritme SRS yang tervalidasi, tes recall tertunda, histori permanen achievement, audio UK/US, filter level hanya dari sumber sah. Gate: tidak kehilangan data pada upgrade, tes offline dan perangkat nyata.
- V4 (2–4 bulan): akun opsional, PostgreSQL/Supabase dengan RLS, sinkronisasi konflik, admin editor, kebijakan privasi, consent analytics minimal, penghapusan akun dan ekspor data. Gate: security review dan recovery test; tidak ada data pribadi di Pages.
- V5: deck TOEFL/TOEIC/Business English, pengayaan menuju 5.000–10.000 entri terverifikasi, app store bila produk tervalidasi. Gate: retention dan feedback pengguna, kelayakan merek, hak materi dan biaya operasional.

### 7. KPI dan release checklist
Metrik usulan: persentase sesi selesai, pengguna aktif harian/mingguan, retensi D7/D30, recall benar setelah 7/30 hari, jumlah entri dengan sumber diperiksa, bug kehilangan data (target nol). Baseline belum tersedia. P0: data loss, kesalahan makna, gagal membuka aplikasi; P1: mode latihan dan aksesibilitas; P2: polish. Test sebelum publikasi: pencarian dua bahasa, tambah/edit/hapus/favorit, duplikat, permainan satu kata dan match minimal dua, nilai salah/benar dan due, rollover tanggal lokal, impor backup invalid, quota storage, dark mode, ukuran 390/768/1440, offline setelah load pertama. Publikasi setelah akses organisasi dan pengujian runtime terkonfirmasi.

## V3.1 — Bulk Import System
Platform pembelajaran bahasa Inggris umum. Fitur lokal: CSV/TSV/TXT/JSON/XLSX, paste, mapping, preview, duplikat, validasi, ekspor kandidat master, history/undo aman, template, IPA/sinonim/antonim/CEFR. Detail implementasi dan batasan: `docs/BULK_IMPORT.md`. Admin: dry-run dan apply kandidat master melalui script lokal; revisi seed memperbarui pengguna lama tanpa mereset progres. Integrasi Google Sheets langsung, APKG modern langsung, admin cloud dan validasi editorial lanjutan belum tersedia.

## V3.2 — IndexedDB foundation
Implementasi: empat object store (`words`, `reviews`, `activity`, `meta`), transaksi atomik, revisi antar-tab, migrasi legacy tanpa menghapus backup, rollback, status UI, dan kompatibilitas bulk import. Lihat `docs/INDEXEDDB.md`. Pengujian simulasi selesai; pengujian penyimpanan asli dan kapasitas 50.000 entri masih merupakan release gate. V3.2 lanjutan: query index/cursor, paginasi, worker, kuota/persistensi, SRS adaptif, audit editorial.

## V3.2.1 — Database Storage Manager
Implementasi dashboard kuota/usage origin, persistent storage opsional, statistik record dan koleksi, audit baca-saja, ekspor JSON, benchmark 10.000 dalam database sementara terisolasi. Hasil simulasi: 13.064 entri terverifikasi, cleanup lulus, upload CSV UI lulus, seed identik. Lihat `docs/STORAGE_MANAGER.md` dan `docs/STORAGE_BENCHMARK.json`. Gate selanjutnya: native IndexedDB benchmark pada browser produksi, kemudian V3.3 pencarian berindeks, cursor/pagination dan optimasi startup untuk 25.000+ entri.

## V3.3 — Indexed Search & Database Pagination
Schema 2 dengan indeks kata ternormalisasi, gabungan kategori/kata dan token multiEntry. Mode prefix token AND, substring kompatibel, pagination 12/24/48/96 dan lompat halaman; query key cache dan pembacaan record halaman dari database, cek revisi. Upgrade tidak mengubah value/ID. Benchmark terisolasi 25.000 total (21.936 sintetis; 3 batch), readback dan cleanup lulus simulasi. Lihat `docs/INDEXED_SEARCH.md`, `docs/SEARCH_BENCHMARK.json`. Gate: pengujian native di origin HTTPS, perangkat mobile, kapasitas/latensi realistis, offline, upgrade schema lama dan pemulihan. Startup dan game masih memuat snapshot penuh. V3.4: Web Workers dan optimasi startup/cursor; target 50.000, belum disertifikasi.

## V3.4 — Web Workers & Performance Optimization
Dua dedicated Blob Web Workers (search/data) dengan lazy initialization, snapshot per revisi, fallback lokal dan timeout. IndexedDB tetap schema 2. Pencarian kandidat ID dan substring scan, parser CSV/TSV/TXT/JSON, validasi bulk serta persiapan diff/token pada snapshot ≥10.000 dipindah ke worker; Excel XML, transaksi, startup snapshot dan game tetap main thread. Benchmark 50.000 total (46.936 sintetis, 5 batch) lulus pada Chromium Worker asli + simulator IndexedDB. Data uji dihapus, seed identik. Detail `docs/WEB_WORKERS.md`, `docs/WORKER_BENCHMARK.json`. Gate lanjutan: native storage profiling dan dataset realistis 50k; hasil simulasi tidak menyertifikasi kapasitas produksi.

## V3.5 — Enrichment & Safe Migration
Sumber V3.4 mempertahankan 3.064 ID, urutan, arti Indonesia, contoh, kategori, POS, penggunaan, dan provenance lama. Pipeline `tools/enrich_v35.py` menggabungkan Open English WordNet 2025 (CC BY 4.0), CMUdict (BSD-3-Clause, ARPAbet→IPA hasil konversi), dan Lingevo word partners dari OANC (atribusi Lingevo/OANC). Cocokkan WordNet hanya bila lema/ejaan dan POS menghasilkan satu synset; sinonim berasal dari synset itu, antonim dan keluarga kata hanya dari relasi langsung. Tidak ada sense guessing atau antonim paksa.

## V3.6 — Category Manager
Kategori utama adalah koleksi yang dapat dikelola pengguna, terpisah dari tema lama dan merek aplikasi. Dari 3.064 record seed lama, 3.000 masuk kategori koleksi `IELTS` dan 64 entri tambahan berstatus sumber belum terverifikasi masuk `General Vocabulary`; tidak ada record yang dihapus. Metadata tema lama tetap di `category_legacy` dan `category_tags`. Nama kategori disimpan sebagai registry pada state IndexedDB sehingga kategori kosong bertahan setelah reload. Pengguna dapat menambah dan mengganti nama kategori, memilih default untuk kata baru, mengedit kategori pada form kata, memfilter kamus, dan memindahkan seleksi dari halaman atau seluruh hasil pencarian. Bulk import menerima kategori yang telah terdaftar dan pembuatan kategori bebas saat impor. Penghapusan kategori dikonfirmasi dan memindahkan record ke kategori lain atau tanpa kategori; kata tidak dihapus.

Upgrade schema 3→4 menjaga transaksi IndexedDB dan pemeriksaan revisi yang sama. Migrasi seed hanya berlaku untuk ID dan lema yang cocok di perangkat yang sudah ada; tidak menjalankan sinkronisasi seed yang memulihkan kata terhapus. Record seed yang masih memakai ID kategori sumber lama dipindahkan ke IELTS dan label tematiknya disimpan. Kategori yang telah diubah ke ID berbeda dipertahankan. Jika nilai kategori tersimpan sama persis dengan sumber seed lama, sistem tidak dapat membedakan pengubahan yang disengaja dari kategori warisan; kebijakan migrasi memperlakukannya sebagai kategori warisan. Kata pengguna serta kategori pribadi tanpa konflik dipertahankan. Perubahan kategori dan registry disimpan dalam satu revisi; revisi tab yang usang ditolak. Lihat `docs/CATEGORY_MANAGER.md` dan `docs/QA.md`.

Cakupan dari 3.064: IPA AS terkonversi 2.833; IPA UK 0; satu synset OEWN yang tidak ambigu 936; sinonim 595; antonim langsung 122; derivasi langsung 428; kolokasi OANC/Lingevo 1.456. Baris tanpa hasil menyimpan status kosong/ambiguous/no-match. Kolokasi otomatis dari pola POS/dependency dan belum ditinjau manual. Definisi, contoh, dan terjemahan lama tidak dinilai ulang. Audit penuh, aturan, source hashes, dan record-level coverage ada di `docs/LEXICAL_ENRICHMENT_AUDIT.json`.

Runtime menampilkan relasi, kolokasi, IPA AS dengan label konversi, provenance, lisensi/metode, dan status. Pencarian prefix/substr mencakup medan leksikal. CSV/JSON bulk import/export mempertahankan array dan objek melalui sel JSON; backup JSON penuh tetap kompatibel. IndexedDB schema 3 membuat ulang token pencarian. Pada user state versi 3, migrasi menyalin medan leksikal hanya ke record dengan ID, kata, dan POS yang sama, tidak menimpa field/progres/favorit yang ada. Smoke migration, round-trip, search, dan app checks dirangkum di `docs/QA.md`. Native IndexedDB dan browser produksi tetap perlu dicek di origin target.


## V3.7 — Daily Challenge
Tantangan lokal harian terdiri dari lima soal pilihan ganda bahasa Inggris–Indonesia (atau seluruh kosakata yang tersedia bila jumlahnya kurang dari lima). Pemilihan stabil untuk hari tersebut, memprioritaskan maksimal dua kata jatuh tempo dan menghindari kata dari tantangan tujuh hari terakhir bila pilihan cukup. ID soal, jawaban selesai, skor benar, dan waktu selesai disimpan pada record aktivitas tanggal lokal. Pengguna dapat melanjutkan setelah keluar atau reload; tantangan tidak dapat dimainkan ulang untuk mengulang XP. Jawaban tetap memperbarui progres latihan dan jadwal pengulangan biasa. Tantangan yang selesai mendapat bonus 25 XP satu kali, ditambahkan terpisah pada hitungan XP aktivitas. Data tantangan berada di cadangan lokal yang sama dan ikut tersalin saat sinkronisasi akun V4.0 diaktifkan. Lihat docs/DAILY_CHALLENGE.md.


## V3.8 — Crossword Puzzle
Crossword Puzzle menjadi mode ketujuh di menu Permainan. Generator mengambil kata satu token dari kumpulan yang dipilih, mencari huruf perpotongan yang konsisten, dan membentuk satu kisi berisi satu jawaban mendatar serta tiga sampai lima jawaban menurun. Petunjuk memakai arti Indonesia tanpa membocorkan lema. Pengguna mengisi huruf satu per satu, memeriksa atau melewati kata, dan melihat huruf jawaban sesudah penilaian. Setiap jawaban memakai transaksi/progres review yang sama seperti permainan lain; tidak ada data kata atau progres lain yang direset. Kisi berlangsung selama sesi tab dan tidak disimpan untuk dilanjutkan setelah reload. Batas kelayakan dan QA: `docs/CROSSWORD_PUZZLE.md` dan `docs/QA.md`.


## V3.9 — Learning Statistics Dashboard
Halaman Progres menjadi dashboard lokal dengan empat KPI (kosakata dikuasai, dalam proses, waktu aktif minggu ini dibanding minggu lalu, streak/rekor), ringkasan target dan akurasi, serta detail bertahap. Filter 7 hari/30 hari/semua waktu berlaku ke metrik akurasi dan analisis jam belajar. Distribusi mastery mengikuti streak jawaban benar saat ini (0, 1, 2, 3+), jadwal review menampilkan tujuh hari mendatang, heatmap menampilkan sekitar enam bulan, kelompok kategori/POS dan daftar maksimal sepuluh kata yang paling sering salah menyediakan akses latihan cepat. Activity record memperoleh `studyMs` dan `timeBuckets` tanpa upgrade IndexedDB atau perubahan record kata; timer menghitung waktu halaman terlihat ketika ada interaksi baru-baru ini, membatasi waktu idle, dan menyimpan berkala. Data waktu dan jam jawab hanya mulai terkumpul setelah rilis, tidak ada inferensi historis. Detail dan kebijakan hitung: `docs/STATISTICS_DASHBOARD.md`; pengujian: `docs/QA.md`.

## V4.0 — Optional Accounts & Cloud Sync
VocabNesia tetap local-first, dengan akun email/sandi dan sync snapshot opsional melalui proyek Supabase yang dikonfigurasi pemilik aplikasi. Browser hanya memakai publishable key/anon key; schema SQL menyediakan RLS per `auth.uid()` untuk baca dan fungsi `SECURITY DEFINER` ber-search-path kosong untuk tulis compare-and-swap berdasarkan revisi. Client menyimpan baseline hash lokal per akun, mengunggah perubahan lokal saja, mengambil cloud bila lokal tidak berubah, dan meminta pilihan eksplisit bila dua salinan sama-sama berubah. Pilihan pemulihan/penggantian mengunduh salinan cadangan dahulu. Snapshot memakai format backup V1 yang sama agar semua medan kamus dan progres tetap utuh. Kredensial proyek tidak disertakan dan sinkronisasi belum aktif sampai pemilik membuat proyek, menjalankan `supabase/schema.sql`, mengatur URL email Auth, serta memasukkan URL dan publishable key pada pengaturan. Implementasi dan batasan: `docs/CLOUD_SYNC.md`; sinkronisasi langsung ke proyek nyata memerlukan konfigurasi itu.

## V4.1 — Category-scoped data tools
Category Manager now supports CSV, JSON, and Excel export scoped to the selected category, plus imports that lock the destination to that category while reusing existing preview, duplicate detection, and validation. The populated Excel bulk-update form contains stable IDs and a separate instructions sheet. Blank cells mean no change; __CLEAR__ clears optional values. Updates are previewed and committed as one revision-checked IndexedDB transaction; only editable vocabulary fields can change. IDs, favorites, reviews, activity, XP, streaks, history, source/provenance, and enrichment-status metadata are preserved. See docs/CATEGORY_DATA_TOOLS.md.

## V4.2 — Session word count
Menu Permainan kini menawarkan sesi 5, 10, atau 20 kata, lalu kelipatan 10 dari 30 sampai 2.560. Pilihan disimpan lokal di browser dan divalidasi terhadap daftar opsi yang didukung. Sesi memakai jumlah kata yang benar-benar tersedia bila kumpulan lebih kecil; Crossword Puzzle tetap menggunakan kisi khusus hingga enam kata, dan Daily Challenge tetap lima soal. Perubahan hanya menentukan batas jumlah kata sesi permainan biasa dan tidak mengubah isi kamus atau progres yang tersimpan.

## V4.3 — Timer and stopwatch for game sessions
Menu Permainan lets the user run a session without a time limit, use a stopwatch, or choose a 1–60 minute countdown timer before starting. The selection and timer duration are stored as browser-local preferences. The timer applies to games started from this menu, including Crossword Puzzle, and quick practice started from the statistics dashboard. Home-page game shortcuts first open the menu so settings can be reviewed. Daily Challenge remains five questions and does not use this setting. When time expires, the session ends, unanswered items are left ungraded, and already-recorded answers/progress remain intact. The summary reports elapsed time and scores against the items attempted during a timed session. See `docs/GAME_TIMERS.md`.

## V4.4 — CEFR classification
All 3,064 legacy vocabulary seed records carry an A1–C2 label, an English level name, and a per-record method marker. Source matches use CEFR-J 1.5 and the Octanove C1/C2 profile; unmatched rows receive an indicative estimate from OANC frequency neighbours or lexical-complexity rules. The dictionary displays the label and method type and supports filtering by CEFR level. User records are not classified automatically. `MASTER_VERSION` migration adds labels only to matching seed IDs that have no existing `cefr` field; it does not restore deleted words or alter progress, favorites, history, source, enrichment, or personal CEFR choices. See `docs/CEFR_CLASSIFICATION.md`.

## V4.5 — Game category and CEFR filters
The game setup now combines the selected vocabulary collection with an optional category and CEFR level. Category choices include uncategorized words; level choices show A1–C2 and the current match count. The matching vocabulary total is visible before a game starts. Flashcard, multiple-choice, typing, matching, scramble, and Crossword use the combined selection; each game still applies its own eligibility and minimum-word rules. The category/CEFR preferences are stored locally. Daily Challenge and direct hard-word practice from statistics keep their existing fixed selection rules. See `docs/GAME_FILTERS.md`.



## V4.6 — Koleksi Science 3.000 entri

Menambahkan 3.000 kandidat baru ber-ID `SCI-0001`–`SCI-3000` ke seed versi 6 dengan kategori koleksi `Science`/`Sains`, tag subtopik, arti Indonesia, POS, definisi dan provenance per entri. Pada snapshot rilis itu seed IELTS lama tetap 3.064 ID; pada V4.28.0, 64 entri belum terverifikasi dipindahkan ke General Vocabulary. Migrasi hanya menambah entri Science yang belum ada saat versi seed <6, mempertahankan kata pribadi/ID yang sama, menghindari pemulihan ID yang telah dihapus, dan mendaftarkan kategori Science. Versi seed 6 mencegah kata Science yang dihapus setelah migrasi untuk muncul kembali. Service worker memakai cache v46. Catatan verifikasi dan data hitungan ada di `docs/SCIENCE_3000_INTEGRATION_AUDIT.json`.

Bank Science saat ini merupakan **draf editorial**: semua terjemahan dan CEFR wajib diperiksa; gloss OEWN mempunyai atribusi/ID sumber, tetapi pilihan sense belum diverifikasi oleh editor bidang; 19 definisi berstatus draf editorial; 3.000 contoh dan usage masih kosong. Semua CEFR Science adalah estimasi. Distribusi topik bersumber dari kandidat yang lolos filter otomatis dan belum merata. Kumpulkan review bidang dan bahasa sebelum menyebut materi final atau mengandalkannya untuk distribusi komersial. Atribusi OEWN CC BY 4.0 dipertahankan dalam data dan `THIRD_PARTY_NOTICES.md`.

## V4.6.1 — Audit mutu dan koreksi metadata Science

Target jumlah 3.000 tetap terpenuhi dan ID kata tidak berubah. Pemeriksaan ulang atas 2.981 synset OEWN 2025 menemukan semua ID dan lema; tidak ada lexfile salah, 39 isian lexfile yang sebelumnya kosong dilengkapi, dan 2.979 gloss identik. Definisi `photometer` hanya berbeda kapitalisasi/tanda baca, sementara `abrasion` memakai parafrasa editorial ringan. Delapan tag subtopik yang jelas keliru diperbaiki dan arti `variance` dibetulkan. Untuk pengguna seedVersion 6, migrasi V7 hanya mengubah tag/arti yang masih sama persis dengan nilai seed lama, dan hanya mengisi lexfile yang masih kosong. Perubahan kategori dan arti buatan pengguna, favorit, progres, XP, histori, serta kata Science yang telah dihapus tetap terlindungi.

Daftar 3.000 masih berstatus **draf untuk review**. Audit menemukan sebagian entri memakai sense finansial, sense pseudo-sains, atau padanan Indonesia yang salah; kategori internal juga belum seimbang. Semua 3.000 CEFR tetap berupa estimasi, 2.934 arti masih berasal dari terjemahan otomatis, dan contoh/usage belum tersedia. Lihat `docs/SCIENCE_3000_RESEARCH.md` serta `docs/SCIENCE_3000_INTEGRATION_AUDIT.json` untuk temuan dan hitungan terkini.

## V4.8 — Active subject collections and lexical details

Seed V9 memuat 24.064 record: 3.064 seed lama dalam koleksi IELTS, 3.000 Science, dan masing-masing 3.000 Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences. IELTS tetap hanya label koleksi. Setiap kandidat enam kategori menampilkan kelas kata, kategori/topik, metode pencocokan bidang, definisi Inggris, CEFR beserta status rujukan/perkiraan, atribusi OEWN, dan draf terjemahan definisi Indonesia. Asset terjemahan statis memberi seluruh 18.000 kandidat akses ke permainan, Tantangan Harian, mastery, dan forecast. Draf kategori, level, dan arti tetap perlu tinjauan; contoh Inggris/Indonesia masih belum tersedia.

Migrasi V8 menambahkan record kategori secara aditif. Migrasi V9 hanya mengisi CEFR yang kosong untuk record kandidat dengan ID dan lema yang cocok; level dan kategori yang eksplisit dipilih pengguna tidak ditimpa. Record yang dihapus tidak dipulihkan. Favorit, progres, review, aktivitas, XP, history, dan data akun tetap disimpan. Snapshot default setelah penambahan level berukuran 20.514.668 byte, masih di bawah batas sinkronisasi 20 MiB.

### V4.8 — QA dan batas editorial

Smoke tests memeriksa hitungan tepat 3.000 per koleksi, distribusi CEFR, detail kartu, migrasi V8, level/kategori pengguna, kata terhapus, overlay terjemahan berbasis ID+lema, kelayakan permainan, backup ringkas, dan ukuran snapshot. Pemeriksaan fungsi ini belum menggantikan uji native IndexedDB pada origin produksi atau sinkronisasi Supabase nyata. Sebanyak 16.222 level CEFR adalah estimasi bidang; 1.778 kecocokan kata+POS belum diverifikasi untuk sense khusus. Seluruh 18.000 arti merupakan draf terjemahan definisi OPUS-MT dan perlu review; contoh Inggris/Indonesia belum ditambahkan. Lihat `docs/OTHER_CATEGORIES_3000_RESEARCH.md` dan `docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json` untuk distribusi lengkap.

## V4.8.1 — Visibilitas jumlah klasifikasi di permainan

Menu kategori dan CEFR membedakan jumlah total dan siap latihan. Draf terjemahan statis membuat seluruh 24.064 entri dapat dilatih; enam koleksi baru masing-masing berisi 3.000 kata. Overlay tidak mengubah record IndexedDB, arti pribadi, histori, atau progres. V9 tetap menjadi versi master karena asset tidak menjalankan migrasi seed.


## V4.9.0 — Mulai dari nol

Pengaturan Data menyediakan reset kamus aktif yang mengosongkan semua kosakata dan kategori, termasuk seed dan entri pribadi. Sebelum transaksi IndexedDB, aplikasi mengunduh backup JSON penuh. Satu save revision-checked mengosongkan words, categories, dan reviews sambil mempertahankan XP/aktivitas, target, riwayat impor, dan setelan akun. `seedVersion` tidak diturunkan agar record bawaan tidak muncul kembali setelah reload. Perubahan mengikuti alur sinkronisasi cloud yang sudah ada. Lihat `docs/FRESH_START.md`.

## V4.9.1 — Nama kategori koleksi berbahasa Inggris

Label kategori utama untuk koleksi bawaan kini ditampilkan sebagai Science, Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences. Migrasi kategori V2 hanya mengganti label lama yang masih sama persis dengan label bawaan pada ID kategori yang sesuai; ID, kata, metadata subtopik Bahasa Indonesia, kategori khusus yang berbeda nama, serta progres dan data belajar tidak ditulis ulang. Jika pengguna sebelumnya memberi nama kategori bawaan sama persis seperti label lama, nama itu tidak dapat dibedakan dari label default dan ikut diterjemahkan. Filter permainan, statistik, formulir kata, serta ekspor/impor tetap memakai ID kategori yang sama. Header dan branding aplikasi tetap VocabNesia.

## V4.10.0 — Level pengguna berdasarkan kata dikuasai

Beranda dan Dashboard statistik menampilkan jenjang Beginner (0–49), Elementary (50–199), Intermediate (200–499), Upper-Intermediate (500–999), Advanced (1.000–1.999), dan Proficient (2.000+ kata). Perhitungan memakai hitungan **Dikuasai** yang sama dengan dashboard: kata dengan tiga atau lebih jawaban benar berturut-turut. Tampilan juga menunjukkan progres ke jenjang berikutnya; Proficient menjadi jenjang puncak. Level XP yang sudah ada tetap dibedakan sebagai Level XP.


## V4.11.0 — Pilihan bahasa antarmuka

Pengaturan menyediakan 14 pilihan bahasa antarmuka: Bahasa Indonesia, English, Bahasa Melayu, 简体中文, हिन्दी, Español, العربية, বাংলা, Português, Русский, اردو, 日本語, Français, dan Deutsch. Pilihan disimpan terpisah pada perangkat sehingga tidak mengubah kamus, arti, progres, atau data sinkronisasi. Locale mengatur label inti, format tanggal dan angka; Arab dan Urdu menggunakan arah kanan-ke-kiri. Konten kosakata dan sebagian teks bantuan khusus tetap memakai bahasa sumber. Terjemahan aplikasi disimpan lokal dalam `ui-locales.js` dan ikut cache service worker agar tersedia offline. Rincian cakupan di `docs/INTERFACE_LANGUAGES.md`.

## V4.15.0 — Audit kualitas soal permainan Science

Semua tujuh mode permainan dan Tantangan Harian yang memakai soal pilihan ganda mendapat seleksi pengalih jawaban lebih ketat: entri yang mengulang arti, sinonim, varian ejaan, atau lema yang sama tidak boleh menjadi pilihan salah; kata sasaran Science memakai pengalih dari Science, dengan kelas kata yang sama bila tersedia dan level CEFR pilihan sebagai prioritas. Kandidat di-cache per sesi dan titik awal pengambilan opsi bergeser pada setiap soal. Mode Cocokkan menyaring pasangan arti/lema yang ambigu. Crossword kini membutuhkan lema 5–11 huruf, menghindari jawaban yang bertumpang tindih, dan memberi petunjuk Science berupa kelas kata, subtopik, serta definisi yang tidak mengandung jawaban. Jumlah kata layak Crossword per sesi ditampilkan pada kartu game. Tidak ada kata, arti, CEFR, progres, atau history yang diedit. Detail audit dan keterbatasan editorial: `docs/SCIENCE_GAMES_QA_2026-12-01.md`.

## V4.16.0 — Audit CEFR Technology

Audit mencakup semua 3.000 ID Technology. Distribusi berubah dari A1 44/A2 50/B1 69/B2 67/C1 1.369/C2 1.401 menjadi A1 44/A2 167/B1 229/B2 361/C1 2.184/C2 15; 1.444 level diperbaiki. Sebanyak 260 label punya kecocokan exact lemma+POS, 363 merupakan estimasi frekuensi OANC dengan penyesuaian bidang, 694 estimasi frasa dari komponen, dan 1.683 entri sementara C1 tanpa bukti cukup. Estimasi dibatasi sampai C1; 15 C2 yang bertahan memiliki rujukan Octanove langsung. Migrasi MASTER_VERSION 11→12 melindungi level manual, kategori pengguna, kata terhapus, serta data belajar. Detail per lema dan keterbatasan ada di `docs/TECHNOLOGY_CEFR_AUDIT_2026-12-01.md` dan `data/category_drafts/technology/technology-cefr-review.csv`.


## V4.17.0 — Audit kualitas game dan latihan Technology

Seluruh 3.000 prompt Technology diperiksa terhadap kebocoran jawaban dan penggunaan di delapan mode latihan. Sepuluh terjemahan yang menyebut kata jawabannya sendiri dikecualikan dari target soal berbasis ingatan, pasangan, susun huruf, Crossword, dan Tantangan Harian baru; flashcard tetap tersedia. Sebanyak 36 definisi Inggris yang menyebut lema atau sinonim jawaban disembunyikan dari petunjuk. Pilihan ganda selalu memilih tiga pengalih unik dari Technology, dengan CEFR sasaran yang sama dan prioritas kelas kata/subtopik. Cocokkan Kata menggunakan 2.103 pasangan aman yang unik; Crossword memiliki 983 kandidat unik. Isi kamus, CEFR, progres, XP, dan riwayat tidak diubah. Semua 3.000 terjemahan Technology masih draf mesin dan perlu penyuntingan. Detail: `docs/TECHNOLOGY_GAMES_QA_2026-12-01.md` serta daftar 37 temuan petunjuk: `data/category_drafts/technology/technology-games-review.csv`.

## V4.18.0 — Audit CEFR Engineering

Seluruh 3.000 ID Engineering dicocokkan ulang berdasarkan exact lemma+POS pada CEFR-J 1.5 (331 record) dan Octanove 1.0 sebagai fallback (52), lalu estimasi OANC academic frequency (230), OANC written-frequency fallback (174), atau C1 sementara untuk review (2.213). Distribusi baru A1 78, A2 75, B1 155, B2 375, C1 2.288, C2 29; 1.446 level berubah. Estimasi frekuensi tidak diberi C2; level itu hanya berasal dari rujukan langsung. Konflik enam daftar diperinci; CEFR-J dipilih saat kedua sumber berbeda.

Pembaruan seed hanya mengubah `cefr` dan `cefr_method` pada Engineering. Migrasi MASTER_VERSION 12→13 memperbarui record yang masih memakai salah satu metode otomatis lama dan identitas ID+lema+POS cocok. Kategori pengguna, level manual/kosong, kata yang sudah dihapus, arti, sumber, favorit, progres, XP, aktivitas, dan history dipertahankan. Per baris dan validasi holdout ada di `docs/ENGINEERING_CEFR_AUDIT_2026-12-01.md` dan `data/category_drafts/engineering/engineering-cefr-review.csv`.

## V4.19.0 — Audit game Engineering

Aturan latihan Engineering menolak sepuluh arti yang menyebut jawaban sendiri, menyembunyikan 42 definisi Inggris yang membocorkan lema, menjaga pengecoh di kategori Engineering, dan menyamakan CEFR pengecoh dengan kata sasaran pada sesi semua level. Enam sasaran langka memakai fallback kelas kata, tetapi tetap mendapat tiga opsi unik dari Engineering pada level yang sama. Mode Cocokkan memakai 1.989 pasangan yang tidak ambigu; Crossword memiliki 1.212 kandidat unik. Flashcard tetap dapat memakai semua 3.000 entri. Perubahan ini tidak mengedit isi kamus atau data progres pengguna dan tidak membutuhkan migrasi database. Seluruh hasil per kata dan batas editorial tercatat di `docs/ENGINEERING_GAMES_QA_2026-12-01.md` dan `data/category_drafts/engineering/engineering-games-review.csv`.

## V4.20.0 — Audit CEFR Mathematics

Semua 3.000 record `MAT-0001`–`MAT-3000` dinilai ulang tanpa mengubah ID, kata, kelas kata, definisi, kategori, subtopik, sumber, arti, maupun data latihan. Distribusi terbaru: A1 64, A2 84, B1 188, B2 327, C1 2.322, C2 15; 1.650 level berbeda dari klasifikasi lama. Metode: kecocokan exact lemma+POS CEFR-J 1.5 (340) atau Octanove 1.0 (37), estimasi tetangga frekuensi OANC (378), dan label C1 sementara untuk 2.245 istilah tanpa bukti sumber/frekuensi.

Migrasi `MASTER_VERSION` 13→14 hanya memperbarui label otomatis lama pada record Mathematics dengan ID, kata, dan kelas kata yang tetap cocok; pilihan CEFR manual/kosong, kategori pengguna, kata terhapus, favorit, progres, XP, dan riwayat tetap dipertahankan. Kecocokan kamus umum belum memvalidasi sense matematika, mayoritas record masih C1 sementara, dan label C2 hanya dari sumber langsung. Laporan per kata serta validasi model ada di `docs/MATHEMATICS_CEFR_AUDIT_2026-12-02.md` dan `data/category_drafts/mathematics/mathematics-cefr-review.csv`.

## V4.22.0 — Audit CEFR Humanities

Seluruh 3.000 entri Humanities dikalibrasi ulang: distribusi A1 57, A2 69, B1 166, B2 392, C1 2.292, dan C2 24; sebanyak 1.293 level berubah. Penetapan mengutamakan kecocokan exact lemma+POS CEFR-J 1.5 (287) dan Octanove 1.0 (48), lalu estimasi frekuensi OANC akademik (316) atau tertulis (173). Sebanyak 2.176 entri belum memiliki bukti sumber/frekuensi yang bisa dipakai dan diberi C1 sementara untuk review. Seed `HUM-*` hanya mengubah `cefr`/`cefr_method`; migrasi V14→V15 menjaga kategori pribadi, CEFR manual/kosong, penghapusan, dan progres. Laporan/CSV per kata mencatat metode, konflik sumber, frekuensi, tetangga, subtopik, serta batas validasi. Hasil ini bukan sertifikasi level tiap sense oleh ahli; arti dan subtopik masih menunggu kurasi.

## V4.23.0 — Audit game dan latihan Humanities

Seluruh 3.000 entri Humanities diperiksa pada mode flashcard, pilihan ganda, tebak kata, ketik jawaban, Cocokkan Kata, Susun Huruf, Crossword, dan Tantangan Harian. Lima terjemahan yang membocorkan lema jawaban tidak dipakai untuk soal berbasis ingatan; flashcard tetap tersedia. Dua puluh delapan definisi yang memuat lema/alias disembunyikan dari petunjuk. Pengecoh untuk kategori Humanities selalu berasal dari kategori dan level CEFR sasaran. Delapan sasaran dengan kelompok kelas kata kecil menggunakan fallback POS, tetap pada CEFR yang sama. Kualitas isi terjemahan/kandidat masih perlu review editor; hasil audit mekanika dan data per kata ada di `docs/HUMANITIES_GAMES_QA_2026-12-02.md` dan `data/category_drafts/humanities/humanities-games-review.csv`.

## V4.24.0 — Audit CEFR Arts

Audit ulang klasifikasi semua 3.000 entri `ART-0001`–`ART-3000`. Aturan memilih kecocokan exact lemma+POS CEFR-J 1.5 lebih dulu, Octanove 1.0 sebagai pelengkap, lalu estimasi k-nearest-neighbours dari profil dan frekuensi OANC. Estimasi dibatasi sampai C1; C2 hanya dipakai untuk kecocokan langsung Octanove tanpa konflik CEFR-J. Laporan dan CSV review merekam klasifikasi lama/baru, sumber, konflik, subtopik, bukti frekuensi, dan batasan untuk setiap kata.

Migrasi master V15→V16 hanya memperbarui CEFR dan metode pada record Arts dengan ID, lema, POS, dan metode otomatis lama yang cocok. Kategori pribadi, label CEFR manual/kosong, kata terhapus, arti, data sumber, favorit, progres, XP, aktivitas, dan riwayat dipertahankan. Header dan identitas aplikasi tetap VocabNesia; cache offline diperbarui ke `vocabnesia-v424-1`. Rincian di `docs/ARTS_CEFR_AUDIT_2026-12-02.md`.

## V4.25.0 — Audit game dan latihan Arts

Seluruh 3.000 baris Arts dan terjemahan yang cocok berdasarkan ID+lema diperiksa untuk Flashcard, pilihan ganda, tebak kata, ketik jawaban, Cocokkan Kata, Susun Huruf, Crossword, dan Tantangan Harian. Sebanyak 31 prompt yang menyebut jawabannya sendiri dikeluarkan dari latihan berbasis ingatan; semua 3.000 flashcard tetap tersedia. Lima puluh delapan definisi yang memuat jawaban disembunyikan dari petunjuk. Semua 2.969 target aman memperoleh tiga pengecoh unik yang tetap dalam kategori Arts dan level CEFR sasaran; enam target langka memakai fallback kelas kata pada level yang sama. Kartu latihan kini memuat tag topik, kelas kata, dan definisi aman. Tidak ada record kamus, CEFR, atau progres pengguna yang diubah; `MASTER_VERSION=16`. Rincian per kata dan batas audit ada di `docs/ARTS_GAMES_QA_2026-12-02.md` serta `data/category_drafts/arts/arts-games-review.csv`.


## V4.26.0 — Pembaruan CEFR Social Sciences (2 Desember 2026)

- Penilaian ulang CEFR untuk 3.000 kata Social Sciences memakai daftar resmi CEFR-J v1.6, Octanove 1.0, serta estimasi OANC yang ditandai sebagai perkiraan. Lihat laporan per lema untuk bukti dan batasan.
- Migrasi V16→V17 hanya menyelaraskan level otomatis lama pada record SOC yang ID, lemma, dan POS-nya cocok; tidak mengubah kategori pribadi, data belajar, atau memulihkan kata terhapus.
- Aplikasi menampilkan versi V4.26.0. Sumber, atribusi, dan checksum tercatat di THIRD_PARTY_NOTICES.md dan sources/README.md.

## V4.27.0 — Audit game Social Sciences (2 Desember 2026)

- Seluruh 3.000 target Social Sciences diperiksa untuk arti bocor, arti duplikat, distraktor, Crossword, Tantangan Harian, dan hint. Kategori Social Sciences kini memakai pembatas kategori serta CEFR yang sama dengan level jawaban pada sesi semua-level.
- Petunjuk kartu menampilkan subtopik, kelas kata, dan definisi Inggris yang aman. Definisi yang menyebut lema jawabannya disembunyikan. Cocokkan Kata/Crossword hanya memakai jawaban unik; arti yang membocorkan lema tidak dipakai dalam soal recall.
- Empat kelompok terjemahan yang keliru atau membocorkan jawaban diperbaiki pada sidecar dengan ID dan lema tetap. Seed, CEFR, IndexedDB, progres, XP, favorit, dan history tidak berubah; `MASTER_VERSION=17`.
- Aplikasi dan cache offline dinaikkan ke V4.27.0 / `vocabnesia-v427-1`. Rincian per ID dan batas penerjemahan tercatat di `docs/SOCIAL_SCIENCES_GAMES_QA_2026-12-02.md` dan `data/category_drafts/social_sciences/social_sciences-games-review.csv`.


## V4.28.0 — Kategori IELTS tepat 3.000 kata (2 Desember 2026)

- Kamus mempertahankan seluruh 3.064 record lama: 3.000 record berada di IELTS dan 64 record tambahan yang sumbernya belum terverifikasi dipindahkan ke `General Vocabulary`. Daftar ID lengkap tersedia di `data/category_drafts/ielts_3000_reclassification_2026-12-02.csv`.
- 64 record dipilih dari ekor seed IELTS yang berstatus `unverified`; kata, arti, ID, CEFR, source, enrichment, favorite, dan tema lama tidak dihapus. `category_legacy`/`category_tags` tetap ada.
- Migrasi kategori V2→V3 hanya memindahkan ID+lema yang cocok dan belum memiliki penanda pilihan kategori pengguna. Pilihan kategori manual tetap menang; kata yang pernah dihapus tidak dipulihkan. Dengan begitu instalasi baru dan akun tanpa perubahan kategori menampilkan tepat 3.000 IELTS. Akun dengan kata IELTS tambahan atau pemindahan manual dapat menampilkan jumlah berbeda.
- `MASTER_VERSION=17` tetap; `categoryVersion=3`. Versi UI/cache offline menjadi V4.28.0 / `vocabnesia-v428-1`; header umum tetap VocabNesia.


## V4.29.0 — Audit game dan latihan IELTS (2 Desember 2026)

- IELTS kini memakai perlindungan kebocoran jawaban pada semua mode recall. Dari 3.000 entri, 58 arti yang mengulang lema/alias target tidak dijadikan soal recall; semua entri tetap tersedia sebagai flashcard.
- Semua 2.942 target recall aman mempunyai tiga distraktor yang tetap pada kategori IELTS dan level CEFR target. Mode semua-level kini memilih distraktor IELTS pada CEFR yang sama.
- Hint IELTS memakai topik tematik/kelas kata, menghindari label buku dan status sumber sebagai topik, serta menyembunyikan definisi Inggris yang menyebut jawaban. Cocokkan Kata memakai 2.327 jawaban unik; Crossword memiliki 1.895 kandidat unik dan kisi uji dengan empat entri berpotongan.
- Seed, arti, CEFR, ID, favorit, progres, XP, dan riwayat tidak diubah. `MASTER_VERSION=17` tetap; header dan identitas aplikasi tetap VocabNesia. UI/cache offline menjadi V4.29.0 / `vocabnesia-v429-1`.
- Laporan audit dan review per-ID ada di `docs/IELTS_GAMES_QA_2026-12-02.md` dan `data/category_drafts/ielts/ielts-games-review.csv`. Status editorial sumber tetap seperti sebelumnya.
