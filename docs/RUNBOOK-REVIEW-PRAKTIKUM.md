# Runbook: review praktikum

Praktikum (migrasi 0058) diperiksa orang dari tim Navika, bukan AI. Dokumen ini
untuk yang mengelola reviewer dan untuk reviewer itu sendiri.

## Menambah dan mencabut reviewer

Reviewer adalah akun Navika biasa yang didaftarkan di tabel `quest_reviewer`.
Tidak ada layar untuk ini; jalankan di Supabase Dashboard > SQL Editor:

```sql
select public.tambah_reviewer('alamat@email.id');   -- mendaftarkan
select public.hapus_reviewer('alamat@email.id');    -- mencabut
```

Akunnya harus sudah terdaftar di Navika lebih dulu. Melihat siapa saja yang
terdaftar:

```sql
select u.email, r.created_at
from public.quest_reviewer r join auth.users u on u.id = r.user_id
order by r.created_at;
```

## Alur

1. Tiap grup quest dikerjakan berurutan: pelajari Bekal, kerjakan semua quest
   grup itu, baru praktikum. Kartu Praktikum ada di akhir halaman grup dan
   terkunci sampai semua quest grup itu selesai (migrasi 0059); selama
   terkunci, tugasnya tetap bisa diintip.
2. Setelah terbuka, pengguna mengirim laporan (minimal 50 karakter) dan tautan
   hasil (opsional). Statusnya **Menunggu review**. Selama menunggu, kiriman
   masih boleh diperbaiki.
3. Reviewer membuka `/review` (tautannya muncul di layar Quest bagi akun
   reviewer), mencentang kriteria yang terpenuhi, lalu memutuskan:
   - **Luluskan**: hanya bisa kalau semua kriteria dicentang. Pengguna mendapat
     150 XP sekali, dan praktikumnya masuk Portofolio. Bintang 1 sampai 5 opsional.
   - **Minta revisi**: wajib bercatatan minimal 20 karakter.
4. Pengguna mendapat notifikasi. Kalau diminta revisi, ia memperbaiki dan
   mengirim ulang; kiriman kembali ke antrean sebagai percobaan berikutnya, dan
   reviewer melihat catatan percobaan sebelumnya.

Keputusan tidak bisa diubah dari layar. Yang sudah lulus tidak bisa dikirim
ulang.

## Sertifikat

Meluluskan sebuah praktikum otomatis menerbitkan sertifikatnya (migrasi 0060);
reviewer tidak perlu melakukan apa pun. Pengguna melihat tombol "Lihat
sertifikat" di kartu praktikumnya dan tautannya di Portofolio.

Tiap sertifikat punya kode `NVK-XXXX-XXXX-XXXX-XXXX` dan halaman
`/sertifikat/<kode>` yang bisa dibuka tanpa login oleh siapa pun yang memegang
tautannya. Halaman itu menampilkan nama pemilik, profesi, judul dan tugas
praktikum, kriteria, dan tanggal terbit; laporan dan tautan hasil tidak ikut.
Kode bisa dicek manual di `/sertifikat`. Karena meluluskan berarti menerbitkan
sertifikat atas nama Navika, luluskan hanya kalau semua kriteria benar-benar
terpenuhi.

Mencari sertifikat dari kodenya, atau melihat semuanya:

```sql
select * from public.sertifikat_publik('NVK-XXXX-XXXX-XXXX-XXXX');

select s.kode, s.profesi, s.jenis, s.judul, s.terbit_at
from public.quest_sertifikat s order by s.terbit_at desc;
```

Mencabut sertifikat yang terbit karena keliru meluluskan: belum ada layarnya.
Menghapus barisnya di `quest_sertifikat` membuat halamannya menjawab "tidak
ditemukan"; kiriman praktikumnya sendiri tetap berstatus lulus.

## Yang dilihat reviewer

Profesi, grup quest, tugas, kriteria, laporan, tautan, dan nomor percobaan.
Nama dan email pengirim tidak ditampilkan. Ini dijanjikan di Kebijakan Privasi,
jadi jangan diubah tanpa memperbarui kebijakannya lebih dulu.

Tautan hasil dibuat pengguna dan mengarah ke luar Navika. Buka dengan
kehati-hatian yang sama seperti tautan dari orang yang belum dikenal.

## Dari mana tugas dan kriterianya

Dari Bekal grup itu (`quest_materi.isi`: kunci `coba` dan `kriteria`), yang
disusun model bahasa sekali per profesi x grup. Keduanya disalin ke baris
kiriman saat pertama dikirim, jadi reviewer selalu memeriksa terhadap tugas
yang benar-benar dilihat pengguna. Kalau sebuah tugas atau kriteria ternyata
keliru, perbaiki `quest_materi.isi` untuk grup itu; kiriman yang sudah ada
tetap memakai salinan lamanya.

## Memantau antrean

```sql
select status, count(*), min(dikirim_at) as tertua
from public.quest_praktikum group by status;
```
