-- ===========================================================================
-- akun_uji_jenjang.sql — enam akun untuk membandingkan isi Navika per jenjang
--
-- BUKAN migrasi. Jalankan manual di Supabase Dashboard -> SQL Editor.
-- Aman dijalankan ulang: akun yang sudah ada tidak dibuat dua kali, profilnya
-- disetel lagi ke jenjang di bawah, dan quest yang sudah selesai dilewati.
--
-- Sebelum menjalankan: ganti nilai v_sandi di blok "Jalankan". Skrip menolak
-- berjalan selama nilainya masih bawaan, supaya sandi tidak tertulis di repo.
-- Keenam akun memakai sandi yang sama dan bisa langsung login tanpa
-- verifikasi email.
--
-- Fisioterapis Olahraga, grup pembanding soft skill "Membantu & Melayani":
--   navika.fisio.sma@zdann.me     Penguji Fisio SMA         SMA kelas 11
--   navika.fisio.mhs@zdann.me     Penguji Fisio Mahasiswa   S1 Fisioterapi semester 5
--   navika.fisio.lulus@zdann.me   Penguji Fisio Lulusan     S1 Fisioterapi, sudah lulus
--
-- Character Designer belum ada di katalog Navika. Penggantinya diatur di
-- v_profesi_desain: 'Seniman Rupa / Ilustrator' (bawaan) atau
-- 'Animator / VFX Artist'. Grup pembanding soft skill "Menciptakan & Mendesain":
--   navika.desain.smp@zdann.me    Penguji Desain SMP        SMP kelas 8
--   navika.desain.smk@zdann.me    Penguji Desain SMK        SMK konsentrasi Animasi, kelas 11
--   navika.desain.mhs@zdann.me    Penguji Desain Mahasiswa  S1 semester 5, prodi yang paling
--                                                           relevan dengan profesinya
--
-- Keenam akun mulai dari keadaan yang sama supaya perbandingannya adil:
-- onboarding selesai, Career DNA terisi, profesi sudah dipilih, quest
-- Eksplorasi tuntas, dan satu quest soft skill di LUAR grup pembanding
-- selesai. Akibatnya semua grup soft skill, hard skill, dan tools sudah
-- terbuka, sedangkan grup pembanding masih 0 dari 3 quest: penguji
-- mengerjakannya sendiri dari Bekal, quest, Mentor, kartu kilat, sampai
-- praktikum.
--
-- Mengganti v_profesi_desain setelah skrip pernah dijalankan tidak cukup:
-- akun desain sudah berprogres di profesi lama dan database menolak gantinya.
-- Reset dulu ketiga akun desain dengan reset_akun.sql, lalu jalankan lagi.
-- ===========================================================================

begin;

-- Sama dengan akun_uji.sql. Kolom token GoTrue wajib string kosong, bukan
-- NULL: kalau NULL, login gagal dengan "converting NULL to string is unsupported".
create or replace function pg_temp.buat_akun(p_email text, p_nama text, p_sandi text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is not null then
    return v_id;
  end if;

  v_id := gen_random_uuid();

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    p_email, extensions.crypt(p_sandi, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_nama), now(), now(),
    '', '', '', '');

  insert into auth.identities (user_id, provider_id, identity_data, provider,
                               last_sign_in_at, created_at, updated_at)
  values (v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());

  -- Baris profil dibuat trigger handle_new_user; jaga-jaga kalau belum.
  insert into public.profiles (user_id) values (v_id) on conflict do nothing;
  return v_id;
end $$;

-- Jalankan RPC berikutnya atas nama pengguna ini (sama dengan akun_uji.sql).
create or replace function pg_temp.sebagai(p_uid uuid)
returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_uid::text, true),
         set_config('request.jwt.claims', jsonb_build_object('sub', p_uid::text, 'role', 'authenticated')::text, true);
$$;

-- Career DNA terisi atribut dominan profesi tujuannya (sama dengan akun_uji.sql).
create or replace function pg_temp.isi_dna(p_uid uuid, p_career_id integer)
returns void language plpgsql as $$
declare l record;
begin
  delete from public.user_dna where user_id = p_uid;

  for l in select code, selection_count from public.dna_layers loop
    insert into public.user_dna (user_id, attribute_code)
    select p_uid, x.code
    from (
      select a.code,
             row_number() over (order by (d.attribute_code is null), d.rank_in_layer, a.display_order) as n
      from public.dna_attributes a
      left join public.careers c on c.id = p_career_id
      left join public.onet_dna d
             on d.attribute_code = a.code and d.soc_code = c.soc_code and d.is_dominant
      where a.layer_code = l.code
    ) x
    where x.n <= l.selection_count
    on conflict do nothing;
  end loop;

  insert into public.user_dna_progress (user_id, current_step, completed_at, updated_at)
  values (p_uid, 6, now(), now())
  on conflict (user_id) do update set current_step = 6, completed_at = now(), updated_at = now();
end $$;

-- Isian onboarding, dengan aturan yang sama seperti saveEducation() di
-- frontend/src/lib/education.ts: kolom yang tidak berlaku untuk jenjang itu
-- dikosongkan supaya CHECK constraint profil tidak menolak.
create or replace function pg_temp.isi_profil(
  p_uid uuid, p_nama text, p_jenjang text, p_status text,
  p_kelas integer, p_semester integer, p_konsentrasi integer, p_prodi integer)
returns void language plpgsql as $$
declare
  v_sekolah boolean := p_jenjang in ('SMP', 'SMA', 'SMK');
  v_studi   boolean := p_status = 'sedang_studi';
begin
  update public.profiles set
    full_name = p_nama,
    education_level_code = p_jenjang,
    graduation_status = p_status,
    grade_level = case when v_sekolah and v_studi then p_kelas end,
    semester = case when not v_sekolah and v_studi then p_semester end,
    is_final_semester = false,
    smk_concentration_id = case when p_jenjang = 'SMK' then p_konsentrasi end,
    study_program_id = case when not v_sekolah then p_prodi end,
    study_program_custom = null,
    onboarding_completed_at = coalesce(onboarding_completed_at, now()),
    updated_at = now()
  where user_id = p_uid;
end $$;

-- selesaikan_quest() menolak jawaban di bawah 20 karakter. Jawaban penanda ini
-- terlihat di "Lihat jawabanmu", jadi penguji tahu quest itu diselesaikan skrip.
create or replace function pg_temp.jawaban() returns text language sql as $$
  select 'Diselesaikan otomatis oleh skrip akun uji supaya grup berikutnya terbuka. Bukan jawaban penguji.'::text;
$$;

-- Kerjakan semua quest berjenis tertentu sampai habis (seperti akun_uji.sql).
create or replace function pg_temp.kerjakan(p_uid uuid, p_career_id integer, p_jenis text[])
returns integer language plpgsql as $$
declare
  q record;
  v_n integer := 0;
begin
  perform pg_temp.sebagai(p_uid);
  loop
    select s.quest_key, s.status, k.mode into q
    from public.quest_status(p_career_id) s
    join public.quest_group_kinds k on k.code = s.group_kind
    where s.group_kind = any (p_jenis)
      and s.status <> 'SELESAI'
      and (s.bisa or s.status = 'DIAMBIL')
    order by k.kind_order, s.group_order, s.item_order
    limit 1;

    exit when not found;

    if q.mode = 'AMBIL' and q.status = 'BELUM' then
      perform public.ambil_quest(q.quest_key);
    end if;
    perform * from public.selesaikan_quest(q.quest_key, pg_temp.jawaban());
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Satu quest soft skill selesai di grup MANA SAJA selain grup pembanding:
-- cukup untuk membuka hard skill dan tools, tanpa menyentuh grup yang akan
-- dibandingkan penguji.
create or replace function pg_temp.buka_keahlian(p_uid uuid, p_career_id integer, p_pembanding text)
returns void language plpgsql as $$
declare q record;
begin
  perform pg_temp.sebagai(p_uid);

  if exists (select 1 from public.quest_status(p_career_id) s
              where s.group_kind = 'SOFT_SKILL' and s.status = 'SELESAI'
                and s.group_title is distinct from p_pembanding) then
    return;
  end if;

  select s.quest_key, s.status into q
  from public.quest_status(p_career_id) s
  where s.group_kind = 'SOFT_SKILL'
    and s.group_title is distinct from p_pembanding
    and (s.bisa or s.status = 'DIAMBIL')
  order by s.group_order, s.item_order
  limit 1;
  if not found then
    raise exception 'akun_uji_jenjang: tidak ada quest soft skill di luar "%" yang bisa dikerjakan', p_pembanding;
  end if;

  if q.status = 'BELUM' then
    perform public.ambil_quest(q.quest_key);
  end if;
  perform * from public.selesaikan_quest(q.quest_key, pg_temp.jawaban());
end $$;

-- Satu akun lengkap: login, onboarding, Career DNA, profesi, lalu quest.
create or replace function pg_temp.siapkan(
  p_email text, p_nama text, p_sandi text, p_career_id integer, p_pembanding text,
  p_jenjang text, p_status text, p_kelas integer, p_semester integer,
  p_konsentrasi integer, p_prodi integer)
returns text language plpgsql as $$
declare v_uid uuid;
begin
  v_uid := pg_temp.buat_akun(p_email, p_nama, p_sandi);
  perform pg_temp.isi_profil(v_uid, p_nama, p_jenjang, p_status,
                             p_kelas, p_semester, p_konsentrasi, p_prodi);
  perform pg_temp.isi_dna(v_uid, p_career_id);

  perform pg_temp.sebagai(v_uid);
  perform public.start_roadmap(p_career_id);
  if public.profesi_pilihan() is distinct from p_career_id then
    raise exception 'akun_uji_jenjang: % sudah memilih profesi lain. Reset dulu akunnya dengan reset_akun.sql.', p_email;
  end if;

  perform pg_temp.kerjakan(v_uid, p_career_id, array['EKSPLORASI']);
  perform pg_temp.buka_keahlian(v_uid, p_career_id, p_pembanding);

  -- Bagikan hadiah yang belum sempat terbagi (mis. XP onboarding).
  perform public.sinkron_pencapaian();
  perform public.sinkron_notifikasi();

  return format('%s — %s, %s', p_email, p_jenjang,
                (select career_name from public.careers where id = p_career_id));
end $$;

-- ---------------------------------------------------------------------------
-- Jalankan
-- ---------------------------------------------------------------------------
do $$
declare
  v_sandi          constant text := 'GANTI_DENGAN_SANDI_UJI';     -- <<< ganti dulu
  v_profesi_desain constant text := 'Seniman Rupa / Ilustrator';  -- atau 'Animator / VFX Artist'

  v_fisio     integer;
  v_desain    integer;
  v_prodi_fisio  integer;
  v_prodi_desain integer;
  v_animasi   integer;
begin
  if v_sandi = 'GANTI_DENGAN_SANDI_UJI' or length(v_sandi) < 8 then
    raise exception 'akun_uji_jenjang: ganti v_sandi dulu (minimal 8 karakter, huruf dan angka).';
  end if;

  -- Profesi dicari dengan nama persis. Tidak ada cadangan: membandingkan
  -- profesi yang salah lebih menyesatkan daripada skrip yang gagal.
  select id into v_fisio from public.careers
   where is_active and career_name = 'Fisioterapis Olahraga';
  select id into v_desain from public.careers
   where is_active and career_name = v_profesi_desain;
  if v_fisio is null or v_desain is null then
    raise exception 'akun_uji_jenjang: profesi tidak ditemukan (Fisioterapis Olahraga: %, %: %)',
      v_fisio, v_profesi_desain, v_desain;
  end if;

  -- Prodi Fisioterapi; untuk desain, prodi yang paling relevan dengan profesinya.
  select id into v_prodi_fisio from public.study_programs where name_id = 'Fisioterapi';
  select ec.source_id into v_prodi_desain
    from public.education_career ec
   where ec.career_id = v_desain and ec.source_kind = 'PRODI'
   order by ec.relevance desc, ec.display_order
   limit 1;
  select id into v_animasi from public.smk_concentrations where name_id = 'Animasi';
  if v_prodi_fisio is null or v_prodi_desain is null or v_animasi is null then
    raise exception 'akun_uji_jenjang: data pendidikan tidak lengkap (prodi Fisioterapi: %, prodi desain: %, konsentrasi Animasi: %)',
      v_prodi_fisio, v_prodi_desain, v_animasi;
  end if;

  --                                     email                          nama                       sandi    profesi   grup pembanding            jenjang status          kelas smt konsentrasi prodi
  raise notice '%', pg_temp.siapkan('navika.fisio.sma@zdann.me',    'Penguji Fisio SMA',        v_sandi, v_fisio,  'Membantu & Melayani',     'SMA', 'sedang_studi', 11, null, null,      null);
  raise notice '%', pg_temp.siapkan('navika.fisio.mhs@zdann.me',    'Penguji Fisio Mahasiswa',  v_sandi, v_fisio,  'Membantu & Melayani',     'S1',  'sedang_studi', null, 5,  null,      v_prodi_fisio);
  raise notice '%', pg_temp.siapkan('navika.fisio.lulus@zdann.me',  'Penguji Fisio Lulusan',    v_sandi, v_fisio,  'Membantu & Melayani',     'S1',  'sudah_lulus',  null, null, null,    v_prodi_fisio);
  raise notice '%', pg_temp.siapkan('navika.desain.smp@zdann.me',   'Penguji Desain SMP',       v_sandi, v_desain, 'Menciptakan & Mendesain', 'SMP', 'sedang_studi', 8,  null, null,      null);
  raise notice '%', pg_temp.siapkan('navika.desain.smk@zdann.me',   'Penguji Desain SMK',       v_sandi, v_desain, 'Menciptakan & Mendesain', 'SMK', 'sedang_studi', 11, null, v_animasi, null);
  raise notice '%', pg_temp.siapkan('navika.desain.mhs@zdann.me',   'Penguji Desain Mahasiswa', v_sandi, v_desain, 'Menciptakan & Mendesain', 'S1',  'sedang_studi', null, 5,  null,      v_prodi_desain);
end $$;

-- ---------------------------------------------------------------------------
-- Penjaga: keenam akun harus dalam keadaan yang sama, atau batalkan semuanya
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
  v_uid uuid;
  v_cid integer;
  n_pembanding integer;
  n_selesai integer;
  n_terkunci integer;
begin
  for r in
    select * from (values
      ('navika.fisio.sma@zdann.me',   'Membantu & Melayani'),
      ('navika.fisio.mhs@zdann.me',   'Membantu & Melayani'),
      ('navika.fisio.lulus@zdann.me', 'Membantu & Melayani'),
      ('navika.desain.smp@zdann.me',  'Menciptakan & Mendesain'),
      ('navika.desain.smk@zdann.me',  'Menciptakan & Mendesain'),
      ('navika.desain.mhs@zdann.me',  'Menciptakan & Mendesain')
    ) as t(email, pembanding)
  loop
    select id into v_uid from auth.users
     where email = r.email and email_confirmed_at is not null;
    if v_uid is null then
      raise exception 'akun_uji_jenjang: % belum terbentuk atau belum terverifikasi', r.email;
    end if;
    if not exists (select 1 from public.profiles
                    where user_id = v_uid and onboarding_completed_at is not null) then
      raise exception 'akun_uji_jenjang: onboarding % belum selesai', r.email;
    end if;

    perform set_config('request.jwt.claim.sub', v_uid::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
    v_cid := public.profesi_pilihan();

    -- Grup pembanding ada, terbuka, dan belum disentuh.
    select count(*), count(*) filter (where s.status = 'SELESAI')
      into n_pembanding, n_selesai
      from public.quest_status(v_cid) s
     where s.group_kind = 'SOFT_SKILL' and s.group_title = r.pembanding and s.grup_terbuka;
    if n_pembanding = 0 or n_selesai > 0 then
      raise exception 'akun_uji_jenjang: grup "%" di % tidak siap (% quest, % selesai)',
        r.pembanding, r.email, n_pembanding, n_selesai;
    end if;

    -- Soft skill, hard skill, dan tools sudah terbuka.
    select count(*) into n_terkunci
      from public.quest_status(v_cid) s
     where s.group_kind in ('SOFT_SKILL', 'HARD_SKILL', 'TOOL') and not s.grup_terbuka;
    if n_terkunci > 0 then
      raise exception 'akun_uji_jenjang: % masih punya % quest soft skill/hard skill/tools terkunci',
        r.email, n_terkunci;
    end if;
  end loop;

  raise notice 'akun_uji_jenjang: keenam akun siap dipakai';
end $$;

commit;

-- Ringkasan untuk dicek di SQL Editor.
select u.email,
       p.full_name                                      as nama,
       el.level_name                                    as jenjang,
       case when p.graduation_status = 'sudah_lulus' then 'sudah lulus'
            when p.grade_level is not null then 'kelas ' || p.grade_level
            else 'semester ' || p.semester end          as posisi,
       coalesce(sc.name_id, sp.name_id)                 as jurusan,
       c.career_name                                    as profesi
from auth.users u
join public.profiles p          on p.user_id = u.id
left join public.education_levels el   on el.code = p.education_level_code
left join public.smk_concentrations sc on sc.id = p.smk_concentration_id
left join public.study_programs sp     on sp.id = p.study_program_id
left join public.user_roadmaps ur      on ur.user_id = u.id and ur.status = 'AKTIF'
left join public.careers c             on c.id = ur.career_id
where u.email like 'navika.fisio.%@zdann.me' or u.email like 'navika.desain.%@zdann.me'
order by u.email;
