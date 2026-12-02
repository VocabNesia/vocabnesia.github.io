# Audit kualitas game — Social Sciences (2 Desember 2026)

## Cakupan

Pemeriksaan meliputi seluruh 3.000 ID seed Social Sciences, terjemahan yang dipasangkan dengan ID+lema, bocoran jawaban, duplikasi arti, pilihan pengalih, hint, mode cocokkan kata, Tantangan Harian, dan Crossword Puzzle. Audit tidak mengubah kata, ID, kategori, CEFR, progres, XP, favorit, atau riwayat belajar.

## Hasil setelah perbaikan

| Pemeriksaan | Hasil |
|---|---:|
| Entri kategori | 3.000 |
| Entri dengan arti Indonesia | 3.000 |
| Target aman untuk soal recall | 3.000 |
| Terjemahan yang masih membocorkan target | 0 |
| Definisi yang disembunyikan karena menyebut target | 33 |
| Baris unik yang bisa dipakai Cocokkan Kata | 2.123 |
| Kandidat kata unik untuk Crossword Puzzle | 1.047 |
| Entri dalam kisi Crossword hasil uji | 4 |
| Target dengan 3 distraktor aman | 3.000 / 3.000 |
| Target dengan distraktor lintas kategori / CEFR | 0 / 0 |
| Kandidat yang tetap menunggu verifikasi editorial | 3.000 |

## Perubahan kualitas

- Social Sciences kini menggunakan pemeriksaan kebocoran jawaban pada soal recall; arti yang mengandung lema target tidak dijadikan pilihan soal. Flashcard tetap dapat menampilkan kartu dua sisi.
- Distraktor untuk sesi “Seluruh kamus” dipilih dari Social Sciences dan level CEFR target yang sama. Kata dengan kelas kata jarang boleh memakai kelas kata lain hanya jika masih dalam kategori dan level yang sama.
- Hint menampilkan subtopik, kelas kata, dan definisi Inggris bila aman; definisi yang memuat target tidak ditampilkan.
- Pilihan Cocokkan Kata dan Crossword menghapus arti/lema yang berulang agar tidak ada beberapa jawaban benar untuk satu soal.
- Empat kelompok arti diperbaiki pada sidecar: SOC-0005 (terjemahan melenceng), tujuh lema SOC-0010/SOC-0137/SOC-0141/SOC-0143/SOC-0149/SOC-0159/SOC-0171 (arti apati sebelumnya berbalik), SOC-0440 (target muncul di petunjuk), dan SOC-2623 (target “guru” muncul di petunjuk).

## Distribusi CEFR dan subtopik

| CEFR | Entri |
|---|---:|
| A1 | 30 |
| A2 | 45 |
| B1 | 129 |
| B2 | 380 |
| C1 | 2.396 |
| C2 | 20 |

| Subtopik | Entri |
|---|---:|
| Ekonomi dan bisnis | 500 |
| Geografi sosial dan perkotaan | 350 |
| Ilmu politik dan hukum | 500 |
| Media dan komunikasi | 350 |
| Pendidikan dan pembelajaran | 350 |
| Psikologi dan ilmu kognitif | 500 |
| Sosiologi dan antropologi | 450 |

## Batas audit

Terjemahan berasal dari sidecar kandidat yang status sumbernya masih meminta peninjauan editorial. Audit ini menguji keamanan mekanis soal, keunikan jawaban, pemilihan distraktor, dan meninjau beberapa kesalahan yang tampak jelas; ia bukan verifikasi penerjemah profesional atas semua 3.000 arti. Daftar per ID dan status setiap mode ada di data/category_drafts/social_sciences/social_sciences-games-review.csv.
