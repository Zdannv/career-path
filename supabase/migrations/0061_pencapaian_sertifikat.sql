-- ===========================================================================
-- 0061_pencapaian_sertifikat.sql
--
-- Dua badge untuk sertifikat praktikum (0060).
--
--   First Certificate   sertifikat praktikum pertama
--   Triple Certified    tiga sertifikat praktikum
--
-- Keduanya masuk lewat mesin pencapaian yang sudah ada (0038): satu baris di
-- achievements, satu aturan di progress_rules, dan satu cabang di
-- aturan_terpenuhi(). Tidak ada pemicu baru: seperti badge lain, keduanya
-- dibagikan sinkron_pencapaian(), yaitu saat pengguna membuka Progress atau
-- menyelesaikan quest berikutnya.
--
-- Dua keputusan:
--
--   * Kategorinya 'SERTIFIKAT', yang bukan kategori title. Title didapat
--     kalau seluruh badge sebuah kategori terkumpul; menaruh badge baru di
--     kategori yang sudah ada akan mencabut title dari pengguna yang sudah
--     menyandangnya.
--   * XP-nya 0. Praktikum yang lulus sudah memberi 150 XP, dan ambang level
--     berasal dari sheet tim; badge ini tidak mengubah hitungannya.
--
-- Gambarnya (public/progress/badge/first-certificate.webp dan
-- triple-certified.webp) digambar sebagai vektor datar, bukan ilustrasi tiga
-- dimensi seperti dua belas badge desain. Kalau tim desain membuat versinya,
-- cukup timpa berkas di path yang sama.
--
-- aturan_terpenuhi() di bawah adalah salinan versi 0038 ditambah dua cabang.
--
-- Jalankan setelah 0060. Aman diulang.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Katalog badge dan aturannya
--
--    reward_id tidak boleh berubah setelah migrasi ini jalan (lihat 0038).
-- ---------------------------------------------------------------------------
insert into public.achievements (code, name_id, description_id, image, kategori, urutan) values
  ('FIRST_CERTIFICATE', 'First Certificate', 'Mendapat sertifikat praktikum pertama',
   '/progress/badge/first-certificate.webp', 'SERTIFIKAT', 13),
  ('TRIPLE_CERTIFIED',  'Triple Certified',  'Mengumpulkan tiga sertifikat praktikum',
   '/progress/badge/triple-certified.webp',  'SERTIFIKAT', 14)
on conflict (code) do update set
  name_id = excluded.name_id, description_id = excluded.description_id,
  image = excluded.image, kategori = excluded.kategori, urutan = excluded.urutan;

insert into public.progress_rules (code, reward_id, xp, badge_code, label_id, urutan) values
  ('SERTIFIKAT_PERTAMA', 14, 0, 'FIRST_CERTIFICATE', 'Mendapat sertifikat praktikum pertama', 14),
  ('SERTIFIKAT_TIGA',    15, 0, 'TRIPLE_CERTIFIED',  'Mengumpulkan tiga sertifikat praktikum', 15)
on conflict (code) do update set
  reward_id = excluded.reward_id, xp = excluded.xp, badge_code = excluded.badge_code,
  label_id = excluded.label_id, urutan = excluded.urutan;

-- ---------------------------------------------------------------------------
-- 2. Apakah sebuah aturan sudah terpenuhi
-- ---------------------------------------------------------------------------
create or replace function public.aturan_terpenuhi(p_user uuid, p_code text)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  v_cid integer;
  v_xp  integer;
begin
  case p_code
    when 'AKUN' then
      return true;

    when 'ONBOARDING' then
      return exists (select 1 from public.profiles
                      where user_id = p_user and onboarding_completed_at is not null);

    when 'CAREER_DNA' then
      return exists (select 1 from public.user_dna_progress
                      where user_id = p_user and completed_at is not null);

    when 'PILIH_PROFESI' then
      return exists (select 1 from public.user_roadmaps
                      where user_id = p_user and status in ('AKTIF','JEDA'));

    when 'QUEST_PERTAMA' then
      return exists (select 1 from public.user_quests
                      where user_id = p_user and status = 'SELESAI');

    when 'SOFT_PERTAMA' then
      return exists (select 1 from public.user_quests
                      where user_id = p_user and status = 'SELESAI'
                        and quest_key like 'SOFT_SKILL:%');

    when 'HARD_PERTAMA' then
      return exists (select 1 from public.user_quests
                      where user_id = p_user and status = 'SELESAI'
                        and quest_key like 'HARD_SKILL:%');

    when 'TOOL_PERTAMA' then
      return exists (select 1 from public.user_quests
                      where user_id = p_user and status = 'SELESAI'
                        and quest_key like 'TOOL:%');

    when 'PENGALAMAN_PERTAMA' then
      return exists (select 1 from public.user_quests
                      where user_id = p_user and status = 'SELESAI'
                        and quest_key like 'PENGALAMAN:%');

    when 'ROADMAP_SELESAI' then
      -- Seluruh quest profesi yang sedang dijalani selesai.
      select ur.career_id into v_cid
      from public.user_roadmaps ur
      where ur.user_id = p_user and ur.status in ('AKTIF','JEDA')
      order by ur.started_at desc limit 1;
      if v_cid is null then return false; end if;
      return (select count(*) from public.quest_katalog(v_cid)) > 0
         and (select count(*) from public.quest_katalog(v_cid))
           = (select count(*) from public.user_quests u
               where u.user_id = p_user and u.career_id = v_cid and u.status = 'SELESAI');

    when 'LEVEL_2' then
      select coalesce(sum(xp), 0) into v_xp from public.xp_ledger where user_id = p_user;
      return v_xp >= (select min_xp from public.xp_levels where level = 2);

    when 'LEVEL_6' then
      select coalesce(sum(xp), 0) into v_xp from public.xp_ledger where user_id = p_user;
      return v_xp >= (select min_xp from public.xp_levels where level = 6);

    when 'LEVEL_MAX' then
      select coalesce(sum(xp), 0) into v_xp from public.xp_ledger where user_id = p_user;
      return v_xp >= (select min_xp from public.xp_levels where next_xp is null);

    -- Sertifikat praktikum (0060): satu per praktikum yang lulus review.
    when 'SERTIFIKAT_PERTAMA' then
      return (select count(*) from public.quest_sertifikat where user_id = p_user) >= 1;

    when 'SERTIFIKAT_TIGA' then
      return (select count(*) from public.quest_sertifikat where user_id = p_user) >= 3;

    else
      return false;
  end case;
end $$;

revoke all on function public.aturan_terpenuhi(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Penjaga
-- ---------------------------------------------------------------------------
do $$
declare
  n integer;
begin
  select count(*) into n from public.progress_rules r
    join public.achievements a on a.code = r.badge_code
   where r.code in ('SERTIFIKAT_PERTAMA', 'SERTIFIKAT_TIGA') and r.xp = 0
     and a.kategori = 'SERTIFIKAT' and a.image like '/progress/badge/%.webp';
  if n <> 2 then raise exception '0061: dua aturan sertifikat harus ada, dapat %', n; end if;

  -- Kategori badge baru tidak boleh menjadi syarat title mana pun.
  if exists (select 1 from public.achievement_titles t where t.code = 'SERTIFIKAT') then
    raise exception '0061: SERTIFIKAT tidak boleh menjadi kategori title';
  end if;

  select count(*) - count(distinct reward_id) into n from public.progress_rules;
  if n <> 0 then raise exception '0061: reward_id harus unik'; end if;

  -- Pengguna tanpa sertifikat: belum terpenuhi. Aturan lama tetap terjawab.
  if public.aturan_terpenuhi('00000000-0000-0000-0000-000000000000'::uuid, 'SERTIFIKAT_PERTAMA')
     or public.aturan_terpenuhi('00000000-0000-0000-0000-000000000000'::uuid, 'SERTIFIKAT_TIGA') then
    raise exception '0061: aturan sertifikat terpenuhi tanpa sertifikat';
  end if;
  if not public.aturan_terpenuhi('00000000-0000-0000-0000-000000000000'::uuid, 'AKUN') then
    raise exception '0061: aturan AKUN harus tetap terpenuhi';
  end if;
  if has_function_privilege('authenticated', 'public.aturan_terpenuhi(uuid, text)', 'execute') then
    raise exception '0061: aturan_terpenuhi() tidak boleh bisa dijalankan pengguna';
  end if;

  -- Tanpa pengguna: tetap tidak galat.
  if jsonb_array_length(public.sinkron_pencapaian()) <> 0 then
    raise exception '0061: sinkron_pencapaian() tanpa pengguna harus kosong';
  end if;

  raise notice '0061: badge sertifikat siap';
end $$;

commit;
