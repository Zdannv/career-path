/**
 * Bekal dan Mentor quest dari sisi layar (0057).
 *
 *   ambilBekal(slug, kode)   bekal satu grup quest untuk profesi pilihan
 *   mintaUmpanBalik(key)     tanggapan Mentor atas jawaban satu quest
 *   mentorTersedia()         apakah Mentor terpasang di server ini
 *
 * Bekal yang sudah pernah disusun dibaca langsung dari database. Server
 * (app/api/quest/*) baru dipanggil kalau bekalnya belum ada, atau untuk
 * meminta umpan balik: di situlah model bahasa dijalankan, dengan kunci yang
 * tidak pernah sampai ke peramban.
 *
 * Keduanya fitur pelengkap. Kalau migrasinya belum jalan atau kuncinya belum
 * dipasang, layar quest tampil seperti sebelumnya tanpa pesan apa pun.
 *
 * Kegagalan sementara diperlakukan lain. Dulu semua kegagalan sama-sama
 * membuat kartu Bekal hilang diam-diam, dan itulah sebabnya Bekal yang tidak
 * pernah tersusun di produksi (Desember 2026, lihat lib/supabaseUrl.ts) lama
 * tidak ketahuan. Sekarang ambilBekal() mengembalikan status "gagal" untuk
 * galat server dan jaringan, supaya layar bisa menawarkan "Coba lagi".
 */

import type { Bekal, NilaiJawaban, UmpanBalik } from "@/lib/questAi";
import { supabase } from "@/lib/supabaseClient";

export type { Bekal, NilaiJawaban, UmpanBalik };

/**
 * Jawaban server yang layak dicoba lagi: galat server, batas laju, waktu
 * habis. 503 tidak termasuk: itu jawaban rute quest kalau fiturnya memang
 * belum dipasang, dan mencoba lagi tidak mengubah apa pun.
 */
export function galatSementara(status: number): boolean {
  return status === 429 || (status >= 500 && status !== 503);
}

type Balasan<T> = { data: T | null; gagal: boolean };

async function kirim<T>(alamat: string, badan: unknown): Promise<Balasan<T>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { data: null, gagal: false };
    const r = await fetch(alamat, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(badan),
    });
    if (!r.ok) return { data: null, gagal: galatSementara(r.status) };
    return { data: (await r.json()) as T, gagal: false };
  } catch {
    // Jaringan putus atau jawabannya bukan JSON.
    return { data: null, gagal: true };
  }
}

function bekalSah(v: unknown): Bekal | null {
  const b = v as Partial<Bekal> | null;
  if (!b || typeof b !== "object" || typeof b.ringkas !== "string" || typeof b.coba !== "string") {
    return null;
  }
  return {
    ringkas: b.ringkas,
    contoh: typeof b.contoh === "string" ? b.contoh : "",
    istilah: Array.isArray(b.istilah) ? b.istilah.filter((i) => i?.nama && i?.arti) : [],
    coba: b.coba,
    kriteria: Array.isArray(b.kriteria)
      ? b.kriteria.filter((c) => typeof c === "string" && c.trim())
      : [],
    cari: Array.isArray(b.cari) ? b.cari.filter((c) => typeof c === "string" && c.trim()) : [],
  };
}

/**
 * Permintaan yang sedang berjalan, per kunci. Dua komponen (atau efek yang
 * dijalankan dua kali saat pengembangan) yang meminta hal yang sama menunggu
 * satu permintaan, jadi model tidak dipanggil dua kali untuk hal yang sama.
 */
const berjalan = new Map<string, Promise<unknown>>();

function sekali<T>(kunci: string, kerja: () => Promise<T>): Promise<T> {
  const ada = berjalan.get(kunci) as Promise<T> | undefined;
  if (ada) return ada;
  const p = kerja().finally(() => berjalan.delete(kunci));
  berjalan.set(kunci, p);
  return p;
}

const sedangMenyusun = new Set<string>();
const pendengar = new Map<string, Set<() => void>>();

export type HasilBekal =
  | { status: "ada"; bekal: Bekal }
  /** Grup ini memang tidak berbekal, atau fiturnya belum dipasang. */
  | { status: "tidak_ada" }
  /** Server sedang bermasalah. Layak dicoba lagi. */
  | { status: "gagal" };

const TIDAK_ADA: HasilBekal = { status: "tidak_ada" };

/**
 * @param saatMenyusun dipanggil kalau bekalnya belum ada dan sedang disusun
 *   server (beberapa detik), supaya layar bisa memberi tahu pengguna.
 */
export function ambilBekal(
  slug: string,
  kode: string,
  saatMenyusun?: () => void,
): Promise<HasilBekal> {
  const kunci = `bekal:${slug}:${kode}`;
  // Pemanggil yang datang belakangan ikut diberi tahu, bukan hanya yang
  // memulai permintaannya.
  if (saatMenyusun) {
    if (sedangMenyusun.has(kunci)) saatMenyusun();
    else pendengar.set(kunci, (pendengar.get(kunci) ?? new Set()).add(saatMenyusun));
  }

  return sekali(kunci, async () => {
    try {
      const { data, error } = await supabase
        .rpc("quest_bekal", { p_slug: slug, p_group_code: kode })
        .maybeSingle();
      // Nol baris: grup ini memang tidak berbekal (magang, melamar kerja).
      if (error || !data) return TIDAK_ADA;

      const baris = data as { isi: unknown; konteks: unknown };
      const ada = bekalSah(baris.isi);
      // Konteks hanya ikut kalau bekalnya belum ada, atau bekal lama yang
      // belum punya kriteria praktikum dan perlu disusun ulang sekali (0058).
      if (ada && !baris.konteks) return { status: "ada", bekal: ada };

      sedangMenyusun.add(kunci);
      pendengar.get(kunci)?.forEach((f) => f());
      const balasan = await kirim<{ bekal?: unknown }>("/api/quest/bekal", { slug, kode });
      // Bekal lama tetap lebih baik daripada pesan gagal.
      const bekal = bekalSah(balasan.data?.bekal) ?? ada;
      if (bekal) return { status: "ada", bekal };
      return balasan.gagal ? { status: "gagal" } : TIDAK_ADA;
    } finally {
      sedangMenyusun.delete(kunci);
      pendengar.delete(kunci);
    }
  });
}

export function umpanBalikSah(v: unknown): UmpanBalik | null {
  const u = v as Partial<UmpanBalik> | null;
  if (!u || typeof u !== "object" || typeof u.bagus !== "string" || typeof u.nilai !== "string") {
    return null;
  }
  return {
    nilai: u.nilai as NilaiJawaban,
    bagus: u.bagus,
    tambah: typeof u.tambah === "string" ? u.tambah : "",
    wawasan: typeof u.wawasan === "string" ? u.wawasan : "",
    lanjut: typeof u.lanjut === "string" ? u.lanjut : "",
  };
}

export function mintaUmpanBalik(key: string): Promise<UmpanBalik | null> {
  return sekali(`mentor:${key}`, async () => {
    const r = await kirim<{ umpan_balik?: unknown }>("/api/quest/umpan-balik", { key });
    return umpanBalikSah(r.data?.umpan_balik);
  });
}

let tersedia: Promise<boolean> | null = null;

/**
 * Lembar jawaban memakainya untuk memberi tahu, sebelum pengguna menulis,
 * bahwa jawabannya akan dibaca AI. Ditanya sekali per muatan halaman; kalau
 * gagal dianggap tidak tersedia, jadi tidak ada janji yang tidak ditepati.
 */
export function mentorTersedia(): Promise<boolean> {
  tersedia ??= fetch("/api/quest/umpan-balik")
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { tersedia?: unknown } | null) => j?.tersedia === true)
    .catch(() => false);
  return tersedia;
}

/** Kata kunci dari bekal menjadi tautan pencarian; alamatnya dibuat di sini, bukan oleh model. */
export function tautanCari(frasa: string) {
  const q = encodeURIComponent(frasa);
  return {
    youtube: `https://www.youtube.com/results?search_query=${q}`,
    google: `https://www.google.com/search?q=${q}`,
  };
}

export const LABEL_NILAI: Record<NilaiJawaban, { teks: string; kelas: string }> = {
  KUAT: { teks: "Jawaban kuat", kelas: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  CUKUP: { teks: "Sudah menjawab", kelas: "bg-sky-50 text-sky-700 ring-sky-200" },
  PERLU_DIPERDALAM: { teks: "Perlu diperdalam", kelas: "bg-amber-50 text-amber-800 ring-amber-200" },
};
