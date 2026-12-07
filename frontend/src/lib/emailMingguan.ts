/**
 * Akses data Ringkasan mingguan lewat email (migrasi 0056).
 *
 *   email_mingguan_state()         nyala atau mati, dan ke alamat mana
 *   atur_email_mingguan(aktif)     tombol di Beranda dan tab Notifikasi
 *   berhenti_email_mingguan(token) tautan "berhenti" di kaki email; tanpa login
 *
 * Bawaannya mati. Email hanya dikirim ke pengguna yang menyalakannya sendiri.
 * Pengirimannya di server (app/api/ringkasan-mingguan), bukan di sini.
 */

import { supabase } from "@/lib/supabaseClient";

export type EmailMingguan = {
  aktif: boolean;
  email: string | null;
  /** Kapan dinyalakan. NULL selama mati. */
  sejak: string | null;
};

export async function ambilEmailMingguan(): Promise<EmailMingguan | null> {
  const { data, error } = await supabase.rpc("email_mingguan_state").maybeSingle();
  // NULL berarti fiturnya belum terpasang (0056 belum dijalankan): tombolnya
  // tidak ditampilkan sama sekali, daripada tampil lalu gagal saat ditekan.
  if (error) return null;
  return (data as EmailMingguan) ?? null;
}

export async function aturEmailMingguan(aktif: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc("atur_email_mingguan", { p_aktif: aktif });
  if (error) throw error;
  return Boolean(data);
}

/** true kalau tokennya dikenali. Token salah bukan galat: jawabannya false. */
export async function berhentiEmailMingguan(token: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("berhenti_email_mingguan", { p_token: token });
  if (error) throw error;
  return Boolean(data);
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function tokenSah(t: string | null | undefined): t is string {
  return !!t && POLA_UUID.test(t);
}
