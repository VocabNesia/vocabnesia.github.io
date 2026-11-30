# Mulai dari nol

Buka **Data → Mulai dari nol** untuk mengosongkan kamus aktif dan mulai membangun koleksi sendiri. Tindakan ini mengeluarkan semua kosakata—baik seed bawaan maupun kata pribadi—beserta daftar kategori dari kamus aktif.

Sebelum menyimpan reset, aplikasi memeriksa bahwa backup penuh tidak melebihi batas impor 20 MiB, lalu mengunduhnya sebagai `vocabnesia-backup-before-reset-YYYY-MM-DD.json`. Jika ukurannya melebihi batas itu, reset dibatalkan agar cadangan tetap dapat dipulihkan. Simpan file backup tersebut. Gunakan **Data → Impor cadangan** untuk mengembalikan kamus yang diarsipkan.

Reset mengosongkan kata, kategori, dan jadwal review terkait. XP, aktivitas dan riwayat belajar, target harian, riwayat impor, setelan akun, serta metadata versi seed tetap dipertahankan. Tantangan hari ini yang belum selesai dimulai ulang; tantangan yang sudah selesai dan bonus XP-nya tetap tersimpan. Karena `seedVersion` tidak diturunkan, reload dan update aplikasi tidak memasukkan kembali kata seed yang telah dikosongkan.

Reset ditulis sebagai satu transaksi IndexedDB dengan pemeriksaan revisi. Tab yang tertinggal atau kegagalan transaksi tidak boleh menimpa state tersimpan yang lebih baru. Jika sinkronisasi cloud telah dikonfigurasi, state kosong akan mengikuti sinkronisasi revisi yang sudah ada; konflik cloud/local tetap memerlukan pilihan eksplisit.
