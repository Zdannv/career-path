/**
 * Akses data layar Beranda.
 *
 * Beranda hampir tidak punya data sendiri: ia merangkai RPC yang sudah dipakai
 * layar lain (explore_state, quest_minggu_ini, roadmap_state) dengan empat
 * fitur yang lahir dari usability test November 2026 -- peluang (0053),
 * portofolio (0054), check-in (0055), dan ringkasan email (0056).
 *
 * Yang benar-benar milik Beranda hanya quest_pekan() (0052): kemajuan pekan
 * ini, Senin sampai Minggu.
 */

import { supabase } from "@/lib/supabaseClient";

export type Pekan = {
  /** Quest yang selesai sejak Senin pekan ini. */
  n_selesai: number;
  /** Hari yang terisi pekan ini: 1 = Senin ... 7 = Minggu. */
  hari_aktif: number[];
  /** Pekan beruntun dengan minimal satu quest. 0 kalau rangkaiannya putus. */
  minggu_beruntun: number;
  /** Pekan ini sudah terisi. */
  minggu_ini: boolean;
  /** Tanggal Senin pekan ini menurut WIB. */
  senin: string;
};

export async function ambilPekan(): Promise<Pekan | null> {
  const { data, error } = await supabase.rpc("quest_pekan").maybeSingle();
  // Pelengkap: kalau 0052 belum dijalankan, Beranda tetap tampil tanpa pita pekan.
  if (error) return null;
  return (data as Pekan) ?? null;
}

/** Hari ke berapa sekarang dalam pekan WIB, 1 = Senin ... 7 = Minggu. */
export function hariKePekan(senin: string, kini: Date = new Date()): number {
  // WIB tetap UTC+7 sepanjang tahun, jadi cukup digeser tanpa pustaka zona waktu.
  const wib = new Date(kini.getTime() + 7 * 3_600_000);
  const hariIni = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  const [y, m, d] = senin.split("-").map(Number);
  const selisih = Math.round((hariIni - Date.UTC(y, m - 1, d)) / 86_400_000);
  return Math.min(Math.max(selisih + 1, 1), 7);
}
