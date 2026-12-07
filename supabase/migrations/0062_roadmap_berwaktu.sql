-- ===========================================================================
-- 0062_roadmap_berwaktu.sql
--
-- Roadmap mendapat unsur waktu.
--
-- Sebelum ini layar Roadmap menjawab "apa saja tahapnya" tetapi tidak pernah
-- "kapan". Padahal onboarding sudah menanyakan perkiraan tahun lulus
-- (profiles.target_graduation_year, wajib diisi) dan posisi studi pengguna
-- (kelas atau semester). Sampai migrasi ini, target tahun lulus tidak dibaca
-- fungsi mana pun.
--
-- Tiga hal baru, semuanya hanya MEMBACA data yang sudah ada:
--
--   target_lulus()        kapan pengguna diperkirakan lulus dari studinya
--                         sekarang. Dipakai dua fungsi di bawah; tidak bisa
--                         dipanggil klien.
--   roadmap_waktu()       rencana menuju target itu: sisa quest, laju yang
--                         dibutuhkan, laju empat minggu terakhir, dan tanggal
--                         target tiap tahap.
--   jalur_perkiraan(id)   perkiraan tahun tiap langkah Jalur Pendidikan.
--                         Dipakai roadmap_jalur(); tidak bisa dipanggil klien.
--
-- roadmap_jalur() diganti dengan versi yang sama ditambah satu kunci
-- `perkiraan` di tiap langkah. Kunci lama tidak berubah, jadi layar versi
-- sebelumnya tetap berjalan.
--
-- Tidak ada tabel baru, tidak ada kolom baru, tidak ada baris yang ditulis.
--
-- ---------------------------------------------------------------------------
-- Cara rencananya dihitung
-- ---------------------------------------------------------------------------
-- Tidak ada pembagian "tahap ini sekian persen waktu" yang dikarang. Yang
-- dipakai tiga angka nyata:
--
--   sisa quest      quest profesi pilihan yang belum selesai
--   minggu tersisa  dari hari ini sampai target lulus
--   laju            quest yang selesai dalam 28 hari terakhir
--
-- Laju yang dibutuhkan = sisa quest / minggu tersisa. Tanggal target sebuah
-- tahap = hari ini + (sisa quest sampai tahap itu / seluruh sisa quest) x
-- waktu tersisa. Artinya sisa quest dibagi rata sampai lulus, menurut urutan
-- tahap. Rencana ini dihitung ulang tiap kali dibuka: yang rajin melihat
-- tanggalnya maju, yang berhenti melihat laju yang dibutuhkan naik. Tidak ada
-- status "tertinggal" yang menempel selamanya.
--
-- Quest yang tertahan syarat (magang yang baru terbuka di semester tertentu,
-- lamaran kerja yang menunggu jenjang) TIDAK ikut dihitung di rencana: tidak
-- bisa dikerjakan berapa pun rajinnya. Jumlahnya dikirim terpisah beserta
-- alasannya, supaya layar bisa menulis "3 quest menunggu: terbuka mulai
-- semester 5".
--
-- ---------------------------------------------------------------------------
-- Target lulus
-- ---------------------------------------------------------------------------
--   1. Tahun yang diisi pengguna, kalau masih di depan. Diambil 1 Juli tahun
--      itu: pertengahan tahun, dekat akhir tahun ajaran sekolah maupun wisuda
--      kebanyakan kampus. Layar hanya menyebut bulan dan tahunnya.
--   2. Kalau kosong atau sudah lewat: hari ini + sisa_bulan dari
--      posisi_studi() (0031), yang dihitung dari kelas atau semester.
--   3. Yang sudah lulus tidak punya target. Rencananya tanpa tenggat; yang
--      ditampilkan hanya perkiraan dari lajunya sendiri.
--
-- `sumber_target` memberi tahu layar mana yang dipakai, supaya angka dari
-- pengguna tidak tertukar dengan hitungan Navika.
--
-- ---------------------------------------------------------------------------
-- Perkiraan tahun langkah Jalur Pendidikan
-- ---------------------------------------------------------------------------
-- Dijumlah berurutan dari hari ini:
--
--   langkah selesai               tidak diberi tahun
--   langkah yang terlewati        tidak diberi tahun. Contoh: mahasiswa S1 yang
--                                 memilih jalur vokasi melihat langkah D3
--                                 "belum mulai" di atas langkah alih jenjang
--                                 yang sedang berlangsung; D3 itu tidak akan
--                                 ditempuhnya, jadi tidak ikut dijumlah.
--   studi yang sedang dijalani    sisanya sampai target lulus
--   sekolah, kuliah, profesi,     lama yang tertulis di catatan kurasi
--   spesialisasi, alih jenjang    ("Durasi ± 3,5-4 tahun" dibaca 4 tahun: batas
--                                 atas, supaya perkiraannya tidak terlalu
--                                 optimistis). Sekolah dan kuliah tanpa
--                                 catatan memakai education_durations (0031).
--   uji, lisensi, sertifikasi,    tidak punya lama sendiri; tahunnya ikut
--   magang, kerja, tujuan         langkah sebelum-nya
--
-- Ini perkiraan, dan layar harus menyebutnya begitu ("±2029").
--
-- Idempoten: aman dijalankan ulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Target lulus
-- ---------------------------------------------------------------------------
create or replace function public.target_lulus()
returns table (sedang_studi boolean, tanggal date, sumber text)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with hari as (select (now() at time zone 'Asia/Jakarta')::date as ini),
  p as (
    select pr.graduation_status as st,
           case when pr.target_graduation_year between 2000 and 2100
                then make_date(pr.target_graduation_year::int, 7, 1) end as dari_profil
    from public.profiles pr
    where pr.user_id = auth.uid()
    limit 1
  ),
  o as (select sisa_bulan from public.posisi_studi()),
  d as (
    select coalesce((select st = 'sedang_studi' from p), false) as studi,
           (select dari_profil from p) as dari_profil,
           (select ini from hari) as ini,
           coalesce((select sisa_bulan from o), 0)::int as sisa_bulan
  )
  select
    d.studi,
    case
      when not d.studi then null
      when d.dari_profil > d.ini then d.dari_profil
      else (d.ini + make_interval(months => greatest(d.sisa_bulan, 1)))::date
    end,
    case
      when not d.studi then null
      when d.dari_profil > d.ini then 'PROFIL'
      else 'PERKIRAAN'
    end
  from d;
$$;

comment on function public.target_lulus() is
  'Kapan pengguna diperkirakan lulus dari studinya sekarang: tahun di profil kalau masih di depan, selain itu dari posisi_studi(). NULL kalau tidak sedang studi (0062).';

revoke all on function public.target_lulus() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Rencana menuju target lulus
-- ---------------------------------------------------------------------------
create or replace function public.roadmap_waktu()
returns table (
  has_career       boolean,
  sedang_studi     boolean,
  -- "Sarjana (S1) · semester 3", "SMA / MA · kelas 11", "Lulusan Sarjana (S1)".
  posisi           text,
  target_lulus     date,
  -- PROFIL: tahun yang diisi pengguna. PERKIRAAN: dihitung dari kelas/semester.
  sumber_target    text,
  minggu_tersisa   integer,
  n_quest          integer,
  n_selesai        integer,
  -- Belum selesai dan tertahan syarat; tidak ikut rencana.
  n_tertahan       integer,
  -- Quest selesai dalam 28 hari terakhir.
  selesai_4_minggu integer,
  -- Quest per minggu supaya sisa rencana tuntas sebelum lulus.
  laju_perlu       numeric,
  -- TUNTAS | CUKUP | KURANG | BELUM_BERGERAK | MENUNGGU | TANPA_TARGET
  status_laju      text,
  -- Kapan sisa rencana tuntas kalau laju 28 hari terakhir dipertahankan.
  perkiraan_tuntas date,
  tahap            jsonb
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with pilih as (select public.profesi_pilihan() as cid),
  hari as (select (now() at time zone 'Asia/Jakarta')::date as ini),
  tl as (select * from public.target_lulus()),
  pr as (
    select p.graduation_status as st, p.grade_level as kelas, p.semester as smt,
           p.is_final_semester as akhir, el.level_name as jenjang
    from public.profiles p
    left join public.education_levels el on el.code = p.education_level_code
    where p.user_id = auth.uid()
    limit 1
  ),
  sy as (
    select s.syarat, s.terpenuhi, s.alasan
    from pilih
    cross join lateral public.quest_syarat(pilih.cid) s
    where pilih.cid is not null
  ),
  q as (
    select k.stage_code,
           count(*)::int as n_quest,
           count(*) filter (where s.status = 'SELESAI')::int as n_selesai,
           count(*) filter (where s.status <> 'SELESAI'
                              and not coalesce(sy.terpenuhi, true))::int as n_tertahan,
           min(sy.alasan) filter (where s.status <> 'SELESAI'
                                    and not coalesce(sy.terpenuhi, true)) as catatan
    from pilih
    cross join lateral public.quest_status(pilih.cid) s
    join public.quest_group_kinds k on k.code = s.group_kind
    left join sy on sy.syarat = s.syarat
    where pilih.cid is not null
    group by k.stage_code
  ),
  t as (
    select st.code, st.stage_order,
           coalesce(q.n_quest, 0)    as n_quest,
           coalesce(q.n_selesai, 0)  as n_selesai,
           coalesce(q.n_tertahan, 0) as n_tertahan,
           q.catatan,
           -- Yang masuk rencana: belum selesai dan tidak tertahan syarat.
           coalesce(q.n_quest, 0) - coalesce(q.n_selesai, 0) - coalesce(q.n_tertahan, 0) as rencana
    from public.journey_stages st
    left join q on q.stage_code = st.code
  ),
  kum as (
    select t.*, sum(t.rencana) over (order by t.stage_order) as kum_rencana from t
  ),
  jml as (
    select coalesce(sum(n_quest), 0)::int    as n_quest,
           coalesce(sum(n_selesai), 0)::int  as n_selesai,
           coalesce(sum(n_tertahan), 0)::int as n_tertahan,
           coalesce(sum(rencana), 0)::int    as rencana
    from t
  ),
  laju as (
    select count(*)::int as n4
    from public.user_quests u, pilih
    where u.user_id = auth.uid()
      and u.career_id = pilih.cid
      and u.status = 'SELESAI'
      and u.completed_at >= now() - interval '28 days'
  ),
  w as (
    select tl.sedang_studi, tl.tanggal, tl.sumber, hari.ini,
           case when tl.tanggal is not null
                then greatest(ceil((tl.tanggal - hari.ini) / 7.0), 1)::int end as minggu
    from tl, hari
  )
  select
    (select cid is not null from pilih),
    w.sedang_studi,
    (select case
              when pr.jenjang is null then null
              when pr.st = 'sudah_lulus' then 'Lulusan ' || pr.jenjang
              when pr.kelas is not null then pr.jenjang || ' · kelas ' || pr.kelas
              when pr.akhir then pr.jenjang || ' · semester akhir'
              when pr.smt is not null then pr.jenjang || ' · semester ' || pr.smt
              else pr.jenjang
            end
       from pr),
    w.tanggal,
    w.sumber,
    w.minggu,
    jml.n_quest,
    jml.n_selesai,
    jml.n_tertahan,
    laju.n4,
    case when w.minggu is not null and jml.rencana > 0
         then round(jml.rencana::numeric / w.minggu, 3) end,
    case
      when jml.n_quest = 0 then 'TANPA_TARGET'
      when jml.n_selesai = jml.n_quest then 'TUNTAS'
      when jml.rencana = 0 then 'MENUNGGU'
      when w.minggu is null then 'TANPA_TARGET'
      when laju.n4 = 0 then 'BELUM_BERGERAK'
      when laju.n4 / 4.0 >= jml.rencana::numeric / w.minggu then 'CUKUP'
      else 'KURANG'
    end,
    case when laju.n4 > 0 and jml.rencana > 0
         then w.ini + (ceil(jml.rencana * 4.0 / laju.n4) * 7)::int end,
    (select coalesce(jsonb_agg(jsonb_build_object(
              'kode',       k.code,
              'n_quest',    k.n_quest,
              'n_selesai',  k.n_selesai,
              'n_tertahan', k.n_tertahan,
              'catatan',    case when k.n_tertahan > 0 then k.catatan end,
              -- Sisa rencana dibagi rata sampai lulus, menurut urutan tahap.
              'target',     case when w.tanggal is not null and k.rencana > 0
                                 then w.ini + round((w.tanggal - w.ini) * k.kum_rencana::numeric
                                                    / jml.rencana)::int end,
              -- Dengan laju 28 hari terakhir.
              'perkiraan',  case when laju.n4 > 0 and k.rencana > 0
                                 then w.ini + (ceil(k.kum_rencana * 4.0 / laju.n4) * 7)::int end
            ) order by k.stage_order), '[]'::jsonb)
       from kum k)
  from w, jml, laju;
$$;

comment on function public.roadmap_waktu() is
  'Rencana menuju target lulus: sisa quest, laju yang dibutuhkan, laju 28 hari terakhir, dan tanggal target tiap tahap. Hanya membaca (0062).';

revoke all on function public.roadmap_waktu() from public, anon;
grant execute on function public.roadmap_waktu() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Perkiraan tahun tiap langkah Jalur Pendidikan
-- ---------------------------------------------------------------------------
create or replace function public.jalur_perkiraan(p_path_id integer)
returns table (step_order smallint, tahun smallint)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with hari as (select (now() at time zone 'Asia/Jakarta')::date as ini),
  tl as (select * from public.target_lulus()),
  -- Bulan sampai lulus dari studi yang sedang dijalani; 0 kalau tidak studi.
  sisa as (
    select case when tl.tanggal is null then 0
                else greatest(
                  ((extract(year from tl.tanggal) - extract(year from hari.ini)) * 12
                   + extract(month from tl.tanggal) - extract(month from hari.ini))::int, 1)
           end as bulan,
           tl.sedang_studi
    from tl, hari
  ),
  l as (
    select j.step_order, j.step_kind, j.status, s.step_rank, s.note_id,
           -- Belum mulai tetapi letaknya sebelum langkah yang sedang
           -- berlangsung: terlewati, tidak akan ditempuh.
           j.status = 'BELUM_MULAI'
             and j.step_order < max(j.step_order) filter (where j.status = 'BERLANGSUNG') over ()
             as terlewati
    from public.langkah_jalur(p_path_id) j
    join public.career_education_path_steps s
      on s.path_id = p_path_id and s.step_order = j.step_order
  ),
  d as (
    select l.step_order, l.status, coalesce(l.terlewati, false) as terlewati,
      case
        when l.status = 'SELESAI' or coalesce(l.terlewati, false) then 0
        -- Studi yang sedang dijalani: sisanya, bukan lama penuhnya.
        when l.status = 'BERLANGSUNG' then (select bulan from sisa)
        -- Lama dari catatan kurasi. "± 3,5-4 tahun" -> 4; "± 1,5 tahun" -> 1,5.
        when l.step_kind in ('SEKOLAH','KULIAH','PROFESI','SPESIALISASI','ALIH_JENJANG')
             and l.note_id ~ '±\s*[0-9]'
          then round(12 * replace(coalesce(
                 substring(l.note_id from '±\s*[0-9]+(?:,[0-9]+)?\s*-\s*([0-9]+(?:,[0-9]+)?)'),
                 substring(l.note_id from '±\s*([0-9]+(?:,[0-9]+)?)')
               ), ',', '.')::numeric)::int
        when l.step_kind in ('SEKOLAH','KULIAH') and l.step_rank is not null
          then coalesce((select max(ed.total_months)
                           from public.education_durations ed
                           join public.education_levels el on el.code = ed.level_code
                          where el.order_rank = l.step_rank), 0)
        else 0
      end as bulan
    from l
  ),
  awal as (
    -- Sedang studi tetapi tidak ada langkah "berlangsung" di jalur ini (jalur
    -- yang jenjangnya lain dari studinya sekarang): studi itu tetap harus
    -- tuntas dulu sebelum langkah berikutnya dimulai.
    select case when (select sedang_studi from sisa)
                 and not exists (select 1 from d where d.status = 'BERLANGSUNG')
                then (select bulan from sisa) else 0 end as bulan
  )
  select d.step_order,
         case when d.status = 'SELESAI' or d.terlewati then null
              else extract(year from (
                     (select ini from hari)
                     + make_interval(months => ((select bulan from awal)
                                                + sum(d.bulan) over (order by d.step_order))::int)
                   ))::smallint
         end
  from d
  order by d.step_order;
$$;

comment on function public.jalur_perkiraan(integer) is
  'Perkiraan tahun tiap langkah jalur pendidikan, dijumlah berurutan dari hari ini. Dipakai roadmap_jalur() (0062).';

revoke all on function public.jalur_perkiraan(integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. roadmap_jalur(): versi 0040 ditambah `perkiraan` di tiap langkah
-- ---------------------------------------------------------------------------
create or replace function public.roadmap_jalur(p_career_id integer)
returns table (path_id integer, kind_code text, kind_label text, level_code text,
               title_id text, tagline_id text, years_min smallint, years_max smallint,
               cta_label_id text, table_label_id text, display_order smallint,
               dipilih boolean, keunggulan jsonb, langkah jsonb)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with terpilih as (
    select path_id from public.user_education_path
    where user_id = auth.uid() and career_id = p_career_id
  )
  select p.id, p.kind_code, k.label_id, p.level_code,
         p.title_id, p.tagline_id, p.years_min, p.years_max,
         p.cta_label_id, p.table_label_id, p.display_order,
         p.id is not distinct from (select path_id from terpilih)
           and exists (select 1 from terpilih),
         (select coalesce(jsonb_agg(b.text_id order by b.display_order), '[]'::jsonb)
            from public.career_education_path_benefits b where b.path_id = p.id),
         (select coalesce(jsonb_agg(jsonb_build_object(
                   'urutan',    l.step_order,
                   'judul',     l.title_id,
                   'catatan',   l.note_id,
                   'jenis',     l.step_kind,
                   'status',    l.status,
                   'otomatis',  l.otomatis,
                   'dicentang', l.dicentang,
                   'bisa',      l.bisa,
                   'perkiraan', w.tahun
                 ) order by l.step_order), '[]'::jsonb)
            from public.langkah_jalur(p.id) l
            left join public.jalur_perkiraan(p.id) w on w.step_order = l.step_order)
  from public.career_education_paths p
  join public.education_path_kinds k on k.code = p.kind_code
  where p.career_id = p_career_id
  order by p.display_order;
$$;

comment on function public.roadmap_jalur(integer) is
  'Pilihan jalur pendidikan sebuah profesi beserta langkahnya. Sejak 0062 tiap langkah membawa `perkiraan` (tahun).';

-- ---------------------------------------------------------------------------
-- 5. Penjaga
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('authenticated', 'public.target_lulus()', 'execute')
     or has_function_privilege('authenticated', 'public.jalur_perkiraan(integer)', 'execute') then
    raise exception '0062: fungsi bantu masih bisa dipanggil klien';
  end if;
  if not has_function_privilege('authenticated', 'public.roadmap_waktu()', 'execute')
     or has_function_privilege('anon', 'public.roadmap_waktu()', 'execute') then
    raise exception '0062: hak roadmap_waktu() tidak sesuai';
  end if;
  raise notice '0062: roadmap berwaktu siap';
end $$;

commit;
