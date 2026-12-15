"use client";

/**
 * Lini masa lima tahap persiapan.
 *
 * Satu garis vertikal menyambung bulatan tahap. Tahap yang sudah terbuka
 * memakai bulatan ungu pekat dan membawa tombol; tahap yang belum terbuka
 * bergembok. Status dan tombolnya tidak dihitung di sini — keduanya datang
 * dari roadmap_state(). Sejak 0037 sebuah tahap terbuka begitu salah satu
 * jenis quest-nya terbuka, jadi bisa ada lebih dari satu tahap yang berjalan
 * bersamaan.
 *
 * Tahap yang berjalan punya dua tombol sejak usability test November 2026:
 * "Kerjakan Quest" (utama) dan "Lihat di Journey". Sebelumnya hanya ada
 * Journey, dan partisipan berhenti di sana tanpa tahu quest-nya di mana.
 *
 * Desember 2026: lini masa ini mengulang peta di Journey tanpa menambah apa
 * pun. Yang sekarang membedakannya adalah waktu dan angka: tiap tahap membawa
 * batang kemajuan, jumlah quest, dan bulan targetnya (roadmap_waktu, 0062).
 * Tombol "Kerjakan Quest" menuju grup quest tahap itu, bukan layar Quest umum.
 * Kalau roadmap_waktu() belum tersedia, yang tampil cukup persennya.
 */

import Link from "next/link";
import { ArrowRight, Check, Clock, Lock, ScrollText, Sparkles } from "@/components/ikon";
import type { QuestBeranda } from "@/lib/quest";
import type { RoadmapWaktu, Tahap, TahapWaktu } from "@/lib/roadmapJourney";
import { ROUTES, questGrupPath } from "@/lib/routes";
import { grupTahap } from "@/lib/tahapQuest";
import { bulanTahun } from "@/lib/tanggal";

function Bulatan({ status }: { status: Tahap["status"] }) {
  if (status === "SELESAI") {
    return (
      <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
        <Check className="size-4" aria-hidden />
      </span>
    );
  }
  if (status === "AKTIF") {
    return (
      <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
        <Sparkles className="size-4" aria-hidden />
      </span>
    );
  }
  return (
    <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-400">
      <Lock className="size-[15px]" aria-hidden />
    </span>
  );
}

/** Keterangan di kanan nama tahap: selesai, bulan target, atau perkiraan. */
function Kapan({ t, tw }: { t: Tahap; tw?: TahapWaktu }) {
  if (t.status === "SELESAI") {
    return <span className="text-[12.5px] font-semibold text-emerald-600">Selesai</span>;
  }
  const tanggal = tw?.target ?? tw?.perkiraan;
  if (!tanggal) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[12.5px] text-slate-600">
      <Clock className="size-3.5 text-slate-400" aria-hidden />
      {tw?.target ? "Target" : "Perkiraan"}{" "}
      <span className="font-semibold text-slate-900">{bulanTahun(tanggal)}</span>
    </span>
  );
}

export default function TahapPersiapan({
  tahap,
  waktu = null,
  beranda = null,
}: {
  tahap: Tahap[];
  waktu?: RoadmapWaktu | null;
  /** Grup quest yang terbuka, untuk tujuan tombol "Kerjakan Quest". */
  beranda?: QuestBeranda | null;
}) {
  const perTahap = new Map((waktu?.tahap ?? []).map((x) => [x.kode, x]));

  return (
    <section>
      <h2 className="text-[19px] font-bold tracking-tight text-slate-900">
        Tahap Persiapan Profesi
      </h2>

      <ol className="mt-4">
        {tahap.map((t, i) => {
          const terakhir = i === tahap.length - 1;
          const tw = perTahap.get(t.kode);
          const grup = grupTahap(t.kode, beranda);
          const selesai = t.status === "SELESAI";
          const kunci = t.status === "TERKUNCI";
          return (
            <li key={t.kode} className="relative flex gap-3.5 pb-6 last:pb-0">
              {!terakhir && (
                <span
                  aria-hidden
                  className={`absolute left-4 top-8 h-[calc(100%-2rem)] w-px ${
                    selesai ? "bg-emerald-300" : "bg-slate-200"
                  }`}
                />
              )}
              <Bulatan status={t.status} />

              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <h3
                    className={`text-[15px] font-semibold ${
                      kunci ? "text-slate-500" : "text-violet-700"
                    }`}
                  >
                    {t.nama}
                  </h3>
                  <Kapan t={t} tw={tw} />
                </div>
                <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{t.ringkasan}</p>

                <div className="mt-2.5 flex items-center gap-3">
                  <div
                    role="progressbar"
                    aria-label={`Kemajuan ${t.nama}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={t.persen}
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className={`h-full rounded-full ${selesai ? "bg-emerald-500" : "bg-violet-600"}`}
                      style={{ width: `${Math.min(t.persen, 100)}%` }}
                    />
                  </div>
                  <p className="shrink-0 text-[12px] text-slate-600">
                    {tw && tw.n_quest > 0 ? (
                      <>
                        <span className="font-semibold text-slate-900">
                          {tw.n_selesai} dari {tw.n_quest}
                        </span>{" "}
                        quest
                      </>
                    ) : (
                      <span className="font-semibold text-slate-900">{t.persen}%</span>
                    )}
                  </p>
                </div>

                {tw && tw.n_tertahan > 0 && tw.catatan && (
                  <p className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-snug text-slate-500">
                    <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      {tw.n_tertahan} quest menunggu: {tw.catatan}
                    </span>
                  </p>
                )}

                {t.cta && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={grup ? questGrupPath(grup.slug, grup.kode) : ROUTES.quest}
                      className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-violet-700"
                    >
                      <ScrollText className="size-4" aria-hidden />
                      {grup ? `Kerjakan quest ${grup.judul}` : "Kerjakan Quest"}
                    </Link>
                    <Link
                      href={`${ROUTES.journey}?tahap=${encodeURIComponent(t.kode)}`}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                    >
                      Lihat di Journey
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
