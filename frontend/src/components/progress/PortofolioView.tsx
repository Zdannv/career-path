"use client";

/**
 * Layar Portofolio (migrasi 0054).
 *
 * Jawaban quest dikumpulkan jadi satu dokumen "bukti kesiapan": apa yang sudah
 * dipelajari, ditulis dengan kata-kata pengguna sendiri, urut tahap Journey.
 * Inilah satu-satunya hal di Navika yang nilainya bertambah tiap kali pengguna
 * kembali, tanpa bergantung pada hadiah: makin banyak quest, makin tebal.
 *
 * Membagikannya lewat cetak (Simpan sebagai PDF dari dialog cetak peramban)
 * atau salinan teks. Sengaja tidak ada tautan publik; alasannya di 0054.
 *
 * Tampilan cetaknya bertumpu pada aturan @media print di globals.css yang
 * menyembunyikan nav, header, dan button. Karena itu kop dokumennya memakai
 * <section>, bukan <header>, dan tautan yang hanya berguna di layar diberi
 * print:hidden.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CircleCheck, Copy, Printer } from "@/components/ikon";
import { AppTopNav } from "@/components/explore/AppNav";
import {
  ambilPortofolio,
  kelompokkan,
  sebagaiTeks,
  type EntriPortofolio,
  type Portofolio,
} from "@/lib/portofolio";
import { ambilPraktikumLulus, tautanAman, type PraktikumLulus } from "@/lib/questPraktik";
import { ROUTES, sertifikatPath } from "@/lib/routes";
import { siteUrl } from "@/lib/siteUrl";
import { hariIniIso, tanggalDariWaktu, tanggalPanjang } from "@/lib/tanggal";

function Angka({ nilai, label }: { nilai: string; label: string }) {
  return (
    <div className="flex-1 rounded-2xl border border-slate-200 bg-white px-3 py-3.5 text-center shadow-sm print:shadow-none">
      <p className="text-[20px] font-bold tracking-tight text-slate-900">{nilai}</p>
      <p className="mt-0.5 text-[12.5px] leading-snug text-slate-500">{label}</p>
    </div>
  );
}

function Entri({ e }: { e: EntriPortofolio }) {
  return (
    <li className="break-inside-avoid">
      <p className="text-[14.5px] font-medium leading-snug text-slate-900">{e.teks}</p>
      {e.jawaban ? (
        <p className="mt-2 whitespace-pre-line rounded-xl bg-[#FAFAFA] px-3.5 py-3 text-[13.5px] leading-relaxed text-slate-700 print:border print:border-slate-200 print:bg-white">
          {e.jawaban}
        </p>
      ) : (
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-emerald-600">
          <CircleCheck className="size-4" aria-hidden />
          Sudah dijalani
        </p>
      )}
      {e.waktu && (
        <p className="mt-1.5 text-[12px] text-slate-400">Selesai {tanggalDariWaktu(e.waktu)}</p>
      )}
    </li>
  );
}

export default function PortofolioView() {
  const router = useRouter();
  const [data, setData] = useState<Portofolio | null>(null);
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [tersalin, setTersalin] = useState(false);
  // Praktikum yang lulus review (0058). Kosong kalau belum ada atau migrasinya belum jalan.
  const [praktikum, setPraktikum] = useState<PraktikumLulus[]>([]);

  useEffect(() => {
    let batal = false;
    void ambilPraktikumLulus().then((p) => {
      if (!batal) setPraktikum(p);
    });
    ambilPortofolio()
      .then((d) => {
        if (!batal) setData(d);
      })
      .catch(() => {
        if (!batal) setGalat("Gagal memuat portofolio. Coba muat ulang halaman.");
      })
      .finally(() => {
        if (!batal) setMuat(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  function kembali() {
    if (window.history.length > 1) router.back();
    else router.push(ROUTES.progress);
  }

  async function salin() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(sebagaiTeks(data, praktikum));
      setGalat(null);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 3000);
    } catch {
      setGalat("Peramban menolak menyalin. Pakai tombol Cetak lalu pilih Simpan sebagai PDF.");
    }
  }

  const kelompok = data ? kelompokkan(data.entri) : [];
  const studi = data ? [data.jenjang, data.jurusan].filter(Boolean).join(" · ") : "";

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={kembali}
            aria-label="Kembali"
            className="-ml-1 rounded-full p-1.5 text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <p className="text-[14.5px] font-semibold text-slate-900">Portofolio</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-5 sm:px-6 print:max-w-none print:px-0 print:pt-0">
        {galat && (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700 print:hidden">
            {galat}
          </p>
        )}

        {muat ? (
          <div className="space-y-4" aria-busy>
            <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : !data ? (
          !galat && (
            <p className="mt-6 rounded-2xl border border-slate-200 px-5 py-8 text-center text-[13.5px] text-slate-500">
              Portofoliomu belum bisa dibaca. Coba muat ulang halaman.
            </p>
          )
        ) : data.career_id == null ? (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
            <h1 className="text-[16px] font-bold text-slate-900">Portofolio belum bisa disusun</h1>
            <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
              Portofolio berisi jawaban quest untuk profesi yang Kamu tuju. Pilih profesinya dulu di
              Explore.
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
            {/* Kop dokumen. <section>, bukan <header>: header disembunyikan saat dicetak. */}
            <section className="rounded-2xl bg-[#EFEBFB] p-5 print:rounded-none print:bg-white print:p-0">
              <p className="text-[12px] font-bold text-violet-600">Portofolio kesiapan karier</p>
              <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight text-slate-900">
                {data.nama}
              </h1>
              <p className="mt-1 text-[14.5px] text-slate-700">
                Menuju <strong className="font-semibold text-slate-900">{data.career_name}</strong>
              </p>
              {studi && <p className="mt-0.5 text-[13px] text-slate-500">{studi}</p>}

              <div className="mt-4 flex gap-2.5">
                <Angka
                  nilai={`${data.n_quest_selesai}/${data.n_quest_total}`}
                  label={`Quest selesai (${data.total_persen}%)`}
                />
                <Angka nilai={String(data.n_jawaban)} label="Jawaban tertulis" />
                <Angka nilai={String(data.badge.length)} label="Badge terbuka" />
              </div>
            </section>

            {data.n_quest_selesai === 0 ? (
              <div className="mt-5 rounded-2xl bg-[#FAFAFA] px-5 py-7 text-center">
                <h2 className="text-[16px] font-bold text-slate-900">Halaman pertamanya menunggu</h2>
                <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
                  Tiap quest yang Kamu selesaikan menambah satu jawaban ke sini. Mulai dari quest
                  pertama; 10 sampai 20 menit cukup.
                </p>
                <Link
                  href={ROUTES.quest}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
                >
                  Buka Quest
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-full bg-[#7033FF] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
                  >
                    <Printer className="size-4" aria-hidden />
                    Cetak / simpan PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => void salin()}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-[13.5px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    {tersalin ? (
                      <Check className="size-4 text-emerald-500" aria-hidden />
                    ) : (
                      <Copy className="size-4" aria-hidden />
                    )}
                    {tersalin ? "Tersalin" : "Salin sebagai teks"}
                  </button>
                </div>
                <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-400 print:hidden">
                  Hanya Kamu yang bisa melihat halaman ini. Untuk membagikannya, cetak atau salin
                  sendiri, misalnya ke CV, formulir beasiswa, atau guru BK.
                </p>

                {kelompok.map((k) => (
                  <section key={k.tahap} className="mt-7">
                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">{k.tahap}</h2>
                    <div className="mt-3 space-y-3">
                      {k.bagian.map((b) => (
                        <article
                          key={b.kunci}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:shadow-none"
                        >
                          <p className="text-[12.5px] font-medium text-violet-600">{b.label}</p>
                          <h3 className="mt-0.5 text-[16px] font-semibold leading-snug text-slate-900">
                            {b.judul}
                          </h3>
                          {b.subjudul && (
                            <p className="mt-0.5 text-[13px] text-slate-500">{b.subjudul}</p>
                          )}
                          <ul className="mt-3.5 space-y-4 border-t border-slate-100 pt-3.5">
                            {b.entri.map((e) => (
                              <Entri key={e.key} e={e} />
                            ))}
                          </ul>
                        </article>
                      ))}
                    </div>
                  </section>
                ))}

                {praktikum.length > 0 && (
                  <section className="mt-7">
                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                      Praktikum yang lulus review
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
                      Hasil kerja yang sudah diperiksa reviewer tim Navika terhadap kriterianya.
                    </p>
                    <div className="mt-3 space-y-3">
                      {praktikum.map((x) => {
                        const bukti = tautanAman(x.tautan);
                        return (
                          <article
                            key={x.id}
                            className="break-inside-avoid rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:shadow-none"
                          >
                            <p className="text-[12.5px] font-medium text-violet-600">
                              {x.jenis} · lulus {tanggalDariWaktu(x.waktu)}
                              {x.bintang ? ` · ${x.bintang} dari 5 bintang` : ""}
                            </p>
                            <h3 className="mt-0.5 text-[16px] font-semibold leading-snug text-slate-900">
                              {x.judul}
                            </h3>
                            <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
                              Tugas: {x.tantangan}
                            </p>
                            <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-slate-800">
                              {x.laporan}
                            </p>
                            {bukti && (
                              <a
                                href={bukti}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-block break-all text-[13px] font-medium text-[#7033FF]"
                              >
                                {bukti}
                              </a>
                            )}
                            {/* Alamatnya ditulis utuh supaya tetap terbaca di versi cetak. */}
                            {x.sertifikat && (
                              <p className="mt-2 text-[12.5px] leading-snug text-slate-500">
                                Sertifikat:{" "}
                                <Link
                                  href={sertifikatPath(x.sertifikat)}
                                  className="break-all font-medium text-[#7033FF]"
                                >
                                  {siteUrl(sertifikatPath(x.sertifikat)).replace(/^https?:\/\//, "")}
                                </Link>
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                {data.badge.length > 0 && (
                  <section className="mt-7 break-inside-avoid">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-[17px] font-bold tracking-tight text-slate-900">Pencapaian</h2>
                      <Link
                        href={ROUTES.pencapaian}
                        className="text-[13px] font-semibold text-violet-600 transition-colors hover:text-violet-700 print:hidden"
                      >
                        Lihat semua
                      </Link>
                    </div>
                    <ul className="mt-3 space-y-2.5">
                      {data.badge.map((b) => (
                        <li key={b.kode} className="flex items-center gap-3.5 rounded-2xl bg-[#FAFAFA] p-3">
                          <Image
                            src={b.gambar}
                            alt=""
                            width={420}
                            height={480}
                            className="h-14 w-auto shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[15px] font-semibold text-slate-900">{b.nama}</h3>
                            <p className="mt-0.5 text-[13px] leading-snug text-slate-500">{b.deskripsi}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <p className="mt-8 hidden text-[11.5px] text-slate-400 print:block">
                  Disusun dengan Navika dari jawaban quest {data.nama}. Dicetak{" "}
                  {tanggalPanjang(hariIniIso())}.
                </p>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
