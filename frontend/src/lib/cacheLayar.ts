/**
 * Ingatan data layar selama tab ini terbuka (Desember 2026).
 *
 * Sebelumnya setiap pindah fitur memuat ulang semua data dari nol: layar
 * kosong dengan spinner, lalu tiga sampai empat putaran ke Supabase berurutan.
 * Membuka lagi Beranda yang baru saja dilihat terasa sama lambatnya dengan
 * membukanya pertama kali.
 *
 * Polanya "tampilkan yang lama, sambil mengambil yang baru": layar yang pernah
 * dibuka langsung tampil dari ingatan ini, dan permintaannya tetap dikirim
 * seperti biasa lalu menimpa isinya begitu jawabannya datang. Jadi data tidak
 * pernah lebih basi dari satu putaran muat.
 *
 * Batasnya sengaja sempit:
 *   - hanya di memori tab ini, tidak ditulis ke localStorage, jadi hilang saat
 *     halaman dimuat ulang dan tidak tertinggal di perangkat bersama;
 *   - terikat ke satu akun: begitu akun yang masuk berganti (atau keluar),
 *     seluruh isinya dibuang.
 */

const isi = new Map<string, unknown>();
let pemilik: string | null = null;

/** Dipanggil penjaga rute begitu tahu siapa yang masuk. Akun lain: kosongkan. */
export function aturPemilik(userId: string | null): void {
  if (userId === pemilik) return;
  isi.clear();
  pemilik = userId;
}

/** Data terakhir untuk kunci ini, atau undefined kalau belum pernah dimuat. */
export function ingatan<T>(kunci: string): T | undefined {
  return isi.get(kunci) as T | undefined;
}

/**
 * Meneruskan janji apa adanya, sambil menyimpan hasilnya untuk kunjungan
 * berikutnya. Hasil kosong (null) tidak disimpan: layar yang gagal memuat
 * tidak boleh tampil sebagai "gagal" lagi di kunjungan berikutnya. Hasil yang
 * datang setelah akun berganti juga tidak disimpan.
 */
export function ingat<T>(kunci: string, janji: Promise<T>): Promise<T> {
  const milik = pemilik;
  return janji.then((data) => {
    if (data != null && milik && pemilik === milik) isi.set(kunci, data);
    return data;
  });
}

/** Dipanggil saat keluar akun. */
export function lupakanSemua(): void {
  isi.clear();
  pemilik = null;
}
