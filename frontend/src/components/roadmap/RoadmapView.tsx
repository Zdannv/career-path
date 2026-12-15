"use client";

/**
 * Layar Roadmap.
 *
 * Dua tab di atas satu kartu profesi: "Persiapan" (lima tahap menuju profesi)
 * dan "Jalur Pendidikan" (rute sekolah dan kuliahnya). Keduanya berbicara
 * tentang profesi yang sama, jadi kartu ungunya tidak ikut berganti.
 *
 * Data jalur baru diambil saat tabnya dibuka pertama kali, lalu disimpan di
 * state — berpindah tab bolak-balik tidak menembak jaringan berulang kali.
 *
 * Desain tim desainer masih berhenti di ponsel. Di layar lebar isinya dikunci
 * pada satu kolom yang ditengahkan, bukan direntangkan: merentangkan tabel
 * langkah selebar 1440px hanya membuat status dan judulnya berjauhan.
 *
 * Desember 2026 (0062): Roadmap sekarang menjawab "kapan". Di atas daftar
 * tahap ada kartu rencana waktu, tiap tahap membawa bulan targetnya, dan di
 * bawahnya tenggat terdekat dari Peluang. Keempat data tambahannya (rencana
 * waktu, grup quest, peluang, lisensi) bersifat pelengkap: kalau salah satunya
 * gagal dimuat, layar tetap tampil seperti sebelumnya, tanpa pesan galat.
 */

import { useCallback, useEffect, useState } from "react";
import { ingat, ingatan } from "@/lib/cacheLayar";
import Link from "next/link";
import { CalendarClock, ChevronRight, Printer } from "@/components/ikon";
import { AppBottomNav, AppTopNav } from "@/components/explore/AppNav";
import JalurPendidikan from "@/components/roadmap/JalurPendidikan";
import { ambilBeranda, pesanGalat, type QuestBeranda } from "@/lib/quest";
import KartuProfesi from "@/components/roadmap/KartuProfesi";
import RencanaWaktu from "@/components/roadmap/RencanaWaktu";
import TahapPersiapan from "@/components/roadmap/TahapPersiapan";
import TabSwitch from "@/components/profesi/TabSwitch";
import {
  KELAS_DESAKAN,
  LABEL_JENIS,
  ambilLisensi,
  ambilPeluang,
  tenggatTerdekat,
  waktuPeluang,
  type Lisensi,
  type Peluang,
} from "@/lib/peluang";
import {
  ambilJalur,
  ambilRoadmapState,
  ambilRoadmapWaktu,
  batalkanJalur,
  centangLangkah,
  simpanJalur,
  type Jalur,
  type RoadmapState,
  type RoadmapWaktu,
} from "@/lib/roadmapJourney";
import { FITUR } from "@/lib/fitur";
import { ROUTES } from "@/lib/routes";

type TabKode = "persiapan" | "jalur";

const TABS = [
  { kode: "persiapan" as const, label: "Persiapan" },
  { kode: "jalur" as const, label: "Jalur Pendidikan" },
];

/** Berapa tenggat yang ikut tampil di Roadmap; selebihnya ada di layar Peluang. */
const MAKS_TENGGAT = 2;

function TenggatDekat({ daftar }: { daftar: Peluang[] }) {
  return (
    <section aria-labelledby="judul-tenggat" className="mt-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="judul-tenggat" className="text-[17px] font-bold tracking-tight text-slate-900">
          Tenggat terdekat
        </h2>
        <Link
          href={ROUTES.peluang}
          className="text-[13px] font-semibold text-violet-700 hover:underline"
        >
          Semua peluang
        </Link>
      </div>
      <ul className="mt-3 space-y-2">
        {daftar.map((p) => {
          const w = waktuPeluang(p);
          return (
            <li key={p.code ?? `t${p.tenggat_id}`}>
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
                      <span className="font-normal text-slate-500"> · cocok untukmu</span>
                    )}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[14.5px] font-semibold leading-snug text-slate-900">
                    {p.judul}
                  </span>
                  <span className={`mt-0.5 block text-[12.5px] ${KELAS_DESAKAN[w.desakan]}`}>
                    {w.teks}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function RoadmapView() {
  // Kunjungan ulang langsung tampil dari ingatan, lalu diperbarui (lib/cacheLayar.ts).
  const [state, setState] = useState<RoadmapState | null>(
    () => ingatan<RoadmapState | null>("roadmapState") ?? null,
  );
  const [jalur, setJalur] = useState<Jalur[] | null>(null);
  // Pelengkap (0062 dan sebelumnya): null atau kosong berarti tidak ditampilkan.
  const [waktu, setWaktu] = useState<RoadmapWaktu | null>(
    () => ingatan<RoadmapWaktu | null>("roadmapWaktu") ?? null,
  );
  const [beranda, setBeranda] = useState<QuestBeranda | null>(
    () => ingatan<QuestBeranda>("questBeranda") ?? null,
  );
  const [peluang, setPeluang] = useState<Peluang[]>(() => ingatan<Peluang[]>("peluang") ?? []);
  const [lisensi, setLisensi] = useState<Lisensi[]>(() => ingatan<Lisensi[]>("lisensi") ?? []);
  const [tab, setTab] = useState<TabKode>("persiapan");
  const [muat, setMuat] = useState(() => ingatan("roadmapState") === undefined);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        const s = await ingat("roadmapState", ambilRoadmapState());
        if (!batal) setState(s);
      } catch {
        if (!batal) setGalat("Gagal memuat roadmap. Coba muat ulang halaman.");
      } finally {
        if (!batal) setMuat(false);
      }
    })();
    // Pelengkap dimuat terpisah supaya tidak menahan layar utamanya.
    void ingat("roadmapWaktu", ambilRoadmapWaktu()).then((w) => {
      if (!batal) setWaktu(w);
    });
    ingat("questBeranda", ambilBeranda())
      .then((b) => {
        if (!batal) setBeranda(b);
      })
      .catch(() => {});
    ingat("peluang", ambilPeluang())
      .then((p) => {
        if (!batal) setPeluang(p);
      })
      .catch(() => {});
    ingat("lisensi", ambilLisensi())
      .then((l) => {
        if (!batal) setLisensi(l);
      })
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, []);

  const careerId = state?.career_id ?? null;
  const tenggat = tenggatTerdekat(peluang, MAKS_TENGGAT);

  const muatJalur = useCallback(async () => {
    if (!careerId) return;
    try {
      setJalur(await ambilJalur(careerId));
    } catch {
      setGalat("Gagal memuat jalur pendidikan.");
    }
  }, [careerId]);

  // Jalur dimuat saat tabnya dibuka pertama kali, dari penangan kliknya
  // sendiri: tidak perlu efek yang mengawasi tab.
  function gantiTab(k: TabKode) {
    setTab(k);
    if (k === "jalur" && jalur === null) void muatJalur();
  }

  async function pilih(pathId: number) {
    if (!careerId) return;
    setSibuk(true);
    try {
      await simpanJalur(careerId, pathId);
      await muatJalur();
    } catch {
      setGalat("Pilihan jalur gagal disimpan.");
    } finally {
      setSibuk(false);
    }
  }

  async function centang(pathId: number, urutan: number, selesai: boolean) {
    setSibuk(true);
    setGalat(null);
    try {
      await centangLangkah(pathId, urutan, selesai);
      // Dimuat ulang dari server: mencentang satu langkah mengubah kotak mana
      // yang boleh ditekan berikutnya, dan itu dihitung database.
      await muatJalur();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  async function ubah() {
    if (!careerId) return;
    setSibuk(true);
    try {
      await batalkanJalur(careerId);
      await muatJalur();
    } catch {
      setGalat("Gagal mengubah jalur.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-10 pt-6 sm:px-6 lg:py-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[30px] font-bold tracking-tight text-slate-900">Roadmap</h1>
            <p className="mt-1 text-[14px] text-slate-500">Peta Jalan Kariermu</p>
          </div>
          {/* Cetak roadmap disiapkan untuk versi Premium (lib/fitur.ts). */}
          {FITUR.CETAK_ROADMAP && state?.has_career && (
            <Link
              href={ROUTES.roadmapCetak}
              className="mt-1.5 inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Printer className="size-4" aria-hidden />
              Cetak roadmap
            </Link>
          )}
        </div>

        {galat && (
          <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">{galat}</p>
        )}

        {muat ? (
          <div className="mt-5 space-y-4" aria-busy>
            <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-10 w-64 animate-pulse rounded-full bg-slate-100" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : !state?.has_career || !careerId ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
            <h2 className="text-[16px] font-bold text-slate-900">Belum ada profesi pilihan</h2>
            <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
              Roadmap disusun mengikuti satu profesi tujuan. Pilih profesinya dulu di Explore,
              lalu peta jalannya muncul di sini.
            </p>
            <Link
              href={ROUTES.explore}
              className="mt-4 inline-flex rounded-full bg-violet-600 px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
            >
              Jelajahi profesi
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-5">
              <KartuProfesi
                careerId={careerId}
                careerName={state.career_name ?? "Profesi pilihan"}
                totalXp={state.total_xp}
                levelName={state.level_name}
                minXp={state.min_xp}
                nextXp={state.next_xp}
              />
            </div>

            <div className="mt-5">
              <TabSwitch tabs={TABS} aktif={tab} onPilih={gantiTab} />
            </div>

            <div className="mt-6">
              {tab === "persiapan" ? (
                <>
                  {waktu?.has_career && (
                    <div className="mb-7">
                      <RencanaWaktu w={waktu} />
                    </div>
                  )}
                  <TahapPersiapan tahap={state.tahap ?? []} waktu={waktu} beranda={beranda} />
                  {tenggat.length > 0 && <TenggatDekat daftar={tenggat} />}
                </>
              ) : jalur === null ? (
                <div className="h-64 animate-pulse rounded-2xl bg-slate-100" aria-busy />
              ) : (
                <JalurPendidikan
                  jalur={jalur}
                  lisensi={lisensi}
                  sibuk={sibuk}
                  onPilih={pilih}
                  onUbah={ubah}
                  onCentang={centang}
                />
              )}
            </div>
          </>
        )}
      </main>

      <AppBottomNav />
    </div>
  );
}
