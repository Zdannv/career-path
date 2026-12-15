-- ===========================================================================
-- 0065_beasiswa_luar_negeri.sql
--
-- Beasiswa studi ke luar negeri di layar "Peluang & Tenggat" (0053).
--
-- Tim bertanya apakah info beasiswa luar negeri bisa masuk. Bisa: cukup
-- menambah baris kurasi di public.opportunities. Tidak ada kode baru dan
-- tidak ada panggilan AI, jadi biaya per pemakaian tetap Rp 0.
--
-- Aturan tanggal sama dengan 0053:
--   PASTI      tanggal resmi yang tertulis di laman penyelenggara
--   PERKIRAAN  rentang BULAN dari pola tahun lalu; date_note_id menyebut
--              tanggal tahun lalu. Layar menulis "Perkiraan ..." tanpa hitung
--              mundur.
-- Tanggal yang belum resmi tidak boleh ditulis seolah pasti: siswa bisa
-- melewatkan pendaftaran karena percaya pada Navika.
--
-- Semua baris dicocokkan dengan laman resmi penyelenggara pada 14 Desember
-- 2026 (checked_on). URL di kolom url adalah laman resmi, bukan agregator.
--
-- Sasaran:
--   jalur S1/D3     level SMA/SMK, min_grade 12 (siswa kelas 12 dan lulusan)
--   jalur S2/S3     level D4/S1/S2, min_semester 7 (lulusan dan mahasiswa
--                   tingkat akhir), seperti baris LPDP di 0053
--   butuh pengalaman kerja (Chevening, DAAD)  study_status 'sudah_lulus'
-- Program yang punya jalur S1 dan pascasarjana dipecah jadi dua baris, karena
-- min_grade dan min_semester berlaku untuk semua pengguna yang masih studi
-- dan tidak bisa digabung dalam satu baris.
--
-- Tidak dimasukkan:
--   IISMA                     laman resminya (iisma.kemdiktisaintek.go.id dan
--                             iisma.kemdikbud.go.id) tidak bisa dibuka saat
--                             dicek. Tambahkan setelah lamannya bisa dicek.
--   Beasiswa Indonesia Maju   tidak tercantum lagi di
--                             beasiswa.kemdiktisaintek.go.id. Jalur S1 luar
--                             negeri dari Kemdiktisaintek sekarang Beasiswa
--                             Garuda (ada di bawah).
--
-- Jalankan setelah 0064. Aman diulang.
-- ===========================================================================

begin;

insert into public.opportunities
  (code, kind, title_id, organizer_id, summary_id, audience_id, url,
   opens_on, closes_on, date_status, date_note_id,
   level_codes, study_status, min_grade, min_semester, industry_codes, checked_on)
values
  -- -------------------------------------------------------------------------
  -- Untuk siswa kelas 12 dan lulusan SMA/SMK
  -- -------------------------------------------------------------------------

  -- beasiswagaruda.kemdiktisaintek.go.id: lini masa di beranda dan buku
  -- panduan 2027 (syarat: kelas 12 tahun ajaran 2026/2027).
  ('GARUDA_LN_2027', 'BEASISWA',
   'Beasiswa Garuda Luar Negeri 2027',
   'Kemdiktisaintek dan LPDP',
   'Beasiswa pemerintah untuk kuliah S1 atau D4 di perguruan tinggi luar negeri. Negara dan kampus tujuan bisa dicari di lamannya. Ada Tes Bakat Skolastik 18-22 Januari 2027.',
   'Siswa SMA/SMK/MA kelas 12 tahun ajaran 2026/2027',
   'https://beasiswagaruda.kemdiktisaintek.go.id',
   date '2026-11-12', date '2027-01-04', 'PASTI',
   'Jadwal resmi: aplikasi dibuka 12 November 2026 dan ditutup 4 Januari 2027. Syarat nilai, tes IQ, dan bahasa ada di buku panduan 2027.',
   array['SMA','SMK'], 'sedang_studi', 12, null, null, date '2026-12-14'),

  -- id.emb-japan.go.jp/itpr_id/sch_gakubu.html: program 2027 (seleksi 2026)
  -- pendaftaran 1-19 April 2026.
  ('MEXT_GAKUBU_2028', 'BEASISWA',
   'Beasiswa MEXT Jepang: S1 (Gakubu) 2028',
   'Pemerintah Jepang (MEXT), lewat Kedutaan Besar Jepang',
   'Beasiswa pemerintah Jepang untuk kuliah S1 di universitas negeri di Jepang, didahului satu tahun sekolah persiapan bahasa Jepang. Seleksi 2027 untuk keberangkatan April 2028.',
   'Lulusan SMA/SMK sederajat, usia maksimal 24 tahun. Rapor yang dinilai kelas XI semester 1 sampai kelas XII semester 1.',
   'https://www.id.emb-japan.go.jp/itpr_id/sch_gakubu.html',
   date '2027-04-01', date '2027-04-30', 'PERKIRAAN',
   'Jadwal seleksi 2027 belum diumumkan. Tahun lalu pendaftaran 1-19 April 2026.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-14'),

  -- sch_kosen.html dan sch_senshu.html: program 2027 pendaftaran
  -- 20 April-10 Mei 2026, keduanya.
  ('MEXT_KOSEN_SENSHU_2028', 'BEASISWA',
   'Beasiswa MEXT Jepang: Kosen dan Senshu (setingkat diploma) 2028',
   'Pemerintah Jepang (MEXT), lewat Kedutaan Besar Jepang',
   'Beasiswa pemerintah Jepang untuk sekolah teknik (Kosen) atau sekolah kejuruan setingkat diploma (Senshu) di Jepang. Seleksi 2027 untuk keberangkatan April 2028.',
   'Lulusan SMA/SMK sederajat, usia maksimal 24 tahun. Kosen khusus jurusan IPA; rapor yang dinilai semester 4 dan 5.',
   'https://www.id.emb-japan.go.jp/itpr_id/sch.html',
   date '2027-04-01', date '2027-05-31', 'PERKIRAAN',
   'Jadwal seleksi 2027 belum diumumkan. Tahun lalu pendaftaran Kosen dan Senshu 20 April-10 Mei 2026.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-14'),

  -- studyinkorea.go.kr: jalur kedutaan dibuka September, jalur universitas
  -- September-November. Pengumuman Kedutaan Korea di Jakarta untuk GKS S1
  -- 2026: berkas paling lambat 17 Oktober 2025. Siklus GKS S1 2027 sudah
  -- lewat (September-Oktober 2026), jadi yang berikutnya GKS S1 2028.
  ('GKS_S1_2028', 'BEASISWA',
   'Global Korea Scholarship (GKS) S1 2028',
   'Pemerintah Korea Selatan (NIIED)',
   'Beasiswa pemerintah Korea Selatan untuk kuliah D3 atau S1 di Korea, diawali satu tahun kursus bahasa Korea. Daftar lewat Kedutaan Besar Korea di Jakarta atau langsung lewat universitas.',
   'Siswa kelas 12 dan lulusan SMA/SMK berusia di bawah 25 tahun',
   'https://www.studyinkorea.go.kr',
   date '2027-09-01', date '2027-10-31', 'PERKIRAAN',
   'Jadwal belum diumumkan. Biasanya jalur kedutaan dibuka September; untuk GKS S1 2026, Kedutaan Korea di Jakarta menutup berkas 17 Oktober 2025.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-14'),

  -- turkiyeburslari.gov.tr/calendar: "General Application Period
  -- January 10 - February 20" tanpa tahun. /scholarshipsprograms: lulusan
  -- atau yang lulus sebelum Agustus; S1 di bawah 21 tahun, nilai 70%.
  ('TURKIYE_BURSLARI_2027_S1', 'BEASISWA',
   'Türkiye Bursları 2027: D3 dan S1 di Turki',
   'Pemerintah Turki (YTB)',
   'Beasiswa pemerintah Turki untuk kuliah D3 atau S1 di universitas di Turki. Pendaftaran daring dan gratis.',
   'Siswa kelas 12 yang lulus sebelum Agustus dan lulusan SMA/SMK, usia di bawah 21 tahun, nilai minimal 70%',
   'https://www.turkiyeburslari.gov.tr',
   date '2027-01-01', date '2027-02-28', 'PERKIRAAN',
   'Tanggal 2027 belum diumumkan. Kalender di laman resmi menyebut pendaftaran umum 10 Januari-20 Februari setiap tahun.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-14'),

  -- stipendiumhungaricum.hu: Call for Applications 2027/2028 (BA/MA/OTM),
  -- bagian 3.1: tenggat 15 Januari 2027 pukul 14.00 CET. Indonesia ada di
  -- daftar Sending Partner (bagian 2.1). Pelamar di bawah 18 tahun per
  -- 31 Agustus 2027 tidak boleh mendaftar. Berita 11 Desember 2026: sistem
  -- pendaftaran "will open soon".
  ('SH_2027_S1', 'BEASISWA',
   'Stipendium Hungaricum 2027/2028: S1 di Hungaria',
   'Pemerintah Hungaria (Tempus Public Foundation)',
   'Beasiswa pemerintah Hungaria untuk kuliah S1 atau magister satu jenjang (misalnya kedokteran) di Hungaria. Indonesia termasuk negara pengirim; lamaran juga harus dinominasikan lembaga pengirim di Indonesia.',
   'Siswa SMA/SMK di semester terakhir (kelas 12) dan lulusan SMA/SMK, berusia minimal 18 tahun pada 31 Agustus 2027',
   'https://stipendiumhungaricum.hu',
   null, date '2027-01-15', 'PASTI',
   'Tenggat resmi 15 Januari 2027 pukul 14.00 waktu Eropa Tengah (20.00 WIB). Per 11 Desember 2026 sistem pendaftaran disebut segera dibuka. Lembaga pengirim di Indonesia bisa punya tenggat sendiri.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-14'),

  -- -------------------------------------------------------------------------
  -- Untuk lulusan dan mahasiswa tingkat akhir (S2 dan S3)
  -- -------------------------------------------------------------------------

  -- Sumber sama dengan SH_2027_S1. Ijazah S1 harus sudah ada paling lambat
  -- 1 Agustus 2027, jadi mahasiswa tingkat akhir boleh mendaftar.
  ('SH_2027_S2', 'BEASISWA',
   'Stipendium Hungaricum 2027/2028: S2 di Hungaria',
   'Pemerintah Hungaria (Tempus Public Foundation)',
   'Beasiswa pemerintah Hungaria untuk kuliah S2 di Hungaria. Indonesia termasuk negara pengirim; lamaran juga harus dinominasikan lembaga pengirim di Indonesia.',
   'Lulusan S1/D4 dan mahasiswa tingkat akhir yang memegang ijazah paling lambat 1 Agustus 2027',
   'https://stipendiumhungaricum.hu',
   null, date '2027-01-15', 'PASTI',
   'Tenggat resmi 15 Januari 2027 pukul 14.00 waktu Eropa Tengah (20.00 WIB). Per 11 Desember 2026 sistem pendaftaran disebut segera dibuka. Lembaga pengirim di Indonesia bisa punya tenggat sendiri.',
   array['D4','S1'], null, null, 7, null, date '2026-12-14'),

  -- aminef.or.id, halaman Fulbright Master's dan Doctoral: keduanya
  -- "February 15, 2027, at 23:59 WIB (GMT+7)". Tanggal buka tidak disebut.
  ('FULBRIGHT_2027', 'BEASISWA',
   'Fulbright S2 dan S3 di Amerika Serikat',
   'AMINEF (Komisi Fulbright di Indonesia)',
   'Beasiswa Fulbright untuk kuliah S2 atau S3 di Amerika Serikat. Pendaftaran lewat portal AMINEF.',
   'Lulusan S1/D4 (untuk S2) atau S2 (untuk S3) dengan IPK minimal 3,0 dan skor tes bahasa Inggris',
   'https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/',
   null, date '2027-02-15', 'PASTI',
   'Tenggat resmi 15 Februari 2027 pukul 23.59 WIB, untuk program S2 maupun S3.',
   array['D4','S1','S2'], null, null, 7, null, date '2026-12-14'),

  -- studyinkorea.go.kr: GKS pascasarjana diumumkan Februari, berkas
  -- Februari-Maret; harus sudah lulus S1 atau S2, di bawah 40 tahun.
  -- Tanggal tahun lalu khusus Indonesia tidak ditemukan di laman resmi.
  ('GKS_PASCA_2027', 'BEASISWA',
   'Global Korea Scholarship (GKS) S2 dan S3 2027',
   'Pemerintah Korea Selatan (NIIED)',
   'Beasiswa pemerintah Korea Selatan untuk S2 atau S3 di Korea, diawali satu tahun kursus bahasa Korea. Daftar lewat Kedutaan Besar Korea di Jakarta atau langsung lewat universitas.',
   'Lulusan S1/D4 (untuk S2) dan S2 (untuk S3) berusia di bawah 40 tahun',
   'https://www.studyinkorea.go.kr',
   date '2027-02-01', date '2027-03-31', 'PERKIRAAN',
   'Jadwal 2027 belum diumumkan. Menurut laman Study in Korea, pengumuman terbit Februari dan berkas diserahkan Februari-Maret.',
   array['D4','S1','S2'], null, null, 7, null, date '2026-12-14'),

  -- Sumber sama dengan TURKIYE_BURSLARI_2027_S1. S2 di bawah 30 tahun,
  -- S3 di bawah 35 tahun, nilai 75%.
  ('TURKIYE_BURSLARI_2027_PASCA', 'BEASISWA',
   'Türkiye Bursları 2027: S2 dan S3 di Turki',
   'Pemerintah Turki (YTB)',
   'Beasiswa pemerintah Turki untuk kuliah S2 atau S3 di universitas di Turki. Pendaftaran daring dan gratis.',
   'Lulusan dan mahasiswa tingkat akhir S1/D4 (S2, usia di bawah 30 tahun) atau S2 (S3, di bawah 35 tahun), nilai minimal 75%',
   'https://www.turkiyeburslari.gov.tr',
   date '2027-01-01', date '2027-02-28', 'PERKIRAAN',
   'Tanggal 2027 belum diumumkan. Kalender di laman resmi menyebut pendaftaran umum 10 Januari-20 Februari setiap tahun.',
   array['D4','S1','S2'], null, null, 7, null, date '2026-12-14'),

  -- australiaawardsindonesia.org, halaman Important Dates: "for study
  -- commencing in Australia in 2028", dibuka 1 Februari 2027, ditutup
  -- 28 April 2027 (11.00 WIB).
  ('AAS_2028', 'BEASISWA',
   'Australia Awards Scholarships 2028: S2 dan S3 di Australia',
   'Pemerintah Australia',
   'Beasiswa pemerintah Australia untuk S2 atau S3 di perguruan tinggi di Australia, untuk studi yang dimulai tahun 2028.',
   'Lulusan S1/D4 (untuk S2) dan S2 (untuk S3) yang berpotensi ikut membangun Indonesia',
   'https://www.australiaawardsindonesia.org',
   date '2027-02-01', date '2027-04-28', 'PASTI',
   'Jadwal resmi untuk studi mulai 2028: dibuka 1 Februari 2027, ditutup 28 April 2027 pukul 11.00 WIB.',
   array['D4','S1','S2'], null, null, 7, null, date '2026-12-14'),

  -- eacea.ec.europa.eu, katalog Erasmus Mundus: tidak ada tenggat tunggal;
  -- "Most master's programmes require applications to be submitted between
  -- October and January for courses commencing the following academic year."
  ('ERASMUS_MUNDUS_2027', 'BEASISWA',
   'Erasmus Mundus 2027: S2 di Eropa',
   'Uni Eropa (EACEA)',
   'Program S2 bersama dari gabungan universitas di beberapa negara Eropa. Beasiswa dan cara daftar diatur masing-masing program; daftar programnya ada di katalog resmi.',
   'Lulusan S1/D4 dan mahasiswa tingkat akhir yang menyiapkan S2',
   'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en',
   date '2026-10-01', date '2027-01-31', 'PERKIRAAN',
   'Tidak ada tenggat tunggal dan sebagian program sudah tutup. Menurut katalog resmi, kebanyakan program menerima lamaran Oktober-Januari untuk kuliah mulai tahun ajaran berikutnya.',
   array['D4','S1'], null, null, 7, null, date '2026-12-14'),

  -- chevening.org: pendaftaran 2027/2028 "now closed"; timeline: dibuka
  -- Agustus 2026, ditutup Oktober 2026. Halaman work experience: minimal
  -- 2.800 jam kerja setelah lulus S1, dalam minimal dua tahun.
  ('CHEVENING_2028', 'BEASISWA',
   'Chevening 2028/2029: S2 di Inggris',
   'Pemerintah Inggris (Chevening)',
   'Beasiswa pemerintah Inggris untuk S2 satu tahun di universitas di Inggris.',
   'Lulusan S1/D4 dengan pengalaman kerja minimal 2.800 jam (sekitar dua tahun) setelah lulus',
   'https://www.chevening.org/scholarship/indonesia/',
   date '2027-08-01', date '2027-10-31', 'PERKIRAAN',
   'Pendaftaran 2027/2028 sudah ditutup. Jadwal berikutnya belum diumumkan; tahun lalu dibuka Agustus dan ditutup Oktober 2026.',
   array['D4','S1','S2'], 'sudah_lulus', null, null, null, date '2026-12-14'),

  -- daad-indonesia.org (daad.id dialihkan ke sini), halaman "DAAD
  -- Scholarships for Indonesia": tidak ada tenggat bersama; program S2
  -- butuh minimal dua tahun pengalaman kerja. Tanpa tanggal, jadi layar
  -- menampilkannya tanpa jadwal dan tidak menaikkannya ke Beranda.
  ('DAAD_INDONESIA', 'BEASISWA',
   'Beasiswa DAAD: S2 dan S3 di Jerman',
   'DAAD (Layanan Pertukaran Akademik Jerman)',
   'Kumpulan beasiswa DAAD untuk S2 dan S3 di Jerman, antara lain Study Scholarships, EPOS, Helmut-Schmidt, dan Research Grants untuk doktoral.',
   'Lulusan S1/D4 dengan pengalaman kerja minimal dua tahun (untuk S2) dan lulusan S2 (untuk S3)',
   'https://www.daad-indonesia.org/en/find-funding/daad-scholarships-for-indonesia/',
   null, null, 'PERKIRAAN',
   'Tidak ada tenggat bersama: tiap program punya tenggat sendiri. Cek tenggat terbaru di laman DAAD Indonesia sebelum menyiapkan berkas.',
   array['D4','S1','S2'], 'sudah_lulus', null, null, null, date '2026-12-14'),

  -- sch_rs.html: Research Student 2027 pendaftaran 1-22 April 2026;
  -- lulusan D4/S1/S2, usia maksimal 34 tahun.
  ('MEXT_RS_2028', 'BEASISWA',
   'Beasiswa MEXT Jepang: Research Student (S2/S3) 2028',
   'Pemerintah Jepang (MEXT), lewat Kedutaan Besar Jepang',
   'Beasiswa pemerintah Jepang untuk riset dan studi S2 atau S3 di universitas di Jepang. Seleksi 2027 untuk keberangkatan tahun 2028.',
   'Lulusan D4/S1/S2 berusia maksimal 34 tahun, dengan IPK dan sertifikat bahasa Inggris atau Jepang sesuai syarat',
   'https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html',
   date '2027-04-01', date '2027-04-30', 'PERKIRAAN',
   'Jadwal seleksi 2027 belum diumumkan. Tahun lalu pendaftaran 1-22 April 2026.',
   array['D4','S1','S2'], null, null, 7, null, date '2026-12-14')
on conflict (code) do update set
  kind = excluded.kind, title_id = excluded.title_id, organizer_id = excluded.organizer_id,
  summary_id = excluded.summary_id, audience_id = excluded.audience_id, url = excluded.url,
  level_codes = excluded.level_codes, study_status = excluded.study_status,
  min_grade = excluded.min_grade, min_semester = excluded.min_semester,
  industry_codes = excluded.industry_codes
  -- Seperti 0053: tanggal, date_status, date_note_id, dan checked_on TIDAK
  -- ditimpa saat migrasi diulang, supaya jadwal resmi yang sudah diisi tim
  -- tidak kembali menjadi perkiraan.
;

-- ---------------------------------------------------------------------------
-- Penjaga
-- ---------------------------------------------------------------------------
do $$
declare
  kode text[] := array[
    'GARUDA_LN_2027', 'MEXT_GAKUBU_2028', 'MEXT_KOSEN_SENSHU_2028',
    'GKS_S1_2028', 'TURKIYE_BURSLARI_2027_S1', 'SH_2027_S1',
    'SH_2027_S2', 'FULBRIGHT_2027', 'GKS_PASCA_2027',
    'TURKIYE_BURSLARI_2027_PASCA', 'AAS_2028', 'ERASMUS_MUNDUS_2027',
    'CHEVENING_2028', 'DAAD_INDONESIA', 'MEXT_RS_2028'];
  n int;
begin
  select count(*) into n
  from public.opportunities
  where code = any (kode) and kind = 'BEASISWA';
  if n <> cardinality(kode) then
    raise exception '0065: hanya % dari % beasiswa luar negeri yang masuk', n, cardinality(kode);
  end if;

  -- Perkiraan hanya boleh berupa rentang bulan penuh, dan harus menyebut
  -- dari mana perkiraannya. Tanggal yang tampak spesifik di baris PERKIRAAN
  -- akan terbaca seperti jadwal resmi.
  select count(*) into n
  from public.opportunities
  where code = any (kode) and date_status = 'PERKIRAAN'
    and (   (opens_on is not null and opens_on <> date_trunc('month', opens_on)::date)
         or (closes_on is not null
             and closes_on <> (date_trunc('month', closes_on) + interval '1 month - 1 day')::date)
         or coalesce(btrim(date_note_id), '') = '');
  if n > 0 then
    raise exception '0065: % baris PERKIRAAN bukan rentang bulan penuh atau tanpa catatan tanggal', n;
  end if;

  -- Sasaran harus jelas: tiap baris punya jenjang, dan jalur S1 serta
  -- pascasarjana tidak tercampur dalam satu baris.
  select count(*) into n
  from public.opportunities
  where code = any (kode)
    and (level_codes is null
         or (level_codes && array['SMA','SMK'] and level_codes && array['D4','S1','S2']));
  if n > 0 then raise exception '0065: % baris tanpa jenjang atau jenjangnya tercampur', n; end if;

  select count(*) into n
  from public.opportunities o, unnest(o.level_codes) lv
  where o.code = any (kode)
    and not exists (select 1 from public.education_levels el where el.code = lv);
  if n > 0 then raise exception '0065: % jenjang sasaran tidak dikenal', n; end if;

  perform public.peluang_state();

  raise notice '0065: % beasiswa luar negeri (% bertanggal pasti, % perkiraan, % tanpa jadwal)',
    cardinality(kode),
    (select count(*) from public.opportunities where code = any (kode) and date_status = 'PASTI'),
    (select count(*) from public.opportunities
      where code = any (kode) and date_status = 'PERKIRAAN' and (opens_on is not null or closes_on is not null)),
    (select count(*) from public.opportunities
      where code = any (kode) and opens_on is null and closes_on is null);
end $$;

commit;

-- ---------------------------------------------------------------------------
-- Begitu jadwal resmi terbit, ubah satu baris (jalankan manual, bukan bagian
-- dari migrasi). Contoh untuk Türkiye Bursları:
--
--   update public.opportunities set
--     opens_on = date '2027-01-10', closes_on = date '2027-02-20',
--     date_status = 'PASTI', date_note_id = null, checked_on = current_date
--   where code in ('TURKIYE_BURSLARI_2027_S1', 'TURKIYE_BURSLARI_2027_PASCA');
-- ---------------------------------------------------------------------------
