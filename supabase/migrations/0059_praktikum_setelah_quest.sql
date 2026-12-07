-- ===========================================================================
-- 0059_praktikum_setelah_quest.sql
--
-- Praktikum adalah langkah terakhir sebuah grup quest.
--
-- Di 0058 praktikum bisa dikirim begitu grupnya terbuka, jadi bisa
-- dikerjakan sebelum satu pun quest di grup itu dijawab. Urutan yang
-- dimaksud adalah belajar dulu, baru praktik:
--
--   1. pelajari Bekal
--   2. kerjakan semua quest di grup itu
--   3. praktikum, lalu direview tim Navika
--
-- Migrasi ini menegakkan langkah 2 sebelum 3:
--
--   kirim_praktikum()   kiriman PERTAMA ditolak selama masih ada quest di
--                       grup itu yang belum selesai. Kiriman yang sudah ada
--                       (menunggu atau diminta revisi) tetap boleh diperbaiki.
--
--   quest_tambahan()    praktikum membawa empat kunci baru supaya layar tidak
--                       menebak aturannya sendiri:
--                         n_quest, n_selesai   kemajuan quest di grup itu
--                         bisa                 formulir kirim boleh dibuka
--                         alasan               kenapa belum, kalau belum
--                       Kunci lama (termasuk "terbuka") tidak berubah, jadi
--                       layar versi 0058 tetap jalan.
--
-- Tidak ada tabel atau data yang diubah. Jalankan setelah 0058. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Yang dibaca layar grup quest
-- ---------------------------------------------------------------------------
create or replace function public.quest_tambahan(p_slug text, p_group_code text)
returns table (praktikum jsonb, kilat jsonb)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with k as (
    select * from public.quest_group_kinds where slug = p_slug and mode = 'AMBIL'
  ),
  pilih as (select public.profesi_pilihan() as cid),
  st as (
    select s.* from pilih, k, public.quest_status(pilih.cid) s
    where pilih.cid is not null and s.group_kind = k.code and s.group_code = p_group_code
  ),
  -- Kemajuan quest di grup ini: praktikum baru terbuka kalau semuanya selesai.
  maju as (
    select count(*)::integer as n_quest,
           (count(*) filter (where st.status = 'SELESAI'))::integer as n_selesai,
           coalesce(bool_and(st.grup_terbuka), false) as terbuka
    from st
  ),
  m as (
    select qm.isi from public.quest_materi qm, pilih, k
    where qm.career_id = pilih.cid and qm.group_kind = k.code and qm.group_code = p_group_code
  ),
  kp as (
    select p.* from public.quest_praktikum p, pilih, k
    where p.user_id = auth.uid() and p.career_id = pilih.cid
      and p.group_kind = k.code and p.group_code = p_group_code
  ),
  kl as (
    select count(*)::integer as kali,
           coalesce(bool_or(q.tanggal = (now() at time zone 'Asia/Jakarta')::date), false) as hari_ini
    from public.quest_kilat q, pilih, k
    where q.user_id = auth.uid() and q.career_id = pilih.cid
      and q.group_kind = k.code and q.group_code = p_group_code
  )
  select
    case
      when exists (select 1 from kp) or nullif(btrim(coalesce((select m.isi ->> 'coba' from m), '')), '') is not null
      then jsonb_build_object(
        'tantangan', coalesce((select kp.tantangan from kp), (select m.isi ->> 'coba' from m)),
        'kriteria',  coalesce((select kp.kriteria from kp),
                              public.kriteria_praktikum((select m.isi from m))),
        'xp',        public.xp_praktikum(),
        'terbuka',   maju.terbuka,
        'n_quest',   maju.n_quest,
        'n_selesai', maju.n_selesai,
        'bisa',      case
                       when (select kp.status from kp) = 'LULUS' then false
                       when not maju.terbuka then false
                       when exists (select 1 from kp) then true
                       else maju.n_selesai >= maju.n_quest
                     end,
        'alasan',    case
                       when (select kp.status from kp) = 'LULUS' then null
                       when not maju.terbuka then 'Praktikum terbuka setelah grup quest ini terbuka.'
                       when exists (select 1 from kp) then null
                       when maju.n_selesai < maju.n_quest then
                         'Selesaikan ' || (maju.n_quest - maju.n_selesai)
                         || ' quest lagi di grup ini untuk membuka praktikum.'
                     end,
        'kiriman',   (select jsonb_build_object(
                        'id', kp.id, 'status', kp.status, 'laporan', kp.laporan,
                        'tautan', kp.tautan, 'percobaan', kp.percobaan, 'ulasan', kp.ulasan,
                        'dikirim_at', kp.dikirim_at, 'diulas_at', kp.diulas_at)
                      from kp))
    end,
    jsonb_build_object(
      'kali',     (select kl.kali from kl),
      'hari_ini', (select kl.hari_ini from kl),
      'xp',       public.xp_kilat())
  from k, maju
  where maju.n_quest > 0;
$$;

comment on function public.quest_tambahan(text, text) is
  'Praktikum (tugas, kriteria, kemajuan quest, boleh dikirim atau belum, kiriman pengguna beserta ulasannya) dan status kartu kilat satu grup quest di profesi pilihan pengguna.';

-- ---------------------------------------------------------------------------
-- 2. Mengirim praktikum: kiriman pertama menunggu semua quest grupnya selesai
-- ---------------------------------------------------------------------------
create or replace function public.kirim_praktikum(
  p_slug text, p_group_code text, p_laporan text, p_tautan text default null)
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v_user    uuid := auth.uid();
  v_cid     integer := public.profesi_pilihan();
  v_kind    text;
  v_judul   text;
  v_terbuka boolean;
  v_total   integer;
  v_selesai integer;
  v_isi     jsonb;
  v_lap     text := btrim(coalesce(p_laporan, ''));
  v_tautan  text := nullif(btrim(coalesce(p_tautan, '')), '');
  r         public.quest_praktikum;
begin
  if v_user is null then
    raise exception 'kirim_praktikum: tidak ada pengguna terautentikasi';
  end if;
  if v_cid is null then
    raise exception 'kirim_praktikum: belum ada profesi pilihan';
  end if;

  select k.code into v_kind from public.quest_group_kinds k
   where k.slug = p_slug and k.mode = 'AMBIL';
  if v_kind is null then
    raise exception 'kirim_praktikum: grup ini tidak punya praktikum';
  end if;

  select max(s.group_title), bool_and(s.grup_terbuka),
         count(*)::integer, (count(*) filter (where s.status = 'SELESAI'))::integer
    into v_judul, v_terbuka, v_total, v_selesai
  from public.quest_status(v_cid) s
  where s.group_kind = v_kind and s.group_code = p_group_code;
  if v_judul is null then
    raise exception 'kirim_praktikum: grup ini bukan bagian dari profesi pilihanmu';
  end if;
  if not coalesce(v_terbuka, false) then
    raise exception 'kirim_praktikum: grup quest ini belum terbuka';
  end if;

  if char_length(v_lap) < 50 then
    raise exception 'kirim_praktikum: laporan terlalu pendek, minimal 50 karakter.';
  end if;
  if char_length(v_lap) > 3000 then
    raise exception 'kirim_praktikum: laporan terlalu panjang, maksimal 3000 karakter.';
  end if;
  if v_tautan is not null
     and (v_tautan !~* '^https?://[^[:space:]]+$' or char_length(v_tautan) > 500) then
    raise exception 'kirim_praktikum: tautan harus diawali http:// atau https:// dan tanpa spasi.';
  end if;

  select * into r from public.quest_praktikum p
   where p.user_id = v_user and p.career_id = v_cid
     and p.group_kind = v_kind and p.group_code = p_group_code
   for update;

  if found then
    if r.status = 'LULUS' then
      raise exception 'kirim_praktikum: praktikum ini sudah lulus';
    end if;
    update public.quest_praktikum p set
      laporan     = v_lap,
      tautan      = v_tautan,
      percobaan   = case when r.status = 'REVISI' then r.percobaan + 1 else r.percobaan end,
      ulasan_lama = case when r.status = 'REVISI' then r.ulasan else r.ulasan_lama end,
      ulasan      = null,
      status      = 'MENUNGGU',
      reviewer_id = null,
      dikirim_at  = now(),
      diulas_at   = null
    where p.id = r.id
    returning * into r;
  else
    -- Praktikum adalah langkah terakhir: quest di grup ini dijawab dulu.
    if v_selesai < v_total then
      raise exception 'kirim_praktikum: selesaikan dulu % quest lagi di grup ini, baru praktikumnya terbuka.',
        v_total - v_selesai;
    end if;

    select qm.isi into v_isi from public.quest_materi qm
     where qm.career_id = v_cid and qm.group_kind = v_kind and qm.group_code = p_group_code;
    if nullif(btrim(coalesce(v_isi ->> 'coba', '')), '') is null then
      raise exception 'kirim_praktikum: tugas praktikum grup ini belum tersedia';
    end if;
    insert into public.quest_praktikum
      (user_id, career_id, group_kind, group_code, judul, tantangan, kriteria, laporan, tautan, xp)
    values
      (v_user, v_cid, v_kind, p_group_code, v_judul, btrim(v_isi ->> 'coba'),
       public.kriteria_praktikum(v_isi), v_lap, v_tautan, public.xp_praktikum())
    returning * into r;
  end if;

  return jsonb_build_object(
    'id', r.id, 'status', r.status, 'laporan', r.laporan, 'tautan', r.tautan,
    'percobaan', r.percobaan, 'ulasan', r.ulasan,
    'dikirim_at', r.dikirim_at, 'diulas_at', r.diulas_at);
end $$;

comment on function public.kirim_praktikum(text, text, text, text) is
  'Kirim atau kirim ulang praktikum satu grup quest. Kiriman pertama hanya diterima setelah semua quest grup itu selesai. Statusnya MENUNGGU sampai reviewer memutuskan.';

-- ---------------------------------------------------------------------------
-- 3. Penjaga
-- ---------------------------------------------------------------------------
do $$
declare
  n integer;
begin
  -- Tanpa pengguna: tetap kosong, dan tidak boleh galat.
  select count(*) into n from public.quest_tambahan('eksplorasi', 'PROFESI');
  if n <> 0 then raise exception '0059: quest_tambahan() tanpa pengguna harus kosong'; end if;

  if has_function_privilege('anon', 'public.quest_tambahan(text, text)', 'execute')
     or has_function_privilege('anon', 'public.kirim_praktikum(text, text, text, text)', 'execute') then
    raise exception '0059: fungsi praktikum tidak boleh bisa dijalankan anon';
  end if;
  if not has_function_privilege('authenticated', 'public.quest_tambahan(text, text)', 'execute')
     or not has_function_privilege('authenticated', 'public.kirim_praktikum(text, text, text, text)', 'execute') then
    raise exception '0059: fungsi praktikum harus bisa dijalankan pengguna';
  end if;

  raise notice '0059: praktikum terbuka setelah semua quest grupnya selesai';
end $$;

commit;
