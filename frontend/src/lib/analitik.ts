/**
 * Analitik pemakaian (PostHog).
 *
 * Menyala hanya kalau NEXT_PUBLIC_POSTHOG_KEY diisi. Tanpa kunci itu tidak ada
 * satu pun permintaan yang dikirim. Sebelumnya PostHog dijalankan dengan kunci
 * contoh, sehingga setiap halaman memicu tiga permintaan gagal dan tidak ada
 * data yang terekam.
 *
 * Yang dicatat sengaja sempit:
 *
 *   kunjungan halaman   alamat tanpa query dan tanpa hash
 *   peristiwa bernama   tonggak corong (lihat `Peristiwa`), tanpa data pribadi
 *
 * Yang sengaja TIDAK dicatat:
 *
 *   - klik dan teks elemen (autocapture): tombol profil memuat nama dan email
 *   - rekaman sesi: layar quest berisi jawaban tertulis pengguna
 *   - identitas akun: pengunjung tetap anonim, tidak ada identify()
 *
 * Query dan hash dibuang dari setiap alamat sebelum dikirim. Ini bukan
 * kerapian: /verifikasi membawa alamat email di query, dan link verifikasi
 * serta reset sandi dari Supabase membawa token sesi di hash. Tanpa
 * penyaringan, keduanya ikut terkirim ke pihak ketiga.
 *
 * Kebijakan Privasi (bagian layanan pihak ketiga) menjelaskan hal yang sama.
 * Kalau cakupan di sini bertambah, halaman itu ikut diubah.
 */

import posthog from "posthog-js";

const KUNCI = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ?? "";
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";

let aktif = false;

/** Tonggak corong. Tambah di sini dulu supaya namanya tidak berserakan. */
export type Peristiwa =
  | "daftar_berhasil"
  | "onboarding_selesai"
  | "dna_selesai"
  | "profesi_dipilih"
  | "quest_selesai"
  | "praktikum_dikirim";

/**
 * Alamat tanpa query dan hash, dengan kode sertifikat disamarkan.
 *
 * Kode sertifikat adalah izin membuka halamannya ("memegang kodenya adalah
 * izinnya"), jadi tidak ikut dicatat.
 */
export function alamatAman(nilai: string): string {
  let hasil = nilai;
  try {
    const url = new URL(nilai);
    hasil = url.origin + url.pathname;
  } catch {
    hasil = nilai.split(/[?#]/)[0];
  }
  return hasil.replace(/\/sertifikat\/[^/]+/, "/sertifikat/[kode]");
}

/** Menyaring setiap nilai yang berupa alamat di dalam satu kelompok properti. */
function saring(kelompok: Record<string, unknown> | undefined): void {
  if (!kelompok) return;
  for (const [kunci, nilai] of Object.entries(kelompok)) {
    if (typeof nilai !== "string") continue;
    if (/^https?:\/\//i.test(nilai)) kelompok[kunci] = alamatAman(nilai);
    else if (kunci.includes("pathname")) kelompok[kunci] = alamatAman(nilai);
  }
}

/** Dipanggil sekali dari akar aplikasi. Aman dipanggil berulang. */
export function mulaiAnalitik(): void {
  if (aktif || !KUNCI || typeof window === "undefined") return;
  posthog.init(KUNCI, {
    api_host: HOST,
    // Pengunjung anonim: tidak ada profil orang yang dibuat.
    person_profiles: "identified_only",
    // Perpindahan layar di aplikasi ini tidak memuat ulang halaman.
    capture_pageview: "history_change",
    autocapture: false,
    disable_session_recording: true,
    // Tanpa cookie: penanda pengunjung disimpan di peramban ini saja.
    persistence: "localStorage",
    before_send: (peristiwa) => {
      if (!peristiwa) return peristiwa;
      saring(peristiwa.properties);
      saring(peristiwa.$set);
      saring(peristiwa.$set_once);
      return peristiwa;
    },
  });
  aktif = true;
}

/** Mencatat satu tonggak corong. Tidak berbuat apa-apa kalau analitik mati. */
export function lacak(
  nama: Peristiwa,
  properti?: Record<string, string | number | boolean | null>
): void {
  if (!aktif) return;
  try {
    posthog.capture(nama, properti);
  } catch {
    // Analitik tidak boleh menggagalkan alur pengguna.
  }
}
