-- ===========================================================================
-- 0060_sertifikat_praktikum.sql
--
-- Sertifikat untuk praktikum yang lulus review.
--
-- Sampai 0059 ujung sebuah grup quest adalah status "Lulus review" dan 150
-- XP: tidak ada yang bisa ditunjukkan ke orang lain. Migrasi ini menambah
-- sertifikat, satu per grup quest, dengan aturan yang sama seperti kelas
-- daring pada umumnya:
--
--   pelajari Bekal -> kerjakan semua quest -> praktikum -> lulus review
--                                                          -> SERTIFIKAT
--
-- Sertifikat terbit otomatis saat reviewer meluluskan praktikum (pemicu di
-- quest_praktikum), jadi tidak ada langkah tambahan bagi reviewer maupun
-- pengguna, dan tidak ada model bahasa yang dipanggil.
--
-- Tiap sertifikat punya kode acak (NVK-XXXX-XXXX-XXXX-XXXX, 64 bit) yang
-- sekaligus alamat halaman verifikasinya: /sertifikat/<kode>. Halaman itu
-- bisa dibuka TANPA LOGIN oleh siapa pun yang memegang tautannya, dan
-- menampilkan: nama pemilik, profesi, judul dan tugas praktikum, kriteria
-- yang dipenuhi, tanggal terbit. Laporan dan tautan hasil praktikum TIDAK
-- ikut tampil. Karena nama tampil di halaman publik, Kebijakan Privasi
-- diperbarui bersama migrasi ini.
--
-- Nama dibaca saat halaman dibuka (profil, lalu nama akun), bukan disalin
-- saat terbit: membetulkan nama di Profil ikut membetulkan sertifikat.
-- Profesi, jenis, dan judul disalin saat terbit supaya sertifikat tidak
-- berubah kalau katalog profesi diubah di kemudian hari.
--
-- Ini sertifikat penyelesaian praktikum di Navika, bukan sertifikasi
-- kompetensi atau lisensi profesi; halamannya menuliskan itu.
--
-- Jalankan setelah 0059. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Tabel
-- ---------------------------------------------------------------------------
create table if not exists public.quest_sertifikat (
  id           bigint generated always as identity primary key,
  kode         text not null,
  praktikum_id bigint not null references public.quest_praktikum(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  career_id    integer not null,
  profesi      text not null,
  jenis        text not null,
  judul        text not null,
  terbit_at    timestamptz not null default now(),
  constraint uq_sertifikat_kode unique (kode),
  constraint uq_sertifikat_praktikum unique (praktikum_id),
  constraint chk_sertifikat_kode check (kode ~ '^NVK-[0-9A-F]{4}(-[0-9A-F]{4}){3}$')
);

comment on table public.quest_sertifikat is
  'Sertifikat praktikum: satu per kiriman praktikum yang lulus review. Kodenya adalah alamat halaman verifikasi publik.';

create index if not exists ix_sertifikat_user on public.quest_sertifikat (user_id, terbit_at desc);

alter table public.quest_sertifikat enable row level security;
revoke all on public.quest_sertifikat from anon, authenticated;
grant select on public.quest_sertifikat to service_role;

-- ---------------------------------------------------------------------------
-- 2. Kode acak
--
--    Diambil dari UUID v4 dengan melewati digit versi dan varian yang isinya
--    tetap, jadi keenam belas digitnya acak.
-- ---------------------------------------------------------------------------
create or replace function public.kode_sertifikat_baru() returns text
language sql volatile set search_path to 'public' as $$
  select 'NVK-' || substr(h, 1, 4) || '-' || substr(h, 5, 4)
         || '-' || substr(h, 9, 4) || '-' || substr(h, 21, 4)
  from (select upper(replace(gen_random_uuid()::text, '-', '')) as h) x;
$$;

revoke all on function public.kode_sertifikat_baru() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Terbit otomatis saat praktikum diluluskan
-- ---------------------------------------------------------------------------
create or replace function public.terbitkan_sertifikat()
returns trigger
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v_kode text;
  i      integer := 0;
begin
  if exists (select 1 from public.quest_sertifikat s where s.praktikum_id = new.id) then
    return new;
  end if;

  loop
    v_kode := public.kode_sertifikat_baru();
    exit when not exists (select 1 from public.quest_sertifikat s where s.kode = v_kode);
    i := i + 1;
    if i >= 5 then
      raise exception 'terbitkan_sertifikat: gagal membuat kode yang unik';
    end if;
  end loop;

  insert into public.quest_sertifikat
    (kode, praktikum_id, user_id, career_id, profesi, jenis, judul, terbit_at)
  values (
    v_kode, new.id, new.user_id, new.career_id,
    coalesce((select c.career_name from public.careers c where c.id = new.career_id), 'Profesi'),
    coalesce((select k.label_id from public.quest_group_kinds k where k.code = new.group_kind),
             new.group_kind),
    new.judul, coalesce(new.diulas_at, now()))
  on conflict (praktikum_id) do nothing;

  return new;
end $$;

revoke all on function public.terbitkan_sertifikat() from public, anon, authenticated;

create or replace trigger trg_sertifikat_praktikum
  after insert or update of status on public.quest_praktikum
  for each row when (new.status = 'LULUS')
  execute function public.terbitkan_sertifikat();

-- Praktikum yang sudah lulus sebelum migrasi ini.
insert into public.quest_sertifikat
  (kode, praktikum_id, user_id, career_id, profesi, jenis, judul, terbit_at)
select public.kode_sertifikat_baru(), p.id, p.user_id, p.career_id,
       coalesce(c.career_name, 'Profesi'), coalesce(k.label_id, p.group_kind),
       p.judul, coalesce(p.diulas_at, now())
from public.quest_praktikum p
left join public.careers c on c.id = p.career_id
left join public.quest_group_kinds k on k.code = p.group_kind
where p.status = 'LULUS'
on conflict (praktikum_id) do nothing;

-- ---------------------------------------------------------------------------
-- 4. Sertifikat milik pengguna (semua profesi, terbaru dulu)
-- ---------------------------------------------------------------------------
create or replace function public.sertifikat_saya()
returns table (kode text, praktikum_id bigint, profesi text, jenis text, judul text,
               terbit_at timestamptz)
language sql stable security definer set search_path to 'public', 'auth' as $$
  select s.kode, s.praktikum_id, s.profesi, s.jenis, s.judul, s.terbit_at
  from public.quest_sertifikat s
  where s.user_id = auth.uid()
  order by s.terbit_at desc, s.id desc;
$$;

comment on function public.sertifikat_saya() is
  'Sertifikat praktikum milik pengguna yang sedang masuk, dari semua profesi yang pernah dipilihnya.';

revoke all on function public.sertifikat_saya() from public, anon;
grant execute on function public.sertifikat_saya() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Halaman verifikasi publik
--
--    Boleh dipanggil tanpa login: memegang kodenya adalah izinnya. Yang
--    dikembalikan hanya yang memang tercetak di sertifikat. Laporan, tautan
--    hasil, catatan reviewer, dan email tidak pernah keluar dari sini.
-- ---------------------------------------------------------------------------
create or replace function public.sertifikat_publik(p_kode text)
returns table (kode text, nama text, profesi text, jenis text, judul text,
               tantangan text, kriteria jsonb, terbit_at timestamptz, milik_saya boolean)
language sql stable security definer set search_path to 'public', 'auth' as $$
  select s.kode,
         coalesce(
           nullif(btrim(pr.full_name), ''),
           nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
           nullif(btrim(u.raw_user_meta_data ->> 'name'), '')),
         s.profesi, s.jenis, s.judul, p.tantangan, p.kriteria, s.terbit_at,
         coalesce(s.user_id = auth.uid(), false)
  from public.quest_sertifikat s
  join public.quest_praktikum p on p.id = s.praktikum_id and p.status = 'LULUS'
  left join public.profiles pr on pr.user_id = s.user_id
  left join auth.users u on u.id = s.user_id
  where s.kode = upper(btrim(coalesce(p_kode, '')));
$$;

comment on function public.sertifikat_publik(text) is
  'Isi satu sertifikat praktikum berdasarkan kodenya, untuk halaman verifikasi publik. Tanpa laporan, tautan hasil, catatan reviewer, atau email.';

revoke all on function public.sertifikat_publik(text) from public;
grant execute on function public.sertifikat_publik(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Layar grup quest: kiriman yang lulus membawa kode sertifikatnya
--
--    Sama dengan versi 0059 ditambah satu kunci, kiriman.sertifikat.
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

-- ---------------------------------------------------------------------------
-- 7. Penjaga
-- ---------------------------------------------------------------------------
do $$
declare
  n integer;
  m integer;
begin
  if not (select c.relrowsecurity from pg_class c
           where c.oid = 'public.quest_sertifikat'::regclass) then
    raise exception '0060: quest_sertifikat harus ber-RLS';
  end if;
  if has_table_privilege('anon', 'public.quest_sertifikat', 'select')
     or has_table_privilege('authenticated', 'public.quest_sertifikat', 'select') then
    raise exception '0060: quest_sertifikat tidak boleh bisa dibaca langsung';
  end if;

  if not has_function_privilege('anon', 'public.sertifikat_publik(text)', 'execute') then
    raise exception '0060: sertifikat_publik() harus bisa dibuka tanpa login';
  end if;
  if has_function_privilege('anon', 'public.sertifikat_saya()', 'execute') then
    raise exception '0060: sertifikat_saya() tidak boleh bisa dijalankan anon';
  end if;

  -- Kode yang tidak ada, kosong, atau NULL: nol baris, tanpa galat.
  select count(*) into n from public.sertifikat_publik('NVK-0000-0000-0000-0000');
  if n <> 0 then raise exception '0060: kode yang tidak ada harus kosong'; end if;
  select count(*) into n from public.sertifikat_publik(null);
  if n <> 0 then raise exception '0060: kode NULL harus kosong'; end if;
  select count(*) into n from public.sertifikat_saya();
  if n <> 0 then raise exception '0060: sertifikat_saya() tanpa pengguna harus kosong'; end if;
  select count(*) into n from public.quest_tambahan('eksplorasi', 'PROFESI');
  if n <> 0 then raise exception '0060: quest_tambahan() tanpa pengguna harus kosong'; end if;

  if public.kode_sertifikat_baru() !~ '^NVK-[0-9A-F]{4}(-[0-9A-F]{4}){3}$' then
    raise exception '0060: bentuk kode sertifikat salah';
  end if;

  -- Tiap praktikum yang lulus punya tepat satu sertifikat.
  select count(*) into n from public.quest_praktikum where status = 'LULUS';
  select count(*) into m from public.quest_sertifikat s
    join public.quest_praktikum p on p.id = s.praktikum_id and p.status = 'LULUS';
  if n <> m then
    raise exception '0060: % praktikum lulus tetapi % sertifikat', n, m;
  end if;

  raise notice '0060: sertifikat praktikum siap (% terbit)', m;
end $$;

commit;
