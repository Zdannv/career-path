"use client";

/**
 * Cek kode sertifikat (0060): pintu bagi orang yang hanya memegang kodenya,
 * misalnya dari sertifikat yang dicetak. Kode yang bentuknya benar dibawa ke
 * halaman sertifikatnya; terdaftar atau tidak diputuskan di sana.
 */

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROUTES, sertifikatPath } from "@/lib/routes";
import { rapikanKode } from "@/lib/sertifikat";

export default function CekSertifikat() {
  const router = useRouter();
  const [kode, setKode] = useState("");
  const [salah, setSalah] = useState(false);

  function cek(e: React.FormEvent) {
    e.preventDefault();
    const rapi = rapikanKode(kode);
    if (!rapi) {
      setSalah(true);
      return;
    }
    router.push(sertifikatPath(rapi));
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center px-4 py-3 sm:px-6">
          <Link href={ROUTES.landing} aria-label="Navika, ke halaman depan">
            <Image src="/navika-logo.png" alt="Navika" width={101} height={32} className="h-7 w-auto" />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Cek sertifikat</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
          Masukkan kode yang tertulis di sertifikat praktikum Navika untuk melihat data aslinya.
        </p>
        <form onSubmit={cek} className="mt-6" noValidate>
          <label htmlFor="kode-sertifikat" className="text-[13px] font-semibold text-slate-900">
            Kode sertifikat
          </label>
          <input
            id="kode-sertifikat"
            value={kode}
            onChange={(e) => {
              setKode(e.target.value.slice(0, 40));
              setSalah(false);
            }}
            placeholder="NVK-XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={salah}
            aria-describedby={salah ? "kode-salah" : undefined}
            className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-3 font-mono text-[15px] uppercase text-slate-900 outline-none transition-colors placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-violet-500"
          />
          {salah && (
            <p id="kode-salah" role="alert" className="mt-1.5 text-[12.5px] text-rose-600">
              Bentuk kodenya NVK-XXXX-XXXX-XXXX-XXXX, berisi angka dan huruf A sampai F.
            </p>
          )}
          <button
            type="submit"
            className="mt-4 w-full rounded-full bg-[#7033FF] py-3 text-[14.5px] font-medium text-white transition-colors hover:bg-violet-700"
          >
            Periksa
          </button>
        </form>
      </main>
    </div>
  );
}
