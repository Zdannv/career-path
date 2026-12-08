/**
 * Nama lengkap pengguna: satu aturan untuk pendaftaran, onboarding, dan Profil.
 *
 * Nama ini dipakai menyapa pengguna dan dicetak di sertifikat praktikum, jadi
 * yang diminta nama lengkap sesuai identitas, bukan nama panggilan.
 *
 * Tidak ada syarat "minimal dua kata": banyak orang Indonesia bernama satu
 * kata, dan memaksa mereka mengarang kata kedua justru membuat sertifikatnya
 * salah.
 */

/** Batas yang sama dengan simpan_profil() di database (0039). */
export const NAMA_MAKS = 60;
const NAMA_MIN = 2;

export const NAMA_HINT = "Tulis sesuai identitas. Nama ini dicetak di sertifikatmu.";

/** Buang spasi di tepi dan rapatkan spasi ganda di tengah. */
export function rapikanNama(nilai: string | null | undefined): string {
  return (nilai ?? "").trim().replace(/\s+/g, " ");
}

/** Pesan galat untuk nama yang belum layak disimpan; NULL kalau sudah layak. */
export function galatNama(nilai: string | null | undefined): string | null {
  const nama = rapikanNama(nilai);
  if (nama.length < NAMA_MIN) return "Isi nama lengkap Kamu.";
  if (nama.length > NAMA_MAKS) return `Nama terlalu panjang, maksimal ${NAMA_MAKS} karakter.`;
  // Nama tanpa satu huruf pun hampir pasti salah ketik (angka, tanda baca).
  if (!/\p{L}/u.test(nama)) return "Nama perlu memuat huruf.";
  return null;
}
