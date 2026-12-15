"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, AlertCircle } from "@/components/ikon";
import { supabase, setRememberMe } from "@/lib/supabaseClient";
import { pesanAuth } from "@/lib/pesanAuth";
import { postLoginDestination } from "@/lib/postAuth";
import { ROUTES } from "@/lib/routes";
import AuthBrandHeader, { AuthFooterMobile } from "@/components/AuthBrandHeader";
import AuthPageShell from "@/components/AuthPageShell";
import AuthField from "@/components/AuthField";

const ILLUSTRATION_ALT = "Perjalanan karier menuju puncak bersama Navika";

/** Fills the desktop card's left column, cropping to whatever height the form needs. */
function LoginIllustrationPanel({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image
        src="/auth/login-illustration.webp"
        alt={ILLUSTRATION_ALT}
        fill
        sizes="(max-width: 1024px) 100vw, 625px"
        className="object-cover"
        priority
      />
    </div>
  );
}

/**
 * Isi halaman dipisah dari default export karena `useSearchParams()` menuntut
 * batas Suspense di App Router. Tanpa itu build gagal saat prerender.
 */
function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!email.trim() || !password) {
      setFormError("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      // Decides whether the session goes to localStorage or sessionStorage, so
      // it must be set before the session is written.
      setRememberMe(remember);

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setFormError(pesanAuth(error));
        return;
      }

      // Pengguna yang belum onboarding dikirim ke sana dulu; yang sudah
      // dikembalikan ke halaman yang tadi ia coba buka (?next=), atau ke
      // Explore. Aturannya ada di postAuth supaya semua pintu masuk sepakat.
      router.push(await postLoginDestination(searchParams.get("next")));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal masuk. Coba lagi sebentar."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPageShell cancelHref={ROUTES.landing}>
      <AuthBrandHeader className="hidden sm:flex" />

      {/* Ponsel: ilustrasi menggantikan lockup di atas formulir. */}
      <div className="relative h-[200px] overflow-hidden sm:hidden">
        <Image
          src="/auth/login-illustration.webp"
          alt={ILLUSTRATION_ALT}
          fill
          sizes="100vw"
          className="object-cover object-center"
          priority
        />
      </div>

      <div className="mx-auto w-full max-w-[1013px] px-5 pt-6 sm:px-11 sm:pt-0 lg:px-0">
        <div className="lg:grid lg:grid-cols-[1.61fr_1fr] lg:overflow-hidden lg:rounded-3xl lg:bg-white lg:shadow-xl">
          <LoginIllustrationPanel className="hidden lg:block min-h-[520px]" />

          <div className="lg:px-6 lg:py-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Masuk Akun Kamu
            </h1>
            <p className="mt-1.5 hidden text-sm text-[#525252] leading-relaxed sm:block">
              Masuk ke akun Kamu untuk melanjutkan aktivitas dan melihat pembaruan career
              path journey Kamu.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4 sm:mt-8" noValidate>
              <AuthField
                label="Email"
                icon={Mail}
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="nama@email.com"
                autoComplete="email"
              />

              <AuthField
                label="Kata Sandi"
                icon={Lock}
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="Masukkan kata sandi kamu"
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between gap-4 pt-1">
                <label className="flex items-center gap-2 text-sm text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#7033FF] cursor-pointer"
                  />
                  Ingatkan saya
                </label>

                <Link
                  href={ROUTES.lupaSandi}
                  className="text-sm font-bold text-slate-900 hover:text-[#7033FF] transition-colors cursor-pointer"
                >
                  Lupa Kata Sandi?
                </Link>
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-[#E54B4F]">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full py-3 text-sm font-semibold text-white transition-colors cursor-pointer bg-[#7033FF] hover:bg-[#5f27e6] disabled:bg-[#B698FE] disabled:cursor-not-allowed"
              >
                {submitting ? "Masuk..." : "Masuk Akun"}
              </button>
            </form>

            <p className="mt-5 text-center text-sm font-medium text-slate-900">
              Belum punya akun?{" "}
              <Link href={ROUTES.daftar} className="font-bold underline cursor-pointer">
                Daftar disini
              </Link>
            </p>
          </div>
        </div>

        {/* Below the form at mobile and tablet widths. */}
        <Image
          src="/auth/login-illustration.webp"
          alt={ILLUSTRATION_ALT}
          width={1376}
          height={933}
          className="hidden sm:block lg:hidden mt-10 w-full h-auto rounded-2xl"
        />

        <AuthFooterMobile />
        <div className="hidden h-10 sm:block" />
      </div>
    </AuthPageShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
