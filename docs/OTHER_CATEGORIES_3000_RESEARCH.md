# Draf kosakata 18.000 untuk Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences

Tanggal pembaruan: 2 Desember 2026
Status: **18.000 kandidat kini dapat dilatih menggunakan draf terjemahan definisi Indonesia. Terjemahan, level estimasi, dan pengelompokan kategori tetap memerlukan tinjauan editor.**

## Cakupan dan jumlah

| Kategori | Nama Indonesia | Jumlah | Cocok lema/sense | Sinonim satu synset | Cocok konteks definisi |
|---|---|---:|---:|---:|---:|
| Technology | Teknologi | 3.000 | 721 | 237 | 2.042 |
| Engineering | Rekayasa | 3.000 | 662 | 369 | 1.969 |
| Mathematics | Matematika | 3.000 | 994 | 465 | 1.541 |
| Humanities | Humaniora | 3.000 | 698 | 320 | 1.982 |
| Arts | Seni | 3.000 | 585 | 237 | 2.178 |
| Social Sciences | Ilmu Sosial | 3.000 | 1.100 | 410 | 1.490 |
| **Total** |  | **18.000** | **4.760** | **2.038** | **11.202** |

Setiap kategori berisi 3.000 lema unik; seluruh 18.000 lema juga unik setelah normalisasi sederhana huruf besar/kecil dan spasi tepi. Generator mengecualikan 3.064 entri seed lama dan 3.000 draf Science yang sudah ada. Ini adalah hitungan kandidat bidang, bukan klaim bahwa seluruh penempatan kategori dan sense telah disetujui pakar.

## Dasar pengelompokan

Frascati Manual OECD dan klasifikasi ISCED-F UNESCO dipakai sebagai kerangka bidang umum. Untuk memperjelas batas subbidang, taxonomy ACM CCS menjadi rujukan tambahan untuk komputasi/teknologi, sedangkan Mathematics Subject Classification 2020 dari AMS menjadi rujukan tambahan untuk matematika. Taxonomy tersebut membantu menyusun nama bidang dan subtopik; taxonomy tidak membuktikan bahwa setiap lema individual tepat untuk kategorinya.

- [OECD Frascati Manual 2015](https://www.oecd.org/en/publications/frascati-manual-2015_9789264239012-en.html)
- [UNESCO ISCED-F 2013 — detailed field descriptions](https://www.uis.unesco.org/sites/default/files/medias/fichiers/2025/04/international-standard-classification-of-education-fields-of-education-and-training-2013-detailed-field-descriptions-2015-en.pdf)
- [ACM Computing Classification System](https://ccecc.acm.org/guidance)
- [AMS Mathematics Subject Classification 2020](https://mathscinet.ams.org/msc/msc.html)

## Sumber dan metode

Lema dan definisi bahasa Inggris diambil dari **Open English WordNet 2025**. Setiap baris mencatat synset ID, lexfile, definisi sumber, serta anchor pencocokan. OEWN 2025 dirilis dengan lisensi CC BY 4.0; pertahankan atribusi Princeton WordNet/Open English WordNet dan pemberitahuan lisensinya jika draf turunan ini dibagikan. Lihat `sources/README.md` dan `THIRD_PARTY_NOTICES.md`.

Penetapan subtopik dibuat otomatis dari pola lema, definisi, dan kelas lexfile WordNet. Kolom `candidate_match` membedakan:

- `lemma_match`: istilah lema cocok dengan pola subtopik dan definisinya juga memberi konteks terkait.
- `synset_synonym`: lema lain dalam synset yang sama dengan lema ber-cocok langsung.
- `definition_match`: kecocokan hanya berasal dari konteks definisi dan kelas lexfile; ini berisiko salah kategori dan harus diperiksa lebih dahulu.

Label tersebut adalah jejak metode, **bukan tingkat validasi**. Pengambilan sampai 3.000 membuat 11.202 dari 18.000 entri berada pada jalur `definition_match`; pemeriksaan bidang dan sense individual masih menjadi pekerjaan penting. Beberapa subtopik juga jauh di bawah kuota rencana dan sisanya dialihkan oleh generator ke subtopik lain. Periksa distribusi lengkap di `data/category_drafts/manifest.json`.

CEFR pada draft tampil beserta status rujukan/perkiraan. Setelah audit Mathematics tanggal 2 Desember, sumber lintas kategori berisi 1.577 kecocokan CEFR-J 1.5, 234 Octanove C1/C2 1.0, dan 16.189 estimasi/perkiraan bidang (termasuk kategori yang diaudit dengan metode berbeda). Kecocokan daftar umum tidak membuktikan tingkat kesulitan sense akademik/teknis. Seluruh 18.000 definisi Inggris memiliki draf terjemahan Indonesia OPUS-MT; terjemahan belum ditinjau editor dan bukan padanan lema final. Contoh Inggris/Indonesia belum tersedia.

## Status penggunaan di aplikasi dan pekerjaan review

Semua 18.000 record hadir sebagai kandidat di seed aktif V9 dengan ID tetap (`TEC`, `ENG`, `MAT`, `HUM`, `ART`, `SOC`). Asset statis `data/subject-translation-drafts-v1.js` berisi terjemahan Indonesia atas definisi OEWN untuk seluruh ID+lema yang cocok. Asset dimuat di memori aplikasi, sehingga enam koleksi (masing-masing 3.000) kini siap untuk permainan, Tantangan Harian, mastery, dan forecast. Kartu tetap memberi label “Kandidat · perlu ditinjau” dan “Draf mesin · perlu ditinjau”, serta menampilkan ID/atribusi OEWN dan CEFR. `meaning_id` runtime berisi terjemahan definisi lengkap, bukan selalu padanan lema singkat. Contoh Inggris/Indonesia belum tersedia. Terjemahan tidak disimpan pada record IndexedDB atau snapshot cloud; arti pribadi yang sudah ada tetap menang dan kata yang telah dihapus tidak dipulihkan.

Urutan review yang disarankan:

1. Editor memverifikasi relevansi bidang, sense definisi, ejaan, dan duplikasi konsep; prioritaskan seluruh baris `definition_match`.
2. Tinjau varian ejaan dan turunan kata supaya kuota tidak dipenuhi variasi redundan.
3. Tambahkan arti Indonesia sesuai sense dan kelas kata, contoh Inggris alami, serta terjemahan contoh. Minta peninjau bahasa memeriksa hasilnya.
4. Tentukan CEFR hanya setelah sumber/penilai yang sesuai tersedia.
5. Pertahankan atribusi OEWN CC BY 4.0 saat mengubah atau mengekspor data.

Riset CSV/JSON di `data/category_drafts/` tetap menyimpan jejak pemilahan, CEFR kandidat, dan kolom asal yang lebih rinci. Terjemahan runtime dipisahkan sebagai asset statis untuk menjaga ukuran IndexedDB, backup, dan sinkronisasi di bawah batas 20 MiB. Kartu menunjukkan arti/definisi Indonesia draft, level CEFR, kelas kata, kategori/topik, jenis kecocokan otomatis, definisi Inggris, dan atribusi sumber. Hitungan final dan kebijakan aman ada di `docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json`.

Migrasi V8 menambahkan record koleksi dengan `introduced_version: 8`. Migrasi V9 mengisi CEFR hanya bila record seed yang sama (ID dan lema cocok) belum memiliki level. Level dan kategori eksplisit yang sudah dipilih pengguna tetap ada; kata yang dihapus tidak dipulihkan. Jika ID/lema kandidat berbenturan dengan record pribadi, record pengguna menang dan seed duplikat dilewati. Tidak ada reset IndexedDB, progres, favorit, XP, riwayat, atau data akun.


## Terjemahan definisi Indonesia

Pada 1 Desember 2026, 18.000 definisi Inggris diterjemahkan secara offline memakai paket Argos `translate-en_id-1_9` (OPUS-MT English–Indonesian v1.0). Untuk memberi konteks sense, masukan yang diterjemahkan adalah definisi OEWN; teks hasil disajikan sebagai draf arti/definisi Indonesia. Implementasi model dapat menghasilkan terjemahan canggung, istilah yang tidak diterjemahkan, atau kesalahan makna; tidak ada klaim tinjauan penutur asli/leksikografer. Asset `data/subject-translation-drafts-v1.js` mencatat setiap ID, lema, dan arti draf serta hash model di dokumentasi audit.

Aplikasi hanya menambahkan arti draf di memori bila ID dan lema record yang masih ada cocok dengan seed. Arti pengguna yang sudah diisi tidak tertimpa. Asset tidak menambah `MASTER_VERSION`, tidak menulis terjemahan ke IndexedDB atau snapshot cloud, dan tidak menghidupkan kembali kata yang dihapus. Backup tetap ringkas; instalasi baru maupun pengguna lama menerima asset yang sama setelah cache aplikasi diperbarui. Contoh Inggris/Indonesia masih kosong dan tidak dipakai sebagai syarat latihan.

## Distribusi level CEFR yang kini tampil di kamus

| Kategori | A1 | A2 | B1 | B2 | C1 | C2 | Rujukan tepat kata+POS | Perkiraan bidang |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Technology | 44 | 167 | 229 | 361 | 2.184 | 15 | 260 | 2.740 |
| Engineering | 78 | 75 | 155 | 375 | 2.288 | 29 | 383 | 2.617 |
| Mathematics | 64 | 84 | 188 | 327 | 2.322 | 15 | 377 | 2.623 |
| Humanities | 54 | 58 | 81 | 73 | 1.832 | 902 | 314 | 2.686 |
| Arts | 35 | 35 | 62 | 50 | 1.622 | 1.196 | 215 | 2.785 |
| Social Sciences | 30 | 44 | 85 | 69 | 1.464 | 1.308 | 262 | 2.738 |
| **Total** | **305** | **463** | **800** | **1.255** | **11.712** | **3.465** | **1.811** | **16.189** |

Di antara 1.811 kecocokan rujukan, 1.577 berasal dari CEFR-J 1.5 dan 234 dari Octanove C1/C2 1.0. Kelas kata, definisi sumber dan ID synset tetap pada setiap entri. POS saat ini terutama noun: 17.200 noun, 447 verb, dan 353 adjective; pembagian tersebut mencerminkan dataset OEWN yang terpilih, bukan kuota POS yang seimbang. Draf terjemahan definisi Indonesia: 18.000/18.000; contoh Inggris dan terjemahan contoh: 0/18.000. Semua draf arti/CEFR/kategori harus diperiksa sebelum dianggap terverifikasi.

**Catatan penggunaan level:** CEFR mengukur kemahiran bahasa umum, bukan kompetensi di bidang STEM/humaniora. Level A1–C2 yang berasal dari daftar umum atau estimasi bidang harus dibaca sebagai petunjuk awal, bukan keputusan final per sense atau prasyarat keahlian. Semua kartu membedakan rujukan dan perkiraan serta menyediakan catatan bahwa sense masih perlu ditinjau.

Technology dan Engineering telah diaudit ulang pada 1 Desember 2026, disusul Mathematics pada 2 Desember. Rincian Technology ada di `docs/TECHNOLOGY_CEFR_AUDIT_2026-12-01.md` dan CSV review-nya; Engineering di `docs/ENGINEERING_CEFR_AUDIT_2026-12-01.md` dan CSV review-nya; Mathematics di `docs/MATHEMATICS_CEFR_AUDIT_2026-12-02.md` dan `data/category_drafts/mathematics/mathematics-cefr-review.csv`. Untuk Mathematics, 377 label cocok exact lemma+POS, 378 memakai estimasi korpus OANC, dan 2.245 tetap label C1 sementara karena tidak ditemukan rujukan/frekuensi yang cukup. Semua kecocokan exact masih perlu diperiksa terhadap sense khusus; seluruh level estimasi bukan klasifikasi resmi per sense.
