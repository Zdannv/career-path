/**
 * Satu-satunya daftar rute aplikasi.
 *
 * Sebelum ini tiap file menulis path-nya sendiri: Navbar punya daftar rute
 * chromeless-nya, halaman onboarding menulis tujuan akhirnya sendiri, dan tiap
 * layar aplikasi menyalin ulang pemeriksaan sesi. Akibatnya tombol terakhir
 * onboarding mengarah ke "/dashboard" — rute yang tidak pernah ada — dan tidak
 * ada yang sadar karena tidak ada tempat untuk membandingkannya.
 *
 * Aturannya sekarang: rute baru ditambahkan di sini dulu, baru dipakai.
 */

export const ROUTES = {
  // publik
  landing: "/",
  login: "/login",
  daftar: "/daftar",
  verifikasi: "/verifikasi",
  lupaSandi: "/lupa-sandi",
  resetSandi: "/reset-sandi",
  syaratLayanan: "/syarat-layanan",
  kebijakanPrivasi: "/kebijakan-privasi",
  bantuan: "/bantuan",
  feedback: "/feedback",
  // Tujuan tautan "berhenti berlangganan" di email mingguan; dibuka tanpa login.
  berhentiEmail: "/berhenti-email",
  // Cek kode sertifikat praktikum (0060). Halaman tiap sertifikat ada di
  // bawahnya dan dibuka tanpa login: kodenya sendiri yang jadi izinnya.
  sertifikat: "/sertifikat",

  // alur yang harus diselesaikan
  onboarding: "/onboarding",
  careerDna: "/career-dna",

  // layar aplikasi
  beranda: "/beranda",
  // Peluang dan Check-in dibuka dari Beranda, jadi keduanya berada di bawahnya:
  // tab Beranda tetap menyala, sama seperti Pencapaian di bawah Progress.
  peluang: "/beranda/peluang",
  checkIn: "/beranda/check-in",
  explore: "/explore",
  exploreCari: "/explore/cari",
  roadmap: "/roadmap",
  // Roadmap satu halaman untuk dicetak (guru BK, orang tua).
  roadmapCetak: "/roadmap/cetak",
  journey: "/journey",
  quest: "/quest",
  progress: "/progress",
  pencapaian: "/progress/pencapaian",
  portofolio: "/progress/portofolio",
  careerInsights: "/career-insights",
  profil: "/profile",
  // Antrean praktikum untuk reviewer tim Navika (0058). Tidak ada di menu:
  // tautannya hanya muncul di layar Quest bagi akun yang terdaftar reviewer.
  review: "/review",
} as const;

/** Detail profesi, kategori, dan daftar per baris — path-nya bergantung id. */
export const profesiPath = (careerId: number | string) => `/explore/${careerId}`;
export const kategoriPath = (familyCode: string) =>
  `/explore/kategori/${encodeURIComponent(familyCode)}`;
export const daftarBarisPath = (slug: string) => `/explore/daftar/${slug}`;

/** Isi satu grup quest. `jenis` adalah slug jenis grup dari database. */
export const questGrupPath = (jenis: string, kode: string) =>
  `${ROUTES.quest}/${jenis}/${encodeURIComponent(kode)}`;

/** Halaman verifikasi satu sertifikat praktikum. */
export const sertifikatPath = (kode: string) =>
  `${ROUTES.sertifikat}/${encodeURIComponent(kode)}`;

/**
 * Tujuan setelah onboarding selesai, dan setelah login bagi yang sudah
 * onboarding. Dulu "/student" (CareerPath AI lama), lalu "/dashboard" yang
 * tidak pernah ada, lalu Explore.
 *
 * Sekarang Beranda. Usability test November 2026: aplikasinya terasa sekali
 * pakai, karena pengguna yang kembali mendarat di Explore -- layar untuk
 * mencari profesi, pekerjaan yang sudah ia selesaikan. Beranda menjawab
 * "apa langkah saya berikutnya", dan untuk yang belum memilih profesi langkah
 * itu memang Career Discovery, jadi pengguna baru tidak kehilangan pintunya.
 */
export const HOME_AFTER_ONBOARDING: string = ROUTES.beranda;

/**
 * Rute yang menyembunyikan navigasi aplikasi sepenuhnya.
 *
 * Auth dan onboarding membawa lockup "Navika | Career path journey" sendiri di
 * tengah, dan keduanya alur yang harus diselesaikan — bukan halaman yang boleh
 * ditinggalkan lewat menu.
 */
export const CHROMELESS_ROUTES: string[] = [
  ROUTES.daftar,
  ROUTES.login,
  ROUTES.verifikasi,
  ROUTES.lupaSandi,
  ROUTES.resetSandi,
  ROUTES.onboarding,
  ROUTES.careerDna,
  ROUTES.berhentiEmail,
  // Halaman sertifikat dibuka orang luar dan dicetak: tanpa menu aplikasi.
  ROUTES.sertifikat,
];

/**
 * Layar aplikasi yang membawa bar atas dan bar bawahnya sendiri (AppNav).
 * Navbar global tidak boleh ikut muncul di sini — dua bar bertumpuk hanya
 * membingungkan.
 */
export const APP_SHELL_ROUTES: string[] = [
  // Profil membawa bar atasnya sendiri dan tidak punya bar bawah.
  ROUTES.profil,
  ROUTES.beranda,
  ROUTES.explore,
  ROUTES.roadmap,
  ROUTES.journey,
  ROUTES.quest,
  ROUTES.progress,
  ROUTES.careerInsights,
  ROUTES.review,
];

/**
 * Rute yang menuntut sesi masuk DAN onboarding yang sudah selesai.
 *
 * Dipakai RequireAuth. Career DNA ikut di sini walau chromeless: ia butuh
 * profil pengguna, jadi tidak masuk akal dibuka sebelum onboarding.
 */
export const PROTECTED_ROUTES: string[] = [
  ...APP_SHELL_ROUTES,
  ROUTES.careerDna,
];

/** true kalau `pathname` berada di dalam salah satu prefiks. */
export function cocok(pathname: string, daftar: string[]): boolean {
  return daftar.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}
