/**
 * Akses data layar Peluang dan Tenggat (migrasi 0053).
 *
 *   peluang_state()            peluang kurasi yang masih berlaku + tenggat pribadi
 *   lisensi_profesi_pilihan()  lisensi dan sertifikasi profesi yang dituju
 *   tabel user_deadlines       simpan peluang, tambah/tandai/hapus tenggat
 *
 * Tabelnya ditulis langsung lewat REST, bukan RPC: kebijakan baris membatasi
 * ke pemiliknya, user_id diisi database, dan hak tulisnya per kolom -- klien
 * hanya bisa mengisi kode peluang, judul, tanggal, dan tanda selesai.
 */

import { supabase } from "@/lib/supabaseClient";
import { bulanTahun, hariLagi, rentangBulan, tanggalPanjang } from "@/lib/tanggal";

export type JenisPeluang =
  | "SELEKSI_MASUK"
  | "BEASISWA"
  | "MAGANG"
  | "LOMBA"
  | "SERTIFIKASI"
  | "PROGRAM"
  | "PRIBADI";

export type FasePeluang = "DIBUKA" | "SEGERA" | "TANPA_JADWAL" | "LEWAT";

export type Peluang = {
  sumber: "KURASI" | "PRIBADI";
  /** Id baris user_deadlines. NULL untuk peluang kurasi yang belum disimpan. */
  tenggat_id: number | null;
  /** Kode peluang kurasi. NULL untuk tenggat pribadi. */
  code: string | null;
  kind: JenisPeluang;
  judul: string;
  penyelenggara: string | null;
  ringkasan: string | null;
  sasaran: string | null;
  url: string | null;
  buka: string | null;
  tutup: string | null;
  /** PERKIRAAN: jadwal resminya belum terbit, tanggalnya hanya ancar-ancar bulan. */
  status_tanggal: "PASTI" | "PERKIRAAN";
  catatan_tanggal: string | null;
  /** Kapan tim terakhir mencocokkan baris ini dengan sumber resminya. */
  dicek: string | null;
  fase: FasePeluang;
  tanggal_acuan: string | null;
  /** Hanya terisi untuk tanggal PASTI; perkiraan tidak dihitung mundur. */
  hari_lagi: number | null;
  /** Cocok dengan jenjang, status studi, kelas/semester, dan industri profesi. */
  relevan: boolean;
  disimpan: boolean;
  selesai: boolean;
};

export type Lisensi = {
  career_id: number;
  career_name: string;
  code: string;
  nama: string;
  jenis: "WAJIB" | "PROFESI" | "TAMBAHAN";
  penerbit: string | null;
  deskripsi: string | null;
  urutan: number;
};

// ─────────────────────────────────────────────────────────────────────────────
// Panggilan
// ─────────────────────────────────────────────────────────────────────────────

export async function ambilPeluang(): Promise<Peluang[]> {
  const { data, error } = await supabase.rpc("peluang_state");
  if (error) throw error;
  return (data as Peluang[]) ?? [];
}

export async function ambilLisensi(): Promise<Lisensi[]> {
  const { data, error } = await supabase.rpc("lisensi_profesi_pilihan");
  // Pelengkap layar: gagal pun daftar peluangnya tetap berguna.
  if (error) return [];
  return (data as Lisensi[]) ?? [];
}

export async function simpanPeluang(code: string): Promise<void> {
  const { error } = await supabase.from("user_deadlines").insert({ opportunity_code: code });
  // 23505: sudah tersimpan dari tab lain. Hasil akhirnya sama, jadi bukan galat.
  if (error && error.code !== "23505") throw error;
}

export async function lepasPeluang(code: string): Promise<void> {
  const { error } = await supabase.from("user_deadlines").delete().eq("opportunity_code", code);
  if (error) throw error;
}

export const MIN_JUDUL_TENGGAT = 3;
export const MAKS_JUDUL_TENGGAT = 120;

export async function tambahTenggat(judul: string, tanggal: string): Promise<void> {
  const { error } = await supabase
    .from("user_deadlines")
    .insert({ title: judul.trim(), due_on: tanggal });
  if (error) throw error;
}

export async function tandaiTenggat(id: number, selesai: boolean): Promise<void> {
  const { error } = await supabase
    .from("user_deadlines")
    .update({ done_at: selesai ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw error;
}

export async function hapusTenggat(id: number): Promise<void> {
  const { error } = await supabase.from("user_deadlines").delete().eq("id", id);
  if (error) throw error;
}

// ─────────────────────────────────────────────────────────────────────────────
// Penyajian
// ─────────────────────────────────────────────────────────────────────────────

export const LABEL_JENIS: Record<JenisPeluang, string> = {
  SELEKSI_MASUK: "Seleksi masuk",
  BEASISWA: "Beasiswa",
  MAGANG: "Magang",
  LOMBA: "Lomba",
  SERTIFIKASI: "Sertifikasi",
  PROGRAM: "Program",
  PRIBADI: "Tenggat pribadi",
};

export const LABEL_LISENSI: Record<Lisensi["jenis"], string> = {
  WAJIB: "Wajib",
  PROFESI: "Sertifikasi profesi",
  TAMBAHAN: "Nilai tambah",
};

/**
 * Bagian yang dibutuhkan untuk menyusun kalimat waktu. Dipisah dari Peluang
 * supaya ringkasan email (lib/emailRingkasan) memakai kalimat yang sama persis
 * dengan layar, dari data yang lebih ringkas.
 */
export type WaktuPeluang = Pick<
  Peluang,
  "sumber" | "fase" | "status_tanggal" | "buka" | "tutup" | "hari_lagi"
>;

/** Seberapa mendesak, untuk warna keterangan waktunya. */
export type Desakan = "lewat" | "dekat" | "biasa" | "kira";

/**
 * Kalimat waktu sebuah peluang atau tenggat.
 *
 * Jadwal perkiraan tidak pernah dihitung mundur dan tidak pernah menyebut
 * tanggal: yang ditampilkan bulannya saja, diawali kata "Perkiraan".
 */
export function waktuPeluang(p: WaktuPeluang): { teks: string; desakan: Desakan } {
  if (p.fase === "TANPA_JADWAL") return { teks: "Dibuka per gelombang", desakan: "kira" };

  if (p.status_tanggal === "PERKIRAAN") {
    const kapan = rentangBulan(p.buka, p.tutup);
    return {
      teks: p.fase === "SEGERA" ? `Perkiraan dibuka ${kapan}` : `Perkiraan berlangsung ${kapan}`,
      desakan: "kira",
    };
  }

  const n = p.hari_lagi;
  if (p.sumber === "PRIBADI") {
    if (p.fase === "LEWAT" && n != null) {
      return { teks: `${tanggalPanjang(p.tutup)} · ${hariLagi(n)}`, desakan: "lewat" };
    }
    return {
      teks: n == null ? tanggalPanjang(p.tutup) : `${tanggalPanjang(p.tutup)} · ${hariLagi(n)}`,
      desakan: n != null && n <= 7 ? "dekat" : "biasa",
    };
  }

  if (p.fase === "SEGERA") {
    return {
      teks: n == null ? `Dibuka ${tanggalPanjang(p.buka)}` : `Dibuka ${tanggalPanjang(p.buka)} · ${hariLagi(n)}`,
      desakan: n != null && n <= 7 ? "dekat" : "biasa",
    };
  }
  if (!p.tutup) return { teks: `Dibuka sejak ${bulanTahun(p.buka)}`, desakan: "biasa" };
  return {
    teks: n == null ? `Tutup ${tanggalPanjang(p.tutup)}` : `Tutup ${tanggalPanjang(p.tutup)} · ${hariLagi(n)}`,
    desakan: n != null && n <= 7 ? "dekat" : "biasa",
  };
}

export const KELAS_DESAKAN: Record<Desakan, string> = {
  lewat: "text-rose-600",
  dekat: "text-amber-600",
  biasa: "text-slate-600",
  kira: "text-slate-500",
};

/**
 * Tenggat yang pantas naik ke Beranda: tenggat pribadi dan peluang yang
 * disimpan (belum selesai), lalu peluang relevan yang belum disimpan.
 * Urutan dari database (tanggal terdekat dulu) dipertahankan di tiap kelompok.
 */
export function tenggatTerdekat(semua: Peluang[], maks = 3): Peluang[] {
  const milikku = semua.filter((p) => p.disimpan && !p.selesai);
  const saran = semua.filter((p) => !p.disimpan && p.relevan && p.fase !== "TANPA_JADWAL");
  return [...milikku, ...saran].slice(0, maks);
}
