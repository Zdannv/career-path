"use client";

/**
 * Lembar Skill Gap Analysis — tiga tab.
 *
 * Bedanya dengan tab Skill & Kompetensi: di sini isinya dibandingkan dengan
 * jawaban Career DNA pengguna, jadi soft skill terbelah menjadi yang sudah
 * sesuai dan yang perlu dikembangkan. Kalau DNA belum diisi, semuanya masuk
 * kelompok "perlu dikembangkan" — itu jujur, karena memang belum ada yang bisa
 * diklaim.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import { BriefcaseBusiness, Dna, DnaOff, FileClock, Loader2, NotepadText } from "@/components/ikon";
import Sheet from "@/components/profesi/Sheet";
import TabSwitch from "@/components/profesi/TabSwitch";
import { getSkillGap, type FaseKode, type SkillGap } from "@/lib/careerDetail";

type Tab = "hard" | "soft" | "tools";

const TABS = [
  { kode: "hard" as const, label: "Hard Skill" },
  { kode: "soft" as const, label: "Soft Skill" },
  { kode: "tools" as const, label: "Tools" },
];

const IKON_FASE: Record<FaseKode, typeof NotepadText> = {
  MANDIRI: NotepadText,
  MAGANG: FileClock,
  KERJA: BriefcaseBusiness,
};

const JUDUL_LAYER: Record<string, string> = {
  ACTIVITY: "Atribut Aktivitas",
  SKILL: "Atribut Keahlian",
};

/**
 * Maskot Navika dengan satu kalimat ajakan. `lepas` untuk spanduk yang berdiri
 * sendiri (tab Hard Skill): bersudut bulat dan berbayang. Tanpa itu spanduk
 * menempel selebar kartu yang memuatnya (tab Soft Skill dan Tools).
 */
function SpandukNavika({ teks, lepas = false }: { teks: string; lepas?: boolean }) {
  return (
    <div
      className={`flex items-center gap-3.5 bg-indigo-50 px-4 py-3.5 ${
        lepas ? "rounded-2xl shadow-[0_6px_20px_rgba(15,23,42,0.06)]" : ""
      }`}
    >
      <Image
        src="/profesi/navika-pemandu.webp"
        alt=""
        width={240}
        height={240}
        className="size-[76px] shrink-0 rounded-full bg-white ring-4 ring-white"
      />
      <p className="text-[13.5px] leading-relaxed text-violet-950">{teks}</p>
    </div>
  );
}

/** Kepala kartu: ikon dalam bulatan, judul, dan penjelas opsional. */
function KepalaKartu({
  Ikon,
  judul,
  penjelas,
}: {
  Ikon: typeof Dna;
  judul: string;
  penjelas?: string;
}) {
  return (
    <div className="flex items-start gap-3 bg-slate-100 px-4 py-3.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-violet-50 text-blue-600">
        <Ikon className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 pt-1">
        <p className="text-[13.5px] font-medium leading-snug text-slate-900">{judul}</p>
        {penjelas && (
          <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{penjelas}</p>
        )}
      </div>
    </div>
  );
}

function ChipGrup({ isi }: { isi: Partial<Record<string, string[]>> }) {
  const urut = ["ACTIVITY", "SKILL"].filter((l) => (isi[l]?.length ?? 0) > 0);
  if (urut.length === 0) {
    return (
      <p className="px-4 py-4 text-[12.5px] text-slate-500">
        Tidak ada atribut di kelompok ini.
      </p>
    );
  }
  return (
    <>
      {urut.map((layer) => (
        <div key={layer} className="border-t border-slate-200 px-4 py-3.5 first:border-t-0">
          <p className="text-[14.5px] font-medium text-slate-900">{JUDUL_LAYER[layer]}</p>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {isi[layer]!.map((n) => (
              <li
                key={n}
                className={`rounded-full px-2.5 py-1 text-[12px] text-slate-900 ${
                  layer === "ACTIVITY" ? "bg-indigo-200" : "bg-cyan-200"
                }`}
              >
                {n}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export default function SkillGapSheet({
  careerId,
  buka,
  onTutup,
  tabAwal = "hard",
  dataAwal = null,
}: {
  careerId: number;
  buka: boolean;
  onTutup: () => void;
  tabAwal?: Tab;
  /** Hanya diisi harness verifikasi; di produksi null dan diambil sendiri. */
  dataAwal?: SkillGap | null;
}) {
  const [tab, setTab] = useState<Tab>(tabAwal);
  const [data, setData] = useState<SkillGap | null>(dataAwal);
  /** Profesi yang permintaannya sudah dijawab server sejak lembar terakhir dibuka. */
  const [dijawab, setDijawab] = useState<number | null>(null);

  // Tiap kali lembar dibuka, tab kembali ke `tabAwal` dan permintaan dianggap
  // baru. Dikerjakan saat render, bukan di effect, supaya tidak ada satu frame
  // yang menampilkan tab lama.
  const [asal, setAsal] = useState({ buka, tabAwal });
  if (asal.buka !== buka || asal.tabAwal !== tabAwal) {
    setAsal({ buka, tabAwal });
    if (buka) {
      setTab(tabAwal);
      if (!asal.buka) setDijawab(null);
    }
  }

  useEffect(() => {
    if (!buka || data) return;
    void getSkillGap(careerId).then((d) => {
      setData(d);
      setDijawab(careerId);
    });
  }, [buka, careerId, data]);

  const memuat = buka && !data && dijawab !== careerId;

  return (
    <Sheet buka={buka} onTutup={onTutup} judul="Skill Gap Analysis" penuh>
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 sm:px-6">
        <TabSwitch tabs={TABS} aktif={tab} onPilih={setTab} />

        {memuat && (
          <div className="flex items-center gap-2 py-10 text-[13px] text-slate-500">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Menyiapkan analisis…
          </div>
        )}

        {!memuat && data && tab === "hard" && (
          <div className="mt-5">
            <h3 className="text-[19px] font-bold leading-snug text-slate-900">
              Kemampuan Teknis yang Perlu dipelajari
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
              Kemampuan teknis dan kompetensi dalam menyelesaikan tugas operasional profesi ini.
            </p>
            <div className="mt-5">
              <SpandukNavika
                lepas
                teks="Navika akan memandu Kamu dalam membangun pondasi hard skill yang dibutuhkan profesi ini."
              />
            </div>
            <ul className="mt-5">
              {data.hard_skill.map((s, i) => (
                <li
                  key={i}
                  className="border-b border-slate-200 py-3.5 text-[14px] leading-snug text-slate-900"
                >
                  {s.nama}
                </li>
              ))}
            </ul>
          </div>
        )}

        {!memuat && data && tab === "soft" && (
          <div className="mt-5">
            <h3 className="text-[19px] font-bold leading-snug text-slate-900">
              Kemampuan non-Teknis Profesi yang Perlu dikembangkan
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
              Ketahui atribut soft skills yang perlu ditingkatkan agar sesuai dengan profesi ini.
            </p>

            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
              <KepalaKartu
                Ikon={Dna}
                judul="Soft Skill Kamu yang Sudah sesuai dengan Soft Skill Profesi"
              />
              <div className="border-t border-slate-200">
                <ChipGrup isi={data.soft_sesuai} />
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
              <KepalaKartu
                Ikon={DnaOff}
                judul="Soft Skill yang Perlu dikembangkan, agar Selaras dengan Profesi"
              />
              <SpandukNavika teks="Navika akan membantu Kamu mengembangkan soft skill yang masih belum terpenuhi." />
              <div className="border-t border-slate-200">
                <ChipGrup isi={data.soft_kembangkan} />
              </div>
            </div>

            {!data.has_dna && (
              <p className="mt-4 text-[12px] leading-relaxed text-slate-500">
                Career DNA belum diisi, jadi semua atribut masuk kelompok yang perlu dikembangkan.
                Selesaikan Career DNA untuk melihat perbandingan yang sesungguhnya.
              </p>
            )}
          </div>
        )}

        {!memuat && data && tab === "tools" && (
          <div className="mt-5">
            <h3 className="text-[19px] font-bold leading-snug text-slate-900">
              Tools yang Akan Kamu Gunakan
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
              Aplikasi yang nantinya digunakan di setiap rutinitas kerja profesi ini
            </p>

            <div className="mt-5 flex flex-col gap-4">
              {data.tools.map((f) => {
                const Ikon = IKON_FASE[f.fase] ?? NotepadText;
                return (
                  <div key={f.fase} className="overflow-hidden rounded-2xl border border-slate-200">
                    <div className="flex items-start gap-3 bg-slate-100 px-4 py-3.5">
                      <Ikon className="mt-0.5 size-5 shrink-0 text-blue-600" aria-hidden />
                      <div>
                        <p className="text-[13.5px] font-semibold text-slate-900">{f.fase_nama}</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
                          {f.fase_subtitle}
                        </p>
                      </div>
                    </div>
                    {f.fase === "MANDIRI" && (
                      <SpandukNavika teks="Navika akan membantumu memberikan panduan belajar melalui quest mingguan." />
                    )}
                    <ul>
                      {f.isi.map((t, i) => (
                        <li key={i} className="border-t border-slate-200 px-4 py-3">
                          <p className="text-[13.5px] leading-snug text-slate-900">{t.nama}</p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
                            {t.deskripsi}
                            {/* Nama kategori sudah menyebut contoh produknya di dalam
                                kurung untuk aplikasi yang umum dikenal; menambah
                                "Contoh: ..." di situ hanya mengulang. */}
                            {t.contoh && !t.nama.includes("(") && (
                              <span> Contoh: {t.contoh}.</span>
                            )}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 rounded-r-xl border-l-[10px] border-blue-600 bg-violet-100/70 px-4 py-3">
              <p className="text-[13.5px] font-semibold text-slate-900">Catatan:</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-slate-800">
                Penggunaan tools atau aplikasi dapat berbeda tergantung SOP dan kebijakan internal
                yang berlaku.
              </p>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
