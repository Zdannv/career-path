-- ===========================================================================
-- 0056_ringkasan_email.sql
--
-- Ringkasan mingguan lewat email: satu-satunya bagian Navika yang mendatangi
-- pengguna, bukan menunggu didatangi.
--
-- Sampai 0055 semua pengingat hidup DI DALAM aplikasi (user_notifications,
-- 0039), jadi hanya terlihat oleh orang yang sudah membukanya -- persis orang
-- yang tidak perlu diingatkan. Email ini isinya sama dengan Beranda: langkah
-- berikutnya, tenggat terdekat, dan check-in kalau jatuh tempo.
--
-- ---------------------------------------------------------------------------
-- Persetujuan
-- ---------------------------------------------------------------------------
-- Bawaannya MATI. Email hanya dikirim ke pengguna yang menyalakannya sendiri
-- (tombol di Beranda atau tab Notifikasi), dan tiap email membawa tautan
-- berhenti yang bekerja tanpa login lewat token acak per pengguna.
--
-- ---------------------------------------------------------------------------
-- Siapa yang mengirim
-- ---------------------------------------------------------------------------
-- Database tidak mengirim email. Yang mengirim adalah route handler Next.js
-- (/api/ringkasan-mingguan) yang dipanggil penjadwal sekali sepekan dengan
-- kunci service role:
--
--   ringkasan_mingguan_antrean(n)   siapa yang perlu dikirimi pekan ini dan
--                                   apa isinya; sekaligus menandai "ANTRE"
--   catat_ringkasan_terkirim(...)   hasil kirimnya
--
-- Keduanya hanya bisa dijalankan service_role. Pengguna biasa tidak punya
-- jalan untuk membaca email atau ringkasan orang lain.
--
-- ---------------------------------------------------------------------------
-- Kapan seseorang TIDAK dikirimi
-- ---------------------------------------------------------------------------
--   * sudah dikirimi pekan ini (satu email per pengguna per pekan ISO)
--   * emailnya belum terverifikasi
--   * tidak ada aktivitas apa pun 60 hari terakhir. Mengirimi orang yang sudah
--     pergi tiap pekan tanpa akhir adalah cara tercepat masuk folder spam,
--     dan itu merusak pengiriman untuk semua pengguna lain.
--
-- Jalankan setelah 0055. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Preferensi email
--
--    Tabel sendiri, bukan kolom profiles: baris profiles boleh ditulis
--    pemiliknya langsung lewat REST, sedangkan token berhenti-langganan tidak
--    boleh bisa diganti dari klien.
-- ---------------------------------------------------------------------------
create table if not exists public.user_email_prefs (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  mingguan   boolean not null default false,
  setuju_at  timestamptz,
  token      uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  unique (token)
);

comment on table public.user_email_prefs is
  'Persetujuan ringkasan mingguan lewat email (0056). token dipakai tautan berhenti-langganan di email, tanpa login.';

alter table public.user_email_prefs enable row level security;
drop policy if exists email_prefs_owner_select on public.user_email_prefs;
create policy email_prefs_owner_select on public.user_email_prefs
  for select to authenticated using (user_id = auth.uid());

revoke all on public.user_email_prefs from anon, authenticated;
grant select (user_id, mingguan, setuju_at, updated_at) on public.user_email_prefs to authenticated;

create or replace function public.email_mingguan_state()
returns table (aktif boolean, email text, sejak timestamptz)
language sql stable security definer set search_path to 'public', 'auth' as $$
  select
    coalesce((select e.mingguan from public.user_email_prefs e where e.user_id = u.id), false),
    u.email::text,
    (select e.setuju_at from public.user_email_prefs e where e.user_id = u.id and e.mingguan)
  from auth.users u
  where u.id = auth.uid();
$$;

comment on function public.email_mingguan_state() is
  'Apakah ringkasan mingguan aktif untuk pengguna ini, ke alamat mana, dan sejak kapan.';

create or replace function public.atur_email_mingguan(p_aktif boolean)
returns boolean
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'atur_email_mingguan: tidak ada pengguna terautentikasi';
  end if;

  insert into public.user_email_prefs (user_id, mingguan, setuju_at)
  values (v_user, coalesce(p_aktif, false), case when p_aktif then now() end)
  on conflict (user_id) do update set
    mingguan   = excluded.mingguan,
    -- Waktu setuju dicatat saat menyala dari keadaan mati, bukan tiap klik.
    setuju_at  = case when excluded.mingguan and not public.user_email_prefs.mingguan then now()
                      when excluded.mingguan then public.user_email_prefs.setuju_at
                      else null end,
    updated_at = now();

  return coalesce(p_aktif, false);
end $$;

comment on function public.atur_email_mingguan(boolean) is
  'Nyalakan atau matikan ringkasan mingguan lewat email untuk pengguna yang sedang masuk.';

-- Tautan "berhenti berlangganan" di email. Dipanggil tanpa login, jadi
-- satu-satunya bukti kepemilikan adalah tokennya (UUID acak 122 bit).
create or replace function public.berhenti_email_mingguan(p_token uuid)
returns boolean
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v_n integer;
begin
  if p_token is null then return false; end if;
  update public.user_email_prefs
     set mingguan = false, setuju_at = null, updated_at = now()
   where token = p_token;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

comment on function public.berhenti_email_mingguan(uuid) is
  'Matikan ringkasan mingguan lewat token dari tautan email. true kalau tokennya dikenali.';

revoke all on function public.email_mingguan_state() from public, anon;
grant execute on function public.email_mingguan_state() to authenticated;
revoke all on function public.atur_email_mingguan(boolean) from public, anon;
grant execute on function public.atur_email_mingguan(boolean) to authenticated;
revoke all on function public.berhenti_email_mingguan(uuid) from public;
grant execute on function public.berhenti_email_mingguan(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Catatan pengiriman
-- ---------------------------------------------------------------------------
create table if not exists public.email_digest_log (
  user_id    uuid not null references auth.users(id) on delete cascade,
  -- Pekan ISO menurut WIB, bentuk yang sama dengan notifikasi mingguan (0039).
  pekan      text not null,
  status     text not null default 'ANTRE',
  percobaan  smallint not null default 1,
  galat      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, pekan),
  constraint chk_edl_status check (status in ('ANTRE','TERKIRIM','GAGAL'))
);

comment on table public.email_digest_log is
  'Satu baris per pengguna per pekan: ringkasan mingguan sudah diantrekan, terkirim, atau gagal. Hanya untuk service_role.';

-- RLS menyala tanpa policy: tertutup bagi anon dan authenticated.
alter table public.email_digest_log enable row level security;
revoke all on public.email_digest_log from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Antrean pekan ini
--
--    Isi ringkasan dihitung dengan RPC yang SAMA dengan yang dipakai layar
--    (quest_minggu_ini, peluang_state, checkin_state), supaya email tidak
--    pernah berkata lain dari Beranda. Semua RPC itu membaca auth.uid(), jadi
--    untuk tiap penerima klaim JWT-nya dipasang sementara lalu dikembalikan.
--    Cara yang sama dipakai seed akun uji untuk mengerjakan quest atas nama
--    akun buatannya.
-- ---------------------------------------------------------------------------
create or replace function public.ringkasan_mingguan_antrean(p_limit integer default 100)
returns table (user_id uuid, email text, token uuid, pekan text, isi jsonb)
language plpgsql security definer set search_path to 'public', 'auth' as $$
#variable_conflict use_column
declare
  v_pekan      text := to_char(now() at time zone 'Asia/Jakarta', 'IYYY-"W"IW');
  v_senin      date := date_trunc('week', now() at time zone 'Asia/Jakarta')::date;
  v_sub_lama   text := current_setting('request.jwt.claim.sub', true);
  v_klaim_lama text := current_setting('request.jwt.claims', true);
  v_cid        integer;
  v_isi        jsonb;
  r            record;
begin
  for r in
    select e.user_id, u.email::text as email, e.token
    from public.user_email_prefs e
    join auth.users u on u.id = e.user_id
    join public.profiles p on p.user_id = e.user_id
    left join public.email_digest_log l on l.user_id = e.user_id and l.pekan = v_pekan
    where e.mingguan
      and u.email is not null
      and u.email_confirmed_at is not null
      and p.onboarding_completed_at is not null
      -- Belum dicoba pekan ini; atau gagal dan masih punya jatah; atau
      -- tersangkut di ANTRE lebih dari sejam (proses kirimnya mati di tengah).
      and (l.user_id is null
           or (l.status = 'GAGAL' and l.percobaan < 3)
           or (l.status = 'ANTRE' and l.updated_at < now() - interval '1 hour'))
      and greatest(
            coalesce(u.last_sign_in_at, '-infinity'),
            coalesce(p.updated_at, '-infinity'),
            coalesce(e.setuju_at, '-infinity'),
            coalesce((select max(q.completed_at) from public.user_quests q
                       where q.user_id = e.user_id), '-infinity'),
            coalesce((select max(c.created_at) from public.user_checkins c
                       where c.user_id = e.user_id), '-infinity')
          ) >= now() - interval '60 days'
    order by e.user_id
    limit greatest(least(coalesce(p_limit, 100), 500), 1)
  loop
    perform set_config('request.jwt.claim.sub', r.user_id::text, true);
    perform set_config('request.jwt.claims',
                       jsonb_build_object('sub', r.user_id::text, 'role', 'authenticated')::text, true);

    v_cid := public.profesi_pilihan();

    select jsonb_build_object(
      'nama', (select ps.nama_tampil from public.profil_state() ps),
      'has_dna', exists (select 1 from public.user_dna_progress d
                          where d.user_id = r.user_id and d.completed_at is not null),
      'career_name', (select c.career_name from public.careers c where c.id = v_cid),
      'quest', (
        select jsonb_build_object(
                 'jenis', k.label_id, 'label', q.label, 'teks', q.teks,
                 'slug', q.slug, 'kode', q.kode,
                 'min_menit', q.min_menit, 'max_menit', q.max_menit,
                 'xp', q.xp, 'status', q.status, 'total', q.total)
        from public.quest_minggu_ini(1) q
        join public.quest_group_kinds k on k.code = q.jenis
        limit 1),
      -- Pekan LALU: email berangkat Senin pagi, saat pekan ini baru dimulai.
      'selesai_pekan_lalu', (
        select count(*) from public.user_quests uq
        where uq.user_id = r.user_id and uq.completed_at is not null
          and (uq.completed_at at time zone 'Asia/Jakarta')::date >= v_senin - 7
          and (uq.completed_at at time zone 'Asia/Jakarta')::date <  v_senin),
      'minggu_beruntun', (select qp.minggu_beruntun from public.quest_pekan() qp),
      'n_selesai', (select count(*) from public.user_quests uq
                     where uq.user_id = r.user_id and uq.career_id = v_cid
                       and uq.status = 'SELESAI'),
      'n_total', case when v_cid is null then 0
                      else (select count(*) from public.quest_katalog(v_cid)) end,
      'tenggat', coalesce((
        select jsonb_agg(x.j)
        from (
          select jsonb_build_object(
                   'judul', s.judul, 'sumber', s.sumber, 'fase', s.fase,
                   'buka', s.buka, 'tutup', s.tutup,
                   'status_tanggal', s.status_tanggal, 'hari_lagi', s.hari_lagi) as j
          from public.peluang_state() s
          where not s.selesai
            and s.fase in ('DIBUKA', 'SEGERA', 'LEWAT')
            and (s.sumber = 'PRIBADI' or s.disimpan or s.relevan)
            -- Yang masih lebih dari dua bulan lagi belum perlu masuk email.
            and (s.tanggal_acuan is null or s.tanggal_acuan <= v_senin + 60)
          limit 3
        ) x), '[]'::jsonb),
      'checkin', (select cs.jatuh_tempo from public.checkin_state() cs)
    ) into v_isi;

    insert into public.email_digest_log (user_id, pekan, status)
    values (r.user_id, v_pekan, 'ANTRE')
    on conflict (user_id, pekan) do update set
      status = 'ANTRE',
      percobaan = public.email_digest_log.percobaan + 1,
      galat = null,
      updated_at = now();

    user_id := r.user_id;
    email   := r.email;
    token   := r.token;
    pekan   := v_pekan;
    isi     := v_isi;
    return next;
  end loop;

  -- Kembalikan klaim pemanggil. Tanpa ini sisa transaksi berjalan atas nama
  -- penerima terakhir.
  perform set_config('request.jwt.claim.sub', coalesce(v_sub_lama, ''), true);
  perform set_config('request.jwt.claims', coalesce(v_klaim_lama, ''), true);
end $$;

comment on function public.ringkasan_mingguan_antrean(integer) is
  'Penerima ringkasan mingguan pekan ini beserta isinya, sekaligus menandainya ANTRE. Hanya service_role.';

create or replace function public.catat_ringkasan_terkirim(
  p_user uuid, p_pekan text, p_berhasil boolean, p_galat text default null)
returns void
language sql security definer set search_path to 'public', 'auth' as $$
  update public.email_digest_log
     set status = case when p_berhasil then 'TERKIRIM' else 'GAGAL' end,
         galat = case when p_berhasil then null else left(coalesce(p_galat, 'tidak diketahui'), 500) end,
         updated_at = now()
   where user_id = p_user and pekan = p_pekan;
$$;

comment on function public.catat_ringkasan_terkirim(uuid, text, boolean, text) is
  'Catat hasil kirim satu ringkasan mingguan. Hanya service_role.';

revoke all on function public.ringkasan_mingguan_antrean(integer) from public, anon, authenticated;
grant execute on function public.ringkasan_mingguan_antrean(integer) to service_role;
revoke all on function public.catat_ringkasan_terkirim(uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function public.catat_ringkasan_terkirim(uuid, text, boolean, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n int;
begin
  -- Bawaan mati: tidak boleh ada yang berlangganan hanya karena migrasi jalan.
  select count(*) into n from public.user_email_prefs where mingguan and setuju_at is null;
  if n > 0 then raise exception '0056: % langganan aktif tanpa waktu persetujuan', n; end if;

  -- Token yang tidak dikenal tidak mengubah apa pun.
  if public.berhenti_email_mingguan(gen_random_uuid()) then
    raise exception '0056: token acak tidak boleh dikenali';
  end if;

  -- Fungsi antrean tidak boleh bisa dijalankan pengguna biasa.
  if has_function_privilege('authenticated', 'public.ringkasan_mingguan_antrean(integer)', 'execute')
     or has_function_privilege('anon', 'public.ringkasan_mingguan_antrean(integer)', 'execute') then
    raise exception '0056: ringkasan_mingguan_antrean terbuka untuk pengguna biasa';
  end if;

  raise notice '0056: ringkasan email siap, % pengguna berlangganan',
    (select count(*) from public.user_email_prefs where mingguan);
end $$;

commit;
