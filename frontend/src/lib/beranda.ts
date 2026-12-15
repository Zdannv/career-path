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
import type { Streak } from "@/lib/quest";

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

/** Hari ke berapa sekarang dalam pekan WIB tanpa tahu tanggal Seninnya. */
export function hariIsoWib(kini: Date = new Date()): number {
  const wib = new Date(kini.getTime() + 7 * 3_600_000);
  return wib.getUTCDay() === 0 ? 7 : wib.getUTCDay();
}

/**
 * Hari yang aktif pekan ini, untuk tujuh titik di kartu streak.
 *
 * quest_pekan() hanya menghitung quest, sedangkan streak harian (0058) juga
 * menghitung kartu kilat dan kiriman praktikum. Kalau hanya hari quest yang
 * dinyalakan, menuntaskan kilat hari ini menaikkan angka streak tetapi titik
 * hari ini tetap kosong. Jadi titiknya gabungan keduanya: hari quest, ditambah
 * hari-hari dalam rangkaian streak yang sedang berjalan (semuanya pasti aktif).
 *
 * Satu celah yang diterima: hari yang hanya berisi kilat SEBELUM rangkaiannya
 * putus di pekan yang sama tidak menyala, karena tidak tercatat di mana pun
 * yang dibaca layar ini.
 */
export function hariAktifPekan(
  hariQuest: number[],
  hariIni: number,
  streak: Pick<Streak, "hari" | "hari_ini"> | null,
): number[] {
  const aktif = new Set(hariQuest.filter((h) => h >= 1 && h <= hariIni));
  if (streak && streak.hari > 0) {
    const ujung = streak.hari_ini ? hariIni : hariIni - 1;
    for (let h = ujung; h > ujung - streak.hari && h >= 1; h--) aktif.add(h);
  }
  return [...aktif].sort((a, b) => a - b);
}

/**
 * Streak setelah kartu kilat hari ini lulus, tanpa menunggu quest_streak()
 * dimuat ulang. Kalau hari ini belum terhitung, rangkaian bertambah satu:
 * yang masih hidup berujung kemarin, dan yang sudah putus (0) mulai dari 1.
 */
export function streakSetelahKilat(s: Streak | null): Streak | null {
  if (!s || s.hari_ini) return s;
  return { hari: s.hari + 1, hari_ini: true, total_hari: s.total_hari + 1 };
}

/** "Selamat pagi" dan seterusnya, dari jam setempat. */
export function sapaanWaktu(jam: number): string {
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}
