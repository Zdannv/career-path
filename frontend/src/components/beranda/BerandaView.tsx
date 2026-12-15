"use client";

/**
 * Layar Home (dulu "Beranda"; alamatnya tetap /beranda): "apa langkah saya
 * berikutnya".
 *
 * Lahir dari usability test November 2026. Temuan yang paling sering diulang:
 * aplikasinya terasa sekali pakai. Setelah rekomendasi profesi keluar, orang
 * yang kembali mendarat di Explore -- layar untuk mencari profesi, pekerjaan
 * yang sudah ia selesaikan -- dan tidak ada yang memberi tahu apa berikutnya.
 *
 * Isinya dipilih supaya ada yang BERUBAH tiap kali layar ini dibuka lagi:
 *
 *   Langkah berikutnya   satu quest, bukan daftar. Berganti begitu selesai.
 *   Hari ini             streak harian, tujuh hari pekan ini, target pekan
 *                        (0052, 0058, 0062), dan Kilat hari ini.
 *   Check-in             muncul dua kali setahun saat semester berganti (0055).
 *   Tenggat terdekat     peluang dan tenggat yang makin dekat (0053).
 *   Portofolio           menebal tiap satu quest selesai (0054). Disembunyikan
 *                        sampai versi Premium (FITUR.PORTOFOLIO); angkanya tetap
 *                        dimuat untuk tahu apakah semua quest sudah selesai.
 *   Ringkasan email      ajakan menyalakan pengingat tiap Senin (0056).
 *
 * Blok pelengkap: kalau migrasinya belum dijalankan atau panggilannya gagal,
 * bloknya tidak tampil dan sisanya tetap bekerja.
 *
 * Keadaan pengguna mengikuti explore_state(), sumber yang sama dengan Explore.
 * Yang belum memilih profesi tetap mendapat pintu Career Discovery di sini,
 * jadi menjadikan Home layar pertama tidak menyembunyikan langkah awalnya.
 *
 * Desember 2026, tata letak baru:
 *   - Kepala berpita ungu muda: tanggal, sapaan menurut jam, dan kartu profesi
 *     tujuan dengan batang XP (sebelumnya satu chip kecil).
 *   - Streak dan Kilat jadi satu bagian "Hari ini". Dulu ada dua kartu oranye
 *     dan kuning yang sama-sama bicara soal "beruntun" dengan hitungan berbeda
 *     (pekan vs hari). Sekarang angka besarnya streak harian, titik tujuh hari
 *     menyala untuk hari aktif apa pun (quest, kilat, praktikum; lihat
 *     hariAktifPekan), dan hitungan pekan turun jadi "Target pekan ini".
 *   - Kilat yang lulus langsung menaikkan streak di layar tanpa memuat ulang.
 *   - Satu bahasa kartu: putih bergaris tipis, sudut 20 px, ubin ikon nada
 *     ungu; warna lain hanya untuk makna (oranye streak, kuning kilat, hijau
 *     tuntas, merah/kuning untuk tenggat yang lewat/dekat).
 */

import { useCallback, useEffect, useState } from "react";
import { ingat, ingatan } from "@/lib/cacheLayar";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronRight,
  FileText,
  Flame,
  Hourglass,
  Loader2,
  Mail,
  PartyPopper,
  Play,
  RefreshCw,
  RotateCw,
  Sparkles,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import { AppBottomNav, AppTopNav } from "@/components/explore/AppNav";
import PromoBanner from "@/components/explore/PromoBanner";
import KilatPopup from "@/components/beranda/KilatPopup";
import IkonGrup, { IkonPolos } from "@/components/quest/IkonGrup";
import {
  ambilPekan,
  hariAktifPekan,
  hariIsoWib,
  hariKePekan,
  sapaanWaktu,
  streakSetelahKilat,
  type Pekan,
} from "@/lib/beranda";
import { ambilCheckin, type CheckinState } from "@/lib/checkin";
import { ambilEmailMingguan, aturEmailMingguan, type EmailMingguan } from "@/lib/emailMingguan";
import { getExploreState, getWeeklyQuests, type ExploreState, type WeeklyQuest } from "@/lib/explore";
import {
  ambilPeluang,
  KELAS_DESAKAN,
  LABEL_JENIS,
  tenggatTerdekat,
  waktuPeluang,
  type Peluang,
} from "@/lib/peluang";
import { ambilPortofolioRingkas, type Portofolio } from "@/lib/portofolio";
import { AVATAR_BAWAAN, inisial } from "@/lib/profil";
import {
  ambilStreak,
  pesanGalat,
  rentangMenit,
  type JenisGrup,
  type Streak,
  type ToneGrup,
} from "@/lib/quest";
import { ambilKilatHarian, type KilatHarian } from "@/lib/questPraktik";
import { FITUR } from "@/lib/fitur";
import {
  ambilRoadmapState,
  ambilRoadmapWaktu,
  levelDariState,
  type LevelXp,
  type RoadmapWaktu,
} from "@/lib/roadmapJourney";
import { ROUTES, daftarBarisPath, questGrupPath } from "@/lib/routes";
import { hariIniPanjang, tanggalLencana } from "@/lib/tanggal";

type Data = {
  state: ExploreState;
  quests: WeeklyQuest[];
  /** Level XP dari roadmap_state(), sumber yang sama dengan Roadmap dan Explore. */
  level: LevelXp | null;
  /** Rencana waktu (0062). NULL: belum terpasang, target pekan kembali ke 1. */
  waktu: RoadmapWaktu | null;
  pekan: Pekan | null;
  /** NULL: fiturnya belum terpasang atau gagal dimuat, bloknya disembunyikan. */
  peluang: Peluang[] | null;
  checkin: CheckinState | null;
  portofolio: Portofolio | null;
  email: EmailMingguan | null;
  /** Saran kartu kilat (0058). NULL: profesi ini belum punya satu bekal pun. */
  kilat: KilatHarian | null;
  streak: Streak | null;
};

/**
 * Sama dengan quest_group_kinds (label_id, icon, tone); quest_minggu_ini
 * hanya mengirim kodenya.
 */
const GRUP: Record<JenisGrup, { label: string; ikon: string; tone: ToneGrup }> = {
  EKSPLORASI: { label: "Eksplorasi Karier", ikon: "Compass", tone: "violet" },
  SOFT_SKILL: { label: "Soft Skill", ikon: "UsersRound", tone: "hijau" },
  HARD_SKILL: { label: "Hard Skill", ikon: "NotebookPen", tone: "lime" },
  TOOL: { label: "Tools", ikon: "ChartNoAxesColumn", tone: "biru" },
  PENGALAMAN: { label: "Asah Pengalaman", ikon: "ChevronsRight", tone: "ungu" },
  BERKARIER: { label: "Siap Berkarier", ikon: "Route", tone: "pink" },
};

const GRUP_LAIN = { label: "Quest", ikon: "Sparkles", tone: "violet" as ToneGrup };

// Bayangan dan garis yang dipakai bersama, supaya kartunya satu keluarga.
const KARTU = "rounded-[20px] border border-slate-200/80 bg-white";
const BAYANG_UNGU = "shadow-[0_4px_20px_-6px_rgba(76,29,149,0.12)]";

// ── potongan tampilan ───────────────────────────────────────────────────────

function JudulBagian({
  judul,
  ket,
  href,
  tautan,
}: {
  judul: string;
  ket?: string;
  href?: string;
  tautan?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[17px] font-bold tracking-tight text-slate-900">{judul}</h2>
        {ket && <p className="mt-0.5 text-[12.5px] text-slate-500">{ket}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-0.5 pb-0.5 text-[13px] font-semibold text-violet-600 transition-colors hover:text-violet-700"
        >
          {tautan ?? "Lihat semua"}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Profesi tujuan dan batang XP menuju level berikutnya; menaut ke Roadmap. */
function KartuTujuan({ nama, level }: { nama: string; level: LevelXp | null }) {
  const sisa = level?.nextXp == null ? null : Math.max(level.nextXp - level.totalXp, 0);
  return (
    <Link
      href={ROUTES.roadmap}
      className={`group flex items-center gap-3.5 rounded-2xl bg-white p-4 ring-1 ring-violet-100 transition hover:ring-violet-300 ${BAYANG_UNGU}`}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#7033FF] text-white">
        <Target className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-slate-500">Profesi tujuanmu</span>
          {level && (
            <span className="shrink-0 rounded-full bg-violet-50 px-2 py-0.5 text-[11.5px] font-semibold text-violet-700">
              Level {level.nama ?? "1"}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-[15.5px] font-bold text-slate-900">{nama}</span>
        {level && (
          <>
            <span
              role="progressbar"
              aria-label="XP menuju level berikutnya"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(level.persen)}
              className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-slate-100"
            >
              <span
                className="block h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.max(level.persen, 3)}%` }}
              />
            </span>
            <span className="mt-1.5 block text-[12px] text-slate-500">
              <span className="font-semibold text-slate-700">{level.totalXp} XP</span>
              {sisa != null ? ` · ${sisa} XP lagi ke level berikutnya` : " · level tertinggi"}
            </span>
          </>
        )}
      </span>
      <ChevronRight
        className="size-5 shrink-0 text-slate-300 transition-colors group-hover:text-violet-500"
        aria-hidden
      />
    </Link>
  );
}

/** Kartu utama: satu quest yang bisa dikerjakan sekarang. */
function KartuLangkah({ q }: { q: WeeklyQuest }) {
  const durasi = rentangMenit(q.min_menit, q.max_menit);
  const g = GRUP[q.jenis] ?? GRUP_LAIN;
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#7C3BFF] via-[#7033FF] to-[#4B21B5] p-5 text-white shadow-[0_14px_30px_-14px_rgba(112,51,255,0.75)]">
      {/* Lingkaran samar sebagai tekstur; tidak membawa makna. */}
      <span className="pointer-events-none absolute -right-12 -top-14 size-44 rounded-full bg-white/10" aria-hidden />
      <span className="pointer-events-none absolute -bottom-16 right-16 size-32 rounded-full bg-white/[0.06]" aria-hidden />

      <div className="relative">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15">
            <IkonPolos ikon={g.ikon} className="size-[18px]" />
          </span>
          <span className="min-w-0 truncate text-[12.5px] font-semibold text-violet-100">{g.label}</span>
          {q.status === "DIAMBIL" && (
            <span className="ml-auto shrink-0 rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-[#2B1170]">
              Sedang dikerjakan
            </span>
          )}
        </div>

        <h3 className="mt-3.5 text-[18px] font-bold leading-snug tracking-tight">{q.teks}</h3>

        <div className="mt-3.5 flex flex-wrap gap-2 text-[12px] font-medium">
          {durasi && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1">
              <Timer className="size-3.5" aria-hidden />
              {durasi}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1">
            <Sparkles className="size-3.5" aria-hidden />+{q.xp} XP
          </span>
        </div>

        <Link
          href={questGrupPath(q.slug, q.kode)}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-[14px] font-semibold text-violet-700 transition-colors hover:bg-violet-50 sm:inline-flex sm:w-auto sm:px-6"
        >
          {q.status === "DIAMBIL" ? "Lanjutkan quest" : "Kerjakan sekarang"}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/** Quest lain yang juga terbuka, sebagai baris ringkas di bawah kartu utama. */
function QuestLain({ quests }: { quests: WeeklyQuest[] }) {
  if (quests.length === 0) return null;
  return (
    <div className="mt-5">
      <p className="px-1 text-[12.5px] font-semibold text-slate-500">Juga terbuka untukmu</p>
      <ul className={`mt-2 divide-y divide-slate-100 overflow-hidden ${KARTU}`}>
        {quests.map((q) => {
          const g = GRUP[q.jenis] ?? GRUP_LAIN;
          const durasi = rentangMenit(q.min_menit, q.max_menit);
          return (
            <li key={q.quest_key}>
              <Link
                href={questGrupPath(q.slug, q.kode)}
                className="flex items-center gap-3 px-3.5 py-3.5 transition-colors hover:bg-slate-50"
              >
                <IkonGrup ikon={g.ikon} tone={g.tone} kecil />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-violet-600">{g.label}</span>
                  <span className="mt-0.5 line-clamp-2 block text-[13.5px] leading-snug text-slate-900">
                    {q.teks}
                  </span>
                  <span className="mt-1 block text-[12px] text-slate-500">
                    {[durasi, `+${q.xp} XP`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Semua quest profesi ini sudah tuntas. */
function KartuTuntas({ karier }: { karier: string | null }) {
  return (
    <section className="flex items-start gap-3.5 rounded-[20px] bg-gradient-to-br from-emerald-50 to-white p-5 ring-1 ring-emerald-100">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white">
        <PartyPopper className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <h3 className="text-[16px] font-bold text-emerald-900">Semua quest sudah selesai</h3>
        <p className="mt-1 text-[13.5px] leading-relaxed text-emerald-800/80">
          Kamu sudah menuntaskan seluruh quest{karier ? ` untuk ${karier}` : ""}.
          {FITUR.PORTOFOLIO && " Portofoliomu siap dicetak atau disalin ke CV."}
        </p>
        <Link
          href={FITUR.PORTOFOLIO ? ROUTES.portofolio : ROUTES.progress}
          className="mt-3.5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          {FITUR.PORTOFOLIO ? "Buka portofolio" : "Lihat progresmu"}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/**
 * Ada profesi tetapi tidak ada quest yang bisa dikerjakan sekarang (menunggu
 * syarat), atau daftar quest gagal dimuat.
 */
function KartuMenunggu() {
  return (
    <section className={`flex items-start gap-3.5 p-5 ${KARTU}`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500">
        <Hourglass className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <h3 className="text-[16px] font-bold text-slate-900">Belum ada quest yang bisa dikerjakan</h3>
        <p className="mt-1 text-[13.5px] leading-relaxed text-slate-500">
          Quest berikutnya menunggu syaratnya terpenuhi. Lihat apa syaratnya di layar Quest.
        </p>
        <Link
          href={ROUTES.quest}
          className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
        >
          Buka Quest
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/**
 * Quest per pekan menurut rencana waktu. Dibulatkan ke atas supaya yang
 * mengikutinya tidak tertinggal; 1 kalau rencananya belum ada atau pengguna
 * sudah lulus (tidak ada tenggat).
 */
function targetPekan(w: RoadmapWaktu | null): number {
  if (!w || !w.sedang_studi || !w.laju_perlu) return 1;
  return Math.max(1, Math.ceil(w.laju_perlu));
}

/** Kalimat di bawah batang target pekan. */
function pesanPekan(p: Pekan, target: number): string {
  const n = p.n_selesai;
  if (target > 1) {
    if (n >= target) return `Target ${target} quest tercapai.`;
    if (n > 0) return `${target - n} quest lagi supaya sesuai rencana lulusmu.`;
    return "Dihitung dari rencana lulusmu.";
  }
  if (p.minggu_ini) return "Pekan ini sudah aman.";
  return p.minggu_beruntun > 0
    ? "Selesaikan 1 quest sebelum Minggu supaya rangkaian pekan tidak putus."
    : "Cukup 1 quest tiap pekan untuk memulai rangkaian.";
}

function pesanStreak(s: Streak): string {
  // Sejak 0058 satu hari terhitung dari quest, kartu kilat, atau kiriman praktikum.
  if (s.hari_ini) return "Hari ini sudah terhitung. Sampai besok!";
  return s.hari > 0
    ? "Selesaikan 1 quest atau Kilat hari ini supaya apinya tidak padam."
    : "Selesaikan 1 quest atau Kilat hari ini untuk menyalakan apimu.";
}

/** Batang "Target pekan ini" di kaki kartu streak (quest_pekan, 0052). */
function TargetPekan({ p, target }: { p: Pekan; target: number }) {
  const n = p.n_selesai;
  const tercapai = n >= target;
  const persen = Math.min(100, (n / target) * 100);
  return (
    <div className="border-t border-orange-100 bg-white px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-slate-900">Target pekan ini</p>
        <p className="flex items-center gap-1 text-[12.5px] tabular-nums text-slate-600">
          {tercapai && <Check className="size-3.5 text-emerald-600" aria-hidden />}
          <span className="font-bold text-slate-900">{n}</span>
          {tercapai ? " quest" : `/${target} quest`}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Quest selesai pekan ini"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(n, target)}
        className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={`h-full rounded-full ${tercapai ? "bg-emerald-500" : "bg-[#7033FF]"}`}
          style={{ width: `${n > 0 ? Math.max(persen, 6) : 0}%` }}
        />
      </div>
      <p className="mt-2 text-[12px] leading-snug text-slate-500">
        {pesanPekan(p, target)}
        {p.minggu_beruntun > 0 && (
          <>
            {" "}
            <span className="whitespace-nowrap font-semibold text-slate-700">
              {p.minggu_beruntun} pekan beruntun.
            </span>
          </>
        )}
        {target > 1 && (
          <>
            {" "}
            <Link href={ROUTES.roadmap} className="font-semibold text-violet-700 hover:text-violet-800">
              Lihat rencana
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

/**
 * Streak harian, tujuh hari pekan ini, dan target pekan. Quest di sini butuh
 * 10-20 menit, jadi targetnya mingguan; yang menjaga irama harian adalah
 * Kilat (satu menit), dan keduanya menyalakan api yang sama.
 */
function KartuStreak({
  streak,
  pekan,
  target,
}: {
  streak: Streak | null;
  pekan: Pekan | null;
  target: number;
}) {
  const hariIni = pekan ? hariKePekan(pekan.senin) : hariIsoWib();
  const aktif = hariAktifPekan(pekan?.hari_aktif ?? [], hariIni, streak);
  const menyala = (streak?.hari ?? 0) > 0;

  return (
    <section
      aria-label="Streak harian"
      className="overflow-hidden rounded-[20px] border border-orange-100 bg-gradient-to-b from-[#FFF3E6] to-white"
    >
      {streak && (
        <div className="flex items-center gap-3.5 px-4 pt-4">
          <span
            className={`grid size-14 shrink-0 place-items-center rounded-2xl ${
              menyala
                ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_8px_18px_-8px_rgba(249,115,22,0.9)]"
                : "bg-slate-100 text-slate-300"
            }`}
          >
            <Flame className="size-7" fill="currentColor" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-baseline gap-1.5">
                <span className="text-[30px] font-extrabold leading-none tracking-tight tabular-nums text-slate-900">
                  {streak.hari}
                </span>
                <span className="text-[14px] font-semibold text-slate-700">hari beruntun</span>
              </p>
              {streak.hari_ini && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <Check className="size-3" aria-hidden />
                  Aman
                </span>
              )}
            </div>
            <p className="mt-1 text-[12.5px] leading-snug text-slate-600">{pesanStreak(streak)}</p>
          </div>
        </div>
      )}

      <ol className="grid grid-cols-7 gap-1 px-3 pb-4 pt-4" aria-label="Hari aktif pekan ini">
        {HARI.map((nama, i) => {
          const ke = i + 1;
          const on = aktif.includes(ke);
          const kini = ke === hariIni;
          const nanti = ke > hariIni;
          return (
            <li key={nama} className="flex flex-col items-center gap-1.5">
              <span
                aria-hidden
                className={`text-[11px] ${kini ? "font-bold text-orange-600" : "font-medium text-slate-400"}`}
              >
                {nama}
              </span>
              <span
                className={`grid size-8 place-items-center rounded-full ${
                  on
                    ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_4px_10px_-4px_rgba(249,115,22,0.8)]"
                    : kini
                      ? "border-2 border-dashed border-orange-300 bg-white"
                      : nanti
                        ? "bg-slate-100/80"
                        : "bg-white ring-1 ring-slate-200"
                }`}
              >
                {on && <Flame className="size-4" fill="currentColor" aria-hidden />}
                <span className="sr-only">
                  {nama}: {on ? "aktif" : kini ? "hari ini, belum aktif" : nanti ? "belum tiba" : "tidak aktif"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      {pekan && <TargetPekan p={pekan} target={target} />}
    </section>
  );
}

/**
 * Kilat hari ini: kegiatan satu menit yang masuk akal dilakukan tiap hari.
 * Kuisnya dimainkan di pop-up di sini, bukan di layar grup quest. Yang lulus
 * memanggil `onLulus` supaya streak di atasnya ikut naik saat itu juga.
 */
function KartuKilatHarian({ k, onLulus }: { k: KilatHarian; onLulus: () => void }) {
  const [buka, setBuka] = useState(false);
  const sudah = k.sudah_hari_ini;
  return (
    <section
      aria-label="Kilat hari ini"
      className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#3A1696] to-[#24105F] p-4 text-white shadow-[0_14px_30px_-16px_rgba(43,17,112,0.9)]"
    >
      <Zap
        className="pointer-events-none absolute -right-5 -top-3 size-28 rotate-12 text-white/[0.07]"
        fill="currentColor"
        aria-hidden
      />

      <div className="relative flex items-start gap-3.5">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-2xl ${
            sudah ? "bg-emerald-400 text-emerald-950" : "bg-amber-300 text-[#2B1170]"
          }`}
        >
          {sudah ? (
            <Check className="size-6" strokeWidth={3} aria-hidden />
          ) : (
            <Zap className="size-6" fill="currentColor" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-amber-200">
            Kilat hari ini
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/80">
              <Timer className="size-3" aria-hidden />1 menit
            </span>
          </p>
          <h3 className="mt-1 text-[16px] font-bold leading-snug">
            {sudah ? "Tuntas, hari ini sudah terhitung" : `Cocokkan ${k.n_istilah} istilah kunci`}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-violet-200">
            Dari quest {k.judul}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setBuka(true)}
        className={`relative mt-4 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[13.5px] font-bold transition-colors ${
          sudah ? "bg-white/10 text-white hover:bg-white/15" : "bg-amber-300 text-[#2B1170] hover:bg-amber-200"
        }`}
      >
        {sudah ? (
          <>
            <RotateCw className="size-4" aria-hidden />
            Main lagi untuk mengingat
          </>
        ) : (
          <>
            <Play className="size-4" fill="currentColor" aria-hidden />
            Mulai Kilat
          </>
        )}
      </button>

      <KilatPopup
        k={k}
        buka={buka}
        onTutup={() => setBuka(false)}
        onSelesai={(h) => {
          if (h.lulus) onLulus();
        }}
      />
    </section>
  );
}

function KartuCheckin({ c }: { c: CheckinState }) {
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-[#EEEAFE] p-4 sm:flex sm:items-center sm:gap-5 sm:p-5">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm">
          <RefreshCw className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-bold text-violet-600">Check-in {c.periode_label}</p>
          <h2 className="mt-0.5 text-[16px] font-bold leading-snug tracking-tight text-slate-900">
            Sudah ganti {c.pakai_kelas ? "kelas atau semester" : "semester"}?
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
            Perbarui posisi studimu supaya quest dan perkiraan waktunya tetap pas
            {c.career_name ? `, lalu cek lagi apakah ${c.career_name} masih tujuanmu.` : "."} Sekitar 2
            menit.
          </p>
        </div>
      </div>
      <Link
        href={ROUTES.checkIn}
        className="mt-3.5 inline-flex shrink-0 items-center gap-2 rounded-full bg-violet-600 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-violet-700 sm:mt-0"
      >
        Mulai check-in
        <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </section>
  );
}

/** Tanggal acuan (buka untuk yang akan dibuka, tutup untuk sisanya) sebagai lencana. */
function LencanaTanggal({ p, desakan }: { p: Peluang; desakan: string }) {
  // Jadwal perkiraan tidak diberi angka tanggal: kesannya pasti padahal belum.
  const t = p.status_tanggal === "PASTI" ? tanggalLencana(p.tanggal_acuan) : null;
  const warna =
    desakan === "lewat"
      ? "bg-rose-50 text-rose-600"
      : desakan === "dekat"
        ? "bg-amber-50 text-amber-700"
        : "bg-violet-50 text-violet-600";
  if (!t) {
    return (
      <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${warna}`}>
        <CalendarClock className="size-5" aria-hidden />
      </span>
    );
  }
  return (
    <span
      className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${warna}`}
      aria-hidden
    >
      <span className="text-[10.5px] font-bold uppercase tracking-wide">{t.bulan}</span>
      <span className="mt-1 text-[17px] font-bold text-slate-900">{t.tanggal}</span>
    </span>
  );
}

function BarisTenggat({ p }: { p: Peluang }) {
  const w = waktuPeluang(p);
  return (
    <li>
      <Link
        href={ROUTES.peluang}
        className="flex items-center gap-3 px-3.5 py-3.5 transition-colors hover:bg-slate-50"
      >
        <LencanaTanggal p={p} desakan={w.desakan} />
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] font-semibold text-violet-600">
            {LABEL_JENIS[p.kind] ?? "Peluang"}
            {p.sumber === "KURASI" && !p.disimpan && (
              <span className="font-normal text-slate-400"> · cocok untukmu</span>
            )}
          </span>
          <span className="mt-0.5 line-clamp-2 block text-[14px] font-semibold leading-snug text-slate-900">
            {p.judul}
          </span>
          <span className={`mt-0.5 block text-[12.5px] ${KELAS_DESAKAN[w.desakan]}`}>{w.teks}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden />
      </Link>
    </li>
  );
}

function KartuPortofolio({ p }: { p: Portofolio }) {
  return (
    <Link
      href={ROUTES.portofolio}
      className={`flex items-center gap-3.5 p-4 transition-colors hover:bg-slate-50 ${KARTU}`}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-600">
        <FileText className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-slate-900">Portofolio kesiapan karier</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">
          {p.n_quest_selesai === 0
            ? "Masih kosong. Jawaban quest pertamamu akan jadi halaman pertamanya."
            : `${p.n_jawaban} jawaban tertulis dari ${p.n_quest_selesai} quest selesai. Bisa dicetak atau disalin ke CV.`}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden />
    </Link>
  );
}

/**
 * Ajakan menyalakan ringkasan mingguan. Bawaannya mati (0056), jadi kartu ini
 * satu-satunya cara email itu mulai terkirim selain tab Notifikasi di Profil.
 * Setelah menyala kartunya hanya mengonfirmasi, lalu tidak muncul lagi.
 */
function KartuEmail({ awal }: { awal: EmailMingguan }) {
  const [aktif, setAktif] = useState(awal.aktif);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function nyalakan() {
    setSibuk(true);
    setGalat(null);
    try {
      setAktif(await aturEmailMingguan(true));
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <section className={`p-4 ${KARTU}`}>
      <div className="flex items-start gap-3.5">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
            aktif ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-600"
          }`}
        >
          {aktif ? <Check className="size-5" aria-hidden /> : <Mail className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-slate-900">
            {aktif ? "Ringkasan mingguan aktif" : "Diingatkan tiap Senin?"}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500">
            {aktif ? (
              <>
                Satu email tiap Senin ke <span className="break-all text-slate-700">{awal.email}</span>.
                Bisa dimatikan di Profil, tab Notifikasi.
              </>
            ) : (
              <>
                Satu email tiap Senin berisi langkah berikutnya dan tenggat terdekat, ke{" "}
                <span className="break-all text-slate-700">{awal.email}</span>. Bisa dimatikan kapan
                saja.
              </>
            )}
          </p>
          {!aktif && (
            <button
              type="button"
              onClick={nyalakan}
              disabled={sibuk}
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-violet-700 transition-colors hover:bg-violet-50 disabled:opacity-60"
            >
              {sibuk && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
              Nyalakan ringkasan mingguan
            </button>
          )}
          {galat && <p className="mt-2 text-[12.5px] text-rose-600">{galat}</p>}
        </div>
      </div>
    </section>
  );
}

/** Kerangka abu-abu selama data pertama dimuat, berbentuk sama dengan isinya. */
function Kerangka() {
  const blok = "animate-pulse bg-slate-100";
  return (
    <div
      className="space-y-8 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8 lg:space-y-0"
      aria-busy
    >
      <div className="space-y-3">
        <div className={`h-5 w-40 rounded-full ${blok}`} />
        <div className={`h-56 rounded-[20px] ${blok}`} />
        <div className={`h-40 rounded-[20px] ${blok}`} />
      </div>
      <div className="space-y-3">
        <div className={`h-5 w-24 rounded-full ${blok}`} />
        <div className={`h-60 rounded-[20px] ${blok}`} />
        <div className={`h-36 rounded-[20px] ${blok}`} />
      </div>
    </div>
  );
}

// ── layar ───────────────────────────────────────────────────────────────────

export default function BerandaView() {
  // Kunjungan ulang di tab yang sama langsung tampil dari ingatan; datanya
  // tetap dimuat ulang di belakang (lib/cacheLayar.ts).
  const [data, setData] = useState<Data | null>(() => ingatan<Data>("beranda") ?? null);
  const [muat, setMuat] = useState(() => ingatan<Data>("beranda") === undefined);
  // Layar ini hanya dirender di peramban (RequireAuth menahannya sampai sesi
  // terbaca), jadi jam setempat aman dibaca saat pertama dirender.
  const [sapaan] = useState(() => sapaanWaktu(new Date().getHours()));
  const [tanggal] = useState(() => hariIniPanjang());

  const ambil = useCallback(async (): Promise<Data | null> => {
    // Semua dikirim sekaligus. Dulu explore_state() ditunggu dulu (rata-rata
    // 170 ms di database, ditambah satu putaran jaringan) hanya untuk tahu
    // apakah sudah ada profesi; padahal semua fungsi di bawah hanya membaca
    // (stable) dan aman dipanggil tanpa profesi. Hasilnya dibuang kalau
    // ternyata belum ada profesi.
    const tanpaGagal = <T,>(p: Promise<T>) => p.catch(() => null);
    const [state, quests, roadmap, waktu, pekan, peluang, checkin, portofolio, email, kilat, streak] =
      await Promise.all([
        getExploreState(),
        getWeeklyQuests(3),
        tanpaGagal(ambilRoadmapState()),
        tanpaGagal(ambilRoadmapWaktu()),
        ambilPekan(),
        tanpaGagal(ambilPeluang()),
        tanpaGagal(ambilCheckin()),
        ambilPortofolioRingkas(),
        ambilEmailMingguan(),
        tanpaGagal(ambilKilatHarian()),
        tanpaGagal(ambilStreak()),
      ]);
    if (!state) return null;
    const ada = state.has_career;

    return {
      state,
      quests: ada ? quests : [],
      level: levelDariState(ada ? roadmap : null),
      waktu: ada ? waktu : null,
      pekan,
      peluang,
      checkin,
      portofolio: ada ? portofolio : null,
      email,
      kilat: ada ? kilat : null,
      streak: ada ? streak : null,
    };
  }, []);

  useEffect(() => {
    let batal = false;
    ingat("beranda", ambil())
      .then((d) => {
        if (!batal) setData(d);
      })
      .catch(() => {
        if (!batal) setData(null);
      })
      .finally(() => {
        if (!batal) setMuat(false);
      });
    return () => {
      batal = true;
    };
  }, [ambil]);

  function cobaLagi() {
    setMuat(true);
    ingat("beranda", ambil())
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setMuat(false));
  }

  // Kilat lulus: hari ini terhitung, streak naik tanpa memuat ulang layar.
  const kilatLulus = useCallback(() => {
    setData((d) =>
      d
        ? {
            ...d,
            streak: streakSetelahKilat(d.streak),
            kilat: d.kilat ? { ...d.kilat, sudah_hari_ini: true } : null,
          }
        : d,
    );
  }, []);

  const s = data?.state;
  const nama = s?.full_name?.split(" ")[0] ?? null;
  const tenggat = data?.peluang ? tenggatTerdekat(data.peluang, 3) : [];
  const utama = data?.quests[0];
  const semuaSelesai =
    !!s?.has_career && !utama && !!data?.portofolio && data.portofolio.n_quest_total > 0 &&
    data.portofolio.n_quest_selesai >= data.portofolio.n_quest_total;
  const adaHariIni = !!data && (!!data.streak || !!data.pekan || !!data.kilat);
  const tampilEmail = !!data?.email?.email && !data.email.aktif;
  const tampilPortofolio = FITUR.PORTOFOLIO && !!data?.portofolio && !!s?.has_career;
  const bannerDna = !!s && !s.has_dna && s.has_career;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      {/* ── kepala: pita ungu muda selebar layar ─────────────────────────── */}
      <div className="bg-gradient-to-b from-[#EEEAFE] via-[#F6F3FF] to-white">
        <div className="mx-auto w-full max-w-2xl px-4 pb-7 pt-6 sm:px-6 lg:flex lg:max-w-5xl lg:items-center lg:justify-between lg:gap-10 lg:px-8 lg:pb-9 lg:pt-10">
          <div className="flex items-center justify-between gap-4 lg:flex-row-reverse lg:justify-end">
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold text-violet-700">{tanggal}</p>
              <h1 className="mt-1 truncate text-[24px] font-bold leading-tight tracking-tight text-slate-900 lg:text-[28px]">
                {sapaan}
                {nama ? `, ${nama}` : ""}
              </h1>
              <p className="mt-1 text-[13.5px] text-slate-600">
                {s && !s.has_career
                  ? "Yuk temukan profesi yang cocok untukmu"
                  : "Ini yang perlu Kamu kerjakan minggu ini"}
              </p>
            </div>
            {/* Avatar adalah pintu ke layar Profile, sama dengan Explore. */}
            <Link
              href={ROUTES.profil}
              aria-label="Buka profil"
              className="shrink-0 rounded-full shadow-[0_4px_14px_-4px_rgba(76,29,149,0.35)] ring-[3px] ring-white transition-transform hover:scale-105"
            >
              <Image
                src={s?.avatar_url ?? AVATAR_BAWAAN}
                alt={`Profil ${inisial(s?.full_name ?? null)}`}
                width={48}
                height={48}
                unoptimized={!!s?.avatar_url}
                className="size-12 rounded-full object-cover"
              />
            </Link>
          </div>

          {muat && !data ? (
            <div className="mt-5 h-[108px] animate-pulse rounded-2xl bg-white/80 lg:mt-0 lg:w-[400px] lg:shrink-0" />
          ) : (
            s?.has_career &&
            s.career_name && (
              <div className="mt-5 lg:mt-0 lg:w-[400px] lg:shrink-0">
                <KartuTujuan nama={s.career_name} level={data?.level ?? null} />
              </div>
            )
          )}
        </div>
      </div>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 sm:px-6 lg:max-w-5xl lg:px-8 lg:pb-16">
        {muat && !data ? (
          <Kerangka />
        ) : !data || !s ? (
          <div className={`mt-2 px-5 py-8 text-center ${KARTU}`}>
            <h2 className="text-[16px] font-bold text-slate-900">Home belum bisa dimuat</h2>
            <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
              Profilmu belum terbaca. Periksa koneksimu lalu coba lagi.
            </p>
            <button
              type="button"
              onClick={cobaLagi}
              className="mt-4 inline-flex rounded-full bg-violet-600 px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <div className="space-y-9">
            {data.checkin?.jatuh_tempo && <KartuCheckin c={data.checkin} />}

            {s.has_career ? (
              /* Baris 1: langkah berikutnya | hari ini. Di ponsel bertumpuk
                 dengan urutan yang sama. */
              <div
                className={`space-y-9 lg:space-y-0 ${
                  adaHariIni ? "lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8" : ""
                }`}
              >
                <section>
                  <JudulBagian judul="Langkah berikutnya" href={ROUTES.quest} tautan="Semua quest" />
                  <div className="mt-3">
                    {utama ? (
                      <KartuLangkah q={utama} />
                    ) : semuaSelesai ? (
                      <KartuTuntas karier={s.career_name} />
                    ) : (
                      <KartuMenunggu />
                    )}
                  </div>
                  {utama && <QuestLain quests={data.quests.slice(1)} />}
                </section>

                {adaHariIni && (
                  <section>
                    <JudulBagian judul="Hari ini" ket="Satu langkah kecil menjaga apimu" />
                    <div className="mt-3 space-y-3">
                      {(data.streak || data.pekan) && (
                        <KartuStreak
                          streak={data.streak}
                          pekan={data.pekan}
                          target={targetPekan(data.waktu)}
                        />
                      )}
                      {data.kilat && <KartuKilatHarian k={data.kilat} onLulus={kilatLulus} />}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <section className="space-y-4 lg:max-w-2xl">
                {s.has_dna ? (
                  // Career DNA sudah selesai, tinggal memilih: rekomendasinya ada
                  // di daftar Match, jadi langkah berikutnya tepat ke sana.
                  <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#7C3BFF] via-[#7033FF] to-[#4B21B5] p-5 text-white shadow-[0_14px_30px_-14px_rgba(112,51,255,0.75)]">
                    <span className="pointer-events-none absolute -right-12 -top-14 size-44 rounded-full bg-white/10" aria-hidden />
                    <div className="relative">
                      <p className="text-[12.5px] font-semibold text-violet-100">Langkah berikutnya</p>
                      <h2 className="mt-1.5 text-[19px] font-bold leading-snug tracking-tight">
                        Pilih profesi yang mau Kamu tuju
                      </h2>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-violet-100">
                        Rekomendasimu sudah siap. Pilih satu profesi supaya Navika bisa menyusun
                        roadmap dan quest mingguanmu.
                      </p>
                      <Link
                        href={daftarBarisPath("match")}
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-[14px] font-semibold text-violet-700 transition-colors hover:bg-violet-50 sm:inline-flex sm:w-auto sm:px-6"
                      >
                        Lihat profesi yang cocok
                        <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    </div>
                  </section>
                ) : (
                  !s.dna_started && (
                    <PromoBanner
                      variant="discovery"
                      href={ROUTES.careerDna}
                      sorot
                      celahSorot="ring-offset-white"
                    />
                  )
                )}

                {!s.has_dna && s.dna_started && (
                  <PromoBanner
                    variant="dna"
                    href={ROUTES.careerDna}
                    overrides={{ eyebrow: `Career DNA (${s.dna_step}/6)`, cta: "Lanjutkan progress-mu" }}
                  />
                )}

                <p className="px-1 text-[12.5px] leading-relaxed text-slate-500">
                  Sudah tahu profesi yang Kamu mau? Cari dan pilih langsung di{" "}
                  <Link href={ROUTES.explore} className="font-semibold text-violet-600">
                    Explore
                  </Link>
                  .
                </p>
              </section>
            )}

            {/* Baris 2: tenggat | pengingat lain. */}
            {(bannerDna || data.peluang || tampilPortofolio || tampilEmail) && (
              <div className="space-y-9 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8 lg:space-y-0">
                <div className="space-y-9">
                  {bannerDna && (
                    <PromoBanner
                      variant="dna"
                      href={ROUTES.careerDna}
                      overrides={
                        s.dna_started
                          ? { eyebrow: `Career DNA (${s.dna_step}/6)`, cta: "Lanjutkan progress-mu" }
                          : undefined
                      }
                    />
                  )}

                  {data.peluang && (
                    <section>
                      <JudulBagian
                        judul="Tenggat terdekat"
                        ket="Peluang dan tenggat yang Kamu simpan"
                        href={ROUTES.peluang}
                      />
                      {tenggat.length === 0 ? (
                        <div className="mt-3 flex items-center gap-3.5 rounded-[20px] border border-dashed border-slate-300 px-4 py-5">
                          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600">
                            <CalendarClock className="size-5" aria-hidden />
                          </span>
                          <p className="text-[13px] leading-relaxed text-slate-500">
                            Belum ada tenggat. Simpan peluang yang Kamu incar atau catat tenggatmu
                            sendiri supaya muncul di sini.
                          </p>
                        </div>
                      ) : (
                        <ul className={`mt-3 divide-y divide-slate-100 overflow-hidden ${KARTU}`}>
                          {tenggat.map((p) => (
                            <BarisTenggat key={p.code ?? `t${p.tenggat_id}`} p={p} />
                          ))}
                        </ul>
                      )}
                    </section>
                  )}
                </div>

                {(tampilPortofolio || tampilEmail) && (
                  <div className="space-y-4">
                    {tampilPortofolio && data.portofolio && <KartuPortofolio p={data.portofolio} />}
                    {tampilEmail && data.email && <KartuEmail awal={data.email} />}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <AppBottomNav />
    </div>
  );
}
