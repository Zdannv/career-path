-- ===========================================================================
-- 0064_bekal_per_jenjang_dan_notifikasi_checkin.sql
--
-- Dua perubahan dari hasil QA per jenjang (Desember 2026).
--
-- 1. BEKAL PER JENJANG
--
--    Sampai 0063 Bekal disusun sekali per profesi x grup quest dan dibaca
--    semua pengguna profesi itu. Siswa SMP kelas 8 dan lulusan S1 yang memilih
--    profesi yang sama membaca teks yang persis sama, begitu juga kartu kilat
--    dan tantangan praktikumnya. QA membandingkan enam akun (Fisioterapis
--    Olahraga: SMA, mahasiswa, lulusan; Seniman Rupa: SMP, SMK, mahasiswa) dan
--    tim memutuskan isinya harus mengikuti jenjang.
--
--    Sekarang Bekal disusun sekali per profesi x grup x TINGKAT. Tingkat
--    diturunkan dari profil (tingkat_pengguna):
--
--      SMP      jenjang SMP / MTs
--      SMA      SMA / MA yang masih sekolah
--      SMK      SMK / MAK yang masih sekolah
--      KULIAH   D1 sampai S3 yang masih kuliah
--      LULUS    sudah lulus (selain SMP)
--      UMUM     profil belum berisi jenjang; juga semua Bekal lama
--
--    Yang dikirim ke model hanya tingkatnya, bukan kelas, semester, jurusan,
--    atau kampus: Bekal disimpan dan dibaca semua pengguna di tingkat yang
--    sama, jadi tidak boleh membawa data satu orang.
--
--    Bekal lama (sebelum migrasi ini) menjadi tingkat UMUM dan tidak dihapus.
--    Pengguna yang profilnya berjenjang akan memicu penyusunan Bekal baru
--    untuk tingkatnya saat membuka grup quest, sekali per profesi x grup x
--    tingkat. Kartu kilat dan praktikum ikut membaca Bekal di tingkat pengguna.
--
--    quest_mentor_konteks() kini juga mengembalikan tingkat supaya Mentor
--    menyesuaikan bahasanya.
--
-- 2. NOTIFIKASI CHECK-IN
--
--    Check-in semester (0055) hanya tampil sebagai kartu di Beranda, jadi
--    pengguna yang tidak membuka Beranda tidak tahu ada yang perlu
--    diperbarui. sinkron_notifikasi() kini menambah satu notifikasi CHECKIN
--    per periode yang jatuh tempo: "Tahun Ajaran Baru, Saatnya Check-in"
--    (periode Juli) atau "Semester Baru, Saatnya Check-in" (periode Januari).
--    Notifikasi dibuat saat aplikasi dibuka, sama seperti notifikasi lain;
--    pengguna yang tidak membuka aplikasi diingatkan lewat email mingguan
--    (0056), yang sudah menyebut check-in yang jatuh tempo dan tidak diubah.
--    Aturan jatuh temponya sama persis dengan kartu di Beranda.
--
-- Jalankan setelah 0063. Aman diulang.
--
-- Urutan rilis: jalankan migrasi ini lalu push. Selama kode lama masih
-- tayang, Bekal yang baru disusun tersimpan sebagai UMUM dan disusun ulang
-- untuk tingkatnya setelah kode baru tayang; tidak ada yang rusak.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Tingkat pengguna
--
--    Hanya dipanggil dari dalam fungsi lain (security definer), jadi tidak
--    perlu bisa dipanggil langsung dari aplikasi.
-- ---------------------------------------------------------------------------
create or replace function public.tingkat_pengguna()
returns text
language sql stable security definer set search_path to 'public', 'auth' as $$
  select coalesce((
    select case
      when p.education_level_code = 'SMP' then 'SMP'
      when p.graduation_status = 'sudah_lulus' then 'LULUS'
      when p.education_level_code = 'SMA' then 'SMA'
      when p.education_level_code = 'SMK' then 'SMK'
      when p.education_level_code in ('D1','D2','D3','D4','S1','S2','S3') then 'KULIAH'
    end
    from public.profiles p
    where p.user_id = auth.uid()), 'UMUM');
$$;

comment on function public.tingkat_pengguna() is
  'Tingkat isi untuk pengguna yang sedang masuk: SMP, SMA, SMK, KULIAH, LULUS, atau UMUM kalau profil belum berjenjang.';

revoke all on function public.tingkat_pengguna() from public, anon, authenticated;
grant execute on function public.tingkat_pengguna() to service_role;

-- ---------------------------------------------------------------------------
-- 2. quest_materi per tingkat
-- ---------------------------------------------------------------------------
alter table public.quest_materi add column if not exists tingkat text not null default 'UMUM';

alter table public.quest_materi drop constraint if exists chk_qm_tingkat;
alter table public.quest_materi add constraint chk_qm_tingkat
  check (tingkat in ('UMUM','SMP','SMA','SMK','KULIAH','LULUS'));

do $$
begin
  -- Kunci lama (profesi, jenis, grup) diganti (profesi, jenis, grup, tingkat).
  if not exists (
    select 1 from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.quest_materi'::regclass and c.contype = 'p'
      and a.attname = 'tingkat'
  ) then
    alter table public.quest_materi drop constraint quest_materi_pkey;
    alter table public.quest_materi
      add constraint quest_materi_pkey primary key (career_id, group_kind, group_code, tingkat);
  end if;
end $$;

comment on column public.quest_materi.tingkat is
  'Tingkat pembaca Bekal ini (tingkat_pengguna, 0064). UMUM: disusun tanpa jenjang, termasuk semua Bekal sebelum 0064.';

-- ---------------------------------------------------------------------------
-- 3. Bekal untuk tingkat pengguna
--
--    Sama dengan 0058, dengan dua bedanya: yang dibaca Bekal di tingkat
--    pengguna, dan konteks penyusunannya membawa tingkat itu.
-- ---------------------------------------------------------------------------
create or replace function public.quest_bekal(p_slug text, p_group_code text)
returns table (tersedia boolean, isi jsonb, konteks jsonb)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with k as (
    select * from public.quest_group_kinds where slug = p_slug and mode = 'AMBIL'
  ),
  pilih as (select public.profesi_pilihan() as cid),
  kat as (
    select q.* from pilih, k, public.quest_katalog(pilih.cid) q
    where pilih.cid is not null and q.group_kind = k.code and q.group_code = p_group_code
  ),
  m as (
    select qm.isi from public.quest_materi qm, pilih, k
    where qm.career_id = pilih.cid and qm.group_kind = k.code and qm.group_code = p_group_code
      and qm.tingkat = public.tingkat_pengguna()
  )
  select
    true,
    (select m.isi from m),
    case when exists (select 1 from m where m.isi ? 'kriteria') then null else (
      select jsonb_build_object(
        'career_id', c.id,
        'tingkat', public.tingkat_pengguna(),
        'profesi', c.career_name,
        'tentang_profesi', nullif(btrim(left(
            coalesce(c.short_description, '') || ' ' || coalesce(c.career_description, ''), 700)), ''),
        'jenis', k.code,
        'kode', p_group_code,
        'judul', (select kat.group_title from kat limit 1),
        'subjudul', (select kat.group_subtitle from kat limit 1),
        'tentang_item', case k.code
          when 'TOOL' then (
            select nullif(btrim(coalesce(t.deskripsi, '')), '')
            from public.career_tool_view t
            where t.career_id = c.id and t.tool_code = p_group_code limit 1)
          when 'HARD_SKILL' then (
            select nullif(btrim(coalesce(h.deskripsi, '')), '')
            from public.career_hard_skill_view h
            where h.career_id = c.id and h.skill_code = p_group_code limit 1)
        end,
        'tujuan', case when k.code = 'SOFT_SKILL' then (
          select f.tujuan from public.soft_skill_focus f where f.attr_code = p_group_code) end,
        'pekerjaan', (
          select jsonb_agg(x.nama order by x.display_order)
          from (select h.nama, h.display_order
                from public.career_hard_skill_view h
                where h.career_id = c.id
                order by h.display_order limit 8) x),
        'quest', (
          select jsonb_agg(jsonb_build_object('label', q.label, 'teks', q.teks) order by q.item_order)
          from kat q)
      )
      from public.careers c, pilih where c.id = pilih.cid
    ) end
  from k
  where exists (select 1 from kat);
$$;


comment on function public.quest_bekal(text, text) is
  'Bekal satu grup quest untuk profesi pilihan dan tingkat pengguna (0064). Kalau belum ada, ikut mengembalikan konteks (termasuk tingkat) untuk disusun server.';

-- Kolom baru di akhir: pemanggil lama yang mengirim lima argumen tetap jalan
-- dan Bekalnya tersimpan sebagai UMUM.
drop function if exists public.simpan_quest_materi(integer, text, text, jsonb, text);

create or replace function public.simpan_quest_materi(
  p_career_id integer, p_group_kind text, p_group_code text, p_isi jsonb,
  p_model text default null, p_tingkat text default 'UMUM')
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v jsonb;
  v_tingkat text := coalesce(nullif(btrim(p_tingkat), ''), 'UMUM');
begin
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'simpan_quest_materi: isi harus objek JSON';
  end if;
  if v_tingkat not in ('UMUM','SMP','SMA','SMK','KULIAH','LULUS') then
    raise exception 'simpan_quest_materi: tingkat % tidak dikenal', v_tingkat;
  end if;

  insert into public.quest_materi as qm (career_id, group_kind, group_code, tingkat, isi, model)
  values (p_career_id, p_group_kind, p_group_code, v_tingkat, p_isi,
          nullif(btrim(coalesce(p_model, '')), ''))
  on conflict (career_id, group_kind, group_code, tingkat) do update
    set isi = excluded.isi, model = excluded.model, created_at = now()
    -- Yang pertama tetap menang, kecuali bekal lama tanpa kriteria.
    where not (qm.isi ? 'kriteria') and (excluded.isi ? 'kriteria');

  select qm.isi into v from public.quest_materi qm
  where qm.career_id = p_career_id and qm.group_kind = p_group_kind
    and qm.group_code = p_group_code and qm.tingkat = v_tingkat;
  return v;
end $$;

comment on function public.simpan_quest_materi(integer, text, text, jsonb, text, text) is
  'Simpan bekal hasil model untuk profesi x grup x tingkat. Yang pertama menang; hanya bekal lama tanpa kriteria yang boleh ditimpa.';

revoke all on function public.simpan_quest_materi(integer, text, text, jsonb, text, text)
  from public, anon, authenticated;
grant execute on function public.simpan_quest_materi(integer, text, text, jsonb, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Praktikum dan kartu kilat membaca Bekal di tingkat pengguna
--
--    Badan fungsinya sama dengan migrasi sebelumnya; satu-satunya beda adalah
--    syarat "and qm.tingkat = public.tingkat_pengguna()".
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
      and qm.tingkat = public.tingkat_pengguna()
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
                        'dikirim_at', kp.dikirim_at, 'diulas_at', kp.diulas_at,
                        'sertifikat', (select s.kode from public.quest_sertifikat s
                                        where s.praktikum_id = kp.id))
                      from kp))
    end,
    jsonb_build_object(
      'kali',     (select kl.kali from kl),
      'hari_ini', (select kl.hari_ini from kl),
      'xp',       public.xp_kilat())
  from k, maju
  where maju.n_quest > 0;
$$;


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
     where qm.career_id = v_cid and qm.group_kind = v_kind and qm.group_code = p_group_code
       and qm.tingkat = public.tingkat_pengguna();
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


create or replace function public.selesaikan_kilat(p_slug text, p_group_code text, p_jawaban text[])
returns table (benar integer, total integer, lulus boolean, xp integer, total_xp integer, level_name text)
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v_user   uuid := auth.uid();
  v_cid    integer := public.profesi_pilihan();
  v_kind   text;
  v_judul  text;
  v_ist    jsonb;
  v_total  integer;
  v_benar  integer;
  v_id     bigint;
  v_xp     integer := 0;
  v_hari   date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_user is null then
    raise exception 'selesaikan_kilat: tidak ada pengguna terautentikasi';
  end if;
  if v_cid is null then
    raise exception 'selesaikan_kilat: belum ada profesi pilihan';
  end if;

  select k.code into v_kind from public.quest_group_kinds k
   where k.slug = p_slug and k.mode = 'AMBIL';
  select max(s.group_title) into v_judul from public.quest_status(v_cid) s
   where s.group_kind = v_kind and s.group_code = p_group_code;
  if v_kind is null or v_judul is null then
    raise exception 'selesaikan_kilat: grup ini bukan bagian dari profesi pilihanmu';
  end if;

  select qm.isi -> 'istilah' into v_ist from public.quest_materi qm
   where qm.career_id = v_cid and qm.group_kind = v_kind and qm.group_code = p_group_code
     and qm.tingkat = public.tingkat_pengguna();
  if v_ist is null or jsonb_typeof(v_ist) <> 'array' or jsonb_array_length(v_ist) < 2 then
    raise exception 'selesaikan_kilat: kartu kilat grup ini belum tersedia';
  end if;

  v_total := jsonb_array_length(v_ist);
  select count(*)::integer into v_benar
  from jsonb_array_elements(v_ist) with ordinality as e(obj, ord)
  where lower(btrim(coalesce(p_jawaban[e.ord::integer], ''))) = lower(btrim(e.obj ->> 'nama'));

  if v_benar = v_total then
    insert into public.quest_kilat (user_id, career_id, group_kind, group_code, tanggal)
    values (v_user, v_cid, v_kind, p_group_code, v_hari)
    on conflict (user_id, career_id, group_kind, group_code, tanggal) do nothing
    returning id into v_id;

    -- XP hanya untuk kali pertama grup ini dituntaskan.
    if v_id is not null and not exists (
         select 1 from public.quest_kilat q
          where q.user_id = v_user and q.career_id = v_cid
            and q.group_kind = v_kind and q.group_code = p_group_code and q.id <> v_id) then
      insert into public.xp_ledger (user_id, source_kind, source_id, xp, reason)
      values (v_user, 'KILAT', v_id, public.xp_kilat(), 'Kartu kilat: ' || v_judul)
      on conflict do nothing;
      v_xp := public.xp_kilat();
    end if;
  end if;

  return query
    select v_benar, v_total, v_benar = v_total, v_xp, x.total_xp, x.level_name
    from public.xp_pengguna() x;
end $$;


create or replace function public.kilat_harian()
returns table (slug text, kode text, judul text, n_istilah integer,
               sudah_hari_ini boolean, n_grup integer)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with pilih as (select public.profesi_pilihan() as cid),
  hari as (select (now() at time zone 'Asia/Jakarta')::date as d),
  grup as (
    select distinct s.group_kind, s.group_code, s.group_title, s.kind_order, s.group_order
    from pilih, public.quest_status(pilih.cid) s
    where pilih.cid is not null and s.grup_terbuka
  ),
  ada as (
    select g.*, k.slug, jsonb_array_length(qm.isi -> 'istilah') as n,
           (select max(q.tanggal) from public.quest_kilat q, pilih
             where q.user_id = auth.uid() and q.career_id = pilih.cid
               and q.group_kind = g.group_kind and q.group_code = g.group_code) as terakhir
    from grup g
    join pilih on true
    join public.quest_group_kinds k on k.code = g.group_kind and k.mode = 'AMBIL'
    join public.quest_materi qm
      on qm.career_id = pilih.cid and qm.group_kind = g.group_kind and qm.group_code = g.group_code
     and qm.tingkat = public.tingkat_pengguna()
    where jsonb_typeof(qm.isi -> 'istilah') = 'array' and jsonb_array_length(qm.isi -> 'istilah') >= 2
  )
  select a.slug, a.group_code, a.group_title, a.n,
         exists (select 1 from public.quest_kilat q, hari
                  where q.user_id = auth.uid() and q.tanggal = hari.d),
         (select count(*)::integer from ada)
  from ada a
  order by a.terakhir asc nulls first, a.kind_order, a.group_order
  limit 1;
$$;


-- ---------------------------------------------------------------------------
-- 5. Mentor tahu tingkat penulis jawaban
-- ---------------------------------------------------------------------------
drop function if exists public.quest_mentor_konteks(text);

create or replace function public.quest_mentor_konteks(p_quest_key text)
returns table (
  user_id uuid, career_id integer, profesi text, jenis text, judul text,
  label text, pertanyaan text, jawaban text, umpan_balik jsonb, tingkat text
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with pilih as (select public.profesi_pilihan() as cid)
  select uq.user_id, c.id, c.career_name, q.group_kind, q.group_title,
         q.label, q.teks, uq.jawaban, uq.umpan_balik, public.tingkat_pengguna()
  from pilih
  join public.careers c on c.id = pilih.cid
  join public.user_quests uq
    on uq.user_id = auth.uid() and uq.career_id = pilih.cid
   and uq.quest_key = p_quest_key and uq.status = 'SELESAI'
  join lateral public.quest_katalog(pilih.cid) q on q.quest_key = uq.quest_key
  where uq.jawaban is not null;
$$;

comment on function public.quest_mentor_konteks(text) is
  'Bahan untuk Mentor: pertanyaan, jawaban, umpan balik yang sudah ada, dan tingkat pengguna (0064).';

revoke all on function public.quest_mentor_konteks(text) from public, anon;
grant execute on function public.quest_mentor_konteks(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Notifikasi check-in
-- ---------------------------------------------------------------------------
alter table public.user_notifications drop constraint if exists chk_notif_kind;
alter table public.user_notifications add constraint chk_notif_kind
  check (kind in ('QUEST_MINGGUAN','BADGE','LEVEL','TAHAP','PRAKTIKUM','CHECKIN'));

create or replace function public.sinkron_notifikasi()
returns void
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v_user  uuid := auth.uid();
  v_cid   integer;
  v_level smallint;
  v_pekan text := to_char(now() at time zone 'Asia/Jakarta', 'IYYY-"W"IW');
  v_periode text;
  v_tempo   boolean;
begin
  if v_user is null then return; end if;
  v_cid := public.profesi_pilihan();

  -- Check-in jatuh tempo (0064): satu notifikasi per periode, yaitu tiap
  -- 1 Juli (tahun ajaran baru) dan 1 Januari (semester genap). Aturan jatuh
  -- temponya sama dengan kartu check-in di Beranda (checkin_state, 0055).
  select cs.periode, cs.jatuh_tempo into v_periode, v_tempo from public.checkin_state() cs;
  if coalesce(v_tempo, false) and v_periode is not null then
    insert into public.user_notifications (user_id, kind, ref, title_id, body_id, link)
    values (v_user, 'CHECKIN', v_periode,
            case when split_part(v_periode, '-', 2) = '2'
                 then 'Tahun Ajaran Baru, Saatnya Check-in'
                 else 'Semester Baru, Saatnya Check-in' end,
            'Naik kelas atau semester? Perbarui posisi studimu dalam 2 menit supaya roadmap dan quest tetap pas.',
            '/beranda/check-in')
    on conflict (user_id, kind, ref) do nothing;
  end if;

  -- Badge yang sudah terbuka.
  insert into public.user_notifications (user_id, kind, ref, title_id, body_id, link, created_at)
  select v_user, 'BADGE', a.code, 'Badge Baru Berhasil Dibuka!',
         'Selamat! Kamu berhasil mendapatkan badge ' || a.name_id || '.',
         '/progress/pencapaian', u.unlocked_at
  from public.user_achievements u
  join public.achievements a on a.code = u.code
  where u.user_id = v_user
  on conflict (user_id, kind, ref) do nothing;

  -- Level sekarang. Hanya level terakhir yang diberitahukan: pengguna baru
  -- yang menuntaskan onboarding dan Career DNA langsung melompat ke level 5,
  -- dan empat kartu "Level Naik!" sekaligus lebih terasa seperti banjir
  -- daripada kabar baik.
  select x.level into v_level from public.xp_pengguna() x;
  if v_level is not null and v_level >= 2 then
    insert into public.user_notifications (user_id, kind, ref, title_id, body_id, link)
    values (v_user, 'LEVEL', v_level::text, 'Level Naik!',
            'Setiap quest membawamu lebih dekat ke tujuan kariermu. Lanjutkan perjalanan dan kumpulkan lebih banyak XP.',
            '/progress')
    on conflict (user_id, kind, ref) do nothing;
  end if;

  if v_cid is not null then
    -- Tahap Journey yang sudah terbuka, selain tahap pertama yang memang
    -- terbuka sejak awal dan tidak pantas disebut "baru terbuka".
    insert into public.user_notifications (user_id, kind, ref, title_id, body_id, link)
    select distinct v_user, 'TAHAP', k.stage_code, 'Stage Baru Terbuka!',
           'Selamat! Kamu telah membuka tahap berikutnya dalam perjalanan kariermu.',
           '/journey?tahap=' || k.stage_code
    from public.quest_status(v_cid) s
    join public.quest_group_kinds k on k.code = s.group_kind
    join public.journey_stages j on j.code = k.stage_code
    where s.grup_terbuka and j.stage_order > 1
    on conflict (user_id, kind, ref) do nothing;

    -- Pengingat mingguan, satu kali per pekan, dan hanya kalau memang ada
    -- yang bisa dikerjakan. Mengingatkan orang tentang daftar kosong itu
    -- gangguan, bukan pengingat.
    if exists (select 1 from public.quest_status(v_cid) s where s.bisa or s.status = 'DIAMBIL') then
      insert into public.user_notifications (user_id, kind, ref, title_id, body_id, link)
      values (v_user, 'QUEST_MINGGUAN', v_pekan, 'Quest Mingguan Menunggumu',
              'Selesaikan quest minggu ini untuk terus melangkah menuju karier impianmu.',
              '/quest')
      on conflict (user_id, kind, ref) do nothing;
    end if;
  end if;
end $$;


comment on function public.sinkron_notifikasi() is
  'Menurunkan notifikasi dari kejadian yang sudah tercatat (badge, level, tahap terbuka, quest pekan ini) dan check-in yang jatuh tempo (0064).';

-- ---------------------------------------------------------------------------
-- Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n integer;
begin
  select count(*) into n from information_schema.columns
   where table_schema = 'public' and table_name = 'quest_materi' and column_name = 'tingkat';
  if n <> 1 then raise exception '0064: kolom quest_materi.tingkat tidak ada'; end if;

  select count(*) into n from public.quest_materi where tingkat is null;
  if n <> 0 then raise exception '0064: ada % bekal tanpa tingkat', n; end if;

  if to_regprocedure('public.simpan_quest_materi(integer, text, text, jsonb, text)') is not null then
    raise exception '0064: simpan_quest_materi lima argumen masih ada';
  end if;
  if has_function_privilege('authenticated', 'public.tingkat_pengguna()', 'execute') then
    raise exception '0064: tingkat_pengguna tidak boleh dipanggil langsung oleh pengguna';
  end if;
  if not has_function_privilege('authenticated', 'public.quest_mentor_konteks(text)', 'execute') then
    raise exception '0064: quest_mentor_konteks harus bisa dipanggil pengguna';
  end if;
  if has_function_privilege('authenticated',
       'public.simpan_quest_materi(integer, text, text, jsonb, text, text)', 'execute') then
    raise exception '0064: simpan_quest_materi hanya untuk server';
  end if;

  -- Tanpa pengguna masuk: tingkat UMUM, dan Bekal tidak bocor.
  if public.tingkat_pengguna() <> 'UMUM' then
    raise exception '0064: tingkat tanpa pengguna harus UMUM';
  end if;
  select count(*) into n from public.quest_bekal('tools', 'x');
  if n <> 0 then raise exception '0064: quest_bekal tanpa pengguna harus kosong, dapat %', n; end if;
end $$;

commit;
