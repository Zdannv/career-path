"use client";

/**
 * Konfirmasi berhenti dari ringkasan mingguan (migrasi 0056).
 *
 * Satu ketukan, tanpa login, tanpa alasan yang wajib diisi. Halamannya
 * meminta konfirmasi alih-alih langsung menghentikan saat dibuka: pemindai
 * tautan milik penyedia email membuka setiap tautan di email, dan itu tidak
 * boleh dihitung sebagai keinginan penerima.
 */

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Loader2, MailX } from "@/components/ikon";
import AuthBrandHeader from "@/components/AuthBrandHeader";
import AuthPageShell from "@/components/AuthPageShell";
import { berhentiEmailMingguan, tokenSah } from "@/lib/emailMingguan";
import { ROUTES } from "@/lib/routes";

type Keadaan = "tanya" | "mengirim" | "berhenti" | "tidak-dikenal" | "galat";

export default function BerhentiEmailContent({ token }: { token: string }) {
  const [keadaan, setKeadaan] = useState<Keadaan>(tokenSah(token) ? "tanya" : "tidak-dikenal");

  async function berhenti() {
    setKeadaan("mengirim");
    try {
      setKeadaan((await berhentiEmailMingguan(token)) ? "berhenti" : "tidak-dikenal");
    } catch {
      setKeadaan("galat");
    }
  }

  const selesai = keadaan === "berhenti";

  return (
    <AuthPageShell cancelHref={ROUTES.landing}>
      <AuthBrandHeader />

      <div className="mx-auto w-full max-w-[520px] px-5 pb-12 sm:px-10 lg:px-0">
        <div className="text-center lg:rounded-3xl lg:bg-white lg:px-10 lg:py-12 lg:shadow-xl">
          <span
            className={`mx-auto grid size-14 place-items-center rounded-2xl ${
              selesai ? "bg-emerald-50 text-emerald-500" : "bg-[#F1EBFF] text-[#7033FF]"
            }`}
          >
            {selesai ? <CircleCheck className="size-7" aria-hidden /> : <MailX className="size-7" aria-hidden />}
          </span>

          {selesai ? (
            <>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Ringkasan mingguan dimatikan
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525252]">
                Kamu tidak akan menerima email ringkasan lagi. Akun, progres, dan quest-mu tidak
                berubah. Kalau berubah pikiran, nyalakan lagi di Profil, tab Notifikasi.
              </p>
            </>
          ) : keadaan === "tidak-dikenal" ? (
            <>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Tautan ini tidak berlaku
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525252]">
                Tautannya tidak lengkap atau sudah tidak dikenali. Buka tautan dari email ringkasan
                yang terbaru, atau matikan langsung di Profil, tab Notifikasi.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Berhenti menerima ringkasan mingguan?
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525252]">
                Navika tidak akan lagi mengirim email tiap Senin. Email penting soal akun, seperti
                verifikasi dan reset kata sandi, tetap dikirim.
              </p>
            </>
          )}

          {keadaan === "galat" && (
            <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
              Permintaan belum terkirim. Periksa koneksimu lalu coba lagi.
            </p>
          )}

          {(keadaan === "tanya" || keadaan === "mengirim" || keadaan === "galat") && (
            <button
              type="button"
              onClick={() => void berhenti()}
              disabled={keadaan === "mengirim"}
              className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#7033FF] py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-700 disabled:bg-violet-300"
            >
              {keadaan === "mengirim" && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Ya, berhenti
            </button>
          )}

          <Link
            href={selesai || keadaan === "tidak-dikenal" ? ROUTES.landing : ROUTES.beranda}
            className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-slate-100 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 ${
              selesai || keadaan === "tidak-dikenal" ? "mt-7" : "mt-3"
            }`}
          >
            {selesai || keadaan === "tidak-dikenal" ? "Ke halaman utama" : "Tidak jadi"}
          </Link>
        </div>
      </div>
    </AuthPageShell>
  );
}
