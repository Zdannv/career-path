"use client";

/**
 * Explore — layar utama setelah masuk.
 *
 * Halaman ini hanya mengurus dua hal: mengambil data seperlunya dan
 * menyerahkannya ke ExploreView. Pemeriksaan sesi dan onboarding diserahkan ke
 * RequireAuth, yang dipakai seluruh layar aplikasi.
 *
 * Yang menentukan tampilan mana yang muncul adalah `explore_state()` — satu
 * sumber kebenaran; jangan menyimpulkannya dari data lain, karena dua sumber
 * untuk hal yang sama adalah cara tercepat membuat layar ini salah tampil.
 */

import { useEffect, useState } from "react";
import { ingat, ingatan } from "@/lib/cacheLayar";
import { Loader2 } from "@/components/ikon";
import {
  countDisimpan,
  getByActivity,
  getByMatch,
  getByStudy,
  getExploreState,
  getSubIndustri,
  getTopDemand,
} from "@/lib/explore";
import { getDnaProgress, getDnaSteps } from "@/lib/careerDna";
import type { DnaKelompok } from "@/components/explore/BlokReview";
import RequireAuth from "@/components/RequireAuth";
import { ambilRoadmapState, levelDariState } from "@/lib/roadmapJourney";
import ExploreView, {
  barisDibutuhkan,
  type ExploreData,
} from "@/components/explore/ExploreView";

/** Pilihan Career DNA per kategori, dengan nama atributnya, untuk kartu DNA Kamu. */
async function ambilDnaKamu(): Promise<DnaKelompok[]> {
  const [langkah, progres] = await Promise.all([getDnaSteps(), getDnaProgress()]);
  return langkah.map((l) => ({
    nama: l.name,
    isi: l.attributes.filter((a) => (progres.picks[l.layerCode] ?? []).includes(a.code)).map((a) => a.name),
  }));
}

/** Seluruh data Explore untuk pengguna yang sedang masuk. NULL: profil tidak terbaca. */
async function ambilExplore(): Promise<ExploreData | null> {
  const state = await getExploreState();
  if (!state) return null;

  const perlu = barisDibutuhkan(state);
  const [demand, study, match, activity, roadmap, disimpan, subIndustri, dna] = await Promise.all([
    perlu.has("demand") ? getTopDemand(12) : Promise.resolve([]),
    perlu.has("study") ? getByStudy(12) : Promise.resolve([]),
    perlu.has("match") ? getByMatch(12) : Promise.resolve([]),
    perlu.has("activity") ? getByActivity(12) : Promise.resolve([]),
    // Kartu profesi membaca dua hal dari sini: tahap Journey yang sedang
    // berjalan (untuk gambarnya) dan level XP, sama dengan kartu di Roadmap.
    state.has_career ? ambilRoadmapState().catch(() => null) : Promise.resolve(null),
    countDisimpan(),
    state.has_dna ? getSubIndustri(1).catch(() => []) : Promise.resolve([]),
    state.has_dna ? ambilDnaKamu().catch(() => []) : Promise.resolve([]),
  ]);

  return {
    state,
    demand,
    study,
    match,
    activity,
    // Tahap pertama yang belum selesai, sama dengan yang dibuka Journey.
    tahap: roadmap?.tahap.find((t) => t.status !== "SELESAI")?.kode ?? null,
    level: levelDariState(roadmap),
    disimpan,
    subIndustri,
    dna,
  };
}

function ExploreIsi() {
  // Kunjungan ulang langsung tampil dari ingatan, lalu diperbarui (lib/cacheLayar.ts).
  // Fungsi explore_* termasuk yang paling berat di database (rata-rata 170-350 ms).
  const [memuat, setMemuat] = useState(() => ingatan("explore") === undefined);
  const [data, setData] = useState<ExploreData | null>(() => ingatan<ExploreData>("explore") ?? null);

  useEffect(() => {
    let batal = false;
    ingat("explore", ambilExplore())
      .catch(() => null)
      .then((d) => {
        if (batal) return;
        setData(d);
        setMemuat(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  function cobaLagi() {
    setMemuat(true);
    void ingat("explore", ambilExplore())
      .catch(() => null)
      .then((d) => {
        setData(d);
        setMemuat(false);
      });
  }

  if (memuat) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-7 animate-spin text-violet-600" aria-hidden />
        <p className="text-[12px] font-semibold text-slate-500">Menyiapkan Explore…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-[15px] font-semibold text-slate-900">Explore belum bisa dimuat</p>
        <p className="max-w-sm text-[13px] text-slate-500">
          Profilmu belum terbaca. Coba muat ulang halaman; kalau masih sama, selesaikan dulu
          onboarding-nya.
        </p>
        <button
          type="button"
          onClick={cobaLagi}
          className="mt-1 rounded-full bg-violet-600 px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-violet-700"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  return <ExploreView data={data} />;
}

export default function ExplorePage() {
  return (
    <RequireAuth pesan="Menyiapkan Explore…">
      <ExploreIsi />
    </RequireAuth>
  );
}
