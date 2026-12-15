"use client";

/**
 * Kartu Praktikum: langkah terakhir sebuah grup quest (0058, urutannya 0059).
 *
 * Tiap grup quest berbekal punya satu tugas praktik dengan kriteria. Urutannya
 * belajar dulu, baru praktik: kartu ini tampil di bawah daftar quest dan
 * terkunci sampai semua quest grup itu selesai. Selama terkunci, tugasnya
 * tetap bisa diintip supaya pengguna tahu apa yang menunggu di akhir.
 *
 * Setelah terbuka, pengguna mengerjakannya di luar aplikasi lalu mengirim
 * laporan dan (kalau ada) tautan hasilnya. Yang memeriksa adalah reviewer dari
 * tim Navika, bukan model bahasa: statusnya "Menunggu review" sampai reviewer
 * memutuskan lulus atau meminta revisi dengan catatan. Yang direvisi boleh
 * dikirim ulang. Yang lulus mendapat sertifikat (0060) yang tautannya tampil
 * di sini.
 *
 * Boleh dikirim atau belum diputuskan database (`bisa`, `alasan`). Kirimannya
 * dipegang layar grup, bukan kartu ini, karena penanda alur di atas halaman
 * ikut menampilkan statusnya.
 *
 * Draf laporan disimpan di localStorage, dengan alasan yang sama seperti draf
 * jawaban quest: mengerjakannya berarti meninggalkan halaman ini.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Check, ClipboardCheck, ExternalLink, Loader2, Lock, Star, X } from "@/components/ikon";
import { JudulLangkah } from "@/components/quest/AlurGrup";
import { pesanGalat } from "@/lib/quest";
import {
  LABEL_STATUS,
  MAKS_LAPORAN,
  MIN_LAPORAN,
  bisaKirim,
  kirimPraktikum,
  tautanAman,
  type KirimanPraktikum,
  type Praktikum,
  type StatusPraktikum,
} from "@/lib/questPraktik";
import { ROUTES, sertifikatPath } from "@/lib/routes";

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
          weight={i <= n ? "fill" : "duotone"}
          className={`size-4 ${i <= n ? "text-amber-400" : "text-slate-300"}`}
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

/**
 * Apa yang terjadi setelah praktikum dikirim, dan sudah sampai mana:
 * kirim, direview tim Navika, lalu lulus dan mendapat sertifikat.
 */
function Jejak({ status }: { status: StatusPraktikum | null }) {
  type Titik = { teks: string; rupa: "selesai" | "kini" | "tunggu" | "revisi" | "nanti" };
  const titik: Titik[] = [
    { teks: status === "REVISI" ? "Kirim ulang" : "Kirim hasil", rupa: !status || status === "REVISI" ? "kini" : "selesai" },
    {
      teks: status === "REVISI" ? "Diminta revisi" : "Direview tim Navika",
      rupa: status === "MENUNGGU" ? "tunggu" : status === "REVISI" ? "revisi" : status === "LULUS" ? "selesai" : "nanti",
    },
    { teks: "Sertifikat", rupa: status === "LULUS" ? "selesai" : "nanti" },
  ];
  const bulat: Record<Titik["rupa"], string> = {
    selesai: "bg-emerald-500 text-white",
    kini: "bg-[#7033FF] text-white",
    tunggu: "bg-amber-400 text-white",
    revisi: "bg-rose-500 text-white",
    nanti: "border border-slate-300 bg-white",
  };
  const tulis: Record<Titik["rupa"], string> = {
    selesai: "text-slate-500",
    kini: "font-semibold text-violet-700",
    tunggu: "font-semibold text-amber-700",
    revisi: "font-semibold text-rose-700",
    nanti: "text-slate-400",
  };
  return (
    <ol aria-label="Tahap praktikum" className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
      {titik.map((t, i) => (
        <li key={t.teks} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden className="h-px w-3 bg-slate-300" />}
          <span className={`grid size-4 shrink-0 place-items-center rounded-full ${bulat[t.rupa]}`} aria-hidden>
            {t.rupa === "selesai" && <Check className="size-3" />}
          </span>
          <span
            className={tulis[t.rupa]}
            aria-current={t.rupa === "kini" || t.rupa === "tunggu" || t.rupa === "revisi" ? "step" : undefined}
          >
            {t.teks}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function PraktikumQuest({
  slug,
  kode,
  praktikum,
  onKiriman,
  langkah,
}: {
  slug: string;
  kode: string;
  praktikum: Praktikum;
  /** Kiriman baru atau yang diperbarui, supaya layar grup ikut tahu statusnya. */
  onKiriman: (k: KirimanPraktikum) => void;
  /** Judul kecil di atas kartu, mis. "Langkah 3 · Praktikum". */
  langkah?: string;
}) {
  const draf = kunciDraf(slug, kode);
  const kiriman = praktikum.kiriman;
  const [menulis, setMenulis] = useState(false);
  const [laporan, setLaporan] = useState("");
  const [tautan, setTautan] = useState("");
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  // Notifikasi hasil review menautkan ke sini dengan #praktikum. Kartu ini
  // baru ada setelah datanya dimuat, jadi peramban tidak menggulir sendiri.
  useEffect(() => {
    if (window.location.hash === "#praktikum") {
      document.getElementById("praktikum")?.scrollIntoView({ block: "start" });
    }
  }, []);

  const status = kiriman?.status ?? null;
  const bisa = bisaKirim(praktikum);
  // Belum pernah mengirim dan belum boleh: quest grup ini belum selesai semua.
  const terkunci = !kiriman && !bisa;
  const nQuest = praktikum.n_quest ?? 0;
  const nSelesai = Math.min(praktikum.n_selesai ?? 0, nQuest);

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
      onKiriman(await kirimPraktikum(slug, kode, laporan, tautan));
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
  // Giliran pengguna bertindak: kartu diberi bingkai yang lebih tegas.
  const giliran = !terkunci && (!status || status === "REVISI");

  return (
    <div id="praktikum" className="scroll-mt-28">
      {langkah && <JudulLangkah teks={langkah} ket="Direview tim Navika" />}
      <section
        aria-label="Praktikum"
        className={`rounded-[20px] border px-4 py-4 ${langkah ? "" : "mt-4"} ${
          terkunci
            ? "border-slate-200 bg-slate-50"
            : giliran
              ? "border-violet-300 bg-white shadow-[0_0_0_4px_rgba(112,51,255,0.08)]"
              : "border-violet-100 bg-white"
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-full ${
              terkunci ? "bg-slate-200 text-slate-500" : "bg-[#EEEAFE] text-violet-700"
            }`}
          >
            {terkunci ? (
              <Lock className="size-4" aria-hidden />
            ) : (
              <ClipboardCheck className="size-4" aria-hidden />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className={`text-[15px] font-bold ${terkunci ? "text-slate-600" : "text-slate-900"}`}>
              Praktikum
            </p>
            <p className="text-[12px] text-slate-500">
              +{praktikum.xp} XP dan sertifikat setelah lulus review tim Navika
            </p>
          </div>
          {terkunci ? (
            <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11.5px] font-medium text-slate-600">
              Terkunci
            </span>
          ) : (
            label && (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ${label.kelas}`}
              >
                {label.teks}
              </span>
            )
          )}
        </div>

        {terkunci ? (
          <div className="mt-3.5 space-y-3">
            <div className="rounded-2xl bg-white px-3.5 py-3 ring-1 ring-slate-200">
              <p className="text-[13.5px] leading-snug text-slate-700">
                {praktikum.alasan ?? "Selesaikan semua quest di grup ini untuk membuka praktikum."}
              </p>
              {nQuest > 0 && (
                <div className="mt-2.5 flex items-center gap-2.5">
                  <div
                    role="progressbar"
                    aria-label="Quest selesai di grup ini"
                    aria-valuemin={0}
                    aria-valuemax={nQuest}
                    aria-valuenow={nSelesai}
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className="h-full rounded-full bg-[#7033FF] transition-[width]"
                      style={{ width: `${(nSelesai / nQuest) * 100}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-[12px] font-medium text-slate-600">
                    {nSelesai} dari {nQuest} quest
                  </span>
                </div>
              )}
            </div>
            <details className="rounded-2xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200">
              <summary className="cursor-pointer text-[13px] font-medium text-slate-700">
                Intip tugas praktikumnya
              </summary>
              <div className="mt-2 space-y-3 pb-1">
                <p className="text-[13.5px] leading-relaxed text-slate-700">{praktikum.tantangan}</p>
                <Kriteria p={praktikum} k={null} />
              </div>
            </details>
          </div>
        ) : (
          <div className="mt-3.5 space-y-3.5">
            <Jejak status={status} />

            {!status && !menulis && (
              <p className="text-[13.5px] leading-relaxed text-slate-700">
                Semua quest di grup ini sudah selesai. Sekarang praktikkan: kerjakan tugas di bawah,
                lalu kirim hasilnya untuk diperiksa.
              </p>
            )}

            <p className="rounded-2xl bg-[#EEEAFE] px-3.5 py-3 text-[13.5px] leading-relaxed text-slate-800">
              {praktikum.tantangan}
            </p>

            <Kriteria p={praktikum} k={kiriman} />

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
                    Lulus review. +{praktikum.xp} XP
                  </p>
                  {kiriman?.ulasan?.bintang ? <Bintang n={kiriman.ulasan.bintang} /> : null}
                </div>
                {kiriman?.ulasan?.catatan && (
                  <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-800">
                    {kiriman.ulasan.catatan}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  {kiriman?.sertifikat && (
                    <Link
                      href={sertifikatPath(kiriman.sertifikat)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#7033FF] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-violet-700"
                    >
                      <Award className="size-4" aria-hidden />
                      Lihat sertifikat
                    </Link>
                  )}
                  <Link href={ROUTES.portofolio} className="text-[13px] font-semibold text-[#7033FF]">
                    Lihat di Portofolio
                  </Link>
                </div>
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

            {!menulis &&
              status !== "LULUS" &&
              (bisa ? (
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
                praktikum.alasan && <p className="text-[13px] text-slate-500">{praktikum.alasan}</p>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
