/**
 * Akses data Check-in semester (migrasi 0055).
 *
 *   checkin_state()    periode sekarang, jatuh tempo atau belum, posisi studi
 *                      yang tercatat, profesi pilihan, dan riwayat
 *   simpan_checkin()   perbarui posisi studi + jawaban "masih yakin?",
 *                      mengembalikan quest yang baru terbuka
 *
 * Periodenya dua kali setahun (Januari-Juni, Juli-Desember), mengikuti
 * pergantian semester. Check-in tidak mengubah skor kecocokan profesi: skor
 * itu hanya berubah kalau Career DNA diisi ulang.
 */

import { supabase } from "@/lib/supabaseClient";

export type Keyakinan = "YAKIN" | "RAGU" | "GANTI";

export type RiwayatCheckin = {
  periode: string;
  label: string;
  waktu: string;
  keyakinan: Keyakinan | null;
  catatan: string | null;
  profesi: string | null;
  status: "sedang_studi" | "sudah_lulus" | null;
  kelas: number | null;
  semester: number | null;
};

export type CheckinState = {
  periode: string;
  /** "Januari-Juni 2027" */
  periode_label: string;
  /** Onboarding sudah lewat satu pergantian periode dan periode ini belum diisi. */
  jatuh_tempo: boolean;
  /** Periode ini sudah diisi. */
  sudah: boolean;
  terakhir: string | null;
  terakhir_keyakinan: Keyakinan | null;
  career_id: number | null;
  career_name: string | null;
  level_code: string | null;
  level_label: string | null;
  study_label: string | null;
  pakai_kelas: boolean;
  graduation_status: "sedang_studi" | "sudah_lulus" | null;
  grade_level: number | null;
  semester: number | null;
  is_final_semester: boolean;
  riwayat: RiwayatCheckin[];
};

export type QuestBaru = { key: string; label: string; jenis: string; slug: string; kode: string };

export type HasilCheckin = {
  periode: string;
  quest_baru: QuestBaru[];
  /** Perkiraan bulan tersisa sampai lulus. NULL kalau tidak bisa dihitung. */
  sisa_bulan: number | null;
};

export async function ambilCheckin(): Promise<CheckinState | null> {
  const { data, error } = await supabase.rpc("checkin_state").maybeSingle();
  if (error) throw error;
  return (data as CheckinState) ?? null;
}

export async function simpanCheckin(v: {
  keyakinan: Keyakinan | null;
  catatan: string;
  status: "sedang_studi" | "sudah_lulus";
  kelas: number | null;
  semester: number | null;
  semesterAkhir: boolean;
}): Promise<HasilCheckin> {
  const { data, error } = await supabase
    .rpc("simpan_checkin", {
      p_keyakinan: v.keyakinan,
      p_catatan: v.catatan.trim() || null,
      p_status: v.status,
      p_grade: v.kelas,
      p_semester: v.semester,
      p_akhir: v.semesterAkhir,
    })
    .single();
  if (error) throw error;
  return data as HasilCheckin;
}

export const MAKS_CATATAN_CHECKIN = 500;

export const LABEL_KEYAKINAN: Record<Keyakinan, string> = {
  YAKIN: "Masih yakin",
  RAGU: "Mulai ragu",
  GANTI: "Ingin ganti",
};

/** "Kelas 11", "Semester 5", "Sudah lulus", atau "" kalau belum diisi. */
export function posisiStudi(v: {
  status: "sedang_studi" | "sudah_lulus" | null;
  kelas: number | null;
  semester: number | null;
}): string {
  if (v.status === "sudah_lulus") return "Sudah lulus";
  if (v.kelas != null) return `Kelas ${v.kelas}`;
  if (v.semester != null) return `Semester ${v.semester}`;
  return "";
}
