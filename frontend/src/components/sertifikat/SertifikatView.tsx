"use client";

/**
 * Halaman satu sertifikat praktikum (0060): lembar sertifikat dan buktinya
 * bahwa kode itu memang terdaftar di Navika.
 *
 * Dibuka dua macam orang. Pemiliknya, yang ingin menyimpan atau membagikan;
 * dan orang yang diberi tautannya (perekrut, dosen), yang ingin tahu apakah
 * sertifikat ini asli. Keduanya melihat lembar yang sama; pemilik mendapat
 * sedikit petunjuk tambahan.
 *
 * Tidak ada berkas PDF yang dibuat server. "Simpan PDF" memakai cetak
 * peramban: lembarnya diatur untuk A4 mendatar, dan semua yang bukan lembar
 * disembunyikan saat dicetak.
 *
 * Halaman ini publik, jadi yang tampil hanya yang dikirim sertifikat_publik():
 * nama, profesi, judul dan tugas praktikum, kriteria, tanggal. Laporan dan
 * tautan hasil praktikum tidak pernah sampai ke sini.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Check, Link2, Loader2, Printer } from "@/components/ikon";
import { ROUTES, sertifikatPath } from "@/lib/routes";
import { ambilSertifikat, rapikanKode, type Sertifikat } from "@/lib/sertifikat";
import { siteUrl } from "@/lib/siteUrl";
import { tanggalDariWaktu } from "@/lib/tanggal";

type Keadaan =
  | { tahap: "muat" }
  | { tahap: "tiada" }
  | { tahap: "galat" }
  | { tahap: "ada"; s: Sertifikat };

function Lembar({ s, alamat }: { s: Sertifikat; alamat: string }) {
  return (
    <article
      aria-label={`Sertifikat praktikum ${s.judul}`}
      className="rounded-[24px] border border-slate-200 bg-white p-2 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none"
    >
      <div className="flex flex-col rounded-[18px] border-2 border-[#7033FF] px-6 py-8 sm:px-12 sm:py-11 print:min-h-[186mm] print:rounded-none print:px-12 print:py-10">
        <div className="flex items-center justify-between gap-4">
          <Image
            src="/navika-logo.png"
            alt="Navika"
            width={101}
            height={32}
            priority
            className="h-7 w-auto"
          />
          <p className="text-right text-[12px] font-semibold tracking-[0.08em] text-violet-700">
            SERTIFIKAT PRAKTIKUM
          </p>
        </div>

        <div className="mt-9 sm:mt-12">
          <p className="text-[13px] text-slate-500">Diberikan kepada</p>
          <p className="mt-1 text-[28px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[40px]">
            {s.nama ?? "Nama belum diisi"}
          </p>

          <p className="mt-6 text-[13px] text-slate-500">atas kelulusan praktikum</p>
          <h1 className="mt-1 text-[20px] font-semibold leading-snug text-slate-900 sm:text-[26px]">
            {s.judul}
          </h1>
          <p className="mt-1.5 text-[14px] text-slate-600">
            {s.jenis} · untuk profesi {s.profesi}
          </p>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <p className="text-[12px] font-semibold text-violet-700">Tugas yang dikerjakan</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-slate-700">{s.tantangan}</p>
          </div>
          {s.kriteria.length > 0 && (
            <div>
              <p className="text-[12px] font-semibold text-violet-700">Kriteria yang dipenuhi</p>
              <ul className="mt-1 space-y-1">
                {s.kriteria.map((k) => (
                  <li key={k} className="flex items-start gap-2 text-[13.5px] leading-snug text-slate-700">
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <p className="mt-7 text-[13px] leading-relaxed text-slate-600">
          Di Navika, praktikum dikerjakan setelah quest belajarnya selesai, lalu hasilnya diperiksa
          reviewer dari tim Navika terhadap kriteria di atas.
        </p>

        <div className="mt-auto">
          <dl className="mt-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-slate-200 pt-5">
            <div>
              <dt className="text-[11.5px] text-slate-500">Terbit</dt>
              <dd className="text-[14px] font-semibold text-slate-900">{tanggalDariWaktu(s.terbit_at)}</dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-slate-500">Kode sertifikat</dt>
              <dd className="font-mono text-[14px] font-semibold text-slate-900">{s.kode}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11.5px] text-slate-500">Verifikasi di</dt>
              <dd className="break-all text-[12.5px] text-slate-700">{alamat.replace(/^https?:\/\//, "")}</dd>
            </div>
          </dl>
          <p className="mt-4 text-[11px] leading-snug text-slate-400">
            Sertifikat ini menandai kelulusan satu praktikum di Navika. Bukan sertifikasi kompetensi
            atau lisensi profesi.
          </p>
        </div>
      </div>
    </article>
  );
}

function Bingkai({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 print:min-h-0 print:bg-white">
      {/* Lembarnya A4 mendatar; margin halaman diatur di sini, bukan di lembar. */}
      <style>{`@media print { @page { size: A4 landscape; margin: 10mm; } }`}</style>
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href={ROUTES.landing} aria-label="Navika, ke halaman depan">
            <Image src="/navika-logo.png" alt="Navika" width={101} height={32} className="h-7 w-auto" />
          </Link>
          <Link href={ROUTES.sertifikat} className="text-[13px] font-medium text-violet-700">
            Cek kode lain
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}

export default function SertifikatView({ kode }: { kode: string }) {
  const rapi = rapikanKode(kode);
  const [k, setK] = useState<Keadaan>(() => (rapi ? { tahap: "muat" } : { tahap: "tiada" }));
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    if (!rapi) return;
    let batal = false;
    ambilSertifikat(rapi)
      .then((s) => {
        if (!batal) setK(s ? { tahap: "ada", s } : { tahap: "tiada" });
      })
      .catch(() => {
        if (!batal) setK({ tahap: "galat" });
      });
    return () => {
      batal = true;
    };
  }, [rapi]);

  if (k.tahap === "muat") {
    return (
      <Bingkai>
        <div className="flex min-h-[50vh] items-center justify-center" aria-busy>
          <Loader2 className="size-7 animate-spin text-violet-600" aria-hidden />
          <span className="sr-only">Memeriksa sertifikat…</span>
        </div>
      </Bingkai>
    );
  }

  if (k.tahap !== "ada") {
    return (
      <Bingkai>
        <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
          <h1 className="text-[17px] font-bold text-slate-900">
            {k.tahap === "galat" ? "Sertifikat belum bisa diperiksa" : "Sertifikat tidak ditemukan"}
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-500">
            {k.tahap === "galat"
              ? "Koneksi ke Navika terputus. Muat ulang halaman ini untuk mencoba lagi."
              : "Kode ini tidak terdaftar di Navika. Periksa lagi kodenya: bentuknya NVK-XXXX-XXXX-XXXX-XXXX."}
          </p>
          <Link
            href={ROUTES.sertifikat}
            className="mt-5 inline-flex rounded-full bg-[#7033FF] px-5 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-violet-700"
          >
            Cek kode lain
          </Link>
        </div>
      </Bingkai>
    );
  }

  const s = k.s;
  const alamat = siteUrl(sertifikatPath(s.kode));

  async function salin() {
    try {
      await navigator.clipboard.writeText(alamat);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 3000);
    } catch {
      // Peramban menolak: alamatnya tetap terbaca di lembar dan di bilah alamat.
    }
  }

  return (
    <Bingkai>
      <p className="flex items-start gap-2.5 rounded-2xl bg-emerald-50 px-4 py-3 text-[13.5px] leading-snug text-emerald-900 print:hidden">
        <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
        <span>
          <span className="font-semibold">Sertifikat ini terdaftar di Navika.</span> Kode {s.kode},
          terbit {tanggalDariWaktu(s.terbit_at)}.
        </span>
      </p>

      {s.milik_saya && !s.nama && (
        <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] leading-snug text-amber-900 print:hidden">
          Namamu belum diisi, jadi belum tercetak di sertifikat.{" "}
          <Link href={ROUTES.profil} className="font-semibold underline">
            Isi nama di Profil
          </Link>
          , lalu buka lagi halaman ini.
        </p>
      )}

      <div className="mt-4 print:mt-0">
        <Lembar s={s} alamat={alamat} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full bg-[#7033FF] px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-violet-700"
        >
          <Printer className="size-4" aria-hidden />
          Cetak atau simpan PDF
        </button>
        <button
          type="button"
          onClick={salin}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-[14px] font-medium text-slate-900 transition-colors hover:bg-slate-50"
        >
          <Link2 className="size-4" aria-hidden />
          {tersalin ? "Tautan tersalin" : "Salin tautan"}
        </button>
        <span className="sr-only" aria-live="polite">
          {tersalin ? "Tautan sertifikat tersalin." : ""}
        </span>
        {s.milik_saya && (
          <Link
            href={ROUTES.progress}
            className="ml-auto inline-flex items-center px-2 py-2.5 text-[13.5px] font-medium text-violet-700 hover:underline"
          >
            Semua sertifikatku
          </Link>
        )}
      </div>

      <p className="mt-4 text-[12.5px] leading-relaxed text-slate-500 print:hidden">
        {s.milik_saya
          ? "Ini sertifikatmu. Siapa pun yang kamu beri tautan ini bisa membukanya tanpa login dan melihat nama, profesi, serta praktikum yang kamu luluskan. Laporan dan tautan hasil praktikummu tidak ikut tampil."
          : "Halaman ini menampilkan data yang tercatat di Navika untuk kode di atas. Kalau isinya berbeda dengan sertifikat yang kamu terima, yang berlaku adalah halaman ini."}
      </p>
    </Bingkai>
  );
}
