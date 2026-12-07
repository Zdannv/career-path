/**
 * Akses data layar Portofolio (migrasi 0054).
 *
 *   portofolio_state()   identitas singkat, ringkasan progres, seluruh quest
 *                        selesai beserta jawabannya, dan badge
 *
 * Tidak ada tautan publik: portofolio dibagikan lewat cetak/PDF atau salinan
 * teks dari perangkat pengguna sendiri. Alasannya di kepala 0054.
 */

import type { PraktikumLulus } from "@/lib/questPraktik";
import { sertifikatPath } from "@/lib/routes";
import { siteUrl } from "@/lib/siteUrl";
import { supabase } from "@/lib/supabaseClient";
import type { JenisGrup } from "@/lib/quest";
import { tanggalDariWaktu } from "@/lib/tanggal";

export type EntriPortofolio = {
  key: string;
  jenis: JenisGrup;
  label_jenis: string;
  /** Nama tahap Journey tempat quest ini berada. */
  tahap: string;
  kode: string;
  judul: string;
  subjudul: string | null;
  label: string;
  teks: string;
  /** NULL untuk quest yang selesai tanpa tulisan (magang, organisasi, lamaran). */
  jawaban: string | null;
  waktu: string | null;
  xp: number;
};

export type BadgePortofolio = {
  kode: string;
  nama: string;
  deskripsi: string;
  gambar: string;
  waktu: string;
};

export type Portofolio = {
  nama: string;
  career_id: number | null;
  career_name: string | null;
  jenjang: string | null;
  jurusan: string | null;
  title: string | null;
  level_label: string | null;
  total_xp: number | null;
  total_persen: number;
  n_quest_total: number;
  n_quest_selesai: number;
  n_jawaban: number;
  entri: EntriPortofolio[];
  badge: BadgePortofolio[];
};

export async function ambilPortofolio(): Promise<Portofolio | null> {
  const { data, error } = await supabase.rpc("portofolio_state").maybeSingle();
  if (error) throw error;
  return (data as Portofolio) ?? null;
}

/** Angka ringkas untuk kartu di Beranda dan Progress; gagal berarti tidak tampil. */
export async function ambilPortofolioRingkas(): Promise<Portofolio | null> {
  return ambilPortofolio().catch(() => null);
}

export type KelompokPortofolio = {
  tahap: string;
  bagian: { kunci: string; label: string; judul: string; subjudul: string | null; entri: EntriPortofolio[] }[];
};

/**
 * Entri dikelompokkan per tahap Journey, lalu per grup quest. Urutannya sudah
 * benar dari database; di sini hanya dipotong di tiap pergantian tahap/grup.
 */
export function kelompokkan(entri: EntriPortofolio[]): KelompokPortofolio[] {
  const hasil: KelompokPortofolio[] = [];
  for (const e of entri) {
    let k = hasil[hasil.length - 1];
    if (!k || k.tahap !== e.tahap) {
      k = { tahap: e.tahap, bagian: [] };
      hasil.push(k);
    }
    const kunci = `${e.jenis}:${e.kode}`;
    let b = k.bagian[k.bagian.length - 1];
    if (!b || b.kunci !== kunci) {
      b = { kunci, label: e.label_jenis, judul: e.judul, subjudul: e.subjudul, entri: [] };
      k.bagian.push(b);
    }
    b.entri.push(e);
  }
  return hasil;
}

/**
 * Portofolio sebagai teks polos, untuk ditempel ke CV, formulir beasiswa,
 * atau pesan ke guru BK. Hanya entri yang punya tulisan: kegiatan tanpa
 * jawaban cukup disebut judulnya.
 */
export function sebagaiTeks(p: Portofolio, praktikum: PraktikumLulus[] = []): string {
  const baris: string[] = [];
  baris.push("PORTOFOLIO KESIAPAN KARIER", `Nama: ${p.nama}`);
  if (p.career_name) baris.push(`Profesi tujuan: ${p.career_name}`);
  const studi = [p.jenjang, p.jurusan].filter(Boolean).join(" · ");
  if (studi) baris.push(`Pendidikan: ${studi}`);
  baris.push(
    `Progres: ${p.n_quest_selesai} dari ${p.n_quest_total} quest persiapan selesai (${p.total_persen}%)`,
  );

  for (const k of kelompokkan(p.entri)) {
    baris.push("", `== ${k.tahap.toUpperCase()} ==`);
    for (const b of k.bagian) {
      baris.push("", `${b.label}: ${b.judul}${b.subjudul ? ` (${b.subjudul})` : ""}`);
      for (const e of b.entri) {
        const kapan = e.waktu ? ` (${tanggalDariWaktu(e.waktu)})` : "";
        baris.push(`- ${e.teks}${kapan}`);
        if (e.jawaban) baris.push(`  ${e.jawaban.replace(/\s*\n\s*/g, "\n  ")}`);
      }
    }
  }

  if (praktikum.length > 0) {
    baris.push("", "== PRAKTIKUM (LULUS REVIEW) ==");
    for (const x of praktikum) {
      baris.push("", `${x.jenis}: ${x.judul} (${tanggalDariWaktu(x.waktu)})`, `Tugas: ${x.tantangan}`);
      baris.push(`  ${x.laporan.replace(/\s*\n\s*/g, "\n  ")}`);
      if (x.tautan) baris.push(`  Hasil: ${x.tautan}`);
      if (x.sertifikat) baris.push(`  Sertifikat: ${siteUrl(sertifikatPath(x.sertifikat))}`);
    }
  }

  if (p.badge.length > 0) {
    baris.push("", "== PENCAPAIAN ==");
    for (const b of p.badge) baris.push(`- ${b.nama}: ${b.deskripsi}`);
  }
  baris.push("", "Disusun dengan Navika.");
  return baris.join("\n");
}
