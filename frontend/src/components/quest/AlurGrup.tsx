"use client";

/**
 * Penanda alur satu grup quest (0059).
 *
 * Grup yang punya praktikum dikerjakan dalam tiga langkah berurutan:
 *
 *   1. Pelajari         kartu Bekal
 *   2. Kerjakan quest   daftar quest grup itu
 *   3. Praktikum        terkunci sampai semua quest selesai, lalu direview
 *
 * Sebelum ini ketiganya hanya tiga kartu yang bertumpuk, dan praktikum tampil
 * di atas daftar quest seolah-olah dikerjakan lebih dulu. Penanda ini memberi
 * tahu di langkah mana pengguna berada; mengetuk satu langkah menggulir ke
 * bagiannya.
 *
 * Keadaan tiap langkah dihitung pemanggilnya dari data server. Komponen ini
 * hanya menggambar.
 */

import { Check, Clock, Lock, RotateCcw } from "@/components/ikon";

export type KeadaanLangkah = "selesai" | "aktif" | "nanti" | "kunci" | "menunggu" | "revisi";

export type Langkah = {
  /** id elemen bagian yang dituju saat langkah ini diketuk. */
  id: string;
  judul: string;
  ket: string;
  keadaan: KeadaanLangkah;
};

export function gulirKe(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const tenang = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: tenang ? "auto" : "smooth", block: "start" });
}

const BULATAN: Record<KeadaanLangkah, string> = {
  selesai: "bg-emerald-500 text-white",
  aktif: "bg-[#7033FF] text-white ring-4 ring-violet-100",
  nanti: "border border-slate-300 bg-white text-slate-500",
  kunci: "bg-slate-100 text-slate-400",
  menunggu: "bg-amber-100 text-amber-700 ring-4 ring-amber-50",
  revisi: "bg-rose-100 text-rose-700 ring-4 ring-rose-50",
};

const KET: Record<KeadaanLangkah, string> = {
  selesai: "text-emerald-700",
  aktif: "text-violet-700",
  nanti: "text-slate-500",
  kunci: "text-slate-400",
  menunggu: "text-amber-700",
  revisi: "text-rose-700",
};

/** Untuk pembaca layar: keadaan yang di layar hanya berupa warna dan ikon. */
const UCAP: Record<KeadaanLangkah, string> = {
  selesai: "selesai",
  aktif: "langkahmu sekarang",
  nanti: "berikutnya",
  kunci: "terkunci",
  menunggu: "menunggu review",
  revisi: "perlu revisi",
};

function Isi({ keadaan, nomor }: { keadaan: KeadaanLangkah; nomor: number }) {
  if (keadaan === "selesai") return <Check className="size-4" aria-hidden />;
  if (keadaan === "kunci") return <Lock className="size-3.5" aria-hidden />;
  if (keadaan === "menunggu") return <Clock className="size-4" aria-hidden />;
  if (keadaan === "revisi") return <RotateCcw className="size-4" aria-hidden />;
  return <span aria-hidden>{nomor}</span>;
}

export default function AlurGrup({ langkah }: { langkah: Langkah[] }) {
  return (
    <nav
      aria-label="Alur grup quest ini"
      className="mt-4 rounded-[20px] border border-slate-200 bg-white px-2 py-3"
    >
      <ol className="flex items-start">
        {langkah.map((l, i) => {
          const kini = l.keadaan === "aktif" || l.keadaan === "menunggu" || l.keadaan === "revisi";
          return (
            <li key={l.id} className="relative min-w-0 flex-1">
              {/* Garis dari bulatan langkah sebelumnya ke bulatan ini. */}
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute left-[-50%] right-1/2 top-[19px] h-0.5 ${
                    langkah[i - 1].keadaan === "selesai" ? "bg-emerald-400" : "bg-slate-200"
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => gulirKe(l.id)}
                aria-current={kini ? "step" : undefined}
                className="group relative flex w-full flex-col items-center gap-1 rounded-xl px-1 py-1 text-center"
              >
                {/* z-10: garis langkah berikutnya lewat di bawah bulatan ini. */}
                <span
                  className={`relative z-10 grid size-8 place-items-center rounded-full text-[13px] font-bold ${BULATAN[l.keadaan]}`}
                >
                  <Isi keadaan={l.keadaan} nomor={i + 1} />
                </span>
                <span
                  className={`text-[12.5px] font-semibold leading-tight group-hover:underline ${
                    l.keadaan === "kunci" ? "text-slate-400" : "text-slate-900"
                  }`}
                >
                  <span className="sr-only">Langkah {i + 1}: </span>
                  {l.judul}
                </span>
                <span className={`text-[11.5px] leading-tight ${KET[l.keadaan]}`}>
                  {l.ket}
                  <span className="sr-only"> ({UCAP[l.keadaan]})</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Judul kecil di atas tiap bagian, supaya penanda di atas terhubung ke isinya. */
export function JudulLangkah({ teks, ket }: { teks: string; ket?: string }) {
  return (
    <div className="mb-2 mt-6 flex items-baseline justify-between gap-3 px-1">
      <h2 className="text-[13px] font-semibold text-slate-900">{teks}</h2>
      {ket && <p className="shrink-0 text-[12px] text-slate-500">{ket}</p>}
    </div>
  );
}
