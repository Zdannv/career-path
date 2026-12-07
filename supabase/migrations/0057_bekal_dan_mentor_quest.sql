-- ===========================================================================
-- 0057_bekal_dan_mentor_quest.sql
--
-- Quest yang punya isi dan punya jawaban balik.
--
-- Keadaan sebelum ini (dicek di database Desember 2026): dari 41 pengguna
-- yang punya journey, hanya 11 baris quest pernah tercatat, semuanya di dua
-- quest pertama (Eksplorasi). Tidak ada yang sampai ke soft skill, hard
-- skill, atau tools. Dua sebabnya terlihat dari bentuk quest itu sendiri:
--
--   1. Quest menyuruh pergi. Tiap quest adalah satu pertanyaan dan tiga
--      tombol pencarian ke luar Navika. Di dalam Navika tidak ada apa pun
--      yang bisa dibaca atau dicoba.
--   2. Jawaban tidak dibalas. Ditulis, disimpan, dapat XP, selesai. Jawaban
--      asal ketik pun lolos selama panjangnya 20 karakter.
--
-- Migrasi ini menyiapkan dua hal untuk menutupnya:
--
--   Bekal    Bahan singkat per grup quest, khusus untuk profesi pilihan
--            pengguna: ringkasan, contoh di pekerjaan, istilah kunci, satu
--            tantangan praktik, dan kata kunci pencarian. Disusun model
--            bahasa dari knowledge base Navika (deskripsi profesi, deskripsi
--            tools, hard skill profesi itu), sekali per profesi x grup, lalu
--            disimpan di quest_materi dan dipakai semua pengguna profesi itu.
--
--   Mentor   Umpan balik atas jawaban quest: apa yang sudah tepat, apa yang
--            bisa ditambah, satu wawasan, satu langkah lanjut. Disimpan di
--            user_quests, satu kali per quest.
--
-- Pembagian kerja:
--
--   database   memutuskan siapa boleh meminta apa (profesi pilihan sendiri,
--              quest sendiri yang sudah dijawab) dan menyiapkan konteksnya
--   server     /api/quest/bekal dan /api/quest/umpan-balik memanggil model,
--              lalu menulis hasilnya dengan service_role
--   pengguna   tidak pernah menulis ke quest_materi (itu dibaca orang lain)
--              dan tidak bisa mengisi umpan baliknya sendiri
--
-- Kalau server belum punya kunci model, kedua fitur ini tidak tampil dan
-- quest berjalan persis seperti sebelumnya.
--
-- Jalankan setelah 0056. Aman diulang. Tidak ada yang dihapus.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Bekal: satu baris per profesi x grup quest
-- ---------------------------------------------------------------------------
create table if not exists public.quest_materi (
  career_id   integer not null references public.careers(id) on delete cascade,
  group_kind  text not null references public.quest_group_kinds(code) on delete cascade,
  group_code  text not null,
  -- { ringkas, contoh, istilah: [{nama, arti}], coba, cari: [..] }
  isi         jsonb not null,
  -- Model yang menyusunnya, supaya bisa dipilah kalau suatu saat perlu
  -- disusun ulang.
  model       text,
  created_at  timestamptz not null default now(),
  primary key (career_id, group_kind, group_code),
  constraint chk_qm_isi check (jsonb_typeof(isi) = 'object' and pg_column_size(isi) <= 12000)
);

comment on table public.quest_materi is
  'Bekal quest per profesi x grup, disusun model bahasa dari knowledge base Navika. Ditulis server (service_role), dibaca lewat quest_bekal().';

alter table public.quest_materi enable row level security;
revoke all on public.quest_materi from anon, authenticated;
grant select, insert, update, delete on public.quest_materi to service_role;

-- ---------------------------------------------------------------------------
-- 2. Umpan balik: menempel di quest yang sudah dijawab
-- ---------------------------------------------------------------------------
alter table public.user_quests add column if not exists umpan_balik jsonb;
alter table public.user_quests add column if not exists umpan_balik_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_uq_umpan_balik') then
    alter table public.user_quests add constraint chk_uq_umpan_balik
      check (umpan_balik is null
             or (jsonb_typeof(umpan_balik) = 'object' and pg_column_size(umpan_balik) <= 8000));
  end if;
end $$;

comment on column public.user_quests.umpan_balik is
  'Umpan balik Mentor atas jawaban: { nilai, bagus, tambah, wawasan, lanjut }. Diisi server sekali per quest (0057).';

-- ---------------------------------------------------------------------------
-- 3. quest_bekal: bekal yang sudah ada, atau konteks untuk menyusunnya
--
--    Hanya untuk grup berjenis AMBIL (pertanyaan yang dijawab): Eksplorasi,
--    soft skill, hard skill, tools. Grup "langsung selesai" (magang, melamar)
--    tidak punya pertanyaan, jadi tidak punya bekal.
--
--    Nol baris = grup itu bukan bagian dari profesi pilihan pengguna, atau
--    jenisnya tidak berbekal. Konteks hanya dikirim kalau bekalnya belum ada,
--    dan isinya katalog profesi biasa, bukan data pengguna.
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
    case when exists (select 1 from m) then null else (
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
        -- Hard skill profesi ini, supaya contoh yang disusun tetap di
        -- pekerjaan yang sebenarnya dan tidak mengarang tugas.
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
  'Bekal satu grup quest untuk profesi pilihan pengguna. Kalau belum ada, mengembalikan konteks (profesi, item, quest) untuk disusun server.';

revoke all on function public.quest_bekal(text, text) from public, anon;
grant execute on function public.quest_bekal(text, text) to authenticated;

-- Simpan bekal. Yang pertama menang: kalau dua orang membuka grup yang sama
-- bersamaan, keduanya mendapat bekal yang sama dan yang kedua dibuang.
create or replace function public.simpan_quest_materi(
  p_career_id integer, p_group_kind text, p_group_code text, p_isi jsonb, p_model text default null)
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v jsonb;
begin
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'simpan_quest_materi: isi harus objek JSON';
  end if;

  insert into public.quest_materi (career_id, group_kind, group_code, isi, model)
  values (p_career_id, p_group_kind, p_group_code, p_isi, nullif(btrim(coalesce(p_model, '')), ''))
  on conflict (career_id, group_kind, group_code) do nothing;

  select qm.isi into v from public.quest_materi qm
  where qm.career_id = p_career_id and qm.group_kind = p_group_kind and qm.group_code = p_group_code;
  return v;
end $$;

comment on function public.simpan_quest_materi(integer, text, text, jsonb, text) is
  'Simpan bekal satu profesi x grup; yang sudah ada tidak ditimpa. Hanya service_role.';

revoke all on function public.simpan_quest_materi(integer, text, text, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.simpan_quest_materi(integer, text, text, jsonb, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Mentor: konteks satu jawaban, dan penyimpanan umpan baliknya
--
--    Hanya quest milik pengguna sendiri, di profesi pilihannya, yang sudah
--    selesai dan punya jawaban. user_id ikut dikembalikan supaya server tahu
--    baris siapa yang ditulisnya tanpa perlu mempercayai kiriman peramban.
-- ---------------------------------------------------------------------------
create or replace function public.quest_mentor_konteks(p_quest_key text)
returns table (
  user_id uuid, career_id integer, profesi text, jenis text, judul text,
  label text, pertanyaan text, jawaban text, umpan_balik jsonb
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with pilih as (select public.profesi_pilihan() as cid)
  select uq.user_id, c.id, c.career_name, q.group_kind, q.group_title,
         q.label, q.teks, uq.jawaban, uq.umpan_balik
  from pilih
  join public.careers c on c.id = pilih.cid
  join public.user_quests uq
    on uq.user_id = auth.uid() and uq.career_id = pilih.cid
   and uq.quest_key = p_quest_key and uq.status = 'SELESAI'
  join lateral public.quest_katalog(pilih.cid) q on q.quest_key = uq.quest_key
  where uq.jawaban is not null;
$$;

comment on function public.quest_mentor_konteks(text) is
  'Pertanyaan dan jawaban satu quest milik pengguna yang sedang masuk, untuk dibaca Mentor. Nol baris kalau belum dijawab atau bukan miliknya.';

revoke all on function public.quest_mentor_konteks(text) from public, anon;
grant execute on function public.quest_mentor_konteks(text) to authenticated;

create or replace function public.simpan_umpan_balik_quest(
  p_user uuid, p_career_id integer, p_quest_key text, p_isi jsonb)
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare v jsonb;
begin
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    raise exception 'simpan_umpan_balik_quest: isi harus objek JSON';
  end if;

  -- Satu umpan balik per quest: yang sudah ada tidak ditimpa.
  update public.user_quests uq
     set umpan_balik = p_isi, umpan_balik_at = now()
   where uq.user_id = p_user and uq.career_id = p_career_id and uq.quest_key = p_quest_key
     and uq.status = 'SELESAI' and uq.jawaban is not null and uq.umpan_balik is null;

  select uq.umpan_balik into v from public.user_quests uq
  where uq.user_id = p_user and uq.career_id = p_career_id and uq.quest_key = p_quest_key;
  return v;
end $$;

comment on function public.simpan_umpan_balik_quest(uuid, integer, text, jsonb) is
  'Tempel umpan balik Mentor ke satu quest yang sudah dijawab; tidak menimpa yang sudah ada. Hanya service_role.';

revoke all on function public.simpan_umpan_balik_quest(uuid, integer, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.simpan_umpan_balik_quest(uuid, integer, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- 5. quest_grup: tiap quest kini membawa umpan baliknya
--
--    Bentuk kembaliannya sama dengan 0051; yang bertambah hanya satu kunci di
--    dalam objek quest, jadi layar versi lama tetap jalan.
-- ---------------------------------------------------------------------------
create or replace function public.quest_grup(p_slug text, p_group_code text)
returns table (
  jenis text, kode text, label text, judul text, subjudul text, mode text,
  berurutan boolean, terbuka boolean, alasan_kunci text,
  tips jsonb, tujuan jsonb, catatan text, quest jsonb, career_id integer
)
language sql stable security definer set search_path to 'public', 'auth' as $$
  with k as (select * from public.quest_group_kinds where slug = p_slug),
  pilih as (select public.profesi_pilihan() as cid),
  st as (
    select s.* from pilih, k, public.quest_status(pilih.cid) s
    where pilih.cid is not null and s.group_kind = k.code and s.group_code = p_group_code
  ),
  jwb as (
    select uq.quest_key, uq.jawaban, uq.umpan_balik
    from public.user_quests uq, pilih
    where uq.user_id = auth.uid() and uq.career_id = pilih.cid
  )
  select
    k.code, p_group_code, k.label_id,
    (select group_title from st limit 1),
    (select group_subtitle from st limit 1),
    k.mode, k.berurutan,
    coalesce((select bool_and(grup_terbuka) from st), false),
    k.alasan_kunci,
    jsonb_build_object(
      'gambar', k.tips_gambar, 'label', k.tips_label,
      'judul', k.tips_judul, 'isi', nullif(k.tips_isi, ''), 'sumber', k.tips_sumber),
    case k.code
      when 'EKSPLORASI' then
        '["Kenali profesi impian","Rutinitas kerja profesi","Mantapkan pilihan karier"]'::jsonb
      when 'SOFT_SKILL' then
        (select f.tujuan from public.soft_skill_focus f where f.attr_code = p_group_code)
    end,
    k.catatan_id,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'key',         s.quest_key,
        'label',       s.label,
        'teks',        s.teks,
        'min_menit',   s.min_menit,
        'max_menit',   s.max_menit,
        'xp',          s.xp,
        'status',      s.status,
        'bisa',        s.bisa,
        'alasan',      s.alasan,
        'jawaban',     (select j.jawaban from jwb j where j.quest_key = s.quest_key),
        'umpan_balik', (select j.umpan_balik from jwb j where j.quest_key = s.quest_key)
      ) order by s.item_order)
      from st s
    ), '[]'::jsonb),
    (select cid from pilih)
  from k
  where exists (select 1 from st);
$$;

comment on function public.quest_grup(text, text) is
  'Isi satu grup quest: header, banner tips, Tujuan Quest, catatan, daftar quest berstatus beserta jawaban (0051) dan umpan balik Mentor (0057), dan profesi pilihannya.';

revoke all on function public.quest_grup(text, text) from public, anon;
grant execute on function public.quest_grup(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Penjaga
-- ---------------------------------------------------------------------------
do $$
declare n integer;
begin
  if to_regclass('public.quest_materi') is null then
    raise exception '0057: tabel quest_materi tidak terbentuk';
  end if;

  select count(*) into n from information_schema.columns
  where table_schema = 'public' and table_name = 'user_quests'
    and column_name in ('umpan_balik', 'umpan_balik_at');
  if n <> 2 then raise exception '0057: kolom umpan balik di user_quests hanya %', n; end if;

  -- Tanpa pengguna, tidak ada yang boleh keluar.
  select count(*) into n from public.quest_bekal('tools', 'x');
  if n <> 0 then raise exception '0057: quest_bekal tanpa pengguna harus kosong, dapat %', n; end if;
  select count(*) into n from public.quest_mentor_konteks('EKSPLORASI:PROFESI:YAKIN');
  if n <> 0 then raise exception '0057: quest_mentor_konteks tanpa pengguna harus kosong, dapat %', n; end if;

  -- Fungsi tulis tidak boleh terbuka untuk pengguna.
  if has_function_privilege('authenticated',
       'public.simpan_quest_materi(integer, text, text, jsonb, text)', 'execute')
     or has_function_privilege('authenticated',
       'public.simpan_umpan_balik_quest(uuid, integer, text, jsonb)', 'execute') then
    raise exception '0057: fungsi simpan masih bisa dipanggil pengguna';
  end if;

  raise notice '0057: bekal dan mentor quest siap';
end $$;

commit;
