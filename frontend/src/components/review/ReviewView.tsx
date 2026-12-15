"use client";

/**
 * Antrean praktikum untuk reviewer tim Navika (0058).
 *
 * Reviewer membaca tugas, kriteria, laporan, dan tautan hasil, menandai tiap
 * kriteria, lalu memutuskan: lulus (semua kriteria terpenuhi) atau minta
 * revisi (wajib bercatatan). Identitas pengirim tidak ditampilkan; yang
 * diperiksa adalah hasilnya.
 *
 * Siapa yang reviewer ditentukan tabel quest_reviewer, diisi dari SQL Editor
 * dengan tambah_reviewer('email'). Akun lain yang membuka halaman ini melihat
 * keterangan bahwa halaman ini bukan untuknya; antreannya sendiri dijaga
 * database, bukan oleh pemeriksaan di layar ini.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Star } from "@/components/ikon";
import { AppTopNav } from "@/components/explore/AppNav";
import { pesanGalat } from "@/lib/quest";
import {
  LABEL_STATUS,
  MIN_CATATAN_REVISI,
  ambilAntrean,
  reviewerSaya,
  tautanAman,
  ulasPraktikum,
  type KirimanReview,
  type StatusPraktikum,
  type UlasanPraktikum,
} from "@/lib/questPraktik";
import { ROUTES } from "@/lib/routes";
import { tanggalDariWaktu } from "@/lib/tanggal";

const TAB: { status: StatusPraktikum; label: string }[] = [
  { status: "MENUNGGU", label: "Menunggu" },
  { status: "REVISI", label: "Diminta revisi" },
  { status: "LULUS", label: "Lulus" },
];

function Judul({ anak }: { anak: string }) {
  return <p className="text-[12px] font-semibold text-violet-700">{anak}</p>;
}

function UlasanLama({ u, judul }: { u: UlasanPraktikum; judul: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-3.5 py-3">
      <Judul anak={judul} />
      <ul className="mt-1.5 space-y-1 text-[13px] text-slate-700">
        {u.kriteria.map((k) => (
          <li key={k.teks}>
            <span className={k.terpenuhi ? "text-emerald-700" : "text-rose-700"}>
              {k.terpenuhi ? "Terpenuhi" : "Belum"}
            </span>
            : {k.teks}
          </li>
        ))}
      </ul>
      {u.catatan && (
        <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-800">
          {u.catatan}
        </p>
      )}
      {u.bintang ? <p className="mt-1 text-[12.5px] text-slate-600">Bintang: {u.bintang} dari 5</p> : null}
    </div>
  );
}

function KartuKiriman({ k, onSelesai }: { k: KirimanReview; onSelesai: () => void }) {
  const [centang, setCentang] = useState<boolean[]>(() => k.kriteria.map(() => false));
  const [catatan, setCatatan] = useState("");
  const [bintang, setBintang] = useState<number | null>(null);
  const [proses, setProses] = useState<"lulus" | "revisi" | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const menunggu = k.status === "MENUNGGU";
  const semua = centang.every(Boolean);
  const catatanCukup = catatan.trim().length >= MIN_CATATAN_REVISI;
  const bukti = tautanAman(k.tautan);
  const label = LABEL_STATUS[k.status];

  async function putuskan(lulus: boolean) {
    setProses(lulus ? "lulus" : "revisi");
    setGalat(null);
    try {
      await ulasPraktikum(k.id, lulus, centang, catatan, bintang);
      onSelesai();
    } catch (e) {
      setGalat(pesanGalat(e));
      setProses(null);
    }
  }

  return (
    <article className="rounded-[20px] border border-slate-200 bg-white px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-slate-500">
            {k.profesi} · {k.jenis}
          </p>
          <h2 className="mt-0.5 text-[15px] font-bold leading-snug text-slate-900">{k.judul}</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Kiriman #{k.id} · dikirim {tanggalDariWaktu(k.dikirim_at)}
            {k.percobaan > 1 ? ` · percobaan ke-${k.percobaan}` : ""}
            {k.milik_sendiri ? " · kirimanmu sendiri" : ""}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ${label.kelas}`}>
          {label.teks}
        </span>
      </div>

      <div className="mt-3.5 space-y-3.5">
        <div>
          <Judul anak="Tugas" />
          <p className="mt-1 text-[13.5px] leading-relaxed text-slate-800">{k.tantangan}</p>
        </div>

        <div>
          <Judul anak="Laporan" />
          <p className="mt-1 whitespace-pre-line rounded-2xl bg-slate-50 px-3.5 py-3 text-[13.5px] leading-relaxed text-slate-800">
            {k.laporan}
          </p>
          {bukti ? (
            <a
              href={bukti}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-2 inline-flex items-center gap-1.5 break-all text-[13px] font-medium text-[#7033FF]"
            >
              <ExternalLink className="size-3.5 shrink-0" aria-hidden />
              {bukti}
            </a>
          ) : (
            <p className="mt-2 text-[12.5px] text-slate-500">Tanpa tautan hasil.</p>
          )}
        </div>

        {k.ulasan_lama && <UlasanLama u={k.ulasan_lama} judul="Ulasan percobaan sebelumnya" />}

        {menunggu ? (
          <>
            <fieldset>
              <legend className="text-[12px] font-semibold text-violet-700">
                Kriteria (centang yang terpenuhi)
              </legend>
              <div className="mt-1.5 space-y-2">
                {k.kriteria.map((teks, i) => (
                  <label key={teks} className="flex items-start gap-2.5 text-[13.5px] leading-snug text-slate-800">
                    <input
                      type="checkbox"
                      checked={centang[i]}
                      onChange={(e) => setCentang((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                      className="mt-0.5 size-4 shrink-0 accent-violet-600"
                    />
                    {teks}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor={`catatan-${k.id}`} className="text-[12px] font-semibold text-violet-700">
                Catatan untuk pengirim
              </label>
              <textarea
                id={`catatan-${k.id}`}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value.slice(0, 1500))}
                rows={4}
                placeholder="Apa yang sudah baik, dan apa yang perlu diperbaiki. Wajib kalau meminta revisi."
                className="mt-1.5 w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[14px] leading-relaxed text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-violet-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[12.5px] text-slate-600">Bintang (opsional, kalau lulus)</span>
              <span className="inline-flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setBintang((b) => (b === n ? null : n))}
                    aria-label={`${n} bintang`}
                    aria-pressed={bintang !== null && n <= bintang}
                    className="rounded p-0.5"
                  >
                    <Star
                      weight={bintang !== null && n <= bintang ? "fill" : "duotone"}
                      className={`size-5 ${bintang !== null && n <= bintang ? "text-amber-400" : "text-slate-300"}`}
                      aria-hidden
                    />
                  </button>
                ))}
              </span>
            </div>

            {galat && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700">
                {galat}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => putuskan(true)}
                disabled={proses !== null || !semua}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-emerald-700 disabled:bg-emerald-200"
              >
                {proses === "lulus" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Luluskan
              </button>
              <button
                type="button"
                onClick={() => putuskan(false)}
                disabled={proses !== null || !catatanCukup}
                className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-5 py-2.5 text-[14px] font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:border-slate-200 disabled:text-slate-400"
              >
                {proses === "revisi" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Minta revisi
              </button>
            </div>
            <p className="text-[12px] leading-snug text-slate-500">
              {!semua
                ? "Luluskan aktif setelah semua kriteria dicentang."
                : "Semua kriteria terpenuhi."}{" "}
              {!catatanCukup ? `Minta revisi butuh catatan minimal ${MIN_CATATAN_REVISI} karakter.` : ""}
            </p>
          </>
        ) : (
          k.ulasan && <UlasanLama u={k.ulasan} judul={`Keputusan (${tanggalDariWaktu(k.diulas_at)})`} />
        )}
      </div>
    </article>
  );
}

export default function ReviewView() {
  const [reviewer, setReviewer] = useState<boolean | null>(null);
  const [tab, setTab] = useState<StatusPraktikum>("MENUNGGU");
  const [daftar, setDaftar] = useState<KirimanReview[] | null>(null);
  const [nMenunggu, setNMenunggu] = useState<number | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const muat = useCallback((status: StatusPraktikum) => {
    return ambilAntrean(status)
      .then((d) => {
        setDaftar(d);
        setGalat(null);
        if (status === "MENUNGGU") setNMenunggu(d[0]?.n_menunggu ?? 0);
        else if (d[0]) setNMenunggu(d[0].n_menunggu);
      })
      .catch(() => setGalat("Antrean gagal dimuat. Coba muat ulang halaman."));
  }, []);

  useEffect(() => {
    let batal = false;
    void reviewerSaya().then((r) => {
      if (batal) return;
      setReviewer(r);
      if (r) void muat("MENUNGGU");
    });
    return () => {
      batal = true;
    };
  }, [muat]);

  function ganti(status: StatusPraktikum) {
    setTab(status);
    setDaftar(null);
    void muat(status);
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-6 sm:px-6">
        <h1 className="text-[22px] font-bold text-slate-900">Review praktikum</h1>
        <p className="mt-1 text-[13.5px] leading-relaxed text-slate-500">
          Periksa hasil praktikum terhadap kriterianya. Pengirim tidak ditampilkan namanya.
        </p>

        {reviewer === null ? (
          <div className="flex min-h-[40vh] items-center justify-center" aria-busy>
            <Loader2 className="size-7 animate-spin text-violet-600" aria-hidden />
          </div>
        ) : !reviewer ? (
          <div className="mt-6 rounded-2xl border border-slate-200 px-5 py-8 text-center">
            <h2 className="text-[16px] font-bold text-slate-900">Halaman ini untuk reviewer</h2>
            <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
              Akunmu belum terdaftar sebagai reviewer praktikum. Hubungi tim Navika kalau seharusnya
              sudah.
            </p>
            <Link
              href={ROUTES.quest}
              className="mt-4 inline-flex rounded-full bg-violet-600 px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
            >
              Kembali ke Quest
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Status kiriman">
              {TAB.map((t) => (
                <button
                  key={t.status}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.status}
                  onClick={() => ganti(t.status)}
                  className={`rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors ${
                    tab === t.status
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {t.label}
                  {t.status === "MENUNGGU" && nMenunggu !== null ? ` (${nMenunggu})` : ""}
                </button>
              ))}
            </div>

            {galat && (
              <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">{galat}</p>
            )}

            {daftar === null ? (
              !galat && (
                <div className="flex min-h-[30vh] items-center justify-center" aria-busy>
                  <Loader2 className="size-6 animate-spin text-violet-600" aria-hidden />
                </div>
              )
            ) : daftar.length === 0 ? (
              <p className="mt-6 rounded-2xl bg-slate-50 px-5 py-8 text-center text-[13.5px] text-slate-500">
                {tab === "MENUNGGU"
                  ? "Tidak ada kiriman yang menunggu. Antrean kosong."
                  : "Belum ada kiriman di daftar ini."}
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {daftar.map((k) => (
                  <KartuKiriman key={`${k.id}:${k.percobaan}:${k.status}`} k={k} onSelesai={() => void muat(tab)} />
                ))}
                {daftar.length >= 100 && (
                  <p className="text-center text-[12.5px] text-slate-500">
                    Menampilkan 100 kiriman pertama.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
