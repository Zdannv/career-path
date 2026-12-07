-- ===========================================================================
-- 0052_beranda_minggu_ini.sql
--
-- Layar Beranda: "apa yang perlu Kamu kerjakan minggu ini".
--
-- Temuan usability test November 2026 yang paling sering diulang: aplikasinya
-- terasa sekali pakai. Setelah hasil rekomendasi profesi keluar, pengguna
-- mendarat lagi di Explore -- layar untuk pekerjaan yang sudah selesai --
-- dan tidak ada yang memberi tahu apa langkah berikutnya.
--
-- Beranda menjawabnya dengan satu langkah berikutnya, kemajuan pekan ini,
-- tenggat terdekat (0053), portofolio (0054), dan check-in semester (0055).
-- Hampir semua isinya sudah ada di RPC lama (explore_state, quest_minggu_ini,
-- roadmap_state); yang belum ada hanya hitungan per PEKAN, dan itu isi
-- migrasi ini.
--
-- ---------------------------------------------------------------------------
-- Kenapa pekan, bukan hari
-- ---------------------------------------------------------------------------
-- quest_streak() (0051) menghitung hari beruntun. Itu tetap ada dan tetap
-- dipakai layar Quest dan Progress. Tetapi merencanakan karier bukan kegiatan
-- harian seperti belajar bahasa: quest-nya meminta 10-20 menit membaca dan
-- menulis jawaban, dan sebagian (magang, organisasi) berjalan berminggu-minggu.
-- Irama yang realistis untuk dijaga adalah "minimal satu quest tiap pekan".
--
-- Pekan dihitung Senin-Minggu menurut tanggal WIB, sama dengan patokan waktu
-- quest_streak() dan nomor pekan di sinkron_notifikasi() (0039).
--
-- Jalankan setelah 0051. Aman diulang.
-- ===========================================================================

begin;

create or replace function public.quest_pekan()
returns table (
  n_selesai       integer,
  hari_aktif      smallint[],
  minggu_beruntun integer,
  minggu_ini      boolean,
  senin           date
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with t as (
    select date_trunc('week', now() at time zone 'Asia/Jakarta')::date as senin
  ),
  q as (
    select (uq.completed_at at time zone 'Asia/Jakarta')::date as d
    from public.user_quests uq
    where uq.user_id = auth.uid() and uq.completed_at is not null
  ),
  -- Senin dari tiap pekan yang punya minimal satu quest selesai.
  w as (select distinct date_trunc('week', q.d)::date as s from q),
  -- Pekan yang berurutan punya nilai k yang sama: Senin-nya maju 7 hari tiap
  -- kali nomor urutnya (dari yang terbaru) bertambah satu.
  g as (select w.s, w.s + 7 * (row_number() over (order by w.s desc))::integer as k from w),
  ujung as (select max(s) as s from w)
  select
    (select count(*)::integer from q, t where q.d >= t.senin),
    coalesce(
      (select array_agg(distinct extract(isodow from q.d)::smallint
                        order by extract(isodow from q.d)::smallint)
         from q, t where q.d >= t.senin),
      '{}'::smallint[]),
    -- Rangkaian tetap hidup selama pekan lalu masih terisi: belum mengerjakan
    -- apa-apa di awal pekan ini tidak langsung memutusnya.
    case when (select s from ujung) >= (select senin from t) - 7
         then (select count(*)::integer from g
                where g.k = (select g2.k from g g2 where g2.s = (select s from ujung)))
         else 0 end,
    coalesce((select s from ujung) = (select senin from t), false),
    (select senin from t);
$$;

comment on function public.quest_pekan() is
  'Kemajuan pekan ini (Senin-Minggu, WIB): jumlah quest selesai, hari ke berapa saja (1=Senin), jumlah pekan beruntun dengan minimal satu quest, dan apakah pekan ini sudah terisi.';

revoke all on function public.quest_pekan() from public, anon;
grant execute on function public.quest_pekan() to authenticated;

-- ---------------------------------------------------------------------------
-- Penjaga
-- ---------------------------------------------------------------------------
do $$
declare r record;
begin
  -- Tanpa pengguna tidak ada quest: semuanya nol, tidak boleh galat atau kosong.
  select * into r from public.quest_pekan();
  if not found then raise exception '0052: quest_pekan() tidak mengembalikan baris'; end if;
  if r.n_selesai <> 0 or r.minggu_beruntun <> 0 or r.minggu_ini then
    raise exception '0052: quest_pekan() tanpa pengguna harus nol, dapat % / % / %',
      r.n_selesai, r.minggu_beruntun, r.minggu_ini;
  end if;
  if extract(isodow from r.senin) <> 1 then
    raise exception '0052: awal pekan harus Senin, dapat %', r.senin;
  end if;

  raise notice '0052: quest_pekan() siap, pekan ini mulai %', r.senin;
end $$;

commit;
