"use client";

/**
 * Isi tengah layar Journey. Bentuknya berbeda tiap tahap:
 *
 *   TOPIK        lima topik yang dibuka satu per satu (tahap Eksplorasi)
 *   SOFT_SKILL   kartu berikon warna dengan kemajuan quest dan lembar detail
 *   SKILL_TOOLS  dua tab, hard skill dan tools, sebagai daftar berstatus
 *   KEGIATAN     kegiatan yang bisa ditempuh, bertanda kalau sudah dijalani
 *                (tahap Pengalaman)
 *   NONE         tidak ada isi; tahap terakhir hanya hero dan kotak hasil
 *
 * Yang membedakan hanya penyajian — semua datanya sudah dirakit RPC
 * journey_stage(), termasuk statusnya, jadi komponen ini tidak menghitung apa
 * pun sendiri. Angka "2 dari 3 quest" datang dari quest_beranda() lewat
 * `kemajuan`; grup yang tidak ada di sana cukup memakai statusnya.
 *
 * Kode item soft skill, hard skill, dan tools sama dengan kode grup quest-nya
 * (quest_sinkron_journey menulis keduanya dari sumber yang sama), jadi tiap
 * kartu bisa menaut langsung ke /quest/<jenis>/<kode>. Sebelum usability test
 * November 2026 tidak ada satu pun tautan dari sini ke quest.
 *
 * Sejak Desember 2026 statusnya ikut digambar di tiap kartu. Sebelumnya hanya
 * tabel hard skill dan tools yang menampilkannya; sisanya judul dan paragraf,
 * sehingga layar ini terbaca sebagai teks informasi saja.
 */

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, Lock } from "@/components/ikon";
import HasilBox from "@/components/journey/HasilBox";
import Ikon from "@/components/journey/Ikon";
import Sheet from "@/components/profesi/Sheet";
import StatusPill from "@/components/roadmap/StatusPill";
import TabSwitch from "@/components/profesi/TabSwitch";
import type {
  ItemSkill,
  ItemSoftSkill,
  ItemTopik,
  JourneyStage,
  KontenSkillTools,
  StatusItem,
} from "@/lib/roadmapJourney";
import { questGrupPath } from "@/lib/routes";

/** Kemajuan quest per grup yang sedang terbuka; kuncinya "<JENIS>|<kode>". */
export type Kemajuan = Map<string, { n_quest: number; n_selesai: number }>;

const TONE: Record<string, string> = {
  biru: "bg-sky-100 text-sky-600",
  hijau: "bg-emerald-100 text-emerald-600",
  ungu: "bg-violet-100 text-violet-600",
  oranye: "bg-orange-100 text-orange-600",
  kuning: "bg-amber-100 text-amber-600",
  merah: "bg-rose-100 text-rose-600",
};

/** Warna ubin ikon untuk item yang tidak membawa warnanya sendiri. */
const TONE_BERGILIR = ["ungu", "biru", "hijau", "oranye", "merah", "kuning"];

const TEKS_STATUS: Record<StatusItem, string> = {
  SELESAI: "text-emerald-700",
  BERLANGSUNG: "text-violet-700",
  BELUM_MULAI: "text-slate-500",
};

/** Satu segmen per quest; yang hijau sudah selesai. */
function Segmen({ total, terisi }: { total: number; terisi: number }) {
  return (
    <span className="flex shrink-0 gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 w-5 rounded-full ${i < terisi ? "bg-emerald-500" : "bg-slate-200"}`}
        />
      ))}
    </span>
  );
}

// ── tahap 1: topik yang dibuka satu per satu ────────────────────────────────

function DaftarTopik({ items }: { items: ItemTopik[] }) {
  const [buka, setBuka] = useState<string | null>(items[0]?.kode ?? null);
  return (
    <ul className="space-y-2.5">
      {items.map((t, i) => {
        const on = buka === t.kode;
        return (
          <li
            key={t.kode}
            className={`rounded-2xl border transition-colors ${
              on ? "border-violet-200 bg-violet-50/60" : "border-slate-200 bg-white"
            }`}
          >
            <h3>
              <button
                type="button"
                onClick={() => setBuka(on ? null : t.kode)}
                aria-expanded={on}
                aria-controls={`topik-${t.kode}`}
                className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                    TONE[TONE_BERGILIR[i % TONE_BERGILIR.length]]
                  }`}
                >
                  <Ikon nama={t.ikon} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-medium text-slate-500">
                    Topik {i + 1} dari {items.length}
                  </span>
                  <span className="block text-[15px] font-bold leading-snug text-slate-900">
                    {t.judul}
                  </span>
                </span>
                <ChevronDown
                  className={`size-5 shrink-0 text-slate-400 transition-transform motion-reduce:transition-none ${
                    on ? "rotate-180" : ""
                  }`}
                  aria-hidden
                />
              </button>
            </h3>
            {on && (
              <p
                id={`topik-${t.kode}`}
                className="px-3.5 pb-4 text-[13.5px] leading-relaxed text-slate-600 sm:pl-[66px]"
              >
                {t.isi}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ── tahap 4: kegiatan ───────────────────────────────────────────────────────

function DaftarKegiatan({ items }: { items: ItemTopik[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((t, i) => {
        const selesai = t.status === "SELESAI";
        return (
          <li
            key={t.kode}
            className={`flex gap-3.5 rounded-2xl border p-3.5 ${
              selesai ? "border-emerald-200 bg-emerald-50/60" : "border-slate-200 bg-white"
            }`}
          >
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                selesai
                  ? "bg-emerald-500 text-white"
                  : TONE[TONE_BERGILIR[i % TONE_BERGILIR.length]]
              }`}
            >
              {selesai ? (
                <Check className="size-5" aria-hidden />
              ) : (
                <Ikon nama={t.ikon} className="size-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 className="text-[15px] font-bold leading-snug text-slate-900">{t.judul}</h3>
                {selesai && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Sudah dijalani
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{t.isi}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ── tahap 2: kartu soft skill ───────────────────────────────────────────────

function KartuSoftSkill({
  item,
  onDetail,
  terkunci,
  maju,
}: {
  item: ItemSoftSkill;
  onDetail: () => void;
  terkunci: boolean;
  maju?: { n_quest: number; n_selesai: number };
}) {
  const selesai = item.status === "SELESAI";
  const total = maju?.n_quest ?? item.n_quest;
  const terisi = selesai ? total : (maju?.n_selesai ?? 0);
  const tombol = selesai
    ? "Lihat lagi"
    : terkunci
      ? "Lihat quest"
      : item.status === "BERLANGSUNG"
        ? "Lanjutkan"
        : "Mulai";

  return (
    <article
      className={`rounded-2xl border p-3.5 ${
        selesai ? "border-emerald-200 bg-emerald-50/60" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex gap-3.5">
        <span
          className={`relative grid size-11 shrink-0 place-items-center rounded-xl ${
            TONE[item.tone] ?? TONE.ungu
          }`}
        >
          <Ikon nama={item.ikon} className="size-5" />
          {selesai && (
            <span className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
              <Check className="size-3" aria-hidden />
            </span>
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15.5px] font-bold leading-snug text-slate-900">{item.judul}</h3>
            <StatusPill status={item.status} />
          </div>
          <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{item.isi}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 border-t border-slate-200/70 pt-3">
        <button
          type="button"
          onClick={onDetail}
          className="inline-flex items-center gap-2.5 rounded-lg text-left text-[12.5px] text-slate-600"
        >
          <Segmen total={total} terisi={terisi} />
          <span>
            <span className="font-semibold text-slate-900">
              {terisi} dari {total}
            </span>{" "}
            quest · <span className="underline underline-offset-2">lihat isinya</span>
          </span>
        </button>
        <Link
          href={questGrupPath("soft-skill", item.kode)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
            selesai || terkunci
              ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              : "bg-violet-600 text-white hover:bg-violet-700"
          }`}
        >
          {terkunci && !selesai && <Lock className="size-3.5" aria-hidden />}
          {tombol}
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}

// ── tahap 3: hard skill dan tools ───────────────────────────────────────────

/** Bulatan di kiri baris: centang, sedang dikerjakan, atau nomor urut. */
function TandaStatus({ status, nomor }: { status: StatusItem; nomor: number }) {
  if (status === "SELESAI") {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
        <Check className="size-4" aria-hidden />
      </span>
    );
  }
  return (
    <span
      className={`grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
        status === "BERLANGSUNG"
          ? "bg-violet-600 text-white"
          : "border border-slate-200 bg-white font-semibold text-slate-500"
      }`}
      aria-hidden
    >
      {nomor}
    </span>
  );
}

function DaftarSkill({
  label,
  jenis,
  slug,
  items,
  kemajuan,
  terkunci,
}: {
  label: string;
  jenis: "HARD_SKILL" | "TOOL";
  slug: string;
  items: ItemSkill[];
  kemajuan: Kemajuan;
  terkunci: boolean;
}) {
  if (!items.length) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-5 text-center text-[13px] text-slate-500">
        Belum ada data {label.toLowerCase()} untuk profesi ini.
      </p>
    );
  }
  const nSelesai = items.filter((s) => s.status === "SELESAI").length;
  // Yang disorot: item pertama yang belum selesai, kalau tahapnya sudah terbuka.
  const berikut = terkunci ? undefined : items.find((s) => s.status !== "SELESAI")?.kode;

  return (
    <div>
      <div className="flex items-center gap-3">
        <div
          role="progressbar"
          aria-label={`${label} yang selesai`}
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={nSelesai}
          className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${(nSelesai / items.length) * 100}%` }}
          />
        </div>
        <p className="shrink-0 text-[12.5px] text-slate-600">
          <span className="font-semibold text-slate-900">
            {nSelesai} dari {items.length}
          </span>{" "}
          selesai
        </p>
      </div>

      <ol className="mt-3 space-y-2">
        {items.map((s, i) => {
          const maju = kemajuan.get(`${jenis}|${s.kode}`);
          const lanjut = s.kode === berikut;
          const selesai = s.status === "SELESAI";
          return (
            <li key={s.kode}>
              <Link
                href={questGrupPath(slug, s.kode)}
                className={`flex items-start gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
                  selesai
                    ? "border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50"
                    : lanjut
                      ? "border-violet-300 bg-violet-50/70 hover:bg-violet-50"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <TandaStatus status={s.status} nomor={i + 1} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[14px] font-semibold leading-snug text-slate-900">
                      {s.judul}
                    </span>
                    {lanjut && (
                      <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10.5px] font-semibold text-white">
                        Berikutnya
                      </span>
                    )}
                  </span>
                  {s.isi && (
                    <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-slate-500">
                      {s.isi}
                    </span>
                  )}
                  <span className={`mt-1 block text-[12px] font-medium ${TEKS_STATUS[s.status]}`}>
                    {selesai
                      ? "Selesai"
                      : maju
                        ? `${maju.n_selesai} dari ${maju.n_quest} quest selesai`
                        : s.status === "BERLANGSUNG"
                          ? "Sedang dikerjakan"
                          : terkunci
                            ? "Belum terbuka"
                            : "Belum mulai"}
                  </span>
                </span>
                <ChevronRight className="mt-1.5 size-4 shrink-0 text-slate-400" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function hitung(items: ItemSkill[]): string {
  return `${items.filter((s) => s.status === "SELESAI").length}/${items.length}`;
}

function SkillDanTools({
  konten,
  kemajuan,
  terkunci,
}: {
  konten: KontenSkillTools;
  kemajuan: Kemajuan;
  terkunci: boolean;
}) {
  const [tab, setTab] = useState<"hard" | "tools">("hard");
  return (
    <div>
      <TabSwitch
        tabs={[
          { kode: "hard" as const, label: `Hard Skill · ${hitung(konten.hard_skill)}` },
          { kode: "tools" as const, label: `Tools · ${hitung(konten.tools)}` },
        ]}
        aktif={tab}
        onPilih={setTab}
      />
      <div className="mt-4">
        {tab === "hard" ? (
          <DaftarSkill
            label="Hard Skill"
            jenis="HARD_SKILL"
            slug="hard-skill"
            items={konten.hard_skill}
            kemajuan={kemajuan}
            terkunci={terkunci}
          />
        ) : (
          <DaftarSkill
            label="Tools"
            jenis="TOOL"
            slug="tools"
            items={konten.tools}
            kemajuan={kemajuan}
            terkunci={terkunci}
          />
        )}
      </div>
    </div>
  );
}

// ── penampung ───────────────────────────────────────────────────────────────

const KOSONG: Kemajuan = new Map();

export default function IsiTahap({
  tahap,
  terkunci = false,
  kemajuan = KOSONG,
}: {
  tahap: JourneyStage;
  terkunci?: boolean;
  kemajuan?: Kemajuan;
}) {
  const [detail, setDetail] = useState<ItemSoftSkill | null>(null);

  return (
    <>
      <section className="mt-6 lg:mt-0">
        <h2 className="text-[19px] font-bold tracking-tight text-slate-900">
          Apa yang akan kamu pelajari?
        </h2>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-700">{tahap.learn_intro}</p>

        <div className="mt-5">
          {tahap.content_kind === "TOPIK" && <DaftarTopik items={tahap.konten as ItemTopik[]} />}
          {tahap.content_kind === "KEGIATAN" && (
            <DaftarKegiatan items={tahap.konten as ItemTopik[]} />
          )}
          {tahap.content_kind === "SOFT_SKILL" && (
            <div className="space-y-2.5">
              {(tahap.konten as ItemSoftSkill[]).map((s) => (
                <KartuSoftSkill
                  key={s.kode}
                  item={s}
                  onDetail={() => setDetail(s)}
                  terkunci={terkunci}
                  maju={kemajuan.get(`SOFT_SKILL|${s.kode}`)}
                />
              ))}
            </div>
          )}
          {tahap.content_kind === "SKILL_TOOLS" && (
            <SkillDanTools
              konten={tahap.konten as KontenSkillTools}
              kemajuan={kemajuan}
              terkunci={terkunci}
            />
          )}
        </div>
      </section>

      <div className="mt-7">
        <HasilBox hasil={tahap.hasil} selesai={tahap.persen >= 100} />
      </div>

      <Sheet buka={detail !== null} onTutup={() => setDetail(null)} judul={detail?.judul ?? ""}>
        <div className="px-4 pb-8 pt-4 sm:px-6">
          <p className="text-[14px] leading-relaxed text-slate-700">
            Apa yang akan Kamu pelajari dari quest yang diberikan Navika?
          </p>
          <ul className="mt-4 space-y-3.5">
            {(detail?.quest ?? []).map((q) => (
              <li key={q} className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
                <span className="text-[14px] leading-relaxed text-slate-800">{q}</span>
              </li>
            ))}
          </ul>
          {detail && (
            <Link
              href={questGrupPath("soft-skill", detail.kode)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-violet-600 py-3 text-[14.5px] font-semibold text-white transition-colors hover:bg-violet-700"
            >
              Kerjakan quest {detail.judul}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
      </Sheet>
    </>
  );
}
