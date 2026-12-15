"use client";

/**
 * Layar Progress (desain 10 Progress A01).
 *
 * Empat blok: kartu total progress, kartu level, statistik, dan pencapaian
 * terbaru. Semua angkanya datang dari progress_state() — layar ini tidak
 * menghitung persen atau level sendiri.
 *
 * Membuka layar ini juga membagikan hadiah yang sudah pantas didapat (lihat
 * progress_state di 0038), jadi badge onboarding dan Career DNA muncul di sini
 * walau akunnya dibuat sebelum mesin pencapaian ada.
 *
 * Sejak usability test November 2026: statistik ketiga "Hari Beruntun"
 * (quest_streak, 0051), dan ajakan "Langkah berikutnya" ke Quest supaya
 * layar ini tidak jadi jalan buntu.
 *
 * Baris "Portofolio" (0054) ada di sini karena portofolio adalah bentuk lain
 * dari progres yang sama: bukan berapa quest yang selesai, tetapi apa isinya.
 *
 * Blok "Sertifikat" (0060) menampilkan sertifikat praktikum yang sudah
 * diterima, supaya bisa dibuka lagi tanpa mencari praktikumnya di Quest.
 * Badge sertifikatnya (0061) ikut daftar "Pencapaian Terbaru" seperti badge lain.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight, FileText, Info } from "@/components/ikon";
import Ikon3D from "@/components/Ikon3D";
import { AppBottomNav, AppTopNav } from "@/components/explore/AppNav";
import HeroProgress from "@/components/progress/HeroProgress";
import { ambilProgress, type ProgressState } from "@/lib/progress";
import { ambilStreak, type Streak } from "@/lib/quest";
import { FITUR } from "@/lib/fitur";
import { ROUTES, sertifikatPath } from "@/lib/routes";
import { ambilSertifikatSaya, type SertifikatSaya } from "@/lib/sertifikat";
import { tanggalDariWaktu } from "@/lib/tanggal";

/** Berapa sertifikat yang tampil sebelum tombol "Lihat semua". */
const SERTIFIKAT_RINGKAS = 3;

function KartuLevel({ data }: { data: ProgressState }) {
  const [tips, setTips] = useState(false);
  const maks = data.xp_level_berikutnya == null;
  const persen = maks ? 100 : data.persen_level;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="relative flex items-center gap-1.5 text-[14px] text-slate-500">
            Level {data.level_label}
            <button
              type="button"
              onClick={() => setTips((v) => !v)}
              aria-label="Cara menaikkan level"
              aria-expanded={tips}
              className="rounded-full text-slate-400 transition-colors hover:text-slate-600"
            >
              <Info className="size-4" aria-hidden />
            </button>
            {tips && (
              <span className="absolute left-0 top-6 z-10 whitespace-nowrap rounded-full bg-[#7033FF] px-3 py-1.5 text-[12px] font-medium text-white shadow-sm">
                Selesaikan Quest untuk naik level
              </span>
            )}
          </p>
          <h2 className="mt-0.5 text-[21px] font-bold tracking-tight text-slate-900">
            {data.title}
          </h2>
        </div>

        <div className="w-[150px] shrink-0 pt-1">
          <p className="text-right text-[13px] text-slate-400">
            <strong className="font-bold text-slate-900">{data.xp_di_level}</strong>
            {maks ? " XP" : `/${data.xp_level_berikutnya} XP`}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width]"
              style={{ width: `${Math.max(persen, 2)}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function Statistik({ nilai, label }: { nilai: number; label: string }) {
  return (
    <div className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-center shadow-sm">
      <p className="text-[24px] font-bold tracking-tight text-slate-900">{nilai}</p>
      <p className="mt-0.5 text-[13.5px] text-slate-500">{label}</p>
    </div>
  );
}

function DaftarSertifikat({ daftar }: { daftar: SertifikatSaya[] }) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? daftar : daftar.slice(0, SERTIFIKAT_RINGKAS);
  const sisa = daftar.length - SERTIFIKAT_RINGKAS;

  return (
    <section aria-labelledby="judul-sertifikat" className="mt-7">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="judul-sertifikat" className="text-[17px] font-bold tracking-tight text-slate-900">
          Sertifikat
        </h2>
        {daftar.length > 0 && (
          <p className="text-[13px] text-slate-500">{daftar.length} diterima</p>
        )}
      </div>

      {daftar.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-[#FAFAFA] px-4 py-5 text-[13.5px] leading-relaxed text-slate-500">
          Belum ada sertifikat. Selesaikan semua quest di satu grup, lalu luluskan praktikumnya
          untuk mendapat sertifikat pertamamu.
        </p>
      ) : (
        <>
          <ul id="daftar-sertifikat" className="mt-3 space-y-2.5">
            {tampil.map((s) => (
              <li key={s.kode}>
                <Link
                  href={sertifikatPath(s.kode)}
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:bg-slate-50"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 ring-1 ring-amber-100">
                    <Ikon3D nama="trofi" className="size-8" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug text-slate-900">
                      {s.judul}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">
                      {s.jenis} · {s.profesi} · terbit {tanggalDariWaktu(s.terbit_at)}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          {sisa > 0 && (
            <button
              type="button"
              onClick={() => setSemua((v) => !v)}
              aria-expanded={semua}
              aria-controls="daftar-sertifikat"
              className="mt-2.5 text-[13.5px] font-semibold text-violet-700 hover:underline"
            >
              {semua ? "Tampilkan lebih sedikit" : `Lihat ${sisa} sertifikat lainnya`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default function ProgressView() {
  const [data, setData] = useState<ProgressState | null>(null);
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [streak, setStreak] = useState<Streak | null>(null);
  // null selama dimuat: blok sertifikat baru digambar setelah daftarnya ada,
  // supaya "Belum ada sertifikat" tidak sempat berkedip.
  const [sertifikat, setSertifikat] = useState<SertifikatSaya[] | null>(null);

  useEffect(() => {
    let batal = false;
    void ambilStreak().then((s) => {
      if (!batal) setStreak(s);
    });
    // Sertifikat lahir dari praktikum; selama praktikum belum dibuka
    // (FITUR.PRAKTIKUM) bloknya tidak tampil dan tidak perlu dimuat.
    if (FITUR.PRAKTIKUM) {
      void ambilSertifikatSaya().then((s) => {
        if (!batal) setSertifikat(s);
      });
    }
    ambilProgress()
      .then((d) => {
        if (!batal) setData(d);
      })
      .catch(() => {
        if (!batal) setGalat("Gagal memuat progress. Coba muat ulang halaman.");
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

      {/* Desktop (lg): dua kolom — ringkasan di kiri, pencapaian di kanan. */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-10 pt-6 sm:px-6 lg:max-w-5xl lg:px-8 lg:py-8">
        <h1 className="text-[30px] font-bold tracking-tight text-slate-900">Progress</h1>
        <p className="mt-1 text-[14px] text-slate-500">Apa yang sudah Kamu capai</p>

        {galat && (
          <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">{galat}</p>
        )}

        {muat ? (
          <div className="mt-5 space-y-4" aria-busy>
            <div className="h-[122px] animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : !data ? (
          !galat && (
            <p className="mt-6 rounded-2xl border border-slate-200 px-5 py-8 text-center text-[13.5px] text-slate-500">
              Progresmu belum bisa dibaca. Coba muat ulang halaman.
            </p>
          )
        ) : (
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
            <div>
              <div className="mt-5">
                <HeroProgress persen={data.total_persen} />
              </div>

              <div className="mt-4">
                <KartuLevel data={data} />
              </div>

              {!data.has_career && (
                <p className="mt-3 text-[12.5px] leading-relaxed text-slate-500">
                  Total progress dihitung dari quest profesi pilihanmu. Pilih profesinya dulu di{" "}
                  <Link href={ROUTES.explore} className="font-semibold text-violet-600">
                    Explore
                  </Link>
                  .
                </p>
              )}

              <h2 className="mt-7 text-[17px] font-bold tracking-tight text-slate-900">
                Statistik Pencapaian
              </h2>
              <div className="mt-3 flex gap-3">
                <Statistik nilai={data.n_quest_selesai} label="Quest Selesai" />
                <Statistik nilai={data.n_achievement} label="Achievement" />
                {streak && <Statistik nilai={streak.hari} label="Hari Beruntun 🔥" />}
              </div>

              {data.has_career && data.n_quest_selesai < data.n_quest_total && (
                <Link
                  href={ROUTES.quest}
                  className="mt-4 flex items-center gap-3 rounded-2xl bg-violet-600 px-4 py-3.5 text-white transition-colors hover:bg-violet-700"
                >
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[12px] text-violet-100">Langkah berikutnya</span>
                    <span className="mt-0.5 block text-[14.5px] font-semibold">
                      {streak && !streak.hari_ini
                        ? "Kerjakan 1 quest hari ini"
                        : "Lanjutkan quest berikutnya"}
                    </span>
                  </span>
                  <ArrowRight className="size-5 shrink-0" aria-hidden />
                </Link>
              )}
            </div>

            <div>
              {FITUR.PORTOFOLIO && data.has_career && (
                <Link
                  href={ROUTES.portofolio}
                  className="mt-7 flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:bg-slate-50 lg:mt-5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-600">
                    <FileText className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-slate-900">Portofolio</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">
                      Jawaban quest-mu dalam satu dokumen yang bisa dicetak atau disalin ke CV
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-slate-400" aria-hidden />
                </Link>
              )}

              {FITUR.PRAKTIKUM && data.has_career && sertifikat && (
                <DaftarSertifikat daftar={sertifikat} />
              )}

              <Link
                href={ROUTES.pencapaian}
                className={`mt-7 flex items-center justify-between gap-3 rounded-xl py-1 transition-colors hover:bg-slate-50 ${
                  data.has_career ? "" : "lg:mt-5"
                }`}
              >
                <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                  Pencapaian Terbaru
                </h2>
                <ChevronRight className="size-5 shrink-0 text-slate-700" aria-hidden />
              </Link>

              {data.terbaru.length === 0 ? (
                <p className="mt-3 rounded-2xl bg-[#FAFAFA] px-4 py-5 text-[13.5px] leading-relaxed text-slate-500">
                  Belum ada pencapaian. Selesaikan quest pertamamu untuk membuka badge.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {data.terbaru.map((b) => (
                    <li key={b.kode} className="flex items-center gap-3.5 rounded-2xl bg-[#FAFAFA] p-3">
                      <Image
                        src={b.gambar}
                        alt=""
                        width={420}
                        height={480}
                        className="h-14 w-auto shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15.5px] font-semibold text-slate-900">{b.nama}</h3>
                        <p className="mt-0.5 text-[13px] leading-snug text-slate-500">{b.deskripsi}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>

      <AppBottomNav />
    </div>
  );
}
