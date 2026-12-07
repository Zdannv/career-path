/**
 * Sertifikat praktikum (0060).
 *
 *   ambilSertifikat(kode)    isi satu sertifikat, untuk halaman verifikasi.
 *                            Dibuka tanpa login: kodenya yang jadi izinnya.
 *   ambilSertifikatSaya()    sertifikat milik pengguna yang sedang masuk
 *
 * Sertifikat terbit otomatis di database saat reviewer meluluskan praktikum;
 * tidak ada yang "membuat" sertifikat dari sini.
 */

import { supabase } from "@/lib/supabaseClient";

export type Sertifikat = {
  kode: string;
  /** Nama pemilik. NULL kalau profil maupun akunnya tidak punya nama. */
  nama: string | null;
  profesi: string;
  /** Jenis grup quest-nya: Hard Skill, Tools, dan seterusnya. */
  jenis: string;
  judul: string;
  tantangan: string;
  kriteria: string[];
  terbit_at: string;
  /** Yang membuka halaman ini adalah pemiliknya. */
  milik_saya: boolean;
};

export type SertifikatSaya = {
  kode: string;
  praktikum_id: number;
  profesi: string;
  jenis: string;
  judul: string;
  terbit_at: string;
};

const POLA_KODE = /^NVK-[0-9A-F]{4}(-[0-9A-F]{4}){3}$/;

/** Kode dalam bentuk bakunya, atau null kalau bentuknya bukan kode sertifikat. */
export function rapikanKode(v: string): string | null {
  const k = v.trim().toUpperCase();
  return POLA_KODE.test(k) ? k : null;
}

/** null berarti kodenya tidak terdaftar. Galat jaringan dilempar. */
export async function ambilSertifikat(kode: string): Promise<Sertifikat | null> {
  const { data, error } = await supabase.rpc("sertifikat_publik", { p_kode: kode }).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const s = data as Sertifikat;
  return { ...s, kriteria: Array.isArray(s.kriteria) ? s.kriteria : [] };
}

export async function ambilSertifikatSaya(): Promise<SertifikatSaya[]> {
  const { data, error } = await supabase.rpc("sertifikat_saya");
  // Pelengkap: kalau migrasinya belum jalan, layar tampil tanpa tautan sertifikat.
  if (error) return [];
  return (data as SertifikatSaya[]) ?? [];
}
