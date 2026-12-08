"use client";

/**
 * Tampilan Explore.
 *
 * Dipisah dari halamannya supaya bagian yang menggambar tidak ikut memikirkan
 * autentikasi dan pengambilan data — dan supaya harness verifikasi bisa
 * menyuapkan data apa adanya ke komponen yang sama dengan yang dipakai
 * produksi, bukan ke tiruannya.
 *
 * Empat tampilan ditentukan dua hal saja: sudah memilih profesi atau belum,
 * dan sudah mengisi Career DNA atau belum.
 *
 *   belum keduanya   Career Discovery + paling diminati + program studi
 *   profesi saja     kartu journey + ajakan Career DNA + dua baris yang sama
 *   DNA saja         profesi disimpan + DNA Kamu + sub-industri + match + aktivitas
 *   sudah keduanya   kartu journey + profesi disimpan + DNA Kamu + sub-industri
 *                    + dua dari tiga baris kartu
 *
 * "Paling Diminati tahun ini" tampil di semua keadaan sebagai daftar ringkas
 * (desain In Review), bukan lagi deretan kartu.
 *
 * Desember 2026: banner "Quest Minggu ini" dilepas dari sini. Explore adalah
 * layar untuk mencari profesi; quest yang perlu dikerjakan sudah menjadi isi
 * utama Beranda dan punya tabnya sendiri, jadi banner itu jalan ketiga ke
 * tempat yang sama.
 */

import { useMemo } from "react";
import type {
  CareerCard as CardData,
  ExploreState,
  ScoredCard,
  SubIndustriRekomendasi,
} from "@/lib/explore";
import type { LevelXp } from "@/lib/roadmapJourney";
import { AppBottomNav, AppTopNav } from "@/components/explore/AppNav";
import CardRow from "@/components/explore/CardRow";
import CareerCard from "@/components/explore/CareerCard";
import GreetingHeader from "@/components/explore/GreetingHeader";
import JourneyCard from "@/components/explore/JourneyCard";
import PromoBanner from "@/components/explore/PromoBanner";
import {
  DemandList,
  DnaKamuCard,
  ProfesiDisimpanBar,
  SubIndustriCard,
  type DnaKelompok,
} from "@/components/explore/BlokReview";
import { ROUTES } from "@/lib/routes";
import { InsightIndustriCard } from "@/components/insight/InsightView";

export type BarisKode = "demand" | "study" | "match" | "activity";
/** Baris yang digambar sebagai deretan kartu. "demand" tampil sebagai daftar ringkas. */
type BarisKartu = Exclude<BarisKode, "demand">;

export type ExploreData = {
  state: ExploreState;
  demand: CardData[];
  study: ScoredCard[];
  match: ScoredCard[];
  activity: ScoredCard[];
  /** Kode tahap Journey yang sedang berjalan, untuk gambar kartu profesi. */
  tahap: string | null;
  /** Level XP dari roadmap_state(), sumber yang sama dengan kartu Roadmap. */
  level: LevelXp | null;
  /** Jumlah profesi simpanan (0048). */
  disimpan: number;
  subIndustri: SubIndustriRekomendasi[];
  /** Pilihan Career DNA per kategori, untuk kartu DNA Kamu. */
  dna: DnaKelompok[];
};

/**
 * Baris mana yang perlu diambil untuk sebuah keadaan.
 *
 * Dipakai halaman sebelum menembak jaringan, supaya pengguna yang belum
 * mengisi DNA tidak membayar dua query pencocokan yang sudah pasti kosong.
 */
export function barisDibutuhkan(state: ExploreState): Set<BarisKode> {
  // "demand" selalu diambil: daftar ringkas Paling Diminati tampil di semua keadaan.
  if (!state.has_dna) return new Set<BarisKode>(["demand", "study"]);
  if (!state.has_career) return new Set<BarisKode>(["demand", "match", "activity"]);
  return new Set<BarisKode>(["demand", "study", "match", "activity"]);
}

/**
 * Dua dari tiga baris kartu — permintaan tim desain untuk keadaan terakhir.
 * "demand" tidak ikut diundi karena sudah tampil sebagai daftar ringkas.
 *
 * Seed-nya tanggal ditambah profesi yang dituju, bukan Math.random(): kalau
 * acaknya benar-benar acak, isinya berganti tiap kali komponen ini dirender
 * ulang dan pengguna melihat baris berganti sendiri saat menggulir.
 */
export function pilihDuaBaris(seed: number, hariEpoch?: number): BarisKartu[] {
  const semua: BarisKartu[] = ["study", "match", "activity"];
  const hari = hariEpoch ?? Math.floor(Date.now() / 86_400_000);
  const a = (hari + seed) % semua.length;
  const b = (a + 1 + ((hari + seed) % (semua.length - 1))) % semua.length;
  return [semua[a], semua[b]];
}

export default function ExploreView({
  data,
  hariEpoch,
}: {
  data: ExploreData;
  /** Hanya diisi oleh harness verifikasi supaya pilihan barisnya bisa ditebak. */
  hariEpoch?: number;
}) {
  const { state, demand, study, match, activity, tahap, level, disimpan, subIndustri, dna } = data;

  const barisTerpilih = useMemo<BarisKartu[]>(() => {
    if (state.has_dna && state.has_career) {
      return pilihDuaBaris(state.career_id ?? 0, hariEpoch);
    }
    if (state.has_dna) return ["match", "activity"];
    return ["study"];
  }, [state, hariEpoch]);

  const baris: Record<BarisKartu, React.ReactNode> = {
    study: (
      <CardRow
        key="study"
        title="Relevan dengan Program Studi"
        subtitle={
          state.study_label
            ? `Berdasarkan program studi “${state.study_label}” yang Kamu ambil`
            : "Lengkapi program studi di profil untuk melihat baris ini"
        }
        href="/explore/daftar/program-studi"
        isEmpty={study.length === 0}
        emptyLabel="Program studimu belum terisi di profil, jadi belum ada profesi yang bisa dicocokkan."
      >
        {study.map((c) => (
          <CareerCard key={c.career_id} card={c} />
        ))}
      </CardRow>
    ),
    match: (
      <CardRow
        key="match"
        title="Persentase Match Profesi"
        subtitle="Berdasarkan nilai tingkat kecocokan profil dengan profesi"
        href="/explore/daftar/match"
        isEmpty={match.length === 0}
        emptyLabel="Career DNA-mu belum terisi, jadi skor kecocokan belum bisa dihitung."
      >
        {match.map((c) => (
          <CareerCard key={c.career_id} card={c} showDescription={false} showScore />
        ))}
      </CardRow>
    ),
    activity: (
      <CardRow
        key="activity"
        title="Dari Aktivitas Pilihan"
        subtitle={
          state.top_activity
            ? `Berdasarkan aktivitas “${state.top_activity}” pilihan Kamu`
            : "Berdasarkan aktivitas yang kamu pilih di Career DNA"
        }
        href="/explore/daftar/aktivitas"
        isEmpty={activity.length === 0}
        emptyLabel="Belum ada aktivitas yang kamu pilih di Career DNA."
      >
        {activity.map((c) => (
          <CareerCard key={c.career_id} card={c} showDescription={false} showAttributes showScore />
        ))}
      </CardRow>
    ),
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row lg:items-start lg:gap-8 lg:px-8 lg:py-8">
        {/* Blok atas: pita abu-abu selebar layar di ponsel, kolom kiri yang
            menempel saat digulir di desktop. */}
        <div className="bg-[#E7EAF2] px-4 py-5 sm:px-6 lg:sticky lg:top-24 lg:w-[380px] lg:shrink-0 lg:rounded-2xl lg:px-5">
          <div className="flex flex-col gap-4">
            <GreetingHeader name={state.full_name} avatarUrl={state.avatar_url} />
            {state.has_career && state.career_name ? (
              <JourneyCard careerName={state.career_name} tahap={tahap} level={level} />
            ) : (
              // Career Discovery hanya mengajak yang benar-benar belum mulai.
              // Yang pengisiannya tertunda di tengah jalan tidak perlu diajak
              // dari awal — untuknya ada banner Career DNA di bawah.
              !state.has_dna &&
              !state.dna_started && (
                <PromoBanner variant="discovery" href={ROUTES.careerDna} sorot />
              )
            )}
            {!state.has_dna && (state.has_career || state.dna_started) && (
              <PromoBanner
                variant="dna"
                href={ROUTES.careerDna}
                overrides={
                  state.dna_started
                    ? {
                        eyebrow: `Career DNA (${state.dna_step}/6)`,
                        cta: "Lanjutkan progress-mu",
                      }
                    : undefined
                }
              />
            )}

            {disimpan > 0 && <ProfesiDisimpanBar jumlah={disimpan} />}
            {state.has_dna && <DnaKamuCard kelompok={dna} />}
          </div>
        </div>

        <main className="min-w-0 flex-1">
          {state.has_dna && <SubIndustriCard data={subIndustri} />}
          <DemandList data={demand} />
          {barisTerpilih.map((k) => baris[k])}
          {/* Dua kartu penutup dari desain In Review, di semua ukuran layar. */}
          <div className="grid gap-4 px-4 pb-8 pt-2 sm:px-6 lg:grid-cols-2">
            <PromoBanner variant="artikel" href={`${ROUTES.careerInsights}/karier-10-tahun`} />
            <InsightIndustriCard />
          </div>
        </main>
      </div>

      <AppBottomNav />
    </div>
  );
}
