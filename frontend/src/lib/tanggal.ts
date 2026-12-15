/**
 * Tanggal untuk manusia, dalam bahasa Indonesia.
 *
 * Database mengirim tanggal sebagai "YYYY-MM-DD" tanpa zona waktu. Mengurainya
 * dengan `new Date("2027-02-01")` membacanya sebagai tengah malam UTC, lalu
 * `getDate()` menerjemahkannya ke zona peramban -- di zona barat UTC tanggal 1
 * terbaca sebagai tanggal 31 bulan sebelumnya. Karena itu di sini tanggal
 * dipecah sebagai teks dan tidak pernah lewat objek Date.
 */

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
] as const;

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

type Bagian = { y: number; m: number; d: number };

/** "2027-02-14" atau cap waktu ISO -> bagian-bagiannya. NULL kalau tidak terbaca. */
function urai(iso: string | null | undefined): Bagian | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

/** "14 Februari 2027" */
export function tanggalPanjang(iso: string | null | undefined): string {
  const b = urai(iso);
  return b ? `${b.d} ${BULAN[b.m - 1]} ${b.y}` : "";
}

/**
 * Cap waktu (timestamptz) -> "14 Februari 2027" menurut WIB.
 *
 * Cap waktu datang dalam UTC, jadi tidak boleh dipotong sebagai teks seperti
 * kolom tanggal: quest yang selesai pukul 05.00 WIB masih bertanggal kemarin
 * di UTC. WIB tetap UTC+7 sepanjang tahun, cukup digeser.
 */
export function tanggalDariWaktu(iso: string | null | undefined): string {
  const t = iso ? new Date(iso) : null;
  if (!t || Number.isNaN(t.getTime())) return "";
  const wib = new Date(t.getTime() + 7 * 3_600_000);
  return `${wib.getUTCDate()} ${BULAN[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
}

/** "14 Feb 2027" */
export function tanggalPendek(iso: string | null | undefined): string {
  const b = urai(iso);
  return b ? `${b.d} ${BULAN_PENDEK[b.m - 1]} ${b.y}` : "";
}

/** "2027-02-14" -> { tanggal: 14, bulan: "Feb" }, untuk lencana tanggal. */
export function tanggalLencana(iso: string | null | undefined): { tanggal: number; bulan: string } | null {
  const b = urai(iso);
  return b ? { tanggal: b.d, bulan: BULAN_PENDEK[b.m - 1] } : null;
}

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Hari ini menurut WIB: "Senin, 15 Desember". */
export function hariIniPanjang(kini: Date = new Date()): string {
  const wib = new Date(kini.getTime() + 7 * 3_600_000);
  return `${NAMA_HARI[wib.getUTCDay()]}, ${wib.getUTCDate()} ${BULAN[wib.getUTCMonth()]}`;
}

/** "Februari 2027" */
export function bulanTahun(iso: string | null | undefined): string {
  const b = urai(iso);
  return b ? `${BULAN[b.m - 1]} ${b.y}` : "";
}

/**
 * Rentang bulan untuk jadwal yang masih perkiraan: "Februari 2027",
 * "Maret-April 2027", atau "Desember 2026-Januari 2027".
 *
 * Sengaja tanpa tanggal. Jadwal perkiraan disimpan sebagai tanggal 1 dan
 * tanggal terakhir bulannya; menampilkannya sebagai "1 Februari" memberi
 * kesan kepastian yang tidak ada.
 */
export function rentangBulan(buka: string | null, tutup: string | null): string {
  const a = urai(buka);
  const b = urai(tutup);
  if (a && b) {
    if (a.y === b.y && a.m === b.m) return `${BULAN[a.m - 1]} ${a.y}`;
    if (a.y === b.y) return `${BULAN[a.m - 1]}-${BULAN[b.m - 1]} ${a.y}`;
    return `${BULAN[a.m - 1]} ${a.y}-${BULAN[b.m - 1]} ${b.y}`;
  }
  const satu = a ?? b;
  return satu ? `${BULAN[satu.m - 1]} ${satu.y}` : "";
}

/** Tanggal hari ini di peramban sebagai "YYYY-MM-DD", untuk batas isian tanggal. */
export function hariIniIso(): string {
  const t = new Date();
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${dua(t.getMonth() + 1)}-${dua(t.getDate())}`;
}

/** 0 -> "hari ini", 1 -> "besok", 12 -> "12 hari lagi", -3 -> "lewat 3 hari". */
export function hariLagi(n: number): string {
  if (n === 0) return "hari ini";
  if (n === 1) return "besok";
  if (n > 1) return `${n} hari lagi`;
  return `lewat ${Math.abs(n)} hari`;
}
