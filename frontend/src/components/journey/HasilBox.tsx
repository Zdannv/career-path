/**
 * Kotak "Yang Akan Kamu Dapatkan" di kaki tiap tahap Journey.
 *
 * Isinya janji hasil belajar tahap ini — ditulis di journey_outcomes dan
 * disesuaikan nama profesinya di database, bukan dirakit di sini.
 *
 * Begitu tahapnya selesai, kotaknya berganti hijau dan judulnya jadi
 * "Yang Sudah Kamu Dapatkan": janji yang sama, sekarang sudah ditepati.
 */

import { Check, Gift, Trophy } from "@/components/ikon";

export default function HasilBox({ hasil, selesai = false }: { hasil: string[]; selesai?: boolean }) {
  if (!hasil.length) return null;
  const Lambang = selesai ? Trophy : Gift;
  return (
    <section
      className={`rounded-2xl px-5 py-5 text-white ${selesai ? "bg-emerald-600" : "bg-blue-600"}`}
    >
      <h2 className="flex items-center gap-2.5 text-[17px] font-bold tracking-tight">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15">
          <Lambang className="size-4" aria-hidden />
        </span>
        {selesai ? "Yang Sudah Kamu Dapatkan" : "Yang Akan Kamu Dapatkan"}
      </h2>
      <ul className="mt-3.5 space-y-3">
        {hasil.map((h) => (
          <li key={h} className="flex items-start gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-white" aria-hidden />
            <span className={`text-[13.5px] leading-relaxed ${selesai ? "text-emerald-50" : "text-blue-50"}`}>
              {h}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
