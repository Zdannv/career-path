/**
 * Praktikum, reviewer, dan kartu kilat (0058).
 *
 *   ambilTambahan(slug, kode)       praktikum dan status kartu kilat satu grup
 *   kirimPraktikum(...)             kirim atau kirim ulang hasil praktikum
 *   selesaikanKilat(...)            periksa jawaban kartu kilat di server
 *   ambilKilatHarian()              saran kartu kilat untuk Beranda
 *   ambilPraktikumLulus()           praktikum lulus review dan kode sertifikatnya,
 *                                   untuk Portofolio
 *
 *   reviewerSaya()                  apakah akun ini reviewer
 *   ambilAntrean(status)            kiriman untuk diperiksa
 *   ulasPraktikum(...)              keputusan reviewer
 *
 * Praktikum diperiksa orang, bukan model bahasa: tidak ada panggilan AI di
 * berkas ini. Tugas dan kriterianya berasal dari Bekal yang sudah tersimpan.
 *
 * Semuanya pelengkap layar quest. Kalau migrasinya belum jalan, fungsi baca
 * mengembalikan null atau daftar kosong dan layar tampil seperti sebelumnya.
 */

import { ambilSertifikatSaya } from "@/lib/sertifikat";
import { supabase } from "@/lib/supabaseClient";
import { lacak } from "@/lib/analitik";

export const MIN_LAPORAN = 50;
export const MAKS_LAPORAN = 3000;
export const MIN_CATATAN_REVISI = 20;

export type StatusPraktikum = "MENUNGGU" | "LULUS" | "REVISI";

export type UlasanPraktikum = {
  kriteria: { teks: string; terpenuhi: boolean }[];
  catatan: string | null;
  bintang: number | null;
};

export type KirimanPraktikum = {
  id: number;
  status: StatusPraktikum;
  laporan: string;
  tautan: string | null;
  /** Naik satu tiap kali dikirim ulang setelah diminta revisi. */
  percobaan: number;
  ulasan: UlasanPraktikum | null;
  dikirim_at: string;
  diulas_at: string | null;
  /** Kode sertifikat; terisi setelah lulus review (0060). */
  sertifikat?: string | null;
};

export type Praktikum = {
  tantangan: string;
  kriteria: string[];
  xp: number;
  /** Grup quest-nya sudah terbuka untuk pengguna ini. */
  terbuka: boolean;
  /** Sejak 0059: kemajuan quest di grup ini. Praktikum adalah langkah terakhirnya. */
  n_quest?: number;
  n_selesai?: number;
  /** Formulir kirim boleh dibuka sekarang; diputuskan database (0059). */
  bisa?: boolean;
  /** Kenapa belum bisa. NULL kalau bisa atau sudah lulus. */
  alasan?: string | null;
  kiriman: KirimanPraktikum | null;
};

/** Sebelum 0059 database hanya mengirim `terbuka`. */
export function bisaKirim(p: Praktikum): boolean {
  return p.bisa ?? (p.terbuka && p.kiriman?.status !== "LULUS");
}

export type StatusKilat = {
  /** Berapa hari kartu kilat grup ini pernah dituntaskan. */
  kali: number;
  hari_ini: boolean;
  xp: number;
};

export type Tambahan = { praktikum: Praktikum | null; kilat: StatusKilat | null };

export async function ambilTambahan(slug: string, kode: string): Promise<Tambahan | null> {
  const { data, error } = await supabase
    .rpc("quest_tambahan", { p_slug: slug, p_group_code: kode })
    .maybeSingle();
  if (error || !data) return null;
  return data as Tambahan;
}

export async function kirimPraktikum(
  slug: string,
  kode: string,
  laporan: string,
  tautan: string,
): Promise<KirimanPraktikum> {
  const { data, error } = await supabase.rpc("kirim_praktikum", {
    p_slug: slug,
    p_group_code: kode,
    p_laporan: laporan.trim(),
    p_tautan: tautan.trim() || null,
  });
  if (error) throw error;
  lacak("praktikum_dikirim", { jenis: slug });
  return data as KirimanPraktikum;
}

export const LABEL_STATUS: Record<StatusPraktikum, { teks: string; kelas: string }> = {
  MENUNGGU: { teks: "Menunggu review", kelas: "bg-amber-50 text-amber-800 ring-amber-200" },
  LULUS: { teks: "Lulus review", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  REVISI: { teks: "Perlu revisi", kelas: "bg-rose-50 text-rose-700 ring-rose-200" },
};

/** Tautan bukti hanya dibuka kalau benar-benar http(s). */
export function tautanAman(t: string | null | undefined): string | null {
  return t && /^https?:\/\/\S+$/i.test(t) ? t : null;
}

// ── kartu kilat ────────────────────────────────────────────────────────────

export type HasilKilat = {
  benar: number;
  total: number;
  lulus: boolean;
  /** XP yang dibayar kali ini; 0 kalau grup ini sudah pernah dituntaskan. */
  xp: number;
  total_xp: number;
  level_name: string;
};

/** `jawaban[i]` adalah nama istilah yang dipilih untuk arti ke-i, urut seperti di Bekal. */
export async function selesaikanKilat(
  slug: string,
  kode: string,
  jawaban: string[],
): Promise<HasilKilat> {
  const { data, error } = await supabase
    .rpc("selesaikan_kilat", { p_slug: slug, p_group_code: kode, p_jawaban: jawaban })
    .single();
  if (error) throw error;
  return data as HasilKilat;
}

export type KilatHarian = {
  slug: string;
  kode: string;
  judul: string;
  n_istilah: number;
  sudah_hari_ini: boolean;
  /** Jumlah grup di profesi ini yang sudah punya kartu kilat. */
  n_grup: number;
};

export async function ambilKilatHarian(): Promise<KilatHarian | null> {
  const { data, error } = await supabase.rpc("kilat_harian").maybeSingle();
  if (error) return null;
  return (data as KilatHarian) ?? null;
}

// ── portofolio ─────────────────────────────────────────────────────────────

export type PraktikumLulus = {
  id: number;
  jenis: string;
  judul: string;
  tantangan: string;
  laporan: string;
  tautan: string | null;
  bintang: number | null;
  catatan: string | null;
  waktu: string;
  /** Kode sertifikatnya (0060). NULL kalau belum ada. */
  sertifikat: string | null;
};

export async function ambilPraktikumLulus(): Promise<PraktikumLulus[]> {
  const [{ data, error }, sertifikat] = await Promise.all([
    supabase.rpc("portofolio_praktikum"),
    ambilSertifikatSaya(),
  ]);
  if (error) return [];
  const kode = new Map(sertifikat.map((s) => [s.praktikum_id, s.kode]));
  return ((data as Omit<PraktikumLulus, "sertifikat">[]) ?? []).map((x) => ({
    ...x,
    sertifikat: kode.get(x.id) ?? null,
  }));
}

// ── reviewer ───────────────────────────────────────────────────────────────

export async function reviewerSaya(): Promise<boolean> {
  const { data, error } = await supabase.rpc("reviewer_saya");
  return !error && data === true;
}

export type KirimanReview = {
  id: number;
  status: StatusPraktikum;
  profesi: string;
  jenis: string;
  judul: string;
  tantangan: string;
  kriteria: string[];
  laporan: string;
  tautan: string | null;
  percobaan: number;
  ulasan: UlasanPraktikum | null;
  /** Ulasan percobaan sebelumnya: apa yang dulu diminta diperbaiki. */
  ulasan_lama: UlasanPraktikum | null;
  dikirim_at: string;
  diulas_at: string | null;
  /** Kiriman reviewer itu sendiri. */
  milik_sendiri: boolean;
  n_menunggu: number;
};

export async function ambilAntrean(status: StatusPraktikum): Promise<KirimanReview[]> {
  const { data, error } = await supabase.rpc("antrean_review", { p_status: status });
  if (error) throw error;
  return (data as KirimanReview[]) ?? [];
}

export async function ulasPraktikum(
  id: number,
  lulus: boolean,
  terpenuhi: boolean[],
  catatan: string,
  bintang: number | null,
): Promise<void> {
  const { error } = await supabase.rpc("ulas_praktikum", {
    p_id: id,
    p_lulus: lulus,
    p_terpenuhi: terpenuhi,
    p_catatan: catatan.trim() || null,
    p_bintang: lulus ? bintang : null,
  });
  if (error) throw error;
}
