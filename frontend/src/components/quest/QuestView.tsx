"use client";

/**
 * Layar Quest: "Apa yang perlu Kamu kerjakan minggu ini".
 *
 * Satu kartu per jenis quest yang sudah terbuka — grup pertama yang masih
 * punya quest belum selesai. Karena itu daftarnya pendek dan bergeser seiring
 * kemajuan: mula-mula hanya Eksplorasi Karier, lalu Soft Skill, lalu Hard
 * Skill dan Tools menyusul, dan seterusnya. Pemilihannya dilakukan database
 * (quest_beranda), layar ini hanya menggambar.
 *
 * Selama Eksplorasi belum selesai, hero-nya banner "Selesaikan quest untuk
 * unlock stage berikutnya" seperti desain A01; setelahnya ilustrasi biasa.
 *
 * Di bawahnya ada pratinjau "Quest berikutnya": jenis yang masih terkunci,
 * berapa quest-nya, dan apa syarat membukanya. Ini tambahan di luar desain —
 * tanpa itu pengguna baru hanya melihat dua quest Eksplorasi dan mengira
 * isinya memang cuma dua.
 *
 * Di bawah judul ada pita "hari beruntun" (0051): usability test menemukan
 * gamifikasinya kurang mengikat, dan partisipan menyebut api beruntun ala
 * aplikasi belajar bahasa sebagai alasan kembali setiap hari.
 */

import { useEffect, useState } from "react";
import { ingat, ingatan } from "@/lib/cacheLayar";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, Lock, NotepadText } from "@/components/ikon";
import Ikon3D from "@/components/Ikon3D";
import { AppBottomNav, AppTopNav } from "@/components/explore/AppNav";
import IkonGrup from "@/components/quest/IkonGrup";
import TipsBanner from "@/components/quest/TipsBanner";
import {
  ambilBeranda,
  ambilStreak,
  type JenisTerkunci,
  type KartuGrup,
  type QuestBeranda,
  type Streak,
} from "@/lib/quest";
import { FITUR } from "@/lib/fitur";
import { reviewerSaya } from "@/lib/questPraktik";
import { ROUTES, questGrupPath } from "@/lib/routes";

function Kartu({ g }: { g: KartuGrup }) {
  // Eksplorasi tidak punya ubin ikon di desain A01.
  const berikon = g.jenis !== "EKSPLORASI";
  return (
    <li>
      <article className="flex gap-3.5 rounded-2xl bg-[#FAFAFA] p-3.5">
        {berikon && <IkonGrup ikon={g.ikon} tone={g.tone} />}
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-medium text-violet-600">{g.label}</p>
          <h2 className="mt-0.5 text-[16.5px] font-semibold leading-snug text-slate-900">{g.judul}</h2>
          {g.subjudul && (
            <p className="mt-0.5 text-[13.5px] text-slate-500">(Sub-skills) {g.subjudul}</p>
          )}
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-[13.5px] text-slate-600">
              <NotepadText className="size-4" aria-hidden />
              {g.n_quest} Quest
              {g.n_selesai > 0 && (
                <span className="text-slate-400">· {g.n_selesai} selesai</span>
              )}
            </p>
            <Link
              href={questGrupPath(g.slug, g.kode)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
            >
              Tampilkan Quest
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </article>
    </li>
  );
}

function KartuTerkunci({ j }: { j: JenisTerkunci }) {
  const satuan = j.n_grup > 1 ? ` dari ${j.n_grup} ${j.label.toLowerCase()}` : "";
  return (
    <li className="flex gap-3.5 rounded-2xl border border-dashed border-slate-200 p-3.5">
      <span className="opacity-50 grayscale">
        <IkonGrup ikon={j.ikon} tone={j.tone} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-medium text-slate-400">Tahap {j.tahap}</p>
        <h3 className="mt-0.5 text-[15.5px] font-semibold text-slate-500">
          {j.label} · {j.n_quest} Quest{satuan}
        </h3>
        {j.alasan && (
          <p className="mt-1.5 flex items-start gap-1.5 text-[12.5px] leading-snug text-slate-500">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {j.alasan}
          </p>
        )}
      </div>
    </li>
  );
}

/** Pita hari beruntun. Sengaja tetap tampil saat 0 hari: ajakan memulai. */
export function PitaStreak({ s }: { s: Streak }) {
  const menyala = s.hari > 0;
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${
        menyala ? "bg-orange-50 ring-1 ring-orange-200" : "bg-slate-50 ring-1 ring-slate-200"
      }`}
    >
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-2xl ${
          menyala ? "bg-gradient-to-br from-amber-100 to-orange-200/70 ring-1 ring-orange-200" : "bg-slate-100"
        }`}
      >
        <Ikon3D nama="api" className="size-9" redup={!menyala} />
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-[15px] font-bold text-slate-900">
          {menyala ? `${s.hari} hari beruntun` : "Mulai api beruntunmu"}
        </p>
        <p className="mt-0.5 text-[12.5px] text-slate-600">
          {/* Sejak 0058 satu hari terhitung dari quest, kartu kilat, atau kiriman praktikum. */}
          {s.hari_ini
            ? "Mantap, hari ini sudah terhitung. Lanjutkan besok!"
            : menyala
              ? "Selesaikan 1 quest atau 1 kartu kilat hari ini supaya apinya tidak padam."
              : "Selesaikan 1 quest atau 1 kartu kilat hari ini, lalu ulangi besok."}
        </p>
      </div>
    </div>
  );
}

export default function QuestView() {
  // Kunjungan ulang langsung tampil dari ingatan, lalu diperbarui (lib/cacheLayar.ts).
  const [data, setData] = useState<QuestBeranda | null>(() => ingatan<QuestBeranda>("questBeranda") ?? null);
  const [streak, setStreak] = useState<Streak | null>(() => ingatan<Streak | null>("streak") ?? null);
  const [muat, setMuat] = useState(() => ingatan("questBeranda") === undefined);
  const [galat, setGalat] = useState<string | null>(null);
  // Hanya akun reviewer yang melihat pintu ke antrean praktikum (0058).
  const [reviewer, setReviewer] = useState(false);

  useEffect(() => {
    let batal = false;
    void ingat("streak", ambilStreak()).then((s) => {
      if (!batal) setStreak(s);
    });
    // Antrean review baru berguna kalau praktikum dibuka (lib/fitur.ts).
    void (FITUR.PRAKTIKUM ? reviewerSaya() : Promise.resolve(false)).then((r) => {
      if (!batal) setReviewer(r);
    });
    ingat("questBeranda", ambilBeranda())
      .then((d) => {
        if (!batal) setData(d);
      })
      .catch(() => {
        if (!batal) setGalat("Gagal memuat quest. Coba muat ulang halaman.");
      })
      .finally(() => {
        if (!batal) setMuat(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      {/* Desktop (lg): lebih lebar, kartu quest dua kolom. */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-10 pt-6 sm:px-6 lg:max-w-5xl lg:px-8 lg:py-8">
        <h1 className="text-[30px] font-bold tracking-tight text-slate-900">Quest</h1>
        <p className="mt-1 text-[14px] text-slate-500">Apa yang perlu Kamu kerjakan minggu ini</p>

        {reviewer && (
          <Link
            href={ROUTES.review}
            className="mt-4 flex items-center gap-3 rounded-2xl border border-violet-200 bg-[#F6F3FF] px-4 py-3 transition-colors hover:bg-[#EEEAFE]"
          >
            <ClipboardCheck className="size-5 shrink-0 text-violet-700" aria-hidden />
            <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-slate-900">
              Antrean review praktikum
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-slate-500" aria-hidden />
          </Link>
        )}

        {galat && (
          <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">{galat}</p>
        )}

        {muat ? (
          <div className="mt-5 space-y-4" aria-busy>
            <div className="h-32 animate-pulse rounded-[20px] bg-slate-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : !data?.has_career ? (
          !galat && (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
              <h2 className="text-[16px] font-bold text-slate-900">Quest belum bisa dimulai</h2>
              <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
                Quest menyesuaikan profesi yang Kamu tuju. Pilih profesinya dulu di Explore.
              </p>
              <Link
                href={ROUTES.explore}
                className="mt-4 inline-flex rounded-full bg-violet-600 px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
              >
                Jelajahi profesi
              </Link>
            </div>
          )
        ) : (
          <>
            <div className="lg:mt-5 lg:grid lg:grid-cols-2 lg:items-center lg:gap-4">
              {streak && (
                <div className="mt-5 lg:mt-0">
                  <PitaStreak s={streak} />
                </div>
              )}
              <div className={`mt-5 lg:mt-0 ${streak ? "" : "lg:col-span-2"}`}>
                {data.eksplorasi_selesai ? (
                  <Image
                    src="/quest/header.jpg"
                    alt=""
                    width={1916}
                    height={732}
                    sizes="(min-width: 42rem) 42rem, 100vw"
                    priority
                    className="h-auto w-full rounded-[20px]"
                  />
                ) : (
                  <TipsBanner
                    besar={false}
                    tips={{
                      gambar: "WHATS_NEXT",
                      label: "Tips Navika",
                      judul: "Selesaikan quest untuk unlock stage berikutnya",
                      isi: null,
                      sumber: false,
                    }}
                  />
                )}
              </div>
            </div>

            {data.semua_selesai ? (
              <div className="mt-6 rounded-2xl bg-emerald-50 px-5 py-6 text-center">
                <h2 className="text-[16px] font-bold text-emerald-800">Semua quest sudah selesai 🎉</h2>
                <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-emerald-700">
                  Kamu sudah menuntaskan seluruh quest untuk {data.career_name}. Lihat perjalananmu di
                  Roadmap.
                </p>
              </div>
            ) : (
              <ul className="mt-5 space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                {data.grup.map((g) => (
                  <Kartu key={`${g.jenis}:${g.kode}`} g={g} />
                ))}
              </ul>
            )}

            {data.terkunci.length > 0 && (
              <section className="mt-8">
                <h2 className="text-[16px] font-bold tracking-tight text-slate-900">Quest berikutnya</h2>
                <p className="mt-0.5 text-[13px] text-slate-500">
                  {data.terkunci.reduce((n, j) => n + j.n_quest, 0)} quest lagi terbuka bertahap
                  seiring progresmu.
                </p>
                <ul className="mt-3 space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-2.5 lg:space-y-0">
                  {data.terkunci.map((j) => (
                    <KartuTerkunci key={j.jenis} j={j} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>

      <AppBottomNav />
    </div>
  );
}
