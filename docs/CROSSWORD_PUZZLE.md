# Crossword Puzzle — V3.8

Mode permainan ini menyusun sebuah kisi lokal dari kumpulan, kategori, dan level yang dipilih. Satu kata melintang dan tiga sampai lima kata menurun berpotongan pada huruf yang sama. Arti Indonesia menjadi petunjuk. Untuk Science, petunjuk juga menyertakan kelas kata, topik, dan definisi yang tidak membocorkan lema; petunjuk tambahan disembunyikan jika mengandung lema atau sinonim jawaban.

## Cara bermain

1. Buka **Permainan** lalu pilih **Crossword Puzzle**.
2. Isi satu huruf pada setiap kotak untuk kata yang sedang ditunjukkan (mendatar atau menurun).
3. Pilih **Periksa jawaban** untuk menilai, atau **Lewati kata** untuk melihat jawabannya dan lanjut.
4. Huruf kata yang sudah dinilai akan terlihat di kisi sehingga membantu menyelesaikan perpotongan berikutnya.

Jawaban dicatat oleh fungsi latihan dan penyimpanan yang sama dengan mode lain: review/SRS, akurasi, aktivitas harian, dan XP mengikuti aturan normal. Mode ini tidak mengubah definisi, arti, kategori, favorite, sumber, atau progres kata lain. Kisi dibuat untuk sesi aktif di tab; hasil per kata tetap masuk database, tetapi tata letak dan huruf yang belum dinilai belum disimpan lintas reload.

## Batas pemilihan kata

Generator hanya memakai entri dalam kumpulan latihan aktif yang lema-nya berupa satu token alfabet Latin sepanjang 5–11 huruf dan memiliki arti. Perpotongan harus cocok persis setelah perubahan huruf besar/kecil. Kisi memuat satu jawaban mendatar dan tiga hingga lima jawaban menurun; jika kumpulan terpilih tidak dapat menghasilkan setidaknya empat kata, aplikasi memberi tahu pengguna untuk memilih kumpulan yang lebih besar. Terjemahan yang sama/bertumpang tindih dan lema, varian ejaan, atau sinonim yang sama tidak dipakai berulang sebagai jawaban. Kata dengan spasi, tanda hubung, apostrof, atau ejaan non-Latin tidak ikut dalam kisi ini. Dari 3.000 istilah Science saat audit, 511 memenuhi syarat bentuk kata ini; jumlah aktual per sesi bergantung pada filter kategori/level.

## Pemeriksaan

`tests/crossword_smoke.js` memeriksa generasi dari fixture dan dataset bawaan, perpotongan, konsistensi huruf, keunikan entri, penilaian ke review kata, pengungkapan huruf, serta kotak yang bisa diisi. `tests/science_games_quality_smoke.js` memeriksa ketidakambigu-an petunjuk/jawaban Science, distraktor, dan definisi yang berpotensi membocorkan jawaban. UI browser pada origin produksi, penyimpanan sesi teka-teki setelah reload, aksesibilitas keyboard lintas browser, dan tampilan perangkat seluler tetap perlu diuji langsung.
