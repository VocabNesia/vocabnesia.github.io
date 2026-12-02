# Quality assurance — V4.0
- Data: CSV vs Anki exact match all fields, 2,840 rows each; 3,064 unique combined; no blank required source fields; SQLite integrity_check ok.
- JavaScript: node --check passed.
- Browser: Chromium rendered desktop (1440px) and mobile (390px); no horizontal overflow at 390px. Smoke test passed: search enhance, display definition, add unique personal word, use it in flashcard, XP +10, streak 1, serialization of saved state, MC/reverse/typing/scramble/match each exercised with correct answer. No JS runtime errors observed in smoke test.
- Limitation: browser policy blocks file and localhost navigation in test environment. Tests used HTML rendered via set_content with an in-memory localStorage substitute, not actual persistent browser storage. No claim of verified reload, real device, accessibility conformance, TTS, service worker offline/install, production Pages or all edge cases. Test these on target origin. Screenshots are actual rendered HTML in test harness; data for test word not included in distribution.
- Editorial: no independent linguistic or source authenticity review; 200 entries explicitly unverified, other references supplied by user; 224 starter-only words have no full definitions/examples. Audit content rights and brand trademark before public/commercial release.


## V3.1
Uji Chromium menggunakan simulasi localStorage: impor CSV dengan kutipan, duplikasi dan invalid, TSV, JSON, Anki TXT, template XLSX, preview, undo melindungi XP/kata dilatih, rollback kuota, metadata, backup valid, layout mobile; enam game lama lulus uji dasar. Alat admin diuji memakai APKG SQLite sintetis dan master apply pada salinan temporer. Penyimpanan fisik/PWA/cross-browser belum diuji.

## V3.2
Node syntax check; Chromium dengan simulator transaksi IndexedDB (bukan API asli): inisialisasi baru, migrasi legacy dengan kata pribadi, favorit, XP dan histori, bulk import, undo aman, kegagalan kuota atomik dan retry, pemulihan snapshot dalam halaman baru, konflik revisi, status penyimpanan. Tidak ada penulisan data uji ke produksi. Browser environment menolak navigasi file://, localhost, dan origin uji; API IndexedDB pada about:blank ditolak. Pengujian asli di target origin, lintas browser, offline, dan benchmark 50.000 entri masih diperlukan.
Uji regresi tambahan: pencarian, tambah kata, enam permainan dengan jawaban benar dan transaksi asinkron berhasil pada simulator. Seed aplikasi identik dengan V3.1 (3.064 entri).

## V3.2.1
Storage Manager: audit sehat dan korupsi sintetis (duplikasi/review yatim), estimasi kuota simulasi, benchmark 10.000 (13.064 total, readback identik, database uji dihapus), impor CSV via UI 10.000, zero pageerror, regresi migrasi/rollback/konflik dan enam game lulus. Hasil pengukuran dalam `STORAGE_BENCHMARK.json`; bukan performa native. Seed identik; tidak ada data sintetis dalam distribusi.

## V3.3
Lulus simulasi Chromium: prefix/substring, ukuran halaman dan navigasi awal/akhir/jump, filter kategori/favorit, edit/hapus refresh indeks, upgrade schema 1→2, state identik, benchmark terisolasi 25.000 total melalui tiga batch CSV sintetis (readback/cleanup/indeks terverifikasi), regresi migrasi/undo/rollback/revisi serta 6 game. Node syntax check lulus. Navigasi ke origin uji tetap diblokir, sehingga hasil bukan native; `docs/SEARCH_BENCHMARK.json` menyimpan angka simulasi. Tidak mengubah seed 3.064 entri.

## V3.4
Node syntax check lulus. Chromium dedicated Blob Worker asli dengan simulator IndexedDB: parser/validator ekuivalen dan error validasi, prefix/substring dan revisi indeks, fallback saat Worker tidak tersedia, benchmark 50.000 (18 job worker, 0 fallback selama benchmark, 46.936 data sintetis lima batch, readback, audit, halaman pertama/terakhir dan cleanup), regresi benchmark 25.000, Storage Manager dan impor UI 10.000, migrasi legacy, quota rollback, revisi tab, undo dan enam game. `docs/WORKER_BENCHMARK.json`. Native IndexedDB, kuota fisik, latency/long-task profiling komparatif dan PWA belum diuji; simulasi bukan sertifikasi kapasitas produksi. Seed tidak berubah.

## V3.5 — Lexical enrichment and migration
- Re-ran `tools/enrich_v35.py`: 3,064 entries; stable IDs/order, Indonesian meanings, legacy sources, categories/POS/usages/examples unchanged. JSON audit records all invariant checks as true; SQLite integrity check is `ok`.
- Cross-checked 3,064 JSON records, 3,064 CSV rows, and 3,064 SQLite rows; all new columns exist in SQLite. OEWN/CMUdict/OANC source hashes match the audit manifest.
- `node --check` passed for the runtime script. `node tests/v35_data_smoke.js` passed migration from a simulated V3.4 state, preservation of a personal record, lexical search fields, old/new backup validation, and structured CSV round-trip.
- Admin master-import smoke on a temporary copy retained structured IPA, WordNet, collocation, provenance, and status fields; it advanced the seed version without touching the release source.
- The existing Chromium/Playwright UI smoke scripts were updated for schema 3 but could not run in this environment: Python Playwright is not installed, and the desktop browser session reported the Mac locked. This is an environment limitation, not a passing browser test. Native IndexedDB, production-origin migration, offline PWA, and mobile layout still require verification.

## V3.6 — Category Manager
- `node --check` passed for the extracted runtime script. `node tests/category_manager_smoke.js` and `node tests/v35_data_smoke.js` passed. Coverage includes exact seed count/category, schema 3 migration and reload, no restoration of a removed word, category overrides, favorites/review/activity preservation, empty categories, manager controls, search/pagination, bulk category import, and existing V3.5 backup/CSV behavior.
- JSON, CSV, and SQLite each contain exactly 3,064 seed records assigned primary category `ielts` and retaining their previous thematic category metadata; SQLite integrity check is `ok`.
- Chromium UI on a temporary localhost origin verified initial 3,064 IELTS count, add/rename and reload of an empty category, selecting it as the new-word default, moving the `abandon` search result, then deleting the test category with IELTS as destination. Final screen returned to 3,064 IELTS words and the default personal category. The app header remains VocabNesia / English Vocabulary.
- Limitation: this was a localhost browser check, not an existing user's production-origin database. Cross-browser/mobile, native production-origin upgrade, offline PWA, storage quota failure, and accessibility conformance remain unverified. Migration intentionally treats a category value identical to that seed's original category as inherited; it preserves detectable user overrides with a different category ID. See `docs/CATEGORY_MANAGER.md`.

## V3.7 — Daily Challenge
- node --check passed for the current inline runtime. node tests/daily_challenge_smoke.js passed due-word priority, stable daily selection, seven-day repeat avoidance, saved challenge progress, resume from saved answers, review/activity scoring, the one-time 25 XP bonus, and replay protection.
- Regression checks node tests/category_manager_smoke.js and node tests/v35_data_smoke.js passed.
- Limitation: challenge persistence/resume was exercised through the saved activity record in the smoke harness, not by reloading a live browser database. Browser UI, production-origin IndexedDB, mobile, offline, and cross-browser behavior remain unverified.

## V3.8 — Crossword Puzzle
- `node --check` lulus untuk runtime inline setelah fitur crossword ditambahkan.
- Smoke check `node tests/crossword_smoke.js` mencakup generator kisi fixture/data bawaan, huruf perpotongan, kata unik, submit/penilaian melalui record latihan normal, pengungkapan kata terjawab, dan kotak input.
- Regresi daily challenge, Category Manager, serta V3.5 tetap dijalankan pada rilis ini.
- Batas: smoke test adalah simulasi fungsi, bukan verifikasi UI/native IndexedDB. Kisi crossword tidak dipertahankan setelah reload; catatannya per kata tetap tersimpan. Perangkat seluler, keyboard assistive technology, browser lain, dan origin produksi belum diuji.
- Local browser UI preview was attempted; this environment denied binding the local HTTP server socket, so no browser UI result is claimed.


## V3.9 — Learning Statistics Dashboard
- `node --check` lulus untuk runtime inline; `node tests/analytics_dashboard_smoke.js` memeriksa agregasi range 7/30/semua, pembanding akurasi, tahapan mastery, streak kini/terpanjang, forecast review, kategori/POS, ranking kata sulit, dan bucket jam lokal.
- Regresi `node tests/crossword_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/category_manager_smoke.js`, dan `node tests/v35_data_smoke.js` dijalankan lagi.
- Batas: waktu aktif berbasis halaman foreground dan aktivitas pengguna, bukan pencatatan presisi stopwatch; data study time dan jam jawab mulai setelah rilis dan disimpan lokal. UI browser pada lingkungan ini tidak dapat diverifikasi bila localhost socket bind masih diblokir. Heatmap dan tren seluruh waktu bergantung pada riwayat aktivitas lokal yang tersedia.

## V4.0 — Account & Cloud Sync
- Implementasi mencakup form akun email/sandi, konfirmasi email, reset dan update sandi, sign-out lokal-aman, konfigurasi URL/publishable key per browser, sinkronisasi otomatis setelah penyimpanan lokal, pemeriksaan hash/revisi, pilihan konflik, dan unduhan backup sebelum replace.
- `supabase/schema.sql` menetapkan tabel per pengguna, RLS baca sendiri, izin minimum, batas snapshot, dan compare-and-swap atomik. Service worker menyimpan client cloud lokal, sementara SDK Supabase hanya dimuat ketika konfigurasi cloud dipakai.
- Uji terhadap proyek Supabase nyata belum dilakukan: tidak ada URL proyek, key publishable, database, atau setelan Auth proyek yang terhubung pada workspace. Jadi pendaftaran, email, RLS, RPC, sinkronisasi perangkat ganda, pengiriman email, dan performa untuk snapshot maksimum belum diklaim terverifikasi. Pemilik proyek perlu menjalankan langkah `docs/CLOUD_SYNC.md` untuk mengaktifkannya.
- Batas: sinkronisasi memakai satu snapshot penuh per pengguna (maksimum 20 MB), bukan merge per kata; konflik simultan perlu dipilih pengguna. Snapshot cloud dihapus saat akun Auth dihapus. VocabNesia belum menyediakan tombol hapus akun sendiri; pengelolaan dilakukan lewat Supabase dashboard.


## V4.6 — Science seed 3.000
- `python3 tools/integrate_science_v6.py` lulus pemeriksaan build: 3.064 seed lama + 3.000 Science = 6.064; ID dan lema Science unik; tidak ada benturan dengan seed lama; semua arti/definisi terisi; seluruh CEFR tercatat sebagai estimasi; topik/arti/definisi/contoh/usage dihitung di audit.
- UI memberi penanda “Arti perlu ditinjau” untuk terjemahan draft. Kartu menampilkan koleksi, tag topik, CEFR berstatus perkiraan, dan sumber. Seed IELTS lama tidak diedit; header/branding umum tetap VocabNesia.
- Uji migrasi khusus memeriksa instalasi baru serta user seedVersion 5: Science ditambahkan satu kali, kategori tetap Science, kategori IELTS legacy tetap, kata lama yang sudah dihapus tidak dipulihkan, kata pribadi/review/favorit/aktivitas dipertahankan, dan penghapusan Science setelah seedVersion 6 tidak memunculkan kata kembali.
- Batasan pada build awal V4.6: pemeriksaan data tidak menggantikan tinjauan leksikografer/ahli sains. Setelah pembaruan V4.6.1, hitungan final adalah 2.934 draf terjemahan otomatis, 58 padanan pilot, dan 8 istilah/koreksi editorial; semua 3.000 arti dan CEFR tetap perlu ditinjau. Sebanyak 19 definisi merupakan draf editorial dan belum ada contoh kalimat/usage. UI browser Playwright dan native IndexedDB/origin produksi tidak diuji pada tahap ini karena paket Playwright tidak tersedia di lingkungan kerja.

## V4.6.1 — Audit sumber dan koreksi aman
- Pemeriksaan ulang terhadap snapshot resmi Open English WordNet 2025: 2.981/2.981 ID synset dan lema cocok; tidak ada mismatch lexfile. Tiga puluh sembilan nilai lexfile yang sebelumnya kosong diisi dari sumber resmi; 2.979 gloss sama persis, definisi `photometer` hanya berbeda kapitalisasi/tanda baca, dan `abrasion` memakai parafrasa editorial ringan.
- Delapan tag subtopik yang jelas keliru dan padanan `variance` diperbaiki tanpa mengganti ID/lema. CSV/JSON/XLSX dan seed aplikasi dibangun ulang; jumlah tetap 3.000 Science + 3.064 seed lama = 6.064, tanpa duplikasi.
- `node --check` pada runtime, `node tests/science_seed_smoke.js`, `node tests/category_manager_smoke.js`, `node tests/v35_data_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/crossword_smoke.js`, dan `node tests/analytics_dashboard_smoke.js` lulus setelah pembaruan migrasi.
- Smoke test migrasi V7 mencakup pengguna seedVersion 6: tag dan arti diperbarui hanya bila nilainya masih sama persis dengan seed lama, lexfile hanya diisi jika kosong; perubahan tag pengguna, favorit, review, aktivitas, XP, dan penghapusan kata tetap bertahan. Pengguna V4.5 tetap menerima 3.000 entri awal sekali saja.
- Batas: pemeriksaan synset bukan penilaian apakah setiap sense layak sebagai kosakata Science. Audit editorial menemukan contoh definisi finansial/pseudo-sains, satu sense adjektiva yang salah untuk `asteroid`, dan satu terjemahan `microscopical` yang perlu koreksi. 2.934 arti masih draf terjemahan mesin, seluruh CEFR perkiraan, belum ada contoh/usage, tag subtopik timpang, dan UI browser serta IndexedDB production-origin belum diuji pada patch ini.

## V4.7 — Subject collections activated
- Build memasukkan 24.064 seed unik: 3.064 IELTS lama, 3.000 Science, dan enam kategori baru masing-masing 3.000 (Technology, Engineering, Mathematics, Humanities, Arts, Social Sciences). Kandidat subject baru diberi label status dan atribusi OEWN; 18.000 arti Indonesia dan contoh kosong, sehingga tidak dipakai untuk latihan sampai arti diisi.
- `node --check` lulus untuk runtime inline. `node tests/subject_categories_v9_smoke.js` memeriksa hitungan/ID/lema, migrasi aditif V7, proteksi kata yang dihapus, konflik lema yang sudah dimiliki pengguna, kategori kustom, favorit, progres, activity/XP, pendaftaran koleksi, filter permainan/tantangan/statistik, validasi backup, dan ukuran snapshot instalasi baru 19.555.972 byte terhadap batas 20 MiB.
- `node tests/science_seed_smoke.js`, `node tests/category_manager_smoke.js`, `node tests/v35_data_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/crossword_smoke.js`, dan `node tests/analytics_dashboard_smoke.js` dijalankan sebagai regresi setelah disesuaikan untuk seed V8.
- Batas: kandidat otomatis belum ditinjau editor bidang/bahasa; 11.202/18.000 berasal dari pencocokan konteks definisi. Pengujian fungsi bukan migrasi native IndexedDB pada database produksi; belum ada uji Supabase nyata, Pages deploy, atau lintas perangkat yang diklaim pada tahap QA lokal.


## V4.8 — Kategori dan level kata
- Seed V9 memuat 18.000 kandidat, tepat 3.000 pada masing-masing Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences; semua entri memiliki CEFR A1–C2, metode CEFR, kelas kata, kategori/topik, definisi Inggris, dan sumber/synset.
- Distribusi total level: A1 296, A2 332, B1 497, B2 423, C1 9.209, C2 7.243. Metode: CEFR-J 1.5 cocok kata+POS 1.548; Octanove C1/C2 1.0 cocok kata+POS 230; perkiraan istilah bidang 16.222.
- UI menampilkan level sebagai rujukan/perkiraan dengan tooltip yang menjelaskan status tinjau; metode pengelompokan kategori otomatis juga ditampilkan. Entri tanpa arti Indonesia masih tidak dapat dipakai untuk latihan.
- Migrasi V8→V9 hanya melengkapi CEFR kosong pada ID+lema kandidat yang sudah ada. Tidak mengubah CEFR/kategori yang dipilih pengguna, favorit/progres/XP/histori, dan tidak memulihkan kata yang dihapus.
- Tes smoke memeriksa distribusi/properti, migrasi V8, konflik CEFR/kategori pribadi, kata terhapus, filter permainan, kategori, dan ukuran backup 20.514.668 byte (batas 20 MiB; margin 456.852 byte). Native IndexedDB pada origin produksi dan sinkronisasi Supabase tetap di luar uji lokal.
- Batas editorial: 16.222/18.000 level adalah estimasi; 1.778 kecocokan daftar umum belum ditinjau terhadap sense bidang; arti Indonesia, contoh Inggris dan terjemahannya masih kosong untuk seluruh 18.000 entri.

## V4.8.1 — Jumlah kategori dan CEFR pada menu permainan
- Pilihan kategori membedakan jumlah total kata dalam kamus dengan jumlah siap latihan; kategori kosong tetap tampil. Hasil yang diharapkan: semua kategori 24.064 total/6.064 siap; IELTS 3.064/3.064; Sains 3.000/3.000; masing-masing Teknologi, Rekayasa, Matematika, Humaniora, Seni, dan Ilmu Sosial 3.000/0.
- Pilihan CEFR menampilkan total dan siap latihan untuk setiap level dan mengikuti kategori yang sedang dipilih. Total lintas level berjumlah 24.064; siap latihan lintas level berjumlah 6.064.
- Bantuan menu menyatakan bahwa 18.000 kandidat tanpa arti Indonesia belum bisa dimainkan. Kelayakan latihan, Daily Challenge, dan mastery tetap hanya mencakup kata dengan arti.
- `node --check tests/subject_categories_v9_smoke.js`, `node tests/subject_categories_v9_smoke.js`, dan `git diff --check` lulus; tes memeriksa hitungan label kategori/CEFR serta filter Teknologi.
- Data dan klasifikasi tidak diubah oleh pembaruan tampilan ini. Status editorial kandidat masih mengikuti batas V4.8: kategori otomatis belum ditinjau ahli dan 18.000 arti Indonesia/contoh belum tersedia.


## V4.9.0 — Reset kamus aktif
- Kontrol **Mulai dari nol** menjelaskan lingkup pengosongan dan efek cloud; konfirmasi mencakup jumlah kata/kategori serta menyebut backup sebelum reset.
- Backup JSON penuh diunduh sebelum satu transaksi penyimpanan mengosongkan kata, kategori, dan review; aktivitas/XP, target, riwayat impor, serta konfigurasi akun tetap. `seedVersion` tetap pada versi saat ini agar kamus bawaan tidak ditambahkan ulang.
- Simpan memakai revision check dan transaksi IndexedDB yang sama. Jika konflik atau transaksi gagal, mekanisme save mengembalikan state terakhir yang sudah tersimpan.
- Reset dibatalkan bila file backup akan melebihi batas impor 20 MiB, agar tindakan tidak meninggalkan cadangan yang tidak dapat dipulihkan. Pemeriksaan otomatis/browser untuk fitur V4.9.0 belum dijalankan pada perubahan ini.

## V4.9.1 — Nama kategori koleksi berbahasa Inggris
- Migrasi IndexedDB kategori V1→V2 mengubah hanya label bawaan yang cocok persis pada tujuh ID koleksi subject. Uji migrasi memeriksa nama English, kategori khusus bernama sama dengan label lama, metadata Indonesia di record kata, dan kategori IELTS.
- Menu permainan tetap menampilkan 3.000 kata per koleksi subject; 18.000 kandidat subject masih belum siap latihan karena arti Indonesia kosong. Jumlah seed, arti, CEFR, progres, favorit, XP, riwayat, dan ID kategori tidak berubah.
- Node syntax check dan smoke test subject/category migration dijalankan setelah patch. Native IndexedDB pada database pengguna yang ada dan origin produksi tidak diuji langsung; kebijakan label bentrok dijelaskan di `docs/CATEGORY_MANAGER.md`.

## V4.10.0 — Level pengguna
- `node --check` lulus untuk runtime inline. `node tests/analytics_dashboard_smoke.js` memeriksa batas 0/49/50/199/200/499/500/999/1.000/1.999/2.000, progres ke level berikutnya, Level Proficient, serta tampilan level pada Beranda dan Dashboard statistik.
- Level memakai hitungan kata Dikuasai yang sama di kedua layar: streak benar saat ini sedikitnya tiga. Level XP lama tetap terpisah dan diberi label jelas.
- Pemeriksaan ini menjalankan logika UI pada harness Node, bukan browser visual atau IndexedDB origin produksi; belum ada hasil uji lintas perangkat untuk layout baru.


## V4.11.0 — Bahasa antarmuka
- `node --check ui-locales.js` lulus setelah penambahan pilihan 14 locale dan tabel terjemahan offline.
- Selector bahasa berada di Data & pengaturan; pilihan disimpan pada localStorage dengan kunci tersendiri dan tidak mengubah record kamus maupun data belajar. Locale halaman diperbarui, termasuk RTL untuk Arab dan Urdu; service worker menyertakan berkas locale.
- Belum dilakukan uji browser visual, uji IndexedDB produksi, atau peninjauan penutur asli. Terjemahan berfokus pada navigasi dan alur inti; sejumlah teks khusus, konten kamus, dan teks dinamis masih memakai bahasa sumber. Uji otomatis fitur tidak dijalankan.


## V4.12.0 — Terjemahan draf dan latihan untuk enam koleksi subject

- Asset `data/subject-translation-drafts-v1.js` memetakan tepat 18.000 ID+lema: 3.000 per Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences. Semua 18.000 keluaran tidak kosong, seluruh `meaning_id` dibatasi maksimal 300 karakter, dan tidak ada terjemahan yang sama persis dengan definisi Inggris.
- Terjemahan dibuat lokal dengan Argos Translate 1.11.0 / paket OPUS-MT English–Indonesian v1.0. Ini adalah draf terjemahan definisi, bukan terjemahan lema yang disetujui editor; hasil berlabel perlu ditinjau. Contoh Inggris/Indonesia belum dibuat; CEFR sudah ada tetapi 16.222 level tetap estimasi.
- Overlay hanya berlaku saat ID dan lema di data runtime cocok dengan seed. Ia tidak menaikkan `MASTER_VERSION`, menulis arti ke IndexedDB/cloud snapshot, menimpa arti pengguna, mengubah kategori/CEFR, atau memulihkan kata yang dihapus. Backup diserialisasi setelah arti statis dikeluarkan.
- Service worker menyimpan asset agar tersedia setelah cache rilis baru aktif. Node smoke test dan syntax check memverifikasi jumlah/ID/lema, hitungan siap latihan 24.064 total dan 3.000 tiap koleksi, filter CEFR, Daily Challenge, mastery, konflik arti pengguna, proteksi hapus, backup 20.514.680 byte (<20 MiB; margin 456.840 byte), serta tidak adanya penambahan ukuran snapshot oleh sidecar.
- Belum diuji pada IndexedDB production-origin atau project Supabase nyata. Seluruh 18.000 draf, pemetaan subjek otomatis (11.202/18.000 context-match), dan estimasi CEFR tetap membutuhkan penyuntingan bidang/bahasa.

## V4.14.0 — Audit ulang CEFR Science

- Audit mencakup tepat 3.000 ID SCI. Level berasal dari kecocokan exact lemma+POS (101), estimasi frekuensi akademik OANC (122), atau estimasi sementara C1 untuk istilah khusus yang belum punya rujukan (2.777). Tidak ada C2 yang ditetapkan berdasarkan panjang ejaan. Hanya field CEFR dan catatan sumber status yang selaras dengan metode CEFR yang diubah.
- Distribusi baru: A1 4, A2 18, B1 57, B2 95, C1 2.815, C2 11. Model frekuensi holdout: akurasi tepat 33,71%, MAE 0,887 band, 80,19% dalam satu band; estimasi belum merupakan klasifikasi resmi atau validasi sense.
- Migrasi `MASTER_VERSION` 9/10→11 memperbarui hanya record SCI yang masih memakai metode otomatis lama; level manual, data belajar, dan penghapusan kata dipertahankan. Cache service worker dinaikkan ke `vocabnesia-v412-3`.
- Pemeriksaan seed/migrasi dijalankan melalui `tests/science_seed_smoke.js`; cakupan dan keterbatasan sumber dicatat pada `docs/SCIENCE_CEFR_AUDIT.json` dan `docs/CEFR_CLASSIFICATION.md`.

## V4.15.0 — Audit kualitas game dan latihan Science
- `node tests/science_games_quality_smoke.js` lulus pada tepat 3.000 entri Science: masing-masing target memperoleh tiga distraktor unik dan sekelas kata untuk pilihan ganda dan tebak kata; tidak ditemukan alias arti/jawaban yang bertabrakan. Semua distractor target Science tetap berada dalam koleksi Science.
- Uji menghitung 2.749 entri unik untuk Cocokkan/teka-teki silang setelah arti, sinonim, dan varian ejaan yang tumpang tindih dibuang; 511 dari 3.000 istilah sesuai format kata silang 5–11 huruf. Generator menghasilkan kisi lima jawaban yang saling berpotongan. 35 definisi yang memuat lema atau sinonim jawaban sengaja tidak ditampilkan sebagai petunjuk.
- Pemeriksaan ini tidak menyunting seed, CEFR, arti, progres, favorit, XP, atau riwayat. Node syntax check, regresi game dan `git diff --check` juga dijalankan sebelum publikasi.
- Batas: seleksi distractor meningkatkan konsistensi kategori/POS dan menghindari alias, tetapi tidak membuat distractor semua seimbang secara semantik atau tingkat kesulitan. Kualitas terjemahan dan keakuratan sense dari bank Science tetap mengikuti status draf dan keterbatasan pada `docs/SCIENCE_3000_RESEARCH.md`. Uji ini bukan pengganti pengujian UI lintas perangkat/browser atau sesi IndexedDB pada origin produksi.

## V4.16.0 — Audit ulang CEFR Technology

- `python3 -m py_compile tools/audit_technology_cefr.py` lulus; audit memeriksa tepat 3.000 ID Technology, identitas JSON/CSV/seed, kelas kata, kecocokan CEFR-J/Octanove, OANC, serta distribusi per bukti. Hanya `cefr` dan `cefr_method` berubah pada rekaman kosakata.
- `node tests/technology_cefr_smoke.js` lulus: jumlah dan distribusi 3.000 kata, sumber/perkiraan, status C2, migrasi V11→V12, label manual, kategori yang dipindah, level kosong, kata terhapus, arti, favorite, review, aktivitas, XP, goal, history, dan reload.
- Regresi lulus: `node tests/science_seed_smoke.js`, `node tests/subject_categories_v9_smoke.js`, `node tests/category_manager_smoke.js`, `node tests/v35_data_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/crossword_smoke.js`, `node tests/analytics_dashboard_smoke.js`, dan `node tests/science_games_quality_smoke.js`.
- Validasi holdout 80/20 untuk model frekuensi lema umum: akurasi exact 34,62%, MAE 0,857 band, 82,06% dalam satu band. Ini bukan uji makna khusus Technology. Sebanyak 1.683 entri masih memakai level sementara C1; tinjauan pengajar/ahli bidang belum dilakukan dan tidak ada klaim level resmi per sense.
- Belum dijalankan uji IndexedDB native pada origin produksi, perangkat mobile, atau pembandingan CEFR per makna oleh ahli manusia. Migrasi menjaga kategori dan level yang sudah diedit, favorit/progres, dan tidak menambahkan kembali kata yang dihapus.


## V4.17.0 — Audit kualitas game dan latihan Technology
- `node tools/audit_technology_games.js` memeriksa 3.000 record: 3.000 terjemahan tersedia melalui sidecar; 10 arti mengandung lema jawabannya sendiri dan dikeluarkan dari target soal; 36 definisi yang membocorkan lema/alias disembunyikan; 2.990 aman untuk kuis; 2.103 pasangan Cocokkan unik; 1.228 kandidat Crossword dan 983 yang unik.
- `node tests/technology_games_quality_smoke.js` menguji setiap target aman dengan tiga pengalih unik untuk Tebak Arti dan Tebak Kata. Semua pengalih berada di Technology, menggunakan CEFR target, dan tidak bertumpang tindih dengan jawaban. Delapan target memakai fallback POS dan 48 fallback topik karena pilihan serupa tidak cukup.
- Uji runtime memeriksa Flashcard tetap tersedia untuk 10 prompt yang dikecualikan, target untuk MC/typing/match/scramble/Crossword tidak bocor, tiga mode pilihan ganda aplikasi menyusun empat opsi aman, lima target Daily Challenge baru aman, konteks petunjuk bebas jawaban, serta kisi Crossword berpotongan.
- Regresi: `node tests/science_games_quality_smoke.js`, `node tests/crossword_smoke.js`, dan `node tests/daily_challenge_smoke.js`; syntax check JavaScript dan `git diff --check`.
- `python3 tests/indexeddb_games.py` tidak dapat berjalan karena modul Playwright tidak tersedia. Tidak ada klaim uji browser, IndexedDB produksi, atau sinkronisasi nyata. Seluruh 3.000 arti Technology tetap draf mesin dan memerlukan review editor. Lihat `docs/TECHNOLOGY_GAMES_QA_2026-12-01.md`.


## V4.18.0 — Audit CEFR Engineering

- Audit otomatis memeriksa tepat 3.000 ID Engineering, konsistensi JSON/CSV/seed aktif, seluruh level CEFR, exact match CEFR-J/Octanove, frekuensi OANC, konflik antarsumber, serta perubahan hanya pada `cefr` dan `cefr_method`.
- Hasil aktif: A1 78, A2 75, B1 155, B2 375, C1 2.288, C2 29; 1.446 level berubah. Bukti terdiri dari 383 exact lemma+POS, 230 estimasi akademik, 174 estimasi frekuensi tertulis umum, dan 2.213 label sementara C1 tanpa bukti leksikal/frekuensi yang tersedia.
- Holdout 80/20: academic OANC exact 34,87%, MAE 0,855, 82,04% dalam satu band; total written exact 34,08%, MAE 0,881, 80,19% dalam satu band. Hasil hanya validasi label lema umum, bukan sense bidang Engineering. Konflik sumber dan baris audit tercatat di CSV review.
- Keterbatasan: 2.213 label C1 belum ditinjau ahli, 3.000 arti Indonesia Engineering masih draf mesin, contoh/usage kosong, dan korpus OANC bukan korpus teknik khusus. Klasifikasi tidak boleh disebut resmi.
- Lulus: `python3 -m py_compile tools/audit_engineering_cefr.py`, `node tests/engineering_cefr_smoke.js`, `node tests/technology_cefr_smoke.js`, `node tests/science_seed_smoke.js`, `node tests/subject_categories_v9_smoke.js`, `node tests/category_manager_smoke.js`, `node tests/v35_data_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/crossword_smoke.js`, `node tests/analytics_dashboard_smoke.js`, `node tests/science_games_quality_smoke.js`, `node tests/technology_games_quality_smoke.js`, dan `git diff --check`.
- Uji subject migration juga memeriksa snapshot default **20.787.761 byte**, masih di bawah batas **20 MiB**. Uji ini menjalankan logika migrasi/UI lewat Node, bukan browser visual, IndexedDB origin produksi, Supabase nyata, atau sinkronisasi antarperangkat.

## V4.19.0 — Audit kualitas game dan latihan Engineering

- Audit tepat 3.000 entri Engineering serta overlay arti ID+lema; seluruh 3.000 arti tersedia tetapi masih berstatus draf editorial. Sepuluh prompt yang memuat kata jawabannya dikeluarkan dari semua latihan berbasis ingatan. Flashcard tetap menampilkan seluruh kata.
- Empat puluh dua definisi yang membocorkan lema/alias disembunyikan dari petunjuk. Opsi pilihan ganda tetap di kategori Engineering dan level CEFR target, termasuk saat pemilih kategori berada pada “semua kategori”. Sebanyak 2.984 target punya tiga pengecoh unik dengan kelas kata sama; enam target memakai fallback kelas kata dalam CEFR yang sama.
- Cocokkan Kata: 1.989 pasangan unik. Crossword: 1.565 kandidat kata tunggal dengan panjang yang didukung dan 1.212 kandidat unik setelah arti/alias bertumpang tindih dihapus. CSV review memuat semua 3.000 kata dan temuan per kata.
- Lulus: `node tools/audit_engineering_games.js`, `node tests/engineering_games_quality_smoke.js`, regresi game Science/Technology, Daily Challenge, Crossword, CEFR, category manager, dashboard, subject-category dan V3.5, serta `git diff --check`.
- Perubahan hanya pada aturan latihan, konteks petunjuk, versi UI/cache offline, laporan, dan QA. Tidak ada perubahan kata, arti, CEFR, sumber, progres, favorit, XP, histori, atau versi master data (`MASTER_VERSION=13`). Tidak ada migrasi pengguna atau reset data.
- Batas: arti Engineering masih draf mesin dan sense sumber belum ditinjau penuh oleh ahli. Audit permainan tidak menyatakan seluruh terjemahan, sense, ataupun level CEFR telah tervalidasi editorial. Uji browser/IndexedDB origin produksi dan sinkronisasi cloud tidak dijalankan. Rincian di `docs/ENGINEERING_GAMES_QA_2026-12-01.md` dan `data/category_drafts/engineering/engineering-games-review.csv`.

## V4.20.0 — Audit CEFR Mathematics

- Audit meliputi seluruh 3.000 ID/kata/POS pada JSON, CSV, dan seed aktif. Distribusi baru: A1 64, A2 84, B1 188, B2 327, C1 2.322, C2 15; sebanyak 1.650 level berubah. Bukti terdiri dari 340 exact CEFR-J, 37 exact Octanove, 240 estimasi OANC akademik, 138 estimasi OANC tertulis, dan 2.245 label C1 sementara. C2 hanya berasal dari sumber langsung.
- Lulus `node tests/mathematics_cefr_smoke.js`: pemeriksaan seluruh label/metode, migrasi V13→V14, kategori pribadi, CEFR manual/kosong, kata terhapus, kategori lain, favorit, XP, review, aktivitas, history, dan reload. Model holdout deterministik memperoleh akurasi exact 34,94%/34,98%, MAE 0,853/0,852 band, serta 82,04%/82,36% dalam satu band untuk frekuensi akademik/tertulis. Ini menguji kecocokan terhadap label lema umum, bukan validitas sense matematika.
- Rujukan CEFR-J lokal adalah snapshot v1.5. Situs resmi mencantumkan v1.6, tetapi berkas itu belum tersedia di workspace, sehingga hasil dapat direproduksi dengan data tersimpan namun perlu pembaruan saat v1.6 dapat diimpor. Sebanyak 2.245 istilah tanpa bukti sumber/frekuensi mendapat label C1 sementara untuk review ahli; semua exact match pun masih perlu pengecekan sense. Semua 3.000 arti berstatus draf dan contoh kalimat belum ditambahkan. Tidak diklaim sebagai klasifikasi leksikografis final.
- Rincian per lema, konflik sumber, hasil model, dan batasan ada di `docs/MATHEMATICS_CEFR_AUDIT_2026-12-02.md` dan `data/category_drafts/mathematics/mathematics-cefr-review.csv`.

## V4.21.0 — Audit game dan latihan Mathematics

- `node tools/audit_mathematics_games.js` memeriksa 3.000 ID Mathematics dan kecocokan terjemahan ID+lema. Ditemukan 10 prompt yang membocorkan jawaban dan dikeluarkan dari latihan berbasis ingatan; 71 definisi yang memuat jawaban disembunyikan dari petunjuk. Semua 3.000 terjemahan tetap draf editorial.
- Semua 2.990 target aman mendapat tiga pengecoh unik yang tetap berada di Mathematics dan level CEFR target, termasuk saat filter kategori menunjukkan semua kategori. Sebanyak 2.983 target memiliki tiga pilihan dengan POS sama; tujuh memakai fallback POS dalam level CEFR sama. Cocokkan Kata memiliki 1.923 pasangan unik, Susun Huruf 1.660 target, dan Crossword 944 kandidat unik.
- `node tests/mathematics_games_quality_smoke.js` menjalankan audit per target, fallback POS, pilihan aktual untuk Tebak Arti/Tebak Kata/Daily, penyaringan jawaban bocor, semua konteks petunjuk, dan generator Crossword berpotongan. `node tests/engineering_games_quality_smoke.js`, `node tests/technology_games_quality_smoke.js`, `node tests/science_games_quality_smoke.js`, `node tests/crossword_smoke.js`, `node tests/daily_challenge_smoke.js`, `node tests/mathematics_cefr_smoke.js`, `node tests/category_manager_smoke.js`, `node tests/analytics_dashboard_smoke.js`, `node tests/v35_data_smoke.js`, dan `node tests/subject_categories_v9_smoke.js` juga lulus.
- UI/cache offline diperbarui ke V4.21.0 / `vocabnesia-v421-1`; `MASTER_VERSION=14` tidak berubah. Pemeriksaan seed memastikan 3.000 entri Mathematics tidak berubah. Rincian serta per-kata kesiapan setiap mode ada di `docs/MATHEMATICS_GAMES_QA_2026-12-02.md` dan `data/category_drafts/mathematics/mathematics-games-review.csv`.
- Batas: audit menguji keamanan prompt, pilihan jawaban, kategori/CEFR, duplikasi, dan mekanika game. Audit ini tidak mengesahkan arti, sense, kategori topik, atau level akademik; sejumlah kandidat Mathematics masih tampak di luar bidang dan memerlukan kurasi ahli. Browser/IndexedDB produksi dan cloud sync tidak diuji.

## V4.22.0 — Audit CEFR Humanities

- Audit mengklasifikasikan ulang seluruh 3.000 ID `HUM-0001`–`HUM-3000`. Distribusi berubah dari A1 54/A2 58/B1 81/B2 73/C1 1.832/C2 902 menjadi A1 57/A2 69/B1 166/B2 392/C1 2.292/C2 24; sebanyak 1.293 level berubah.
- Bukti: exact CEFR-J 1.5 287 kata, Octanove 1.0 fallback 48, estimasi OANC academic 316, OANC written 173, dan C1 sementara untuk 2.176 kata tanpa bukti sumber/frekuensi. C2 dibatasi pada 24 exact match Octanove. Dua konflik daftar (`nature` dan `personification`) memilih CEFR-J. Laporan dan CSV per lema menyimpan level lama/baru, source match, frekuensi, tetangga, subtopik, serta alasan.
- `python3 tools/audit_humanities_cefr.py` dan `node tests/humanities_cefr_smoke.js` lulus. Suite 15 regresi lulus: Humanities/Engineering/Technology/Mathematics CEFR, Science seed, subject categories, category manager, V3.5 data, Daily Challenge, Crossword, dashboard, serta game-quality Science/Technology/Engineering/Mathematics. `python3 -m py_compile tools/audit_humanities_cefr.py` dan `git diff --check` lulus.
- Migrasi `MASTER_VERSION` 14→15 hanya memperbarui `cefr` dan `cefr_method` pada record Humanities yang ID/lema/POS cocok dan masih memakai label otomatis lama. Kategori pribadi, CEFR manual atau kosong, kata terhapus, arti, favorite, progres/review, aktivitas, XP, dan history dijaga. Uji snapshot backup: 20.936.334 byte, di bawah 20 MiB.
- UI/cache offline diperbarui ke V4.22.0 / `vocabnesia-v422-1`. Keterbatasan: 2.176 label masih provisional C1; kecocokan lema/frekuensi tidak membuktikan sense Humanities. Snapshot CEFR-J lokal v1.5 (situs resmi kini mencantumkan v1.6), OANC adalah korpus umum, dan seluruh arti serta pemetaan subbidang masih perlu tinjauan editorial manusia. Tidak ada pengujian visual browser, IndexedDB produksi, atau sinkronisasi cloud.
- Rincian: `docs/HUMANITIES_CEFR_AUDIT_2026-12-02.md`; tinjauan 3.000 baris: `data/category_drafts/humanities/humanities-cefr-review.csv`.

## V4.23.0 — Audit game dan latihan Humanities

- `node tools/audit_humanities_games.js` memeriksa seluruh 3.000 record aktif serta arti sidecar yang cocok berdasarkan ID+lema. Semua 3.000 punya draf terjemahan; lima terjemahan yang menyebut jawaban sendiri dikecualikan dari semua mode latihan berbasis ingatan. Flashcard tetap tersedia. Dua puluh delapan definisi Inggris yang menyebut lema/alias tidak ditampilkan sebagai petunjuk.
- Semua 2.995 target aman memperoleh tiga pengecoh unik dalam kategori Humanities dan CEFR target, termasuk saat filter CEFR menunjukkan semua level. Sebanyak 2.987 target memperoleh tiga opsi dengan kelas kata sama. Delapan target langka memakai fallback kelas kata pada CEFR yang sama; tidak ada fallback lintas CEFR. Cocokkan Kata memiliki 2.011 baris arti unik. Susun Huruf mendukung 2.116 target; Crossword memiliki 1.616 kandidat panjang kata yang sesuai dan 1.224 kandidat unik.
- `node tests/humanities_games_quality_smoke.js` lulus untuk keamanan seluruh target mode, opsi runtime Tebak Arti/Tebak Kata/Tantangan Harian, kesamaan kategori/CEFR dan penghindaran jawaban ekuivalen, lima soal Tantangan Harian aman, konteks petunjuk, serta kisi Crossword yang benar-benar berpotongan. Audit juga memastikan seluruh 3.000 baris memiliki topik dan kelas kata untuk petunjuk.
- Perubahan hanya menambah pemeriksaan kebocoran/pengecoh, konteks Humanities, label UI V4.23.0 dan cache offline `vocabnesia-v423-1`, laporan per kata, serta smoke test. `MASTER_VERSION=15` tetap; tidak ada kata, arti seed, CEFR, favorit, progres, XP, histori, atau migrasi database yang ditulis ulang. Regresi game kategori lain, latihan harian, Crossword, CEFR, category manager, dashboard, kategori subjek dan V3.5 tercatat setelah dijalankan pada rilis ini.
- Distribusi seed Humanities saat ini: A1 57, A2 69, B1 166, B2 392, C1 2.292, C2 24; part of speech: noun 2.887, adjective 62, verb 51. CSV review memuat keputusan kesiapan mode untuk setiap ID.
- Batas: seluruh 3.000 arti adalah draf mesin dan seluruh kandidat masih berstatus menunggu telaah editorial. Penyaring kebocoran mengenali kecocokan literal lema/alias; tidak menilai secara semantik apakah terjemahan atau distraktor masuk akal. Klasifikasi CEFR provisional dan pemetaan bidang Humanities tidak disahkan ahli. Audit ini belum menguji IndexedDB pada origin produksi, perangkat bergerak, atau sinkronisasi cloud.

## V4.24.0 — Audit CEFR Arts

- Audit memeriksa tepat 3.000 ID `ART-0001`–`ART-3000` pada seed aktif dan draf JSON/CSV. Distribusi lama A1 35/A2 35/B1 62/B2 50/C1 1.622/C2 1.196 menjadi A1 36/A2 39/B1 103/B2 340/C1 2.469/C2 13; sebanyak 1.516 label berubah. Klasifikasi hanya mengubah `cefr` dan `cefr_method` pada entri ini.
- Bukti: 188 kecocokan exact CEFR-J 1.5 lemma+POS; 33 Octanove 1.0 saat CEFR-J tidak cocok; 219 estimasi frekuensi OANC akademik; 175 estimasi frekuensi tertulis; 2.385 label C1 sementara tanpa kecocokan/frekuensi yang dapat dipakai. Tiga konflik CEFR-J/Octanove—`vocalist`, `diligence`, `adorn`—memakai CEFR-J. Seluruh 13 C2 adalah kecocokan langsung Octanove tanpa konflik CEFR-J. Distribusi juga diperinci per enam subtopik di laporan.
- `node tests/arts_cefr_smoke.js` lulus: semua label dan metode, sinkronisasi draf/seed, total agregat 18.000 entri subject, tiga konflik, migrasi V15→V16, kategori pribadi, label manual/kosong, kata terhapus, favorit, arti, review, aktivitas, XP, history, dan reload. Seluruh 17 smoke test JavaScript yang dapat dijalankan lulus, termasuk kategori, dashboard, game, Crossword, Tantangan Harian, migrasi CEFR kategori lain, dan V3.5. `python3 tools/audit_arts_cefr.py`, Python syntax check, dan `git diff --check` juga lulus; `tests/indexeddb_mock.js` adalah helper untuk harness browser, bukan test mandiri.
- Migrasi hanya memperbarui `cefr`/`cefr_method` jika ID, lema, POS, dan salah satu metode otomatis lama yang dikenali cocok. Tidak mengubah arti, sumber/provenance, kategori, enrichment, favorite, progres, XP, aktivitas, history, atau record yang sudah dihapus. UI/cache offline dinaikkan ke V4.24.0 / `vocabnesia-v424-1`; header dan branding tetap VocabNesia.
- Validasi holdout 80/20 deterministik terhadap label daftar umum menghasilkan akurasi tepat 34,94%/34,98%, MAE 0,853/0,852 band, dan 82,04%/82,36% dalam satu band untuk OANC akademik/tertulis. Validasi ini bukan ukuran akurasi sense seni. Sumber lokal menggunakan CEFR-J 1.5 (situs resmi mencantumkan 1.6) dan Octanove 1.0; CEFR-J 1.6 belum tersedia di workspace. Label C1 sementara dan semua kecocokan lema masih perlu review berdasarkan definisi/sense. Semua 3.000 arti aktif adalah draf mesin yang belum disahkan editor; contoh belum tersedia. Tidak diklaim sebagai klasifikasi final oleh ahli.
- Rincian per kata dan batasan ada di `docs/ARTS_CEFR_AUDIT_2026-12-02.md` dan `data/category_drafts/arts/arts-cefr-review.csv`.
## V4.25.0 — Audit game dan latihan Arts

- `node tools/audit_arts_games.js` memeriksa 3.000 ID `ART-0001`–`ART-3000`; seluruh 3.000 memperoleh terjemahan sidecar yang cocok ID+lema. Ditemukan 31 terjemahan yang menyebut lema/alias jawabannya; entri tersebut tetap ada di kamus dan flashcard, tetapi dikecualikan dari semua latihan berbasis ingatan. Sebanyak 58 definisi Inggris yang mengandung jawaban disembunyikan saat menjadi petunjuk.
- Semua 2.969 target aman memperoleh tiga pengecoh unik dari Arts dengan CEFR sasaran. Sebanyak 2.963 juga memiliki POS yang sama; enam target langka memakai fallback POS pada CEFR yang sama. Tidak ada fallback kategori atau CEFR. Cocokkan Kata memiliki 2.090 baris unik; Susun Huruf 1.723 target; Crossword 1.475 kandidat dengan panjang 5–11 huruf dan 1.158 kandidat unik.
- `node tests/arts_games_quality_smoke.js` lulus: kesiapan seluruh ID, opsi aktual multiple-choice/reverse/Daily Challenge di tiap level dan kelompok POS langka, penghindaran prompt/petunjuk bocor, petunjuk topik dan POS, serta kisi Crossword Arts yang berpotongan. `data/category_drafts/arts/arts-games-review.csv` berisi 3.000 baris dengan kesiapan tiap mode, flag kebocoran, serta ID pengecoh terpilih.
- Seluruh 18 smoke test JavaScript yang dapat dijalankan lulus, mencakup dashboard, kategori, Crossword, Daily Challenge, seluruh audit game/CEFR kategori, migrasi, seed, sinkronisasi detail kosakata, serta V3.5. `tests/indexeddb_mock.js` adalah helper, bukan tes mandiri. `node --check` pada helper, audit, dan smoke test Arts serta `git diff --check` juga lulus. Parser JSON membuktikan seed 24.064 kata identik dengan baseline; `MASTER_VERSION=16` tetap.
- UI/cache offline dinaikkan ke V4.25.0 / `vocabnesia-v425-1`. Tidak ada record kosakata atau state belajar yang ditulis ulang. Laporan rinci: `docs/ARTS_GAMES_QA_2026-12-02.md`.
- Batas: seluruh 3.000 entri masih `subject_candidate_pending`; tes menilai kebocoran literal, keunikan jawaban, pembatas kategori/CEFR, dan mekanika game, bukan kebenaran semantik terjemahan atau kesesuaian Arts/CEFR. Tantangan Harian tetap mengambil dari kamus lintas kategori, bukan tantangan Arts tersendiri.


## V4.26.0 — QA audit CEFR Social Sciences

- Pemeriksaan konsistensi memastikan tepat 3.000 ID SOC-0001–SOC-3000 unik pada JSON, CSV, dan seed aktif; label/metode CEFR sesuai, kategori Social Sciences benar, total seed tetap 24.064, dan kategori/topik/data selain dua kolom CEFR tidak berubah.
- Klasifikasi: CEFR-J v1.6 exact lemma+POS 238; Octanove fallback 35; OANC academic estimate 227; OANC written estimate 229; provisional C1 2.271. Distribusi sesudah: A1 30, A2 45, B1 129, B2 380, C1 2.396, C2 20.
- Migrasi IndexedDB V16→V17 diperiksa untuk label otomatis lama, kategori pengguna yang dipindahkan, metode CEFR manual, CEFR kosong, kata yang sudah dihapus, record kategori lain, favorit, review/progres, XP, aktivitas, history, dan pemanggilan ulang.
- Checksum ZIP CEFR-J v1.6 c837d2c00ab8954ed8db48e79afd8ef37099570295fec36950dbf9322303a37a; workbook e41033a12f92983012a0a6b201d4f1f860b7ba3de700c2c3b89660ea21a390e1.
- Seluruh 19 smoke test JavaScript yang dapat dijalankan lulus, termasuk migrasi Social Sciences, CEFR, seluruh game kategori, dashboard, kategori, V3.5, Daily Challenge, dan Crossword. Python syntax check, Node syntax check, baseline comparison, dan git diff --check lulus. Helper tests/indexeddb_mock.js tidak dijalankan mandiri. Status commit, Pages Actions dan halaman langsung dicatat setelah deploy.

## V4.27.0 — Audit game dan latihan Social Sciences

- `node tools/audit_social_sciences_games.js` memeriksa 3.000 target dan pasang arti sidecar. Sepuluh terjemahan yang membocorkan jawabannya sendiri sudah nol setelah empat kelompok terjemahan diperbaiki; 33 definisi yang memuat jawabannya disembunyikan sebagai hint.
- Semua 3.000 target aman memiliki tiga distraktor unik dari kategori Social Sciences pada CEFR yang sama. Empat target langka memakai fallback kelas kata, tetap dalam kategori dan CEFR. Cocokkan Kata menyisakan 2.123 arti unik; Crossword memiliki 1.047 kandidat unik dan kisi hasil uji 4 kata yang benar-benar berpotongan. Tantangan Harian memiliki lima target aman.
- `node tests/social_sciences_games_quality_smoke.js` menguji seluruh target dan pilihan, bocoran arti/definisi, kualitas distractor kategori/CEFR, matching tanpa jawaban sinonim ganda, Crossword, Tantangan Harian, hint, serta versi UI/cache. Regresi smoke test lain dijalankan sebelum rilis.
- Seluruh 20 smoke test JavaScript yang dapat dijalankan lulus pada versi ini, termasuk audit game kategori sebelumnya, migrasi CEFR, kategori, dashboard, Crossword, Tantangan Harian, dan data V3.5.
- Perubahan menambahkan konteks Social Sciences, pemeriksaan answer leak, distraktor dengan batas kategori dan CEFR, koreksi arti per ID pada sidecar, review CSV 3.000 baris, dan laporan audit. `MASTER_VERSION=17` tetap; tidak ada ID, CEFR, kategori, progres, XP, favorit, atau riwayat yang diubah.
- Seluruh kandidat makna masih membutuhkan telaah editorial; smoke test memastikan keamanan dan konsistensi mekanika game, bukan terjemahan profesional atas semua 3.000 lema. Rincian di `docs/SOCIAL_SCIENCES_GAMES_QA_2026-12-02.md` dan `data/category_drafts/social_sciences/social_sciences-games-review.csv`.


## V4.28.0 — Pemeriksaan jumlah koleksi IELTS

- Parser seed memeriksa 24.064 ID unik: 3.000 record `ielts`, 64 `general_vocabulary`, 3.000 Science, dan enam koleksi subject lain masing-masing 3.000. Ke-64 record yang dipindahkan seluruhnya berstatus `unverified` dan mempertahankan ID, lema, arti, CEFR, sumber, serta metadata tema.
- Migrasi `categoryVersion` 2→3 mencocokkan 64 ID dan lema, menjaga pilihan kategori yang ditandai `user`, tidak menambahkan kembali kata yang dihapus, dan idempoten saat reload. Uji juga memastikan favorites, review, aktivitas, XP, target, serta tag lama tidak berubah.
- Seluruh 21 smoke test JavaScript lulus, termasuk game/CEFR kategori, dashboard, Crossword, Daily Challenge, Category Manager, migrasi, dan V3.5. `git diff --check` lulus.
- Instalasi baru dan akun default tanpa pengubahan kategori: IELTS 3.000, General Vocabulary 64. Pengguna yang menambah kata IELTS atau memilih kategori secara manual tetap mempertahankan pilihannya; jumlah aktual mereka dapat berbeda.
- Cache Service Worker dinaikkan ke `vocabnesia-v428-1`; master seed tetap 17, versi kategori menjadi 3.


## V4.29.0 — QA audit game dan latihan IELTS

- `node tools/audit_ielts_games.js` memeriksa seluruh 3.000 entri. Ada 58 arti yang menyebut jawaban sendiri dan 62 definisi Inggris yang menyebut target; soal recall mengecualikan arti yang bocor dan hint menyembunyikan definisi yang membocorkan jawaban. Semua 2.942 target aman memperoleh tiga pilihan arti dan tiga pilihan kata dari IELTS pada CEFR yang sama, tanpa opsi lintas kategori/level.
- Cocokkan Kata memiliki 2.327 arti/alias unik; Crossword memiliki 1.895 kandidat unik dan kisi deterministic empat entri dengan persilangan huruf nyata. Mode Susun Huruf siap untuk 2.809 entri; Tantangan Harian memiliki sekurangnya lima entri aman. Semua 3.000 tetap tersedia dalam Flashcard.
- `node tests/ielts_games_quality_smoke.js` memeriksa semua 3.000 baris dan kesiapan tiap mode, setiap distraktor semua target aman, enam CEFR pada fungsi persiapan pilihan aplikasi, varian ejaan, hint, Crossword, dan Tantangan Harian.
- Semua 22 JavaScript smoke test (`for f in tests/*_smoke.js; do node "$f"; done`) lulus; `node -c game-question-quality.js`, `node -c tools/audit_ielts_games.js`, dan `git diff --check` lulus.
- Tidak ada seed, arti, level CEFR, ID, favorit, progres, XP, atau riwayat yang diubah; `MASTER_VERSION=17` tetap. Header/branding umum tetap VocabNesia. Status sumber IELTS (2.640 `provided_unverified`, 360 `unverified`) tidak diklaim sebagai validasi editorial; audit memastikan mekanika game dan keamanan prompt/jawaban.

## V4.30.0 — Google Sign-In dan penyimpanan lokal

- Menambahkan alur OAuth Google memakai Supabase Auth; tidak ada Google Client ID/secret yang ditanam pada aplikasi. UI menjelaskan bahwa database belajar IndexedDB tetap tersimpan di perangkat setelah login maupun logout.
- Cache service worker diperbarui agar client menerima perubahan. Email/password dan penanganan konflik cloud tetap tersedia.
- Batas verifikasi: Google OAuth belum bisa dites end-to-end karena kredensial provider Google dan proyek Supabase milik pemilik aplikasi tidak tersedia di repo. Pemilik harus mengaktifkan provider dan menambahkan callback sesuai `docs/CLOUD_SYNC.md`; login Google tidak aktif sebelum konfigurasi itu selesai.
