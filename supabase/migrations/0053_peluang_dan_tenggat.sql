-- ===========================================================================
-- 0053_peluang_dan_tenggat.sql
--
-- Layar "Peluang & Tenggat": hal di luar Navika yang punya tanggal, disaring
-- menurut jenjang dan profesi pilihan pengguna.
--
-- Partisipan usability test bilang tidak ada urgensi untuk kembali. Quest
-- tidak punya tenggat; seleksi masuk kampus, beasiswa, dan magang punya.
-- Layar ini meminjam urgensi dari dunia nyata, bukan membuat-buat hitung
-- mundur sendiri.
--
-- Tiga isi:
--   1. opportunities   daftar kurasi tim (seleksi masuk, beasiswa, magang, ...)
--   2. user_deadlines  yang disimpan pengguna, dan tenggat yang ia tulis sendiri
--   3. lisensi dan sertifikasi profesi pilihan -- datanya sudah ada sejak 0028,
--      di sini hanya dibacakan untuk profesi yang sedang dituju
--
-- ---------------------------------------------------------------------------
-- Tanggal PASTI dan tanggal PERKIRAAN
-- ---------------------------------------------------------------------------
-- Saat migrasi ini ditulis (7 Desember 2026) jadwal resmi 2027 untuk SNBP,
-- UTBK-SNBT, KIP Kuliah, dan LPDP BELUM diumumkan. Menulis tanggal karangan di
-- sini berbahaya: siswa bisa melewatkan pendaftaran karena percaya pada Navika.
--
-- Karena itu tiap baris membawa date_status:
--   PASTI      opens_on/closes_on adalah tanggal resmi dari penyelenggara
--   PERKIRAAN  opens_on/closes_on hanya rentang BULAN dari pola tahun lalu;
--              layar menampilkannya sebagai "Perkiraan Februari 2027" tanpa
--              hitung mundur, dan date_note_id menyebut tanggal tahun lalu
--
-- Begitu jadwal resmi keluar, cukup satu UPDATE per baris (tanggal, date_status
-- = 'PASTI', checked_on). Contohnya ada di bagian paling bawah file ini.
--
-- Baris awal sengaja sedikit dan hanya program nasional yang lamannya sudah
-- dicek. Menambah peluang = menambah baris; tidak perlu mengubah kode.
--
-- Jalankan setelah 0052. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Daftar kurasi
-- ---------------------------------------------------------------------------
create table if not exists public.opportunities (
  code           text primary key,
  kind           text not null,
  title_id       text not null,
  organizer_id   text not null,
  summary_id     text not null,
  -- Untuk siapa, dalam kalimat yang bisa langsung ditampilkan.
  audience_id    text not null,
  url            text not null,
  opens_on       date,
  closes_on      date,
  date_status    text not null default 'PERKIRAAN',
  date_note_id   text,
  -- Sasaran. NULL berarti tidak dibatasi.
  level_codes    text[],
  study_status   text,
  -- Kelas atau semester minimum, hanya diperiksa untuk yang masih studi:
  -- SNBP untuk kelas 12, LPDP baru relevan bagi mahasiswa tingkat akhir.
  min_grade      smallint,
  min_semester   smallint,
  industry_codes text[],
  is_active      boolean not null default true,
  -- Kapan terakhir dicocokkan dengan laman resminya.
  checked_on     date not null,
  constraint chk_opp_kind check (kind in
    ('SELEKSI_MASUK','BEASISWA','MAGANG','LOMBA','SERTIFIKASI','PROGRAM')),
  constraint chk_opp_url check (url like 'https://%'),
  constraint chk_opp_date_status check (date_status in ('PASTI','PERKIRAAN')),
  constraint chk_opp_study_status check
    (study_status is null or study_status in ('sedang_studi','sudah_lulus')),
  constraint chk_opp_rentang check
    (opens_on is null or closes_on is null or closes_on >= opens_on),
  -- Tanggal pasti harus benar-benar punya tanggal.
  constraint chk_opp_pasti check
    (date_status <> 'PASTI' or opens_on is not null or closes_on is not null)
);

comment on table public.opportunities is
  'Peluang kurasi tim (seleksi masuk, beasiswa, magang, lomba, sertifikasi). date_status PERKIRAAN berarti tanggalnya rentang bulan dari pola tahun lalu, bukan jadwal resmi.';

alter table public.opportunities enable row level security;
drop policy if exists opportunities_read_all on public.opportunities;
create policy opportunities_read_all on public.opportunities
  for select to anon, authenticated using (is_active);

insert into public.opportunities
  (code, kind, title_id, organizer_id, summary_id, audience_id, url,
   opens_on, closes_on, date_status, date_note_id,
   level_codes, study_status, min_grade, min_semester, industry_codes, checked_on)
values
  ('SNBP_2027', 'SELEKSI_MASUK',
   'SNBP 2027 (Seleksi Nasional Berdasarkan Prestasi)',
   'Panitia SNPMB',
   'Jalur masuk perguruan tinggi negeri tanpa tes, berdasarkan nilai rapor dan prestasi. Butuh akun SNPMB siswa dan sekolah yang mengisi PDSS.',
   'Siswa SMA/SMK kelas 12',
   'https://snpmb.id',
   date '2027-02-01', date '2027-02-28', 'PERKIRAAN',
   'Jadwal 2027 belum diumumkan. Tahun lalu pendaftaran 3-18 Februari 2026.',
   array['SMA','SMK'], 'sedang_studi', 12, null, null, date '2026-12-07'),

  ('SNBT_2027', 'SELEKSI_MASUK',
   'UTBK-SNBT 2027 (Seleksi Nasional Berdasarkan Tes)',
   'Panitia SNPMB',
   'Jalur masuk perguruan tinggi negeri lewat ujian tulis berbasis komputer (UTBK). Pendaftaran dan pembayaran lewat portal SNPMB.',
   'Siswa SMA/SMK kelas 12 dan lulusan baru',
   'https://snpmb.id',
   date '2027-03-01', date '2027-04-30', 'PERKIRAAN',
   'Jadwal 2027 belum diumumkan. Tahun lalu pendaftaran 25 Maret-7 April 2026.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-07'),

  ('KIPK_2027', 'BEASISWA',
   'KIP Kuliah 2027',
   'Kemdiktisaintek',
   'Bantuan biaya kuliah dan biaya hidup dari pemerintah untuk calon mahasiswa dari keluarga kurang mampu. Akun KIP Kuliah dibuat sebelum mendaftar SNBP atau SNBT.',
   'Siswa SMA/SMK kelas 12 dan lulusan baru',
   'https://kip-kuliah.kemdiktisaintek.go.id',
   date '2027-02-01', null, 'PERKIRAAN',
   'Jadwal 2027 belum diumumkan. Tahun lalu pendaftaran akun dibuka 3 Februari 2026.',
   array['SMA','SMK'], null, 12, null, null, date '2026-12-07'),

  ('LPDP_2027_T1', 'BEASISWA',
   'Beasiswa LPDP Reguler 2027 (Tahap 1)',
   'LPDP, Kementerian Keuangan',
   'Beasiswa penuh pemerintah untuk studi S2 dan S3 di dalam maupun luar negeri.',
   'Lulusan D4/S1 dan S2, serta mahasiswa tingkat akhir yang menyiapkan studi lanjut',
   'https://lpdp.kemenkeu.go.id',
   date '2027-01-01', date '2027-02-28', 'PERKIRAAN',
   'Jadwal 2027 belum diumumkan. Tahun lalu Tahap 1 dibuka 22 Januari-23 Februari 2026.',
   array['D4','S1','S2'], null, null, 7, null, date '2026-12-07'),

  ('MAGANGHUB', 'MAGANG',
   'Magang Nasional (MagangHub Kemnaker)',
   'Kementerian Ketenagakerjaan',
   'Program magang di perusahaan mitra yang dibuka per gelombang. Syarat peserta dan jadwal tiap gelombang diumumkan di laman resminya.',
   'Lulusan baru perguruan tinggi',
   'https://maganghub.kemnaker.go.id',
   null, null, 'PERKIRAAN',
   'Dibuka per gelombang. Pada 2026 pendaftaran peserta antara lain 15-28 Juli dan 3-8 September.',
   array['D1','D2','D3','D4','S1'], 'sudah_lulus', null, null, null, date '2026-12-07')
on conflict (code) do update set
  kind = excluded.kind, title_id = excluded.title_id, organizer_id = excluded.organizer_id,
  summary_id = excluded.summary_id, audience_id = excluded.audience_id, url = excluded.url,
  level_codes = excluded.level_codes, study_status = excluded.study_status,
  min_grade = excluded.min_grade, min_semester = excluded.min_semester,
  industry_codes = excluded.industry_codes
  -- Tanggal, date_status, date_note_id, dan checked_on TIDAK ditimpa saat
  -- migrasi diulang: begitu tim mengisinya dengan jadwal resmi, menjalankan
  -- ulang file ini tidak boleh mengembalikannya ke perkiraan.
;

-- ---------------------------------------------------------------------------
-- 2. Simpanan dan tenggat pribadi
--
--    Satu tabel, dua bentuk baris:
--      menyimpan peluang kurasi   opportunity_code terisi, title/due_on kosong
--      tenggat tulisan sendiri    opportunity_code kosong, title/due_on terisi
-- ---------------------------------------------------------------------------
create table if not exists public.user_deadlines (
  id               bigint generated always as identity primary key,
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  opportunity_code text references public.opportunities(code) on delete cascade,
  title            text,
  due_on           date,
  done_at          timestamptz,
  created_at       timestamptz not null default now(),
  constraint chk_ud_bentuk check (
    (opportunity_code is not null and title is null and due_on is null)
    or
    (opportunity_code is null and due_on is not null
     and char_length(btrim(coalesce(title, ''))) between 3 and 120)
  )
);

create unique index if not exists uq_user_deadline_peluang
  on public.user_deadlines (user_id, opportunity_code) where opportunity_code is not null;
create index if not exists idx_user_deadlines_user on public.user_deadlines (user_id, due_on);

comment on table public.user_deadlines is
  'Peluang yang disimpan pengguna (opportunity_code terisi) dan tenggat yang ditulisnya sendiri (title + due_on terisi).';

alter table public.user_deadlines enable row level security;

drop policy if exists "tenggat sendiri: baca" on public.user_deadlines;
create policy "tenggat sendiri: baca" on public.user_deadlines
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "tenggat sendiri: tambah" on public.user_deadlines;
create policy "tenggat sendiri: tambah" on public.user_deadlines
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "tenggat sendiri: ubah" on public.user_deadlines;
create policy "tenggat sendiri: ubah" on public.user_deadlines
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "tenggat sendiri: hapus" on public.user_deadlines;
create policy "tenggat sendiri: hapus" on public.user_deadlines
  for delete to authenticated using (user_id = auth.uid());

-- Yang boleh diubah hanya tanda selesai. Judul dan tanggal tenggat pribadi
-- diganti dengan menghapus lalu menulis ulang; itu menutup kemungkinan baris
-- simpanan diubah jadi menunjuk peluang lain lewat REST.
revoke all on public.user_deadlines from anon, authenticated;
grant select, delete on public.user_deadlines to authenticated;
grant insert (opportunity_code, title, due_on) on public.user_deadlines to authenticated;
grant update (done_at) on public.user_deadlines to authenticated;

-- Batas wajar supaya tabel ini tidak bisa dipakai menimbun data lewat REST.
create or replace function public.user_deadlines_batas()
returns trigger
language plpgsql security definer set search_path to 'public', 'auth' as $$
begin
  if (select count(*) from public.user_deadlines where user_id = new.user_id) >= 60 then
    raise exception 'user_deadlines: Daftar tenggatmu sudah penuh (60). Hapus yang sudah lewat dulu.';
  end if;
  new.title := nullif(btrim(coalesce(new.title, '')), '');
  return new;
end $$;

drop trigger if exists user_deadlines_batas on public.user_deadlines;
create trigger user_deadlines_batas
  before insert on public.user_deadlines
  for each row execute function public.user_deadlines_batas();

-- ---------------------------------------------------------------------------
-- 3. Isi layar
--
--    Satu daftar untuk peluang kurasi dan tenggat pribadi, supaya layar,
--    Beranda, dan ringkasan email (0056) mengurutkannya dengan cara yang sama.
--
--    fase:
--      DIBUKA        sudah dibuka dan belum ditutup
--      SEGERA        belum dibuka
--      TANPA_JADWAL  tidak punya tanggal (dibuka per gelombang)
--      LEWAT         tenggat pribadi yang terlewat dan belum ditandai selesai
--    Peluang kurasi yang sudah ditutup tidak dikembalikan sama sekali.
--
--    hari_lagi hanya diisi untuk tanggal PASTI. Menghitung mundur ke tanggal
--    perkiraan memberi kesan presisi yang tidak ada.
-- ---------------------------------------------------------------------------
create or replace function public.peluang_state()
returns table (
  sumber          text,
  tenggat_id      bigint,
  code            text,
  kind            text,
  judul           text,
  penyelenggara   text,
  ringkasan       text,
  sasaran         text,
  url             text,
  buka            date,
  tutup           date,
  status_tanggal  text,
  catatan_tanggal text,
  dicek           date,
  fase            text,
  tanggal_acuan   date,
  hari_lagi       integer,
  relevan         boolean,
  disimpan        boolean,
  selesai         boolean
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with t as (select (now() at time zone 'Asia/Jakarta')::date as hari),
  me as (
    select p.education_level_code as lv, p.graduation_status as st,
           p.grade_level as kelas, p.semester as smt, p.is_final_semester as akhir
    from public.profiles p where p.user_id = auth.uid()
  ),
  industri as (
    select ci.industry_code
    from public.career_industries ci
    where ci.career_id = public.profesi_pilihan()
  ),
  o as (
    select o.*,
           -- Perkiraan tanpa tanggal tutup dianggap berakhir empat bulan
           -- setelah dibuka; tanpa ini ia menggantung selamanya kalau tim
           -- lupa memperbaruinya.
           coalesce(o.closes_on,
                    case when o.opens_on is not null and o.date_status = 'PERKIRAAN'
                         then o.opens_on + 120 end) as tutup_efektif
    from public.opportunities o
    where o.is_active
  ),
  kurasi as (
    select
      'KURASI'::text as sumber, d.id as tenggat_id, o.code, o.kind,
      o.title_id, o.organizer_id, o.summary_id, o.audience_id, o.url,
      o.opens_on, o.closes_on, o.date_status, o.date_note_id, o.checked_on,
      case
        when o.opens_on is null and o.closes_on is null then 'TANPA_JADWAL'
        when o.opens_on is not null and o.opens_on > t.hari then 'SEGERA'
        else 'DIBUKA'
      end as fase,
      case
        when o.opens_on is not null and o.opens_on > t.hari then o.opens_on
        else o.closes_on
      end as acuan,
      -- Profil yang belum lengkap (jenjang kosong) membuat perbandingannya
      -- NULL; itu dihitung "belum tentu relevan", bukan relevan.
      coalesce(
        (o.level_codes is null or (select lv from me) = any (o.level_codes))
        and (o.study_status is null or (select st from me) = o.study_status)
        and (o.min_grade is null
             or (select st from me) is distinct from 'sedang_studi'
             or coalesce((select kelas from me), 0) >= o.min_grade)
        and (o.min_semester is null
             or (select st from me) is distinct from 'sedang_studi'
             or coalesce((select akhir from me), false)
             or coalesce((select smt from me), 0) >= o.min_semester)
        and (o.industry_codes is null
             or exists (select 1 from industri i where i.industry_code = any (o.industry_codes))),
        false) as relevan,
      d.id is not null as disimpan,
      d.done_at is not null as selesai
    from o
    cross join t
    left join public.user_deadlines d
           on d.opportunity_code = o.code and d.user_id = auth.uid()
    where o.tutup_efektif is null or o.tutup_efektif >= t.hari
  ),
  pribadi as (
    select
      'PRIBADI'::text, d.id, null::text, 'PRIBADI'::text,
      d.title, null::text, null::text, null::text, null::text,
      null::date, d.due_on, 'PASTI'::text, null::text, null::date,
      case when d.done_at is null and d.due_on < t.hari then 'LEWAT' else 'DIBUKA' end,
      d.due_on,
      true, true, d.done_at is not null
    from public.user_deadlines d
    cross join t
    where d.user_id = auth.uid() and d.opportunity_code is null
  ),
  semua as (select * from kurasi union all select * from pribadi)
  select
    s.sumber, s.tenggat_id, s.code, s.kind,
    s.title_id, s.organizer_id, s.summary_id, s.audience_id, s.url,
    s.opens_on, s.closes_on, s.date_status, s.date_note_id, s.checked_on,
    s.fase, s.acuan,
    case when s.date_status = 'PASTI' and s.acuan is not null
         then s.acuan - (select hari from t) end,
    s.relevan, s.disimpan, s.selesai
  from semua s
  order by s.selesai, s.acuan nulls last, s.title_id;
$$;

comment on function public.peluang_state() is
  'Peluang kurasi yang masih berlaku dan tenggat pribadi pengguna, dalam satu daftar terurut. relevan = cocok dengan jenjang, status studi, kelas, dan industri profesi pilihan.';

revoke all on function public.peluang_state() from public, anon;
grant execute on function public.peluang_state() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Lisensi dan sertifikasi profesi pilihan
--
--    Datanya dari 0028/0041 dan sudah tampil di layar detail profesi. Di sini
--    dibacakan lagi untuk profesi yang sedang dituju: inilah "tenggat" yang
--    paling spesifik per profesi walau tidak bertanggal.
-- ---------------------------------------------------------------------------
create or replace function public.lisensi_profesi_pilihan()
returns table (
  career_id   integer,
  career_name text,
  code        text,
  nama        text,
  jenis       text,
  penerbit    text,
  deskripsi   text,
  urutan      smallint
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  select c.id, c.career_name, l.code, l.name_id, l.kind, i.name_id, l.description_id,
         cl.display_order
  from public.careers c
  join public.career_licenses cl on cl.career_id = c.id
  join public.licenses l on l.code = cl.license_code
  left join public.license_issuers i on i.code = l.issuer_code
  where c.id = public.profesi_pilihan()
  order by cl.display_order;
$$;

comment on function public.lisensi_profesi_pilihan() is
  'Lisensi dan sertifikasi profesi pada roadmap aktif pengguna. Kosong kalau belum memilih profesi atau profesinya tidak punya lisensi.';

revoke all on function public.lisensi_profesi_pilihan() from public, anon;
grant execute on function public.lisensi_profesi_pilihan() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n int;
begin
  select count(*) into n from public.opportunities;
  if n < 5 then raise exception '0053: opportunities hanya % baris', n; end if;

  -- Jenjang sasaran harus jenjang yang benar-benar ada.
  select count(*) into n
  from public.opportunities o, unnest(o.level_codes) lv
  where not exists (select 1 from public.education_levels el where el.code = lv);
  if n > 0 then raise exception '0053: % jenjang sasaran tidak dikenal', n; end if;

  select count(*) into n
  from public.opportunities o, unnest(o.industry_codes) ic
  where not exists (select 1 from public.industries i where i.code = ic);
  if n > 0 then raise exception '0053: % kode industri tidak dikenal', n; end if;

  -- Tanpa pengguna: peluang kurasi tetap terbaca, tidak ada yang "disimpan".
  select count(*) into n from public.peluang_state() where disimpan;
  if n > 0 then raise exception '0053: peluang_state() tanpa pengguna punya % simpanan', n; end if;
  perform public.lisensi_profesi_pilihan();

  raise notice '0053: % peluang kurasi (% bertanggal pasti)',
    (select count(*) from public.opportunities),
    (select count(*) from public.opportunities where date_status = 'PASTI');
end $$;

commit;

-- ---------------------------------------------------------------------------
-- Cara memperbarui setelah jadwal resmi keluar (jalankan manual, bukan bagian
-- dari migrasi):
--
--   update public.opportunities set
--     opens_on = date '2027-02-03', closes_on = date '2027-02-18',
--     date_status = 'PASTI',
--     date_note_id = null,
--     checked_on = current_date
--   where code = 'SNBP_2027';
--
-- Cara menambah peluang khusus industri (hanya tampil di "Untukmu" bagi
-- pengguna yang profesi pilihannya ada di industri itu):
--
--   insert into public.opportunities
--     (code, kind, title_id, organizer_id, summary_id, audience_id, url,
--      opens_on, closes_on, date_status, level_codes, industry_codes, checked_on)
--   -- kolom sasaran lain yang boleh diisi: study_status, min_grade, min_semester
--   values
--     ('CONTOH_2027', 'LOMBA', 'Nama lomba', 'Penyelenggara', 'Ringkasan satu kalimat.',
--      'Mahasiswa D3-S1', 'https://contoh.go.id',
--      date '2027-05-01', date '2027-06-15', 'PASTI',
--      array['D3','D4','S1'], array['TECH'], current_date);
-- ---------------------------------------------------------------------------
