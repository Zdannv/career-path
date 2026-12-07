"use client";

/**
 * Kartu Praktikum di bawah Bekal (0058).
 *
 * Tiap grup quest berbekal punya satu tugas praktik dengan kriteria. Pengguna
 * mengerjakannya di luar aplikasi, lalu mengirim laporan dan (kalau ada)
 * tautan hasilnya. Yang memeriksa adalah reviewer dari tim Navika, bukan
 * model bahasa: statusnya "Menunggu review" sampai reviewer memutuskan lulus
 * atau meminta revisi dengan catatan. Yang direvisi boleh dikirim ulang.
 *
 * Draf laporan disimpan di localStorage, dengan alasan yang sama seperti draf
 * jawaban quest: mengerjakannya berarti meninggalkan halaman ini.
 */

import { useState } from "react";
import Link from "next/link";
import { Check, ClipboardCheck, ExternalLink, Loader2, Star, X } from "lucide-react";
import { pesanGalat } from "@/lib/quest";
import {
  LABEL_STATUS,
  MAKS_LAPORAN,
  MIN_LAPORAN,
  kirimPraktikum,
  tautanAman,
  type KirimanPraktikum,
  type Praktikum,
} from "@/lib/questPraktik";
import { ROUTES } from "@/lib/routes";

const kunciDraf = (slug: string, kode: string) => `navika.praktikum.${slug}.${kode}`;

function bacaDraf(kunci: string): string {
  try {
    return window.localStorage.getItem(kunci) ?? "";
  } catch {
    return "";
  }
}

function tulisDraf(kunci: string, isi: string) {
  try {
    if (isi) window.localStorage.setItem(kunci, isi);
    else window.localStorage.removeItem(kunci);
  } catch {
    // penyimpanan diblokir: draf hanya hidup selama halaman terbuka
  }
}

function Bintang({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`size-4 ${i <= n ? "fill-amber-400 text-amber-400" : "text-slate-300"}`}
          aria-hidden
        />
      ))}
    </span>
  );
}

function Kriteria({ p, k }: { p: Praktikum; k: KirimanPraktikum | null }) {
  // Setelah diperiksa, tiap kriteria membawa tandanya.
  const diperiksa = k?.ulasan?.kriteria?.length ? k.ulasan.kriteria : null;
  const butir = diperiksa ?? p.kriteria.map((teks) => ({ teks, terpenuhi: null }));
  if (butir.length === 0) return null;
  return (
    <div>
      <p className="text-[12px] font-semibold text-violet-700">Kriteria lulus</p>
      <ul className="mt-1.5 space-y-1.5">
        {butir.map((b) => (
          <li key={b.teks} className="flex items-start gap-2 text-[13.5px] leading-snug text-slate-700">
            <span
              className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${
                b.terpenuhi === true
                  ? "bg-emerald-500 text-white"
                  : b.terpenuhi === false
                    ? "bg-rose-500 text-white"
                    : "border border-slate-300"
              }`}
              aria-hidden
            >
              {b.terpenuhi === true && <Check className="size-3" />}
              {b.terpenuhi === false && <X className="size-3" />}
            </span>
            <span>
              {b.teks}
              {b.terpenuhi === true && <span className="sr-only"> (terpenuhi)</span>}
              {b.terpenuhi === false && <span className="sr-only"> (belum terpenuhi)</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PraktikumQuest({
  slug,
  kode,
  awal,
}: {
  slug: string;
  kode: string;
  awal: Praktikum;
}) {
  const draf = kunciDraf(slug, kode);
  const [kiriman, setKiriman] = useState<KirimanPraktikum | null>(awal.kiriman);
  const [menulis, setMenulis] = useState(false);
  const [laporan, setLaporan] = useState("");
  const [tautan, setTautan] = useState("");
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const status = kiriman?.status ?? null;
  const panjang = laporan.trim().length;
  const kurang = panjang < MIN_LAPORAN;
  const tautanSalah = tautan.trim() !== "" && !tautanAman(tautan.trim());

  function bukaForm() {
    // Draf didahulukan; kalau tidak ada, mulai dari kiriman yang terakhir.
    setLaporan(bacaDraf(draf) || kiriman?.laporan || "");
    setTautan(kiriman?.tautan ?? "");
    setGalat(null);
    setMenulis(true);
  }

  function ubahLaporan(isi: string) {
    const v = isi.slice(0, MAKS_LAPORAN);
    setLaporan(v);
    tulisDraf(draf, v);
  }

  async function kirim() {
    setProses(true);
    setGalat(null);
    try {
      setKiriman(await kirimPraktikum(slug, kode, laporan, tautan));
      tulisDraf(draf, "");
      setMenulis(false);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  }

  const label = status ? LABEL_STATUS[status] : null;
  const bukti = tautanAman(kiriman?.tautan);

  return (
    <section
      aria-label="Praktikum"
      className="mt-4 rounded-[20px] border border-violet-100 bg-white px-4 py-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#EEEAFE] text-violet-700">
          <ClipboardCheck className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-slate-900">Praktikum</p>
          <p className="text-[12px] text-slate-500">
            +{awal.xp} XP setelah lulus review dari tim Navika
          </p>
        </div>
        {label && (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ${label.kelas}`}
          >
            {label.teks}
          </span>
        )}
      </div>

      <div className="mt-3.5 space-y-3.5">
        <p className="rounded-2xl bg-[#EEEAFE] px-3.5 py-3 text-[13.5px] leading-relaxed text-slate-800">
          {awal.tantangan}
        </p>

        <Kriteria p={awal} k={kiriman} />

        {status === "REVISI" && kiriman?.ulasan?.catatan && (
          <div className="rounded-2xl bg-rose-50 px-3.5 py-3">
            <p className="text-[12px] font-semibold text-rose-700">Catatan reviewer</p>
            <p className="mt-0.5 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-800">
              {kiriman.ulasan.catatan}
            </p>
          </div>
        )}

        {status === "LULUS" && (
          <div className="rounded-2xl bg-emerald-50 px-3.5 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-emerald-800">
                Lulus review. +{awal.xp} XP
              </p>
              {kiriman?.ulasan?.bintang ? <Bintang n={kiriman.ulasan.bintang} /> : null}
            </div>
            {kiriman?.ulasan?.catatan && (
              <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-800">
                {kiriman.ulasan.catatan}
              </p>
            )}
            <Link
              href={ROUTES.portofolio}
              className="mt-2 inline-block text-[13px] font-semibold text-[#7033FF]"
            >
              Lihat di Portofolio
            </Link>
          </div>
        )}

        {status === "MENUNGGU" && !menulis && (
          <p className="text-[13px] leading-relaxed text-slate-600">
            Kirimanmu sudah masuk antrean reviewer. Hasilnya muncul di sini dan di notifikasi.
            {kiriman && kiriman.percobaan > 1 ? ` Ini kiriman ke-${kiriman.percobaan}.` : ""}
          </p>
        )}

        {kiriman && !menulis && (
          <details className="rounded-2xl bg-slate-50 px-3.5 py-2.5">
            <summary className="cursor-pointer text-[13px] font-medium text-slate-700">
              Lihat kirimanmu
            </summary>
            <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">
              {kiriman.laporan}
            </p>
            {bukti && (
              <a
                href={bukti}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 break-all text-[13px] font-medium text-[#7033FF]"
              >
                <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                {bukti}
              </a>
            )}
          </details>
        )}

        {menulis && (
          <div className="space-y-3">
            <div>
              <label htmlFor={`laporan-${kode}`} className="text-[13px] font-semibold text-slate-900">
                Laporan singkat
              </label>
              <textarea
                id={`laporan-${kode}`}
                value={laporan}
                onChange={(e) => ubahLaporan(e.target.value)}
                rows={6}
                placeholder="Apa yang kamu buat, langkah yang kamu ambil, dan apa yang kamu pelajari."
                className="mt-1.5 w-full resize-y rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[14px] leading-relaxed text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-violet-500"
              />
              <p className={`mt-1 text-[12px] ${kurang ? "text-slate-500" : "text-emerald-600"}`}>
                {kurang
                  ? `Minimal ${MIN_LAPORAN} karakter (${panjang}/${MIN_LAPORAN}).`
                  : "Cukup. Makin rinci, makin mudah reviewer memeriksanya."}
              </p>
            </div>
            <div>
              <label htmlFor={`tautan-${kode}`} className="text-[13px] font-semibold text-slate-900">
                Tautan hasil (opsional)
              </label>
              <input
                id={`tautan-${kode}`}
                type="url"
                inputMode="url"
                value={tautan}
                onChange={(e) => setTautan(e.target.value.slice(0, 500))}
                placeholder="https://… (Google Drive, Docs, Canva, GitHub, dan sejenisnya)"
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-violet-500"
              />
              {tautanSalah && (
                <p className="mt-1 text-[12px] text-rose-600">
                  Tautan harus diawali http:// atau https:// dan tanpa spasi.
                </p>
              )}
              <p className="mt-1 text-[12px] leading-snug text-slate-500">
                Pastikan tautannya bisa dibuka orang lain. Reviewer melihat laporan dan tautan ini,
                tidak melihat nama atau emailmu.
              </p>
            </div>
            {galat && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700">
                {galat}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={kirim}
                disabled={proses || kurang || tautanSalah}
                className="inline-flex items-center gap-2 rounded-full bg-[#7033FF] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-violet-700 disabled:bg-violet-300"
              >
                {proses && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {status === "REVISI" ? "Kirim ulang" : "Kirim ke reviewer"}
              </button>
              <button
                type="button"
                onClick={() => setMenulis(false)}
                disabled={proses}
                className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-[14px] font-medium text-slate-900 transition-colors hover:bg-slate-50"
              >
                Nanti dulu
              </button>
            </div>
          </div>
        )}

        {!menulis && status !== "LULUS" && (
          awal.terbuka ? (
            <button
              type="button"
              onClick={bukaForm}
              className={
                status === "MENUNGGU"
                  ? "rounded-full border border-slate-200 bg-white px-5 py-2.5 text-[14px] font-medium text-slate-900 transition-colors hover:bg-slate-50"
                  : "rounded-full bg-[#7033FF] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-violet-700"
              }
            >
              {status === "MENUNGGU"
                ? "Perbaiki kiriman"
                : status === "REVISI"
                  ? "Perbaiki dan kirim ulang"
                  : "Kirim hasil praktikum"}
            </button>
          ) : (
            <p className="text-[13px] text-slate-500">
              Praktikum bisa dikirim setelah grup quest ini terbuka.
            </p>
          )
        )}
      </div>
    </section>
  );
}
