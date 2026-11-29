# Draf kosakata 18.000 untuk Technology, Engineering, Mathematics, Humanities, Arts, dan Social Sciences

Tanggal pembuatan: 30 November 2026  
Status: **18.000 kandidat kini dimuat dalam kamus aktif V4.7; belum diterjemahkan atau disetujui editorial.**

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

Setiap kategori berisi 3.000 lema unik; seluruh 18.000 lema juga unik setelah normalisasi sederhana huruf besar/kecil dan spasi tepi. Generator mengecualikan 3.064 entri seed lama dan 3.000 draf Science yang sudah ada. Ini adalah hitungan draf, bukan klaim bahwa 18.000 entri telah diterjemahkan atau disetujui pakar.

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

CEFR yang kebetulan cocok dengan daftar lokal dicatat beserta sumbernya; CEFR lain adalah estimasi awal. Arti Indonesia, contoh kalimat Inggris, dan terjemahan contoh sengaja dikosongkan. Dengan demikian, draf ini belum siap dipakai sebagai kamus pembelajar.

## Status penggunaan di aplikasi dan pekerjaan review

Semua 18.000 record hadir sebagai kandidat di seed aktif V8 dengan ID tetap (`TEC`, `ENG`, `MAT`, `HUM`, `ART`, `SOC`). Istilah dan definisi Inggris dapat dicari; kartu menandai “Kandidat · perlu ditinjau” dan “Terjemahan belum tersedia”, serta menampilkan ID/atribusi OEWN. Arti Indonesia, contoh, dan CEFR tidak dikarang atau diisi otomatis di seed aktif. Kandidat tanpa arti tidak tersedia di permainan, Tantangan Harian, hitungan mastery, atau forecast. Setelah editor menambahkan arti Indonesia melalui form kamus, record menjadi dapat dilatih; data kategori, definisi, dan sumber tetap tersimpan.

Urutan review yang disarankan:

1. Editor memverifikasi relevansi bidang, sense definisi, ejaan, dan duplikasi konsep; prioritaskan seluruh baris `definition_match`.
2. Tinjau varian ejaan dan turunan kata supaya kuota tidak dipenuhi variasi redundan.
3. Tambahkan arti Indonesia sesuai sense dan kelas kata, contoh Inggris alami, serta terjemahan contoh. Minta peninjau bahasa memeriksa hasilnya.
4. Tentukan CEFR hanya setelah sumber/penilai yang sesuai tersedia.
5. Pertahankan atribusi OEWN CC BY 4.0 saat mengubah atau mengekspor data.

Riset CSV/JSON di `data/category_drafts/` tetap menyimpan jejak pemilahan, CEFR kandidat, dan kolom asal yang lebih rinci; seed runtime memakai bentuk ringkas agar snapshot default tetap di bawah batas cloud sync 20 MiB. Hitungan final dan kebijakan migrasi ada di `docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json`.

Migrasi V8 hanya menambah record dengan `introduced_version: 8` yang tidak bentrok dengan ID/lema yang sudah tersimpan; kata terhapus tidak dipulihkan. Jika pengguna sudah memiliki lema yang sama, record pribadi yang ada dipertahankan dan seed duplikat dilewati. Tidak ada reset IndexedDB, progres, favorit, XP, riwayat, atau data akun.
