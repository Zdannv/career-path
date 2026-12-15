/**
 * Ubin ikon di kiri kartu grup quest.
 *
 * Nama ikon dan nada warnanya datang dari quest_group_kinds, jadi yang dipakai
 * didaftarkan satu per satu di sini — alasan yang sama dengan journey/Ikon:
 * mengindeks `import * as lucide` menarik seluruh pustaka ke bundel.
 */

import {
  ChartNoAxesColumn,
  ChevronsRight,
  Compass,
  NotebookPen,
  Route,
  Sparkles,
  UsersRound,
  type IkonKomponen,
} from "@/components/ikon";
import type { ToneGrup } from "@/lib/quest";

const IKON: Record<string, IkonKomponen> = {
  ChartNoAxesColumn,
  ChevronsRight,
  Compass,
  NotebookPen,
  Route,
  UsersRound,
};

const TONE: Record<ToneGrup, string> = {
  hijau: "bg-[#C9F5DC] text-emerald-700",
  lime: "bg-[#DDF5A6] text-lime-700",
  biru: "bg-[#CFE0FF] text-blue-600",
  ungu: "bg-[#DDD6FE] text-violet-600",
  pink: "bg-[#FBD3E9] text-pink-600",
  violet: "bg-violet-100 text-violet-600",
};

/** Ikon grupnya saja, tanpa ubin (untuk di atas latar berwarna). */
export function IkonPolos({ ikon, className }: { ikon: string; className?: string }) {
  const Komponen = IKON[ikon] ?? Sparkles;
  return <Komponen className={className} aria-hidden />;
}

export default function IkonGrup({
  ikon,
  tone,
  kecil = false,
}: {
  ikon: string;
  tone: ToneGrup;
  /** Ubin 40 px untuk baris ringkas (Home); bawaannya 60 px. */
  kecil?: boolean;
}) {
  const Komponen = IKON[ikon] ?? Sparkles;
  return (
    <span
      className={`grid shrink-0 place-items-center ${
        kecil ? "size-10 rounded-xl" : "size-[60px] rounded-2xl"
      } ${TONE[tone] ?? TONE.violet}`}
    >
      <Komponen className={kecil ? "size-5" : "size-6"} aria-hidden />
    </span>
  );
}
