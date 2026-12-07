-- ===========================================================================
-- 0055_check_in.sql
--
-- Check-in semester: dua menit tiap pergantian semester untuk memperbarui
-- posisi studi dan menanyakan "masih yakin dengan profesi ini?".
--
-- Kenapa perlu: seluruh roadmap dihitung dari posisi studi di profil -- sisa
-- waktu menuju profesi, langkah Jalur Pendidikan yang "berlangsung", quest
-- magang yang baru terbuka di semester tertentu (quest_syarat_magang, 0036).
-- Posisi itu berubah tiap enam bulan di dunia nyata, tetapi di Navika ia diam
-- sampai pengguna kebetulan membuka tab Pendidikan di layar Profile. Mahasiswa
-- semester 3 yang mendaftar hari ini akan tetap "semester 3" dua tahun lagi.
--
-- ---------------------------------------------------------------------------
-- Periode
-- ---------------------------------------------------------------------------
-- Setahun dibagi dua periode menurut tanggal WIB:
--
--   <tahun>-1   Januari-Juni     (semester genap berjalan)
--   <tahun>-2   Juli-Desember    (semester ganjil / tahun ajaran baru)
--
-- Batasnya sengaja 1 Januari dan 1 Juli, bukan tanggal mulai kuliah tiap
-- kampus: yang penting pengguna ditanya sekali per pergantian, bukan tepat di
-- hari pertama perkuliahannya.
--
-- Check-in JATUH TEMPO kalau pengguna belum check-in di periode ini DAN
-- profilnya dibuat sebelum periode ini dimulai. Yang baru onboarding bulan ini
-- tidak langsung ditanya lagi: datanya masih segar.
--
-- ---------------------------------------------------------------------------
-- Yang TIDAK berubah karena check-in
-- ---------------------------------------------------------------------------
-- Skor kecocokan profesi dihitung dari Career DNA dan jurusan, bukan dari
-- semester. Check-in tidak mengubahnya dan layar tidak boleh mengesankan
-- sebaliknya; pengguna yang mulai ragu diarahkan mengisi ulang Career DNA
-- atau membuka daftar profesi lain.
--
-- Jalankan setelah 0054. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Periode
-- ---------------------------------------------------------------------------
create or replace function public.periode_checkin(p_waktu timestamptz default now())
returns text
language sql stable set search_path = public as $$
  select extract(year from (p_waktu at time zone 'Asia/Jakarta'))::integer::text
         || '-'
         || case when extract(month from (p_waktu at time zone 'Asia/Jakarta')) <= 6
                 then '1' else '2' end;
$$;

comment on function public.periode_checkin(timestamptz) is
  'Periode check-in untuk satu waktu: "<tahun>-1" (Januari-Juni) atau "<tahun>-2" (Juli-Desember), menurut tanggal WIB.';

-- "2027-1" -> 1 Januari 2027, "2027-2" -> 1 Juli 2027.
create or replace function public.awal_periode_checkin(p_periode text)
returns date
language sql immutable as $$
  select make_date(split_part(p_periode, '-', 1)::integer,
                   case split_part(p_periode, '-', 2) when '1' then 1 else 7 end, 1);
$$;

-- "2027-1" -> "Januari-Juni 2027".
create or replace function public.label_periode_checkin(p_periode text)
returns text
language sql immutable as $$
  select case split_part(p_periode, '-', 2) when '1' then 'Januari-Juni ' else 'Juli-Desember ' end
         || split_part(p_periode, '-', 1);
$$;

-- ---------------------------------------------------------------------------
-- 2. Riwayat check-in
--
--    Posisi studi disalin ke sini saat check-in, supaya riwayatnya tetap
--    terbaca walau profil berubah lagi di periode berikutnya. Hanya bisa
--    ditulis lewat simpan_checkin().
-- ---------------------------------------------------------------------------
create table if not exists public.user_checkins (
  id                bigint generated always as identity primary key,
  user_id           uuid not null references auth.users(id) on delete cascade,
  periode           text not null,
  career_id         integer references public.careers(id) on delete set null,
  keyakinan         text,
  catatan           text,
  level_code        text,
  graduation_status text,
  grade_level       smallint,
  semester          smallint,
  is_final_semester boolean not null default false,
  created_at        timestamptz not null default now(),
  unique (user_id, periode),
  constraint chk_ci_periode check (periode ~ '^[0-9]{4}-[12]$'),
  constraint chk_ci_keyakinan check (keyakinan is null or keyakinan in ('YAKIN','RAGU','GANTI')),
  constraint chk_ci_catatan check (catatan is null or char_length(catatan) <= 500)
);

comment on table public.user_checkins is
  'Satu baris per pengguna per periode (0055): jawaban "masih yakin?" dan salinan posisi studi saat itu.';

alter table public.user_checkins enable row level security;
drop policy if exists checkin_owner_select on public.user_checkins;
create policy checkin_owner_select on public.user_checkins
  for select to authenticated using (user_id = auth.uid());

revoke all on public.user_checkins from anon, authenticated;
grant select on public.user_checkins to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Keadaan check-in
-- ---------------------------------------------------------------------------
create or replace function public.checkin_state()
returns table (
  periode            text,
  periode_label      text,
  jatuh_tempo        boolean,
  sudah              boolean,
  terakhir           timestamptz,
  terakhir_keyakinan text,
  career_id          integer,
  career_name        text,
  level_code         text,
  level_label        text,
  study_label        text,
  pakai_kelas        boolean,
  graduation_status  text,
  grade_level        smallint,
  semester           smallint,
  is_final_semester  boolean,
  riwayat            jsonb
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with me as (select auth.uid() as uid),
  per as (select public.periode_checkin() as kode),
  prof as (select p.* from public.profiles p, me where p.user_id = me.uid),
  pilih as (select public.profesi_pilihan() as cid),
  kini as (
    select c.* from public.user_checkins c, me, per
    where c.user_id = me.uid and c.periode = per.kode
  ),
  akhir as (
    select c.* from public.user_checkins c, me
    where c.user_id = me.uid
    order by c.created_at desc
    limit 1
  )
  select
    per.kode,
    public.label_periode_checkin(per.kode),
    -- Jatuh tempo: onboarding tuntas sebelum periode ini mulai, dan belum
    -- check-in di periode ini.
    (select onboarding_completed_at from prof) is not null
      and ((select onboarding_completed_at from prof) at time zone 'Asia/Jakarta')::date
          < public.awal_periode_checkin(per.kode)
      and not exists (select 1 from kini),
    exists (select 1 from kini),
    (select created_at from akhir),
    (select keyakinan from akhir),
    (select cid from pilih),
    (select c.career_name from public.careers c, pilih where c.id = pilih.cid),
    (select education_level_code from prof),
    (select el.level_name from public.education_levels el
      where el.code = (select education_level_code from prof)),
    coalesce(
      (select sp.name_id from public.study_programs sp
        where sp.id = (select study_program_id from prof)),
      (select sk.name_id from public.smk_concentrations sk
        where sk.id = (select smk_concentration_id from prof)),
      (select study_program_custom from prof)
    ),
    (select education_level_code from prof) in ('SMP','SMA','SMK'),
    (select graduation_status from prof),
    (select grade_level from prof),
    (select semester from prof),
    coalesce((select is_final_semester from prof), false),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'periode',   c.periode,
        'label',     public.label_periode_checkin(c.periode),
        'waktu',     c.created_at,
        'keyakinan', c.keyakinan,
        'catatan',   c.catatan,
        'profesi',   (select k.career_name from public.careers k where k.id = c.career_id),
        'status',    c.graduation_status,
        'kelas',     c.grade_level,
        'semester',  c.semester
      ) order by c.created_at desc)
      from public.user_checkins c, me
      where c.user_id = me.uid
    ), '[]'::jsonb)
  from per, me
  where me.uid is not null;
$$;

comment on function public.checkin_state() is
  'Periode check-in sekarang, apakah jatuh tempo, posisi studi yang tercatat, profesi pilihan, dan riwayat check-in. Kosong tanpa pengguna.';

revoke all on function public.checkin_state() from public, anon;
grant execute on function public.checkin_state() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Menyimpan check-in
--
--    Posisi studi disimpan lewat simpan_pendidikan() (0039) -- aturan yang
--    sama dengan tab Pendidikan, bukan salinannya. Jumlah quest yang bisa
--    dikerjakan dibandingkan sebelum dan sesudah, supaya layar bisa berkata
--    jujur "2 quest baru terbuka" atau tidak berkata apa-apa.
--
--    Check-in kedua di periode yang sama menimpa yang pertama: orang boleh
--    mengoreksi jawabannya, tetapi riwayatnya tetap satu baris per periode.
-- ---------------------------------------------------------------------------
create or replace function public.simpan_checkin(
  p_keyakinan text default null,
  p_catatan   text default null,
  p_status    text default null,
  p_grade     smallint default null,
  p_semester  smallint default null,
  p_akhir     boolean default false)
returns table (periode text, quest_baru jsonb, sisa_bulan smallint)
language plpgsql security definer set search_path to 'public', 'auth' as $$
-- Kolom kembalian bernama "periode", sama dengan kolom user_checkins. Tanpa
-- baris ini "on conflict (user_id, periode)" ditolak sebagai rujukan ambigu.
#variable_conflict use_column
declare
  v_user    uuid := auth.uid();
  v_cid     integer := public.profesi_pilihan();
  v_periode text := public.periode_checkin();
  v_catatan text := nullif(btrim(coalesce(p_catatan, '')), '');
  v_lama    text[] := '{}';
  v_baru    jsonb := '[]'::jsonb;
  v_prof    public.profiles%rowtype;
begin
  if v_user is null then
    raise exception 'simpan_checkin: tidak ada pengguna terautentikasi';
  end if;

  select * into v_prof from public.profiles where user_id = v_user;
  if v_prof.onboarding_completed_at is null then
    raise exception 'simpan_checkin: Selesaikan onboarding dulu.';
  end if;

  if p_keyakinan is not null and p_keyakinan not in ('YAKIN','RAGU','GANTI') then
    raise exception 'simpan_checkin: pilihan % tidak dikenali', p_keyakinan;
  end if;
  -- Pertanyaan "masih yakin?" hanya masuk akal kalau ada profesi yang dituju.
  if v_cid is not null and p_keyakinan is null then
    raise exception 'simpan_checkin: Pilih dulu seberapa yakin kamu dengan profesimu.';
  end if;
  if v_catatan is not null and char_length(v_catatan) > 500 then
    raise exception 'simpan_checkin: Catatan terlalu panjang, maksimal 500 karakter.';
  end if;

  -- Lulus tidak bisa dibatalkan (aturan yang sama dengan tab Pendidikan).
  if v_prof.graduation_status = 'sudah_lulus' and p_status = 'sedang_studi' then
    raise exception 'simpan_checkin: Status lulus tidak bisa dikembalikan.';
  end if;

  if v_cid is not null then
    select coalesce(array_agg(s.quest_key), '{}') into v_lama
    from public.quest_status(v_cid) s where s.bisa;
  end if;

  if p_status is not null then
    perform public.simpan_pendidikan(p_status, p_grade, p_semester, p_akhir);
    select * into v_prof from public.profiles where user_id = v_user;
  end if;

  if v_cid is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
             'key', s.quest_key, 'label', s.label, 'jenis', k.label_id,
             'slug', k.slug, 'kode', s.group_code)
             order by s.kind_order, s.group_order, s.item_order), '[]'::jsonb)
      into v_baru
    from public.quest_status(v_cid) s
    join public.quest_group_kinds k on k.code = s.group_kind
    where s.bisa and not (s.quest_key = any (v_lama));
  end if;

  insert into public.user_checkins
    (user_id, periode, career_id, keyakinan, catatan,
     level_code, graduation_status, grade_level, semester, is_final_semester)
  values
    (v_user, v_periode, v_cid, case when v_cid is not null then p_keyakinan end, v_catatan,
     v_prof.education_level_code, v_prof.graduation_status, v_prof.grade_level,
     v_prof.semester, coalesce(v_prof.is_final_semester, false))
  on conflict (user_id, periode) do update set
    career_id = excluded.career_id,
    keyakinan = excluded.keyakinan,
    catatan = excluded.catatan,
    level_code = excluded.level_code,
    graduation_status = excluded.graduation_status,
    grade_level = excluded.grade_level,
    semester = excluded.semester,
    is_final_semester = excluded.is_final_semester,
    created_at = now();

  return query
    select v_periode, v_baru, ps.sisa_bulan from public.posisi_studi() ps;
end $$;

comment on function public.simpan_checkin(text, text, text, smallint, smallint, boolean) is
  'Simpan check-in periode ini: perbarui posisi studi lewat simpan_pendidikan(), catat jawaban "masih yakin?", dan kembalikan quest yang baru bisa dikerjakan karena posisi studinya berubah.';

revoke all on function public.simpan_checkin(text, text, text, smallint, smallint, boolean) from public, anon;
grant execute on function public.simpan_checkin(text, text, text, smallint, smallint, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n int;
begin
  if public.periode_checkin(timestamptz '2027-01-01 00:30+07') <> '2027-1'
     or public.periode_checkin(timestamptz '2027-06-30 23:30+07') <> '2027-1'
     or public.periode_checkin(timestamptz '2027-07-01 00:30+07') <> '2027-2'
     -- 31 Desember 23.30 WIB masih tahun yang sama walau UTC-nya belum berganti hari.
     or public.periode_checkin(timestamptz '2026-12-31 23:30+07') <> '2026-2'
     -- 1 Januari 00.30 WIB = 31 Desember 17.30 UTC: harus sudah periode baru.
     or public.periode_checkin(timestamptz '2026-12-31 17:30+00') <> '2027-1' then
    raise exception '0055: batas periode check-in salah';
  end if;
  if public.awal_periode_checkin('2027-2') <> date '2027-07-01'
     or public.label_periode_checkin('2027-1') <> 'Januari-Juni 2027' then
    raise exception '0055: awal atau label periode salah';
  end if;

  select count(*) into n from public.checkin_state();
  if n <> 0 then raise exception '0055: checkin_state() tanpa pengguna harus kosong'; end if;

  raise notice '0055: check-in siap, periode sekarang %', public.periode_checkin();
end $$;

commit;
