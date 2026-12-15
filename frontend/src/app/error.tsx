"use client";

/**
 * Halaman galat.
 *
 * Tampil kalau sebuah layar gagal dirender. Tanpa berkas ini yang muncul
 * adalah layar galat bawaan Next: berbahasa Inggris dan tanpa jalan keluar.
 * Di sini ada dua pintu: mencoba lagi, atau kembali ke halaman utama.
 *
 * Kode di bawah pesan (digest) adalah penanda dari server. Rincian galatnya
 * sendiri tidak ditampilkan ke pengguna; kode itu yang dicocokkan dengan log
 * saat seseorang melaporkannya lewat halaman Bantuan.
 */

import { useEffect } from "react";
import Link from "next/link";
import { Home, LifeBuoy, RotateCw } from "@/components/ikon";
import { ROUTES } from "@/lib/routes";

export default function GalatHalaman({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-[13px] font-semibold tracking-widest text-violet-600">ADA KENDALA</p>
      <h1 className="text-[20px] font-bold tracking-tight text-slate-900">
        Halaman ini gagal dimuat
      </h1>
      <p className="max-w-sm text-[13.5px] leading-relaxed text-slate-500">
        Datamu aman. Coba muat ulang; kalau masih gagal, kembali ke halaman utama atau laporkan
        ke tim Navika.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-violet-600 px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-violet-700"
        >
          <RotateCw className="size-4" aria-hidden />
          Coba lagi
        </button>
        <Link
          href={ROUTES.landing}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <Home className="size-4" aria-hidden />
          Ke halaman utama
        </Link>
        <Link
          href={`${ROUTES.feedback}?kategori=masalah`}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <LifeBuoy className="size-4" aria-hidden />
          Laporkan
        </Link>
      </div>
      {error.digest && (
        <p className="mt-1 text-[11.5px] text-slate-400">Kode galat: {error.digest}</p>
      )}
    </div>
  );
}
