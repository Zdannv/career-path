-- ===========================================================================
-- 0054_portofolio.sql
--
-- Layar Portofolio: jawaban quest dikumpulkan jadi satu dokumen "bukti
-- kesiapan" yang bisa dicetak atau disalin ke CV.
--
-- Sejak 0051 quest ditutup dengan menulis jawaban, tetapi jawabannya hanya
-- bisa dibaca lagi satu per satu di baris quest masing-masing. Padahal
-- kumpulan jawaban itu adalah satu-satunya hal di Navika yang NILAINYA
-- BERTAMBAH tiap kali pengguna kembali: makin banyak quest, makin tebal
-- portofolionya. Itu alasan kembali yang tidak bergantung pada hadiah.
--
-- Tidak ada tabel baru. Semuanya dibaca dari user_quests (0036, jawaban sejak
-- 0051), quest_status() untuk kalimat quest-nya, dan user_achievements.
--
-- Yang masuk portofolio hanya quest SELESAI milik profesi pilihan saat ini.
-- Quest yang selesai tanpa jawaban (jenis LANGSUNG: magang, organisasi,
-- lamaran) tetap masuk sebagai kegiatan yang sudah dijalani.
--
-- Tidak ada tautan publik. Membagikan jawaban siswa -- banyak di antaranya
-- masih di bawah umur -- lewat URL yang bisa dibuka siapa saja butuh
-- keputusan tersendiri dan pembaruan Kebijakan Privasi; untuk sekarang
-- berbaginya lewat cetak/PDF dari perangkat pengguna sendiri.
--
-- Jalankan setelah 0053. Aman diulang.
-- ===========================================================================

begin;

create or replace function public.portofolio_state()
returns table (
  nama            text,
  career_id       integer,
  career_name     text,
  jenjang         text,
  jurusan         text,
  title           text,
  level_label     text,
  total_xp        integer,
  total_persen    smallint,
  n_quest_total   integer,
  n_quest_selesai integer,
  n_jawaban       integer,
  entri           jsonb,
  badge           jsonb
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with me as (select auth.uid() as uid),
  akun as (select u.email, u.raw_user_meta_data from auth.users u, me where u.id = me.uid),
  prof as (select p.* from public.profiles p, me where p.user_id = me.uid),
  pilih as (select public.profesi_pilihan() as cid),
  karier as (select c.id, c.career_name from public.careers c, pilih where c.id = pilih.cid),
  st as (
    select s.* from pilih, public.quest_status(pilih.cid) s where pilih.cid is not null
  ),
  uq as (
    select u.quest_key, u.jawaban, u.completed_at
    from public.user_quests u, me, pilih
    where u.user_id = me.uid and u.career_id = pilih.cid and u.status = 'SELESAI'
  ),
  xp as (select * from public.xp_pengguna())
  select
    -- Sapaan yang sama dengan profil_state() dan explore_state().
    coalesce(
      nullif(btrim((select full_name from prof)), ''),
      nullif(btrim((select raw_user_meta_data->>'full_name' from akun)), ''),
      nullif(btrim((select raw_user_meta_data->>'name' from akun)), ''),
      public.nama_dari_email((select email from akun))
    ),
    (select id from karier),
    (select career_name from karier),
    (select el.level_name from public.education_levels el
      where el.code = (select education_level_code from prof)),
    coalesce(
      (select sp.name_id from public.study_programs sp
        where sp.id = (select study_program_id from prof)),
      (select sk.name_id from public.smk_concentrations sk
        where sk.id = (select smk_concentration_id from prof)),
      (select study_program_custom from prof)
    ),
    public.title_pengguna(),
    (select level_name from xp),
    (select total_xp from xp),
    case when (select count(*) from st) > 0
         then round(100.0 * (select count(*) from uq) / (select count(*) from st))
         else 0 end::smallint,
    (select count(*)::integer from st),
    (select count(*)::integer from uq),
    (select count(*)::integer from uq where uq.jawaban is not null),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'key',      s.quest_key,
        'jenis',    s.group_kind,
        'label_jenis', k.label_id,
        'tahap',    j.name_id,
        'kode',     s.group_code,
        'judul',    s.group_title,
        'subjudul', s.group_subtitle,
        'label',    s.label,
        'teks',     s.teks,
        'jawaban',  u.jawaban,
        'waktu',    u.completed_at,
        'xp',       s.xp
      ) order by s.kind_order, s.group_order, s.item_order)
      from st s
      join uq u on u.quest_key = s.quest_key
      join public.quest_group_kinds k on k.code = s.group_kind
      join public.journey_stages j on j.code = k.stage_code
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'kode', a.code, 'nama', a.name_id, 'deskripsi', a.description_id,
        'gambar', a.image, 'waktu', ua.unlocked_at
      ) order by ua.unlocked_at)
      from public.user_achievements ua
      join public.achievements a on a.code = ua.code, me
      where ua.user_id = me.uid
    ), '[]'::jsonb)
  from me
  where me.uid is not null;
$$;

comment on function public.portofolio_state() is
  'Portofolio pengguna untuk profesi pilihannya: identitas singkat, ringkasan progres, seluruh quest selesai beserta jawabannya (urut tahap), dan badge. Kosong tanpa pengguna.';

revoke all on function public.portofolio_state() from public, anon;
grant execute on function public.portofolio_state() to authenticated;

-- ---------------------------------------------------------------------------
-- Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n int;
begin
  select count(*) into n from public.portofolio_state();
  if n <> 0 then raise exception '0054: portofolio_state() tanpa pengguna harus kosong, dapat % baris', n; end if;
  raise notice '0054: portofolio siap';
end $$;

commit;
