/**
 * Alamat dasar proyek Supabase, dari NEXT_PUBLIC_SUPABASE_URL.
 *
 * Nilai itu mudah tertulis dengan akhiran. Supabase menampilkan alamat REST
 * ("https://<ref>.supabase.co/rest/v1/") di samping alamat proyeknya, dan yang
 * tersalin ke panel Vercel sering yang itu. Klien Supabase lalu menambahkan
 * "/rest/v1" sekali lagi, alamatnya jadi ".../rest/v1/rest/v1/rpc/...", dan
 * setiap panggilan dijawab 404.
 *
 * Desember 2026 persis itu yang terjadi di produksi. Klien peramban sudah
 * membuang akhiran itu, tetapi empat klien di sisi server memakai nilainya
 * mentah. Akibatnya Bekal, Mentor, dan praktikum tidak pernah muncul di
 * produksi, tanpa pesan galat apa pun, sementara di lokal (yang nilainya
 * kebetulan bersih) semuanya jalan. Email mingguan dan berhenti langganan
 * memakai jalur yang sama.
 *
 * Aturannya sekarang: SETIAP createClient(), di peramban maupun di server,
 * mengambil alamatnya dari fungsi ini. tests/supabaseUrl.test.ts menjaganya.
 *
 * Berkas ini sengaja tidak mengimpor apa pun supaya aman dipakai di kedua sisi.
 */

/** NULL kalau nilainya kosong. */
export function alamatSupabase(nilai: string | null | undefined): string | null {
  const bersih = (nilai ?? "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/rest\/v1$/i, "")
    .replace(/\/+$/, "");
  return bersih || null;
}
