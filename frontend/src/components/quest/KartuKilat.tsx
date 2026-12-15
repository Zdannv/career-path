"use client";

/**
 * Kartu kilat: istilah di Bekal jadi kuis cocokkan satu menit (0058).
 *
 * Tiap putaran menampilkan satu arti dan semua nama istilah; pengguna memilih
 * nama yang cocok. Salah boleh dicoba lagi. Setelah semuanya benar, jawaban
 * dikirim ke server yang memeriksanya terhadap Bekal yang tersimpan: XP kecil
 * dibayar untuk kali pertama, dan hari ini tercatat untuk hari beruntun.
 *
 * Tidak ada model bahasa yang dipanggil di sini.
 *
 * Sejak QA per jenjang (Desember 2026) kartu ini tidak lagi ada di Bekal,
 * tetapi di pop-up "Kilat hari ini" di Beranda (KilatPopup), yang membukanya
 * dengan `langsungMulai` supaya soal pertama langsung tampil.
 */

import { useState } from "react";
import { Check, Loader2, Zap } from "@/components/ikon";
import { pesanGalat } from "@/lib/quest";
import { selesaikanKilat, type HasilKilat, type StatusKilat } from "@/lib/questPraktik";

type Istilah = { nama: string; arti: string };

function acak<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function putaranBaru(istilah: Istilah[]): Putaran {
  return {
    urutan: acak(istilah.map((_, i) => i)),
    pilihan: acak(istilah.map((i) => i.nama)),
    langkah: 0,
    salah: [],
  };
}

type Putaran = {
  /** Urutan soal: indeks istilah. */
  urutan: number[];
  /** Nama istilah dalam urutan acak, sama untuk tiap soal. */
  pilihan: string[];
  langkah: number;
  salah: string[];
};

export default function KartuKilat({
  slug,
  kode,
  istilah,
  awal,
  langsungMulai = false,
  onSelesai,
}: {
  slug: string;
  kode: string;
  istilah: Istilah[];
  awal: StatusKilat;
  /** Soal pertama langsung tampil, tanpa kartu "Mulai" lebih dulu. */
  langsungMulai?: boolean;
  /** Dipanggil setelah server memeriksa jawaban. */
  onSelesai?: (h: HasilKilat) => void;
}) {
  const [status, setStatus] = useState<StatusKilat>(awal);
  const [putaran, setPutaran] = useState<Putaran | null>(() =>
    langsungMulai && istilah.length >= 2 ? putaranBaru(istilah) : null,
  );
  const [proses, setProses] = useState(false);
  const [hasil, setHasil] = useState<HasilKilat | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  // Mencocokkan butuh minimal dua istilah.
  if (istilah.length < 2) return null;

  function mulai() {
    setHasil(null);
    setGalat(null);
    setPutaran(putaranBaru(istilah));
  }

  async function tuntas() {
    setProses(true);
    try {
      const h = await selesaikanKilat(slug, kode, istilah.map((i) => i.nama));
      setHasil(h);
      onSelesai?.(h);
      if (h.lulus) setStatus((s) => ({ ...s, kali: s.hari_ini ? s.kali : s.kali + 1, hari_ini: true }));
      setPutaran(null);
    } catch (e) {
      setGalat(pesanGalat(e));
      setPutaran(null);
    } finally {
      setProses(false);
    }
  }

  function pilih(nama: string) {
    if (!putaran || proses) return;
    const soal = istilah[putaran.urutan[putaran.langkah]];
    if (nama !== soal.nama) {
      setPutaran({ ...putaran, salah: [...putaran.salah, nama] });
      return;
    }
    const berikut = putaran.langkah + 1;
    if (berikut >= putaran.urutan.length) {
      setPutaran({ ...putaran, langkah: berikut, salah: [] });
      void tuntas();
    } else {
      setPutaran({ ...putaran, langkah: berikut, salah: [] });
    }
  }

  if (!putaran) {
    return (
      <div className="rounded-2xl border border-slate-200 px-3.5 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700">
            <Zap className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold text-slate-900">Kartu kilat</p>
            <p className="text-[12px] leading-snug text-slate-500" aria-live="polite">
              {hasil?.lulus
                ? hasil.xp > 0
                  ? `Tuntas. +${hasil.xp} XP, dan hari ini terhitung aktif.`
                  : "Tuntas. Hari ini terhitung aktif."
                : status.hari_ini
                  ? "Sudah tuntas hari ini. Boleh diulang untuk mengingat."
                  : status.kali > 0
                    ? "Ulangi 1 menit untuk menjaga hari beruntunmu."
                    : `Cocokkan ${istilah.length} istilah dalam 1 menit.${status.xp > 0 ? ` +${status.xp} XP.` : ""}`}
            </p>
          </div>
          <button
            type="button"
            onClick={mulai}
            className="shrink-0 rounded-full bg-slate-900 px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-slate-700"
          >
            {status.kali > 0 || hasil ? "Main lagi" : "Mulai"}
          </button>
        </div>
        {galat && (
          <p role="alert" className="mt-2 text-[12.5px] text-rose-600">
            {galat}
          </p>
        )}
      </div>
    );
  }

  const selesai = putaran.langkah >= putaran.urutan.length;
  const soal = selesai ? null : istilah[putaran.urutan[putaran.langkah]];

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/60 px-3.5 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-800">
          <Zap className="size-3.5" aria-hidden />
          Kartu kilat
        </p>
        <p className="text-[12px] text-slate-500">
          {Math.min(putaran.langkah + 1, putaran.urutan.length)} dari {putaran.urutan.length}
        </p>
      </div>

      {soal ? (
        <>
          <p className="mt-2 text-[12px] text-slate-500">Istilah mana yang artinya:</p>
          <p className="mt-0.5 text-[14.5px] font-medium leading-snug text-slate-900">{soal.arti}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {putaran.pilihan.map((nama) => {
              const keliru = putaran.salah.includes(nama);
              return (
                <button
                  key={nama}
                  type="button"
                  onClick={() => pilih(nama)}
                  disabled={keliru}
                  className={`rounded-full border px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
                    keliru
                      ? "border-rose-200 bg-rose-50 text-rose-400 line-through"
                      : "border-slate-200 bg-white text-slate-900 hover:border-violet-400"
                  }`}
                >
                  {nama}
                </button>
              );
            })}
          </div>
          <p className="mt-2 min-h-[1.1rem] text-[12px] text-rose-600" aria-live="polite">
            {putaran.salah.length > 0 ? "Belum tepat. Coba yang lain." : ""}
          </p>
        </>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-[13.5px] text-slate-700" aria-live="polite">
          {proses ? (
            <Loader2 className="size-4 animate-spin text-violet-600" aria-hidden />
          ) : (
            <Check className="size-4 text-emerald-600" aria-hidden />
          )}
          Semua cocok. Mencatat hasilmu…
        </p>
      )}
    </div>
  );
}
