# Bahasa antarmuka

## Pilihan

Pengguna dapat memilih bahasa tampilan dari **Data & pengaturan**. Pilihan mencakup:

- Bahasa Indonesia
- English
- Bahasa Melayu
- 中文（简体）
- हिन्दी
- Español
- العربية
- বাংলা
- Português
- Русский
- اردو
- 日本語
- Français
- Deutsch

Nama setiap bahasa ditampilkan dalam ejaan aslinya. Format tanggal dan angka mengikuti locale yang dipilih. العربية dan اردو mengaktifkan arah teks kanan-ke-kiri.

## Penyimpanan dan cakupan

Pilihan disimpan di browser perangkat ini, terpisah dari database kamus, backup kosakata, progres belajar, dan sinkronisasi akun. Pengaturan tetap tersimpan setelah reload. UI translation pack ikut dimasukkan ke cache service worker supaya bisa dimuat saat offline.

Navigasi dan sebagian besar kontrol inti diterjemahkan, termasuk pengaturan sesi, pencarian, dashboard, pengelolaan kategori, formulir kosakata, serta tantangan harian. Nama kategori, kata, arti, contoh, definisi, dan metadata kamus dipertahankan sebagaimana disimpan; konten tersebut tidak diterjemahkan otomatis. Sejumlah teks bantuan khusus atau teks dinamis masih dapat tampil dalam bahasa sumber sampai terjemahan tambahannya disediakan.

## Pemeliharaan

Tambahkan opsi baru di daftar `languages` dan satu nilai pada setiap baris terjemahan di `ui-locales.js`. Urutan nilai harus cocok: Indonesia, English, Melayu, Mandarin sederhana, Hindi, Spanyol, Arab, Bengali, Portugis, Rusia, Urdu, Jepang, Prancis, Jerman. Setelah mengubah berkas, perbarui cache service worker agar perangkat offline mengambil versi baru.
