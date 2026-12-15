"use client";

/**
 * Daftar berpembatas yang dipakai tab Skill & Kompetensi.
 *
 * Semua blok di tab itu punya bentuk yang sama: judul, sub-judul abu-abu,
 * beberapa baris, lalu tautan "Lihat Semua (+N)". Ditulis sekali di sini —
 * empat blok yang masing-masing menulis ulang pembatas dan jaraknya adalah
 * cara tercepat membuat tab ini terlihat tidak rapi.
 */

import { ChevronDown } from "@/components/ikon";

export function Blok({
  judul,
  keterangan,
  subjudul,
  children,
}: {
  judul: string;
  /** Teks abu-abu dalam kurung di sebelah judul, mis. "(Ketrampilan teknis)". */
  keterangan?: string;
  /** Baris penjelas di bawah judul. */
  subjudul?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="text-[15px] font-semibold text-slate-900">
        {judul}
        {keterangan && <span className="ml-1.5 font-normal text-slate-400">{keterangan}</span>}
      </h3>
      {subjudul && <p className="mt-0.5 text-[12.5px] text-slate-500">{subjudul}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function BarisIsi({
  utama,
  penjelas,
  kanan,
  tebal = true,
}: {
  utama: string;
  penjelas?: string | null;
  kanan?: React.ReactNode;
  /** Desain Desember 2026: baris bernama saja (hard skill, tools) tidak tebal. */
  tebal?: boolean;
}) {
  return (
    <li className="border-b border-slate-200 py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-[13.5px] leading-snug text-slate-900 ${tebal ? "font-semibold" : "font-normal"}`}
          >
            {utama}
          </p>
          {penjelas && (
            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{penjelas}</p>
          )}
        </div>
        {kanan}
      </div>
    </li>
  );
}

export function BarisDuaKolom({ kiri, kanan }: { kiri: string; kanan: string }) {
  return (
    <li className="grid grid-cols-[108px_1fr] gap-3 border-b border-slate-200 py-3 last:border-b-0">
      <span className="text-[13.5px] font-medium text-slate-900">{kiri}</span>
      <span className="text-[13px] leading-relaxed text-slate-900">{kanan}</span>
    </li>
  );
}

/**
 * Tombol pembuka sisa daftar. Bentuk pil putih untuk daftar skill dan tools;
 * `polos` (teks ungu tanpa bingkai) untuk kartu lisensi, sesuai desain.
 */
export function LihatSemua({
  label,
  sisa,
  onClick,
  polos = false,
}: {
  label: string;
  sisa: number;
  onClick: () => void;
  polos?: boolean;
}) {
  if (sisa <= 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={false}
      className={
        polos
          ? "mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-violet-700 transition-colors hover:text-violet-800"
          : "mt-3 inline-flex items-center gap-2 rounded-full border border-slate-100 bg-white px-4 py-2.5 text-[13.5px] font-medium text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-colors hover:bg-slate-50"
      }
    >
      {label} (+{sisa})
      <ChevronDown className="size-4" aria-hidden />
    </button>
  );
}
