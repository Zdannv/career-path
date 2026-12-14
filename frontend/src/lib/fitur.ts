/**
 * Fitur yang sudah dibangun tetapi belum dibuka di MVP (Desember 2026).
 *
 *   PRAKTIKUM        tugas praktik di akhir grup quest, review, sertifikat,
 *                    dan dua badge sertifikat. Ditunda untuk MVP: tim belum
 *                    siap menanggung antrean review.
 *   PORTOFOLIO       halaman Portofolio di Progress. Disiapkan untuk versi
 *                    Premium.
 *   CETAK_ROADMAP    halaman cetak / simpan PDF roadmap. Disiapkan untuk
 *                    versi Premium.
 *
 * Yang dimatikan hanya pintu masuknya di layar: tombol, kartu, dan tautan
 * disembunyikan, dan halamannya mengarahkan kembali kalau dibuka lewat alamat
 * langsung. Database dan datanya tidak diubah, jadi membukanya lagi cukup
 * dengan mengganti nilainya di sini menjadi true.
 */
export const FITUR = {
  PRAKTIKUM: false,
  PORTOFOLIO: false,
  CETAK_ROADMAP: false,
} as const;
