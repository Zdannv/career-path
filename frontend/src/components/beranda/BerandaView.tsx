"use client";

/**
 * Layar Beranda: "apa langkah saya berikutnya".
 *
 * Lahir dari usability test November 2026. Temuan yang paling sering diulang:
 * aplikasinya terasa sekali pakai. Setelah rekomendasi profesi keluar, orang
 * yang kembali mendarat di Explore -- layar untuk mencari profesi, pekerjaan
 * yang sudah ia selesaikan -- dan tidak ada yang memberi tahu apa berikutnya.
 *
 * Isinya dipilih supaya ada yang BERUBAH tiap kali layar ini dibuka lagi:
 *
 *   Langkah berikutnya   satu quest, bukan daftar. Berganti begitu selesai.
 *   Pekan ini            tujuh titik Senin-Minggu dan pekan beruntun (0052).
 *   Check-in             muncul dua kali setahun saat semester berganti (0055).
 *   Tenggat terdekat     peluang dan tenggat yang makin dekat (0053).
 *   Portofolio           menebal tiap satu quest selesai (0054). Disembunyikan
 *                        sampai versi Premium (FITUR.PORTOFOLIO); angkanya tetap
 *                        dimuat untuk tahu apakah semua quest sudah selesai.
 *   Ringkasan email      ajakan menyalakan pengingat tiap Senin (0056).
 *
 * Empat blok terakhir pelengkap: kalau migrasinya belum dijalankan atau
 * panggilannya gagal, bloknya tidak tampil dan sisanya tetap bekerja.
 *
 * Keadaan pengguna mengikuti explore_state(), sumber yang sama dengan Explore.
 * Yang belum memilih profesi tetap mendapat pintu Career Discovery di sini,
 * jadi menjadikan Beranda layar pertama tidak menyembunyikan langkah awalnya.
 *
 * Desember 2026:
 *   - Kartu profesi besar ("Lanjutkan journey") dilepas dari sini. Kartu yang
 *     sama sudah ada di Explore, dan versi lengkapnya di Roadmap; di Beranda
 *     ia hanya mendorong blok lain ke bawah. Gantinya satu baris ringkas di
 *     bawah sapaan: profesi yang dituju dan level, menaut ke Roadmap.
 *   - Target di pita pekan mengikuti rencana waktu (roadmap_waktu, 0062):
 *     kalau untuk lulus tepat waktu perlu dua quest per pekan, pita ini
 *     menulis dua, bukan selalu satu.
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
  Layers,
  Loader2,
  Mail,
  RefreshCw,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import { AppBottomNav, AppTopNav } from "@/components/explore/AppNav";
import PromoBanner from "@/components/explore/PromoBanner";
import KilatPopup from "@/components/beranda/KilatPopup";
import { ambilPekan, hariKePekan, type Pekan } from "@/lib/beranda";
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
import { ambilStreak, pesanGalat, rentangMenit, type JenisGrup, type Streak } from "@/lib/quest";
import { ambilKilatHarian, type KilatHarian } from "@/lib/questPraktik";
import { FITUR } from "@/lib/fitur";
import {
  ambilRoadmapState,
  ambilRoadmapWaktu,
  levelDariState,
  teksLevel,
  type LevelXp,
  type RoadmapWaktu,
} from "@/lib/roadmapJourney";
import { ROUTES, daftarBarisPath, questGrupPath } from "@/lib/routes";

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

/** Sama dengan quest_group_kinds.label_id; quest_minggu_ini hanya mengirim kodenya. */
const LABEL_QUEST: Record<JenisGrup, string> = {
  EKSPLORASI: "Eksplorasi Karier",
  SOFT_SKILL: "Soft Skill",
  HARD_SKILL: "Hard Skill",
  TOOL: "Tools",
  PENGALAMAN: "Asah Pengalaman",
  BERKARIER: "Siap Berkarier",
};

// ── potongan tampilan ───────────────────────────────────────────────────────

function JudulBagian({ judul, href, tautan }: { judul: string; href?: string; tautan?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-bold tracking-tight text-slate-900">{judul}</h2>
      {href && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-semibold text-violet-600 transition-colors hover:text-violet-700"
        >
          {tautan ?? "Lihat semua"}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Kartu utama: satu quest yang bisa dikerjakan sekarang. */
function KartuLangkah({ q }: { q: WeeklyQuest }) {
  const durasi = rentangMenit(q.min_menit, q.max_menit);
  return (
    <section className="rounded-2xl bg-[#7033FF] p-5 text-white">
      <p className="text-[12px] font-semibold text-violet-100">
        Langkah berikutnya · {LABEL_QUEST[q.jenis] ?? "Quest"}
      </p>
      <h2 className="mt-1.5 text-[18px] font-bold leading-snug tracking-tight">{q.teks}</h2>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-violet-100">
        {durasi && (
          <span className="flex items-center gap-1.5">
            <Timer className="size-4" aria-hidden />
            {durasi}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <Layers className="size-4" aria-hidden />
          <span className="font-semibold text-white">+{q.xp}</span> XP
        </span>
      </p>
      <Link
        href={questGrupPath(q.slug, q.kode)}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13.5px] font-semibold text-violet-700 transition-colors hover:bg-violet-50"
      >
        {q.status === "DIAMBIL" ? "Lanjutkan quest" : "Kerjakan sekarang"}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

/** Quest lain yang juga terbuka, sebagai baris ringkas di bawah kartu utama. */
function QuestLain({ quests, total }: { quests: WeeklyQuest[]; total: number }) {
  if (quests.length === 0) return null;
  return (
    <div className="mt-3">
      <ul className="space-y-2">
        {quests.map((q) => (
          <li key={q.quest_key}>
            <Link
              href={questGrupPath(q.slug, q.kode)}
              className="flex items-center gap-3 rounded-2xl bg-[#FAFAFA] p-3.5 transition-colors hover:bg-slate-100"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-medium text-violet-600">
                  {LABEL_QUEST[q.jenis] ?? "Quest"}
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[14px] leading-snug text-slate-900">
                  {q.teks}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {total > quests.length + 1 && (
        <Link
          href={ROUTES.quest}
          className="mt-2.5 flex items-center justify-center gap-1.5 rounded-full bg-slate-100 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-200"
        >
          Lihat {total} quest yang terbuka
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/**
 * Kilat hari ini: kegiatan satu menit yang masuk akal dilakukan tiap hari.
 * Quest butuh 10-20 menit, jadi iramanya mingguan (pita pekan di atas);
 * kartu kilat yang menjaga hari beruntun. Sejak Desember 2026 kuisnya
 * dimainkan di pop-up di sini, bukan di layar grup quest.
 */
function KartuKilatHarian({ k, streak }: { k: KilatHarian; streak: Streak | null }) {
  const [buka, setBuka] = useState(false);
  const [sudah, setSudah] = useState(k.sudah_hari_ini);
  const hari = streak?.hari ?? 0;
  return (
    <section className="flex items-center gap-3.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700">
        <Zap className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-amber-800">
          Kilat hari ini{hari > 0 ? ` · ${hari} hari beruntun` : ""}
        </p>
        <h2 className="mt-0.5 truncate text-[14.5px] font-bold text-slate-900">{k.judul}</h2>
        <p className="mt-0.5 text-[12.5px] leading-snug text-slate-600">
          {sudah
            ? "Sudah tuntas hari ini. Boleh main lagi untuk mengingat."
            : `Cocokkan ${k.n_istilah} istilah dalam 1 menit untuk menjaga hari beruntunmu.`}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="shrink-0 rounded-full bg-slate-900 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-slate-700"
      >
        {sudah ? "Main lagi" : "Mulai"}
      </button>
      <KilatPopup
        k={{ ...k, sudah_hari_ini: sudah }}
        buka={buka}
        onTutup={() => setBuka(false)}
        onSelesai={(h) => {
          if (h.lulus) setSudah(true);
        }}
      />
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

/** Kalimat di bawah judul pita pekan. */
function pesanPekan(p: Pekan, target: number): string {
  const n = p.n_selesai;
  if (target > 1) {
    if (n >= target) return `${n} quest selesai pekan ini. Target ${target} quest tercapai.`;
    if (n > 0) {
      return `${n} dari ${target} quest pekan ini. Rangkaian pekanmu sudah aman; ${target - n} lagi supaya sesuai rencana lulusmu.`;
    }
    return `Target pekan ini ${target} quest, dihitung dari rencana waktumu. Satu quest sudah cukup untuk menjaga rangkaian.`;
  }
  if (p.minggu_ini) return `${n} quest selesai pekan ini. Pekan ini sudah aman.`;
  return p.minggu_beruntun > 0
    ? "Selesaikan 1 quest sebelum Minggu supaya rangkaiannya tidak putus."
    : "Selesaikan 1 quest pekan ini, lalu ulangi pekan depan.";
}

/**
 * Kemajuan pekan ini. Hitungannya per pekan, bukan per hari: quest di sini
 * butuh 10-20 menit membaca dan menulis, jadi irama yang wajar dijaga adalah
 * minimal satu tiap pekan. Api harian tetap ada di layar Quest dan Progress.
 */
function PitaPekan({ p, target }: { p: Pekan; target: number }) {
  const hariIni = hariKePekan(p.senin);
  const menyala = p.minggu_beruntun > 0;
  return (
    <section
      className={`rounded-2xl px-4 py-3.5 ${
        menyala ? "bg-orange-50 ring-1 ring-orange-200" : "bg-slate-50 ring-1 ring-slate-200"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-full ${
            menyala ? "bg-orange-500 text-white" : "bg-slate-200 text-slate-400"
          }`}
        >
          <Flame className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[15px] font-bold text-slate-900">
            {menyala ? `${p.minggu_beruntun} pekan beruntun` : "Mulai pekan pertamamu"}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-slate-600">
            {pesanPekan(p, target)}
            {target > 1 && (
              <>
                {" "}
                <Link href={ROUTES.roadmap} className="font-semibold text-violet-700">
                  Lihat rencana
                </Link>
              </>
            )}
          </p>
        </div>
      </div>

      <ol className="mt-3 flex justify-between gap-1" aria-label="Hari yang terisi pekan ini">
        {HARI.map((nama, i) => {
          const ke = i + 1;
          const terisi = p.hari_aktif.includes(ke);
          const kini = ke === hariIni;
          return (
            <li key={nama} className="flex flex-1 flex-col items-center gap-1">
              <span
                className={`grid size-7 place-items-center rounded-full text-[11px] ${
                  terisi
                    ? "bg-orange-500 text-white"
                    : kini
                      ? "bg-white text-slate-500 ring-2 ring-orange-300"
                      : "bg-white text-slate-300 ring-1 ring-slate-200"
                }`}
              >
                {terisi ? <Check className="size-3.5" aria-hidden /> : null}
                <span className="sr-only">
                  {nama}: {terisi ? "ada quest selesai" : "belum ada"}
                </span>
              </span>
              <span
                aria-hidden
                className={`text-[11px] ${kini ? "font-semibold text-slate-900" : "text-slate-500"}`}
              >
                {nama}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function KartuCheckin({ c }: { c: CheckinState }) {
  return (
    <section className="flex items-start gap-3.5 rounded-2xl bg-[#EFEBFB] p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-violet-600">
        <RefreshCw className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-bold text-violet-600">Check-in {c.periode_label}</p>
        <h2 className="mt-0.5 text-[16px] font-bold leading-snug tracking-tight text-slate-900">
          Sudah ganti {c.pakai_kelas ? "kelas atau semester" : "semester"}?
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
          Perbarui posisi studimu supaya quest dan perkiraan waktunya tetap pas
          {c.career_name ? `, lalu cek lagi apakah ${c.career_name} masih tujuanmu.` : "."} Sekitar 2
          menit.
        </p>
        <Link
          href={ROUTES.checkIn}
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-violet-700"
        >
          Mulai check-in
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

function BarisTenggat({ p }: { p: Peluang }) {
  const w = waktuPeluang(p);
  return (
    <li>
      <Link
        href={ROUTES.peluang}
        className="flex items-center gap-3 rounded-2xl bg-[#FAFAFA] p-3.5 transition-colors hover:bg-slate-100"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-600">
          <CalendarClock className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-medium text-violet-600">
            {LABEL_JENIS[p.kind] ?? "Peluang"}
            {p.sumber === "KURASI" && !p.disimpan && (
              <span className="font-normal text-slate-400"> · cocok untukmu</span>
            )}
          </span>
          <span className="mt-0.5 line-clamp-2 block text-[14.5px] font-semibold leading-snug text-slate-900">
            {p.judul}
          </span>
          <span className={`mt-0.5 block text-[12.5px] ${KELAS_DESAKAN[w.desakan]}`}>{w.teks}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
      </Link>
    </li>
  );
}

function KartuPortofolio({ p }: { p: Portofolio }) {
  return (
    <Link
      href={ROUTES.portofolio}
      className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:bg-slate-50"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-600">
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
      <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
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
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600">
          <Mail className="size-5" aria-hidden />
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
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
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

// ── layar ───────────────────────────────────────────────────────────────────

export default function BerandaView() {
  // Kunjungan ulang di tab yang sama langsung tampil dari ingatan; datanya
  // tetap dimuat ulang di belakang (lib/cacheLayar.ts).
  const [data, setData] = useState<Data | null>(() => ingatan<Data>("beranda") ?? null);
  const [muat, setMuat] = useState(() => ingatan<Data>("beranda") === undefined);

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

  const s = data?.state;
  const tenggat = data?.peluang ? tenggatTerdekat(data.peluang, 3) : [];
  const utama = data?.quests[0];
  const semuaSelesai =
    !!s?.has_career && !utama && !!data?.portofolio && data.portofolio.n_quest_total > 0 &&
    data.portofolio.n_quest_selesai >= data.portofolio.n_quest_total;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      {/* Desktop (lg): dua kolom, langkah di kiri dan pengingat di kanan. */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-10 pt-6 sm:px-6 lg:max-w-5xl lg:px-8 lg:py-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-[30px] font-bold tracking-tight text-slate-900">
              Halo, {s?.full_name?.split(" ")[0] ?? "Sobat"}
            </h1>
            <p className="mt-1 text-[14px] text-slate-500">Ini yang perlu Kamu kerjakan minggu ini</p>
            {s?.has_career && s.career_name && (
              <Link
                href={ROUTES.roadmap}
                className="mt-3 inline-flex max-w-full items-center gap-2 rounded-full bg-violet-50 py-1.5 pl-2.5 pr-2 text-[12.5px] text-violet-900 transition-colors hover:bg-violet-100"
              >
                <Target className="size-4 shrink-0 text-violet-600" aria-hidden />
                <span className="min-w-0 truncate">
                  Menuju <span className="font-semibold">{s.career_name}</span>
                </span>
                {data?.level && (
                  <span className="shrink-0 text-violet-700">· {teksLevel(data.level)}</span>
                )}
                <ChevronRight className="size-4 shrink-0 text-violet-500" aria-hidden />
              </Link>
            )}
          </div>
          {/* Sama dengan Explore: avatar adalah pintu ke layar Profile. */}
          <Link
            href={ROUTES.profil}
            aria-label="Buka profil"
            className="mt-1 shrink-0 rounded-full transition-transform hover:scale-105"
          >
            <Image
              src={s?.avatar_url ?? AVATAR_BAWAAN}
              alt={`Profil ${inisial(s?.full_name ?? null)}`}
              width={40}
              height={40}
              unoptimized={!!s?.avatar_url}
              className="size-10 rounded-full object-cover"
            />
          </Link>
        </div>

        {muat ? (
          <div className="mt-5 space-y-4" aria-busy>
            <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : !data || !s ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
            <h2 className="text-[16px] font-bold text-slate-900">Beranda belum bisa dimuat</h2>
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
          <div className="mt-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
            {/* ── kolom kiri: langkah berikutnya ─────────────────────────── */}
            <div className="space-y-4">
              {s.has_career ? (
                <>
                  {utama ? (
                    <div>
                      <KartuLangkah q={utama} />
                      <QuestLain quests={data.quests.slice(1)} total={Number(utama.total)} />
                    </div>
                  ) : semuaSelesai ? (
                    <section className="rounded-2xl bg-emerald-50 px-5 py-6">
                      <h2 className="text-[16px] font-bold text-emerald-800">
                        Semua quest sudah selesai 🎉
                      </h2>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-emerald-700">
                        Kamu sudah menuntaskan seluruh quest untuk {s.career_name}.
                        {FITUR.PORTOFOLIO && " Portofoliomu siap dicetak atau disalin ke CV."}
                      </p>
                      <Link
                        href={FITUR.PORTOFOLIO ? ROUTES.portofolio : ROUTES.progress}
                        className="mt-3.5 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-emerald-700"
                      >
                        {FITUR.PORTOFOLIO ? "Buka portofolio" : "Lihat progresmu"}
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </section>
                  ) : (
                    // Ada profesi tetapi tidak ada quest yang bisa dikerjakan
                    // sekarang (menunggu syarat), atau daftar quest gagal dimuat.
                    <section className="rounded-2xl bg-[#FAFAFA] px-5 py-6">
                      <h2 className="text-[16px] font-bold text-slate-900">
                        Belum ada quest yang bisa dikerjakan
                      </h2>
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-500">
                        Quest berikutnya menunggu syaratnya terpenuhi. Lihat apa syaratnya di layar
                        Quest.
                      </p>
                      <Link
                        href={ROUTES.quest}
                        className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
                      >
                        Buka Quest
                        <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </section>
                  )}

                  {data.pekan && <PitaPekan p={data.pekan} target={targetPekan(data.waktu)} />}

                  {data.kilat && <KartuKilatHarian k={data.kilat} streak={data.streak} />}
                </>
              ) : s.has_dna ? (
                // Career DNA sudah selesai, tinggal memilih: rekomendasinya ada
                // di daftar Match, jadi langkah berikutnya tepat ke sana.
                <section className="rounded-2xl bg-[#7033FF] p-5 text-white">
                  <p className="text-[12px] font-semibold text-violet-100">Langkah berikutnya</p>
                  <h2 className="mt-1.5 text-[18px] font-bold leading-snug tracking-tight">
                    Pilih profesi yang mau Kamu tuju
                  </h2>
                  <p className="mt-2 text-[13px] leading-relaxed text-violet-100">
                    Rekomendasimu sudah siap. Pilih satu profesi supaya Navika bisa menyusun roadmap
                    dan quest mingguanmu.
                  </p>
                  <Link
                    href={daftarBarisPath("match")}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13.5px] font-semibold text-violet-700 transition-colors hover:bg-violet-50"
                  >
                    Lihat profesi yang cocok
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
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

              {!s.has_dna && (s.has_career || s.dna_started) && (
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

              {!s.has_career && (
                <p className="px-1 text-[12.5px] leading-relaxed text-slate-500">
                  Sudah tahu profesi yang Kamu mau? Cari dan pilih langsung di{" "}
                  <Link href={ROUTES.explore} className="font-semibold text-violet-600">
                    Explore
                  </Link>
                  .
                </p>
              )}
            </div>

            {/* ── kolom kanan: yang perlu diingat ────────────────────────── */}
            <div className="mt-6 space-y-6 lg:mt-0">
              {data.checkin?.jatuh_tempo && <KartuCheckin c={data.checkin} />}

              {data.peluang && (
                <section>
                  <JudulBagian judul="Tenggat terdekat" href={ROUTES.peluang} />
                  {tenggat.length === 0 ? (
                    <p className="mt-3 rounded-2xl bg-[#FAFAFA] px-4 py-5 text-[13.5px] leading-relaxed text-slate-500">
                      Belum ada tenggat. Simpan peluang yang Kamu incar atau catat tenggatmu sendiri
                      supaya muncul di sini.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {tenggat.map((p) => (
                        <BarisTenggat key={p.code ?? `t${p.tenggat_id}`} p={p} />
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {FITUR.PORTOFOLIO && data.portofolio && s.has_career && (
                <KartuPortofolio p={data.portofolio} />
              )}

              {data.email && data.email.email && !data.email.aktif && <KartuEmail awal={data.email} />}
            </div>
          </div>
        )}
      </main>

      <AppBottomNav />
    </div>
  );
}
