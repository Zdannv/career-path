-- ============================================================================
-- 0063_tahun_lulus_dan_urutan_cari.sql
--
-- Dua hal kecil yang muncul setelah Roadmap berwaktu (0062) dipakai:
--
-- 1. Tahun lulus bisa diubah. 0062 mulai membaca
--    profiles.target_graduation_year, tetapi nilainya hanya bisa diisi sekali
--    saat onboarding. Kartu "Rencana waktumu" menaut ke Profil dengan kata
--    "Perbarui", padahal di sana yang bisa diubah hanya kelas atau semester.
--    simpan_target_lulus() menutup celah itu.
--
-- 2. Urutan hasil pencarian. search_careers() mengurutkan hasil menurut skor
--    kecocokan saja. Itu tepat saat kotak pencarian kosong (hasilnya menjadi
--    rekomendasi), tetapi salah saat orang mengetik: "game" seharusnya
--    menaruh Game Developer di atas profesi lain yang hanya menyebut kata
--    "game" di deskripsinya. Sejak pencarian menampilkan hasil selagi
--    mengetik, urutan ini yang pertama terlihat. Sekarang kecocokan nama
--    didahulukan, baru skor.
--
-- Tidak ada tabel atau kolom baru, dan tidak ada data yang diubah.
-- Bentuk balikan search_careers() tidak berubah.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. simpan_target_lulus(): mengubah perkiraan tahun lulus dari Profil
--
--    NULL berarti "ikuti perkiraan Navika": target_lulus() (0062) lalu
--    menghitungnya dari kelas atau semester.
--
--    Batas bawahnya mengikuti cara target_lulus() membaca tahun: tahun T
--    dibaca sebagai 1 Juli T, dan hanya dipakai kalau tanggal itu belum lewat.
--    Tahun yang sudah lewat akan diam-diam diabaikan, jadi lebih baik ditolak
--    di sini dengan alasan yang terbaca.
-- ---------------------------------------------------------------------------
create or replace function public.simpan_target_lulus(p_tahun smallint)
returns void
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare
  v_user   uuid := auth.uid();
  v_status text;
  v_hari   date := (now() at time zone 'Asia/Jakarta')::date;
  v_min    integer;
  v_maks   integer;
begin
  if v_user is null then
    raise exception 'simpan_target_lulus: tidak ada pengguna terautentikasi';
  end if;

  select graduation_status into v_status from public.profiles where user_id = v_user;
  if not found then
    raise exception 'simpan_target_lulus: Selesaikan onboarding dulu.';
  end if;
  if v_status is distinct from 'sedang_studi' then
    raise exception 'simpan_target_lulus: Tahun lulus hanya bisa diatur selama Kamu masih menempuh studi.';
  end if;

  v_min  := extract(year from v_hari)::integer
            + case when make_date(extract(year from v_hari)::integer, 7, 1) > v_hari then 0 else 1 end;
  v_maks := extract(year from v_hari)::integer + 10;

  if p_tahun is not null and (p_tahun < v_min or p_tahun > v_maks) then
    raise exception 'simpan_target_lulus: Tahun lulus harus antara % dan %.', v_min, v_maks;
  end if;

  update public.profiles
     set target_graduation_year = p_tahun,
         updated_at = now()
   where user_id = v_user;
end $$;

comment on function public.simpan_target_lulus(smallint) is
  'Mengubah perkiraan tahun lulus pengguna dari layar Profil. NULL = ikuti perkiraan Navika dari kelas atau semester.';

revoke all on function public.simpan_target_lulus(smallint) from public, anon;
grant execute on function public.simpan_target_lulus(smallint) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. search_careers(): kecocokan nama didahulukan saat ada kata kunci
--
--    Isi dan bentuk balikannya sama dengan 0030. Yang berubah hanya ORDER BY:
--      0  nama diawali kata kunci            "game"  -> Game Developer
--      1  salah satu kata di nama diawali    "dev"   -> Game Developer
--      2  kata kunci ada di tengah nama
--      3  cocok di nama lain (name_alt)
--      4  hanya cocok di deskripsi
--    Di dalam tiap kelompok urutannya tetap skor kecocokan, lalu permintaan
--    pasar. Tanpa kata kunci semua baris jatuh ke kelompok 0, jadi urutannya
--    persis seperti sebelumnya.
-- ---------------------------------------------------------------------------
create or replace function public.search_careers(
  p_query      text    default null,
  p_industries text[]  default null,
  p_salary_min bigint  default null,
  p_salary_max bigint  default null,
  p_rank_max   integer default null,
  p_skills     text[]  default null,
  p_limit      integer default 20,
  p_offset     integer default 0
)
returns table (
  career_id           integer,
  career_name         text,
  career_description  text,
  sub_industry        text,
  industry_code       text,
  sub_industry_extra  integer,
  demand_score        smallint,
  demand_label        text,
  salary_min          bigint,
  salary_max          bigint,
  match_score         numeric,
  band_code           text,
  skill_chips         text[],
  total               bigint
)
language sql stable
set search_path = public
as $$
  with q as (select nullif(btrim(coalesce(p_query, '')), '') as t),
  saring as (
    select c.id, c.name_alt
    from public.careers c
    left join public.career_market m on m.career_id = c.id
    where c.is_active
      and ((select t from q) is null
           or c.career_name ilike '%' || (select t from q) || '%'
           or coalesce(c.name_alt, '') ilike '%' || (select t from q) || '%'
           or coalesce(c.career_description, '') ilike '%' || (select t from q) || '%')
      and (p_rank_max is null or c.min_education_rank <= p_rank_max)
      and (p_salary_min is null or coalesce(m.salary_max, 0) >= p_salary_min)
      and (p_salary_max is null or coalesce(m.salary_min, 0) <= p_salary_max)
      -- p_industries berisi kode atribut DNA lapisan INTEREST, bukan kode
      -- industries: lihat search_filter_options di 0030.
      and (p_industries is null or cardinality(p_industries) = 0 or exists (
            select 1 from public.onet_dna d
            where d.soc_code = c.soc_code and d.is_dominant
              and d.attribute_code = any (p_industries)))
      and (p_skills is null or cardinality(p_skills) = 0 or exists (
            select 1 from public.onet_dna d
            where d.soc_code = c.soc_code and d.is_dominant
              and d.attribute_code = any (p_skills)))
  ),
  n as (select count(*) as total from saring)
  select cc.career_id, cc.career_name, cc.career_description,
         cc.sub_industry, cc.industry_code, cc.sub_industry_extra,
         cc.demand_score, cc.demand_label, cc.salary_min, cc.salary_max,
         s.match_score, s.band_code,
         coalesce(sk.chips, array[]::text[]),
         n.total
  from saring f
  join public.career_card cc on cc.career_id = f.id
  left join public.career_match_scores(auth.uid()) s on s.career_id = f.id
  left join lateral (
    select array_agg(a.name_id order by d.rank_in_layer) as chips
    from public.careers c2
    join public.onet_dna d on d.soc_code = c2.soc_code and d.is_dominant
    join public.dna_attributes a on a.code = d.attribute_code and a.layer_code = 'SKILL'
    where c2.id = f.id and d.rank_in_layer <= 3
  ) sk on true, n, q
  order by
    case
      when q.t is null                                          then 0
      when cc.career_name ilike q.t || '%'                      then 0
      when cc.career_name ilike '% ' || q.t || '%'              then 1
      when cc.career_name ilike '%' || q.t || '%'               then 2
      when coalesce(f.name_alt, '') ilike '%' || q.t || '%'     then 3
      else 4
    end,
    s.match_score desc nulls last, cc.demand_score desc nulls last, cc.career_name
  limit greatest(p_limit, 1) offset greatest(p_offset, 0);
$$;

comment on function public.search_careers is
  'Hasil pencarian beserta filter lembar Filters. Kolom total sama di semua baris: jumlah profesi yang lolos filter. Sejak 0063 kecocokan nama didahulukan saat ada kata kunci.';

-- ---------------------------------------------------------------------------
-- 3. Penjaga
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'public.simpan_target_lulus(smallint)', 'execute')
     or not has_function_privilege('authenticated', 'public.simpan_target_lulus(smallint)', 'execute') then
    raise exception '0063: hak simpan_target_lulus() tidak sesuai';
  end if;
  raise notice '0063: tahun lulus dan urutan cari siap';
end $$;

commit;
