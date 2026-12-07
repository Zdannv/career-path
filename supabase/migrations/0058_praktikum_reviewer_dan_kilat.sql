-- ===========================================================================
-- 0058_praktikum_reviewer_dan_kilat.sql
--
-- Quest yang dikerjakan, bukan hanya dijawab.
--
-- Sampai 0057 semua quest berbentuk "cari tahu lalu tulis". Bekal (0057)
-- sudah memberi satu tantangan praktik per grup, tetapi tantangan itu hanya
-- bacaan: tidak ada tempat menyerahkan hasilnya dan tidak ada yang
-- memeriksanya. Migrasi ini menambah tiga hal, semuanya tanpa panggilan
-- model bahasa saat dipakai:
--
--   1. PRAKTIKUM. Tiap grup quest berbekal punya satu tugas praktik dengan
--      kriteria. Pengguna mengirim laporan dan (kalau ada) tautan hasilnya,
--      lalu REVIEWER MANUSIA dari tim Navika memeriksanya: lulus, atau
--      diminta revisi dengan catatan. Yang direvisi boleh dikirim ulang.
--      Tidak ada penilaian otomatis.
--
--   2. REVIEWER. Daftar akun yang boleh memeriksa (quest_reviewer), antrean
--      kiriman, dan fungsi untuk memutuskan. Reviewer melihat laporan dan
--      tautannya, tidak melihat nama atau email pengirim.
--
--   3. KARTU KILAT. Tiga istilah di Bekal menjadi kuis cocokkan satu menit.
--      XP kecil sekali per grup; boleh diulang tiap hari dan ikut menjaga
--      hari beruntun, karena satu menit sehari lebih masuk akal daripada
--      satu quest 15 menit sehari.
--
-- Tugas dan kriteria praktikum berasal dari Bekal yang tersimpan
-- (quest_materi.isi: "coba" dan "kriteria"). Bekal lama yang belum punya
-- kriteria disusun ulang sekali saat dibuka lagi; sampai itu terjadi,
-- praktikumnya memakai tiga kriteria umum.
--
-- Jalankan setelah 0057. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Dua sumber XP baru dan satu jenis notifikasi baru
--
--    Batasannya diganti dengan daftar yang lebih panjang; tidak ada baris
--    yang berubah.
-- ---------------------------------------------------------------------------
alter table public.xp_ledger drop constraint if exists chk_xp_source_kind;
alter table public.xp_ledger add constraint chk_xp_source_kind
  check (source_kind in ('AKTIVITAS','QUEST','ACHIEVEMENT','MANUAL','PRAKTIKUM','KILAT'));

-- Satu praktikum dan satu kartu kilat hanya dibayar XP sekali.
create unique index if not exists uq_xp_praktikum_once
  on public.xp_ledger (user_id, source_id) where source_kind = 'PRAKTIKUM';
create unique index if not exists uq_xp_kilat_once
  on public.xp_ledger (user_id, source_id) where source_kind = 'KILAT';

alter table public.user_notifications drop constraint if exists chk_notif_kind;
alter table public.user_notifications add constraint chk_notif_kind
  check (kind in ('QUEST_MINGGUAN','BADGE','LEVEL','TAHAP','PRAKTIKUM'));

-- ---------------------------------------------------------------------------
-- 2. Reviewer
--
--    Tidak ada layar untuk menambah reviewer. Tim menambahkannya dari SQL
--    Editor:   select public.tambah_reviewer('alamat@email.id');
-- ---------------------------------------------------------------------------
create table if not exists public.quest_reviewer (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.quest_reviewer enable row level security;
revoke all on public.quest_reviewer from anon, authenticated;
grant select, insert, delete on public.quest_reviewer to service_role;

create or replace function public.reviewer_saya()
returns boolean
language sql stable security definer set search_path to 'public', 'auth' as $$
  select exists (select 1 from public.quest_reviewer r where r.user_id = auth.uid());
$$;

comment on function public.reviewer_saya() is
  'Apakah pengguna yang sedang masuk terdaftar sebagai reviewer praktikum.';

revoke all on function public.reviewer_saya() from public, anon;
grant execute on function public.reviewer_saya() to authenticated;

create or replace function public.tambah_reviewer(p_email text)
returns text
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v uuid;
begin
  select u.id into v from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v is null then
    raise exception 'tambah_reviewer: tidak ada akun dengan email %', p_email;
  end if;
  insert into public.quest_reviewer (user_id) values (v) on conflict do nothing;
  return 'Reviewer terdaftar: ' || lower(btrim(p_email));
end $$;

comment on function public.tambah_reviewer(text) is
  'Daftarkan satu akun sebagai reviewer praktikum. Hanya dari SQL Editor atau service_role.';

revoke all on function public.tambah_reviewer(text) from public, anon, authenticated;
grant execute on function public.tambah_reviewer(text) to service_role;

create or replace function public.hapus_reviewer(p_email text)
returns text
language plpgsql security definer set search_path to 'public', 'auth' as $$
begin
  delete from public.quest_reviewer r
   using auth.users u
   where u.id = r.user_id and lower(u.email) = lower(btrim(p_email));
  return 'Reviewer dicabut: ' || lower(btrim(p_email));
end $$;

revoke all on function public.hapus_reviewer(text) from public, anon, authenticated;
grant execute on function public.hapus_reviewer(text) to service_role;

-- ---------------------------------------------------------------------------
-- 3. Kiriman praktikum
--
--    Satu baris per pengguna x profesi x grup. Tugas dan kriterianya DISALIN
--    ke baris ini saat pertama dikirim, supaya reviewer memeriksa terhadap
--    tugas yang benar-benar dilihat pengguna walau bekalnya kelak berubah.
--
--    Hanya bisa ditulis lewat kirim_praktikum() dan ulas_praktikum().
-- ---------------------------------------------------------------------------
create table if not exists public.quest_praktikum (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  career_id   integer not null references public.careers(id) on delete cascade,
  group_kind  text not null references public.quest_group_kinds(code) on delete cascade,
  group_code  text not null,
  judul       text not null,
  tantangan   text not null,
  kriteria    jsonb not null default '[]'::jsonb,
  laporan     text not null,
  tautan      text,
  status      text not null default 'MENUNGGU',
  percobaan   smallint not null default 1,
  ulasan      jsonb,
  -- Ulasan percobaan sebelumnya, supaya reviewer tahu apa yang dulu diminta.
  ulasan_lama jsonb,
  reviewer_id uuid references auth.users(id) on delete set null,
  xp          smallint not null,
  dikirim_at  timestamptz not null default now(),
  diulas_at   timestamptz,
  unique (user_id, career_id, group_kind, group_code),
  constraint chk_qp_status   check (status in ('MENUNGGU','LULUS','REVISI')),
  constraint chk_qp_laporan  check (char_length(laporan) between 50 and 3000),
  constraint chk_qp_tautan   check (tautan is null
                                    or (tautan ~* '^https?://[^[:space:]]+$' and char_length(tautan) <= 500)),
  constraint chk_qp_kriteria check (jsonb_typeof(kriteria) = 'array'),
  constraint chk_qp_diulas   check ((status = 'MENUNGGU') = (diulas_at is null))
);

create index if not exists idx_qp_antrean on public.quest_praktikum (status, dikirim_at);

alter table public.quest_praktikum enable row level security;
revoke all on public.quest_praktikum from anon, authenticated;
grant select on public.quest_praktikum to service_role;

-- Kriteria dari bekal; tiga kriteria umum kalau bekalnya belum punya.
create or replace function public.kriteria_praktikum(p_isi jsonb)
returns jsonb
language sql immutable as $$
  select case
    when jsonb_typeof(p_isi -> 'kriteria') = 'array' and jsonb_array_length(p_isi -> 'kriteria') > 0
      then p_isi -> 'kriteria'
    else '["Hasilnya menjawab tantangan yang diberikan",
           "Ada bukti yang bisa diperiksa: tautan, atau uraian langkah yang cukup rinci",
           "Ada penjelasan tentang apa yang kamu pelajari dari mengerjakannya"]'::jsonb
  end;
$$;

revoke all on function public.kriteria_praktikum(jsonb) from public, anon, authenticated;

-- XP praktikum dan kartu kilat. Satu tempat, supaya layar dan buku besar
-- tidak pernah berbeda angka.
create or replace function public.xp_praktikum() returns smallint
language sql immutable as $$ select 150::smallint $$;
create or replace function public.xp_kilat() returns smallint
language sql immutable as $$ select 10::smallint $$;

revoke all on function public.xp_praktikum() from public, anon, authenticated;
revoke all on function public.xp_kilat() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Kartu kilat: satu baris per pengguna x grup x hari (WIB)
-- ---------------------------------------------------------------------------
create table if not exists public.quest_kilat (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  career_id  integer not null references public.careers(id) on delete cascade,
  group_kind text not null references public.quest_group_kinds(code) on delete cascade,
  group_code text not null,
  tanggal    date not null,
  created_at timestamptz not null default now(),
  unique (user_id, career_id, group_kind, group_code, tanggal)
);

create index if not exists idx_qk_user on public.quest_kilat (user_id, tanggal desc);

alter table public.quest_kilat enable row level security;
revoke all on public.quest_kilat from anon, authenticated;
grant select on public.quest_kilat to service_role;

-- ---------------------------------------------------------------------------
-- 5. Yang dibaca layar grup quest: praktikum dan kartu kilat grup itu
--
--    Nol baris kalau grupnya bukan milik profesi pilihan atau jenisnya tidak
--    berbekal. praktikum NULL kalau tugasnya belum ada (bekal belum disusun).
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
        'terbuka',   coalesce((select bool_and(st.grup_terbuka) from st), false),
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
  from k
  where exists (select 1 from st);
$$;

comment on function public.quest_tambahan(text, text) is
  'Praktikum (tugas, kriteria, kiriman pengguna beserta ulasannya) dan status kartu kilat satu grup quest di profesi pilihan pengguna.';

revoke all on function public.quest_tambahan(text, text) from public, anon;
grant execute on function public.quest_tambahan(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Mengirim praktikum
--
--    Kiriman pertama menyalin tugas dan kriteria dari bekal. Selama masih
--    menunggu, kiriman boleh diperbaiki tanpa menambah hitungan percobaan.
--    Setelah diminta revisi, mengirim lagi menambah percobaan dan
--    mengembalikan statusnya ke MENUNGGU. Yang sudah lulus tidak bisa diubah.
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

  select max(s.group_title), bool_and(s.grup_terbuka) into v_judul, v_terbuka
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
  'Kirim atau kirim ulang praktikum satu grup quest. Statusnya MENUNGGU sampai reviewer memutuskan.';

revoke all on function public.kirim_praktikum(text, text, text, text) from public, anon;
grant execute on function public.kirim_praktikum(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Antrean dan keputusan reviewer
--
--    Identitas pengirim tidak ikut dikembalikan: yang diperiksa adalah
--    hasilnya. milik_sendiri menandai kiriman reviewer itu sendiri.
-- ---------------------------------------------------------------------------
create or replace function public.antrean_review(p_status text default 'MENUNGGU')
returns table (
  id bigint, status text, profesi text, jenis text, judul text,
  tantangan text, kriteria jsonb, laporan text, tautan text,
  percobaan smallint, ulasan jsonb, ulasan_lama jsonb,
  dikirim_at timestamptz, diulas_at timestamptz,
  milik_sendiri boolean, n_menunggu integer
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  select p.id, p.status, c.career_name, k.label_id, p.judul,
         p.tantangan, p.kriteria, p.laporan, p.tautan,
         p.percobaan, p.ulasan, p.ulasan_lama,
         p.dikirim_at, p.diulas_at,
         p.user_id = auth.uid(),
         (select count(*)::integer from public.quest_praktikum x where x.status = 'MENUNGGU')
  from public.quest_praktikum p
  join public.careers c on c.id = p.career_id
  join public.quest_group_kinds k on k.code = p.group_kind
  where public.reviewer_saya()
    and p.status = case when p_status in ('MENUNGGU','LULUS','REVISI') then p_status else 'MENUNGGU' end
  -- Antrean: yang paling lama menunggu di atas. Riwayat: yang terbaru di atas.
  order by case when p.status = 'MENUNGGU' then p.dikirim_at end asc,
           p.diulas_at desc nulls last
  limit 100;
$$;

comment on function public.antrean_review(text) is
  'Kiriman praktikum untuk reviewer, per status. Kosong kalau pemanggil bukan reviewer.';

revoke all on function public.antrean_review(text) from public, anon;
grant execute on function public.antrean_review(text) to authenticated;

create or replace function public.ulas_praktikum(
  p_id bigint, p_lulus boolean, p_terpenuhi boolean[],
  p_catatan text default null, p_bintang smallint default null)
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v_user    uuid := auth.uid();
  v_catatan text := nullif(btrim(coalesce(p_catatan, '')), '');
  v_n       integer;
  v_slug    text;
  v_ulasan  jsonb;
  r         public.quest_praktikum;
begin
  if v_user is null or not public.reviewer_saya() then
    raise exception 'ulas_praktikum: hanya reviewer yang boleh memeriksa';
  end if;
  if p_lulus is null then
    raise exception 'ulas_praktikum: keputusan belum dipilih';
  end if;

  select * into r from public.quest_praktikum p where p.id = p_id for update;
  if not found then
    raise exception 'ulas_praktikum: kiriman tidak ditemukan';
  end if;
  if r.status <> 'MENUNGGU' then
    raise exception 'ulas_praktikum: kiriman ini sudah diperiksa';
  end if;

  v_n := jsonb_array_length(r.kriteria);
  if coalesce(array_length(p_terpenuhi, 1), 0) <> v_n then
    raise exception 'ulas_praktikum: tandai semua kriteria, terpenuhi atau belum';
  end if;
  if exists (select 1 from unnest(p_terpenuhi) t where t is null) then
    raise exception 'ulas_praktikum: tandai semua kriteria, terpenuhi atau belum';
  end if;
  if p_lulus and exists (select 1 from unnest(p_terpenuhi) t where not t) then
    raise exception 'ulas_praktikum: belum bisa diluluskan, masih ada kriteria yang belum terpenuhi';
  end if;
  if not p_lulus and (v_catatan is null or char_length(v_catatan) < 20) then
    raise exception 'ulas_praktikum: tulis catatan revisi minimal 20 karakter supaya jelas apa yang harus diperbaiki';
  end if;
  if v_catatan is not null and char_length(v_catatan) > 1500 then
    raise exception 'ulas_praktikum: catatan terlalu panjang, maksimal 1500 karakter';
  end if;
  if p_bintang is not null and (not p_lulus or p_bintang < 1 or p_bintang > 5) then
    raise exception 'ulas_praktikum: bintang 1 sampai 5, hanya untuk kiriman yang lulus';
  end if;

  v_ulasan := jsonb_build_object(
    'kriteria', coalesce((
      select jsonb_agg(jsonb_build_object('teks', e.teks, 'terpenuhi', p_terpenuhi[e.ord::integer]) order by e.ord)
      from jsonb_array_elements_text(r.kriteria) with ordinality as e(teks, ord)), '[]'::jsonb),
    'catatan', v_catatan,
    'bintang', p_bintang);

  update public.quest_praktikum p set
    status = case when p_lulus then 'LULUS' else 'REVISI' end,
    ulasan = v_ulasan, reviewer_id = v_user, diulas_at = now()
  where p.id = r.id
  returning * into r;

  if p_lulus then
    insert into public.xp_ledger (user_id, source_kind, source_id, xp, reason)
    values (r.user_id, 'PRAKTIKUM', r.id, r.xp, 'Praktikum lulus review: ' || r.judul)
    on conflict do nothing;
  end if;

  -- Kabar untuk pengirim. ref memuat nomor percobaan, jadi tiap putaran
  -- review menghasilkan satu notifikasi.
  select k.slug into v_slug from public.quest_group_kinds k where k.code = r.group_kind;
  insert into public.user_notifications (user_id, kind, ref, title_id, body_id, link)
  values (
    r.user_id, 'PRAKTIKUM', r.id::text || ':' || r.percobaan::text,
    case when p_lulus then 'Praktikum-mu lulus review' else 'Praktikum-mu perlu revisi' end,
    case when p_lulus
         then 'Praktikum "' || r.judul || '" sudah diperiksa reviewer dan dinyatakan lulus. +' || r.xp || ' XP.'
         else 'Reviewer memberi catatan untuk praktikum "' || r.judul || '". Perbaiki lalu kirim ulang.' end,
    '/quest/' || v_slug || '/' || r.group_code)
  on conflict (user_id, kind, ref) do nothing;

  return jsonb_build_object('id', r.id, 'status', r.status, 'ulasan', r.ulasan, 'diulas_at', r.diulas_at);
end $$;

comment on function public.ulas_praktikum(bigint, boolean, boolean[], text, smallint) is
  'Keputusan reviewer atas satu kiriman praktikum: lulus (semua kriteria terpenuhi, XP dibayar sekali) atau revisi (wajib bercatatan).';

revoke all on function public.ulas_praktikum(bigint, boolean, boolean[], text, smallint) from public, anon;
grant execute on function public.ulas_praktikum(bigint, boolean, boolean[], text, smallint) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Kartu kilat
--
--    Jawaban diperiksa di sini terhadap istilah yang tersimpan, jadi XP-nya
--    tidak bisa diminta tanpa menjawab benar. p_jawaban[i] = nama istilah
--    yang dipilih untuk arti ke-i, menurut urutan di bekal.
-- ---------------------------------------------------------------------------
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
   where qm.career_id = v_cid and qm.group_kind = v_kind and qm.group_code = p_group_code;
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

comment on function public.selesaikan_kilat(text, text, text[]) is
  'Periksa jawaban kartu kilat satu grup. Kalau semua benar: catat hari ini, dan bayar XP untuk kali pertama.';

revoke all on function public.selesaikan_kilat(text, text, text[]) from public, anon;
grant execute on function public.selesaikan_kilat(text, text, text[]) to authenticated;

-- Saran kartu kilat untuk Beranda: grup berbekal yang belum pernah
-- dimainkan didahulukan, lalu yang paling lama tidak dimainkan. Nol baris
-- kalau profesi pilihan belum punya satu bekal pun.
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

comment on function public.kilat_harian() is
  'Satu grup berbekal untuk kartu kilat hari ini di Beranda, dan apakah pengguna sudah bermain hari ini.';

revoke all on function public.kilat_harian() from public, anon;
grant execute on function public.kilat_harian() to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Hari beruntun ikut menghitung kartu kilat dan kiriman praktikum
--
--    Bentuk kembaliannya sama dengan 0051. Sebelumnya satu hari hanya
--    terhitung kalau ada quest yang selesai, padahal satu quest butuh 10-20
--    menit. Sekarang hari juga terhitung kalau pengguna menuntaskan kartu
--    kilat atau mengirim praktikum.
-- ---------------------------------------------------------------------------
create or replace function public.quest_streak()
returns table (hari integer, hari_ini boolean, total_hari integer)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with h as (
    select (uq.completed_at at time zone 'Asia/Jakarta')::date as d
    from public.user_quests uq
    where uq.user_id = auth.uid() and uq.completed_at is not null
    union
    select qk.tanggal from public.quest_kilat qk where qk.user_id = auth.uid()
    union
    select (qp.dikirim_at at time zone 'Asia/Jakarta')::date
    from public.quest_praktikum qp where qp.user_id = auth.uid()
  ),
  t as (select (now() at time zone 'Asia/Jakarta')::date as hari),
  g as (select h.d, h.d + (row_number() over (order by h.d desc))::integer as k from h),
  ujung as (select max(d) as d from h)
  select
    case when (select d from ujung) >= (select hari from t) - 1
         then (select count(*)::integer from g
               where g.k = (select g2.k from g g2 where g2.d = (select d from ujung)))
         else 0 end,
    coalesce((select d from ujung) = (select hari from t), false),
    (select count(*)::integer from h);
$$;

comment on function public.quest_streak() is
  'Hari beruntun (WIB) pengguna aktif: menyelesaikan quest, menuntaskan kartu kilat, atau mengirim praktikum (0058).';

-- ---------------------------------------------------------------------------
-- 10. Portofolio: praktikum yang sudah lulus review
--
--     Fungsi terpisah supaya portofolio_state() (0054) tidak berubah bentuk.
-- ---------------------------------------------------------------------------
create or replace function public.portofolio_praktikum()
returns table (id bigint, jenis text, judul text, tantangan text, laporan text,
               tautan text, bintang smallint, catatan text, waktu timestamptz)
language sql stable security definer set search_path to 'public', 'auth' as $$
  select p.id, k.label_id, p.judul, p.tantangan, p.laporan, p.tautan,
         nullif(p.ulasan ->> 'bintang', '')::smallint, p.ulasan ->> 'catatan', p.diulas_at
  from public.quest_praktikum p
  join public.quest_group_kinds k on k.code = p.group_kind
  where p.user_id = auth.uid() and p.career_id = public.profesi_pilihan() and p.status = 'LULUS'
  order by k.kind_order, p.diulas_at;
$$;

comment on function public.portofolio_praktikum() is
  'Praktikum pengguna yang lulus review, untuk profesi pilihannya. Bukti kerja di Portofolio.';

revoke all on function public.portofolio_praktikum() from public, anon;
grant execute on function public.portofolio_praktikum() to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Bekal lama tanpa kriteria disusun ulang sekali
--
--     quest_bekal() kini juga mengirim konteks kalau bekal yang tersimpan
--     belum punya kunci "kriteria"; simpan_quest_materi() menimpa bekal
--     semacam itu, dan hanya bekal semacam itu. Bekal yang sudah berkriteria
--     tetap tidak pernah ditimpa.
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
  )
  select
    true,
    (select m.isi from m),
    case when exists (select 1 from m where m.isi ? 'kriteria') then null else (
      select jsonb_build_object(
        'career_id', c.id,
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
  'Bekal satu grup quest untuk profesi pilihan pengguna. Kalau belum ada, atau belum punya kriteria praktikum (0058), ikut mengembalikan konteks untuk disusun server.';

create or replace function public.simpan_quest_materi(
  p_career_id integer, p_group_kind text, p_group_code text, p_isi jsonb, p_model text default null)
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v jsonb;
begin
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'simpan_quest_materi: isi harus objek JSON';
  end if;

  insert into public.quest_materi as qm (career_id, group_kind, group_code, isi, model)
  values (p_career_id, p_group_kind, p_group_code, p_isi, nullif(btrim(coalesce(p_model, '')), ''))
  on conflict (career_id, group_kind, group_code) do update
    set isi = excluded.isi, model = excluded.model, created_at = now()
    -- Yang pertama tetap menang, kecuali bekal lama tanpa kriteria.
    where not (qm.isi ? 'kriteria') and (excluded.isi ? 'kriteria');

  select qm.isi into v from public.quest_materi qm
  where qm.career_id = p_career_id and qm.group_kind = p_group_kind and qm.group_code = p_group_code;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n int; r record;
begin
  select count(*) into n from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relrowsecurity
     and c.relname in ('quest_reviewer','quest_praktikum','quest_kilat');
  if n <> 3 then raise exception '0058: tiga tabel baru harus ber-RLS, dapat %', n; end if;

  -- Tanpa pengguna: tidak ada yang bisa dibaca, dan tidak boleh galat.
  select count(*) into n from public.quest_tambahan('eksplorasi', 'PROFESI');
  if n <> 0 then raise exception '0058: quest_tambahan() tanpa pengguna harus kosong'; end if;
  select count(*) into n from public.antrean_review();
  if n <> 0 then raise exception '0058: antrean_review() tanpa reviewer harus kosong'; end if;
  select count(*) into n from public.kilat_harian();
  if n <> 0 then raise exception '0058: kilat_harian() tanpa pengguna harus kosong'; end if;
  select count(*) into n from public.portofolio_praktikum();
  if n <> 0 then raise exception '0058: portofolio_praktikum() tanpa pengguna harus kosong'; end if;
  if public.reviewer_saya() then raise exception '0058: reviewer_saya() tanpa pengguna harus false'; end if;

  select * into r from public.quest_streak();
  if r.hari <> 0 or r.hari_ini or r.total_hari <> 0 then
    raise exception '0058: quest_streak() tanpa pengguna harus nol';
  end if;

  if has_function_privilege('authenticated', 'public.tambah_reviewer(text)', 'execute') then
    raise exception '0058: tambah_reviewer() tidak boleh bisa dijalankan pengguna';
  end if;
  if has_table_privilege('authenticated', 'public.quest_praktikum', 'select') then
    raise exception '0058: quest_praktikum tidak boleh bisa dibaca langsung';
  end if;

  if jsonb_array_length(public.kriteria_praktikum('{}'::jsonb)) <> 3 then
    raise exception '0058: kriteria umum harus tiga';
  end if;

  raise notice '0058: praktikum, reviewer, dan kartu kilat siap';
end $$;

commit;
