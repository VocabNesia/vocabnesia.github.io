# VocabNesia V4.5 — Learn. Play. Remember.

Kamus dan platform belajar kosakata Inggris–Indonesia independen dengan 3.064 entri bawaan, tujuh permainan, progres lokal, pencarian berindeks, bulk import, dan data leksikal bersumber. Aplikasi tersedia di https://vocabnesia.github.io/.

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

Data pengguna tetap tersimpan di IndexedDB pada perangkat ini. V4.0 menambahkan akun email opsional dan sinkronisasi snapshot terenkripsi saat transit melalui proyek Supabase pilihan pemilik. Browser hanya memakai publishable key dengan RLS dan hak minimum; jangan pernah menempelkan secret/service_role key. Konflik antara perangkat dan cloud memerlukan pilihan eksplisit, sementara salinan lokal diunduh sebelum pemulihan atau penggantian. Konfigurasi tidak disediakan oleh VocabNesia; siapkan proyek Supabase dan jalankan `supabase/schema.sql` sesuai `docs/CLOUD_SYNC.md`. Tanpa langkah tersebut aplikasi tetap berfungsi lokal. V3.5 menaikkan IndexedDB ke schema 3 untuk membangun ulang token pencarian dengan medan leksikal baru. V3.6 memakai schema 4 dan menambahkan Category Manager. Ketiga ribu enam puluh empat ID seed bawaan memakai kategori koleksi `IELTS`; kategori tematik sebelumnya tetap tersimpan sebagai metadata lama/tag. Migrasi hanya menyentuh kata seed dengan ID dan lema yang cocok, tidak menambahkan ulang kata yang pernah dihapus, serta mempertahankan progres, favorit, XP, riwayat, sumber, dan pengayaan. Perubahan kategori pribadi yang dapat dibedakan dari kategori seed lama dipertahankan; nilai kategori yang sama persis dengan sumber lama dianggap kategori warisan dan dipindahkan ke IELTS. JSON backup V3.4/V3.5 tetap dapat dipulihkan. Lihat `docs/CATEGORY_MANAGER.md` untuk kebijakan lengkap.

Bulk import menerima CSV, TSV, TXT, JSON, Excel, dan teks tempel dengan preview, validasi, deduplikasi, riwayat, dan undo aman. Category Manager juga dapat mengimpor ke kategori terpilih, mengekspor per kategori ke CSV/JSON/Excel, serta memperbarui kata massal memakai form Excel ber-ID stabil dan preview atomik. Nilai kosong pada form update berarti tidak berubah; __CLEAR__ mengosongkan kolom opsional. Progres belajar dan provenance dilindungi. Ekspor JSON penuh berbeda dari bulk import: pemulihan cadangan mengganti seluruh state setelah konfirmasi. Detail: docs/CATEGORY_DATA_TOOLS.md.

Category Manager mendukung kategori kosong yang tersimpan, tambah/rename, pilihan kategori default untuk kata baru, edit kategori pada form kata, filter, pilihan dan pemindahan massal dari hasil pencarian, serta impor ke kategori yang terdaftar atau kategori baru. Hapus kategori meminta konfirmasi dan memindahkan katanya ke kategori lain atau tanpa kategori.

Daily Challenge menyajikan lima soal pilihan ganda dari kosakata yang tersedia, memprioritaskan kata yang jatuh tempo, menghindari soal tujuh hari terakhir bila pilihan cukup, dan menyimpan tantangan serta jawaban agar sesi dapat dilanjutkan. Penyelesaian memberi bonus 25 XP satu kali per hari. Lihat docs/DAILY_CHALLENGE.md.

Crossword Puzzle membuat satu kisi dari satu kata mendatar dan hingga lima kata menurun yang benar-benar berpotongan. Petunjuk menampilkan arti Indonesia; jawaban memperbarui progres dan SRS biasa. Kisi hanya memakai kata satu kata berhuruf Latin yang dapat disilangkan dan terdiri atas minimal empat entri. Lihat docs/CROSSWORD_PUZZLE.md.
Semua 3.064 entri seed menampilkan label CEFR A1–C2 dan bisa difilter di kamus. Level yang cocok dengan CEFR-J/Octanove ditandai sebagai rujukan; entri lainnya ditandai sebagai perkiraan dan tidak diklaim sebagai penilaian resmi. ID, arti, kategori, dan progres kosakata tidak berubah. Metode, atribusi, sumber, serta keterbatasan: `docs/CEFR_CLASSIFICATION.md`.
Menu Permainan kini juga memfilter kata berdasarkan kategori dan level CEFR, bersamaan dengan pilihan kumpulan. Jumlah kata yang cocok tampil sebelum sesi dimulai; filter kategori dan CEFR tersimpan di browser. Pilihan ini mencakup Crossword, sedangkan Tantangan Harian dan latihan cepat dari statistik tetap memakai alur masing-masing. Lihat `docs/GAME_FILTERS.md`.
Menu Permainan menyediakan pilihan jumlah kata per sesi: 5, 10, 20, lalu kelipatan 10 sampai 2.560. Pilihan terakhir disimpan di browser; jika kumpulan lebih kecil, sesi hanya mengambil kata yang tersedia. Crossword Puzzle tetap memakai ukuran kisi sendiri.
Sebelum memulai permainan, pengguna dapat memilih tanpa batas waktu, stopwatch, atau timer hitung mundur berdurasi 1–60 menit. Timer mengakhiri sesi saat waktunya habis; progres jawaban yang sudah dinilai tetap disimpan. Lihat `docs/GAME_TIMERS.md`.

Dashboard statistik menampilkan kosakata dikuasai/dipelajari, streak, waktu aktif mingguan, akurasi dengan filter 7/30 hari atau semua waktu, level penguasaan berbasis streak, forecast SRS, heatmap enam bulan, target harian, kategori/POS, dan kata sulit untuk latihan cepat. Waktu aktif dan jam akurasi mulai dikumpulkan pada versi ini; riwayat sebelumnya tidak direka ulang. Lihat docs/STATISTICS_DASHBOARD.md.

## Proyek dan pemeriksaan

- Blueprint: `docs/BLUEPRINT.md`
- Daily Challenge: `docs/DAILY_CHALLENGE.md`
- Crossword Puzzle: `docs/CROSSWORD_PUZZLE.md`
- Jumlah kata per sesi: `docs/SESSION_SIZING.md`
- Timer dan stopwatch permainan: `docs/GAME_TIMERS.md`
- Klasifikasi CEFR: `docs/CEFR_CLASSIFICATION.md`
- Filter kategori dan level untuk permainan: `docs/GAME_FILTERS.md`
- Dashboard statistik: `docs/STATISTICS_DASHBOARD.md`
- Akun & sinkronisasi cloud: `docs/CLOUD_SYNC.md` dan `supabase/schema.sql`
- Kebijakan kategori dan migrasi: `docs/CATEGORY_MANAGER.md`
- Audit data: `docs/LEXICAL_ENRICHMENT_AUDIT.json`
- Pipeline pengayaan: `tools/enrich_v35.py`
- Database master: `data/vocabulary.json`, `data/vocabulary.csv`, `data/vocabnesia.sqlite`
- Panduan lokal: `docs/INDEXEDDB.md`, `docs/BULK_IMPORT.md`, `docs/WEB_WORKERS.md`, `docs/QA.md`

Untuk membuka lokal, jalankan `python3 -m http.server 8000` dari folder proyek. Pengujian smoke memakai Chromium dan IndexedDB simulator; belum menggantikan uji native pada browser/perangkat nyata, kuota, dan penggunaan offline di origin produksi.
