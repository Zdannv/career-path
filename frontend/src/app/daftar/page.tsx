"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, AlertCircle, UserRound } from "@/components/ikon";
import { supabase } from "@/lib/supabaseClient";
import { pesanAuth } from "@/lib/pesanAuth";
import { siteUrl } from "@/lib/siteUrl";
import { NAMA_HINT, galatNama, rapikanNama } from "@/lib/nama";
import { lacak } from "@/lib/analitik";
import Image from "next/image";
import AuthBrandHeader, { AuthFooterMobile } from "@/components/AuthBrandHeader";
import AuthPageShell from "@/components/AuthPageShell";
import AuthField from "@/components/AuthField";
import { ROUTES } from "@/lib/routes";
import {
  SignupIllustrationPanel,
  SignupIllustrationBlock,
} from "@/components/SignupIllustration";

const EMAIL_HINT = "Format alamat email tidak valid. Silakan periksa kembali";
const PASSWORD_HINT = "Minimal 8 karakter dengan kombinasi huruf dan angka.";

function validateEmail(value: string): string | null {
  if (!value.trim()) return EMAIL_HINT;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : EMAIL_HINT;
}

function validatePassword(value: string): string | null {
  if (value.length < 8) return PASSWORD_HINT;
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) return PASSWORD_HINT;
  return null;
}

export default function DaftarPage() {
  const router = useRouter();

  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({
    nama: false,
    email: false,
    password: false,
    confirm: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);

  const namaError = galatNama(nama);
  const emailError = emailTaken
    ? "Email ini sudah terdaftar. Coba masuk atau gunakan email lain."
    : validateEmail(email);
  const passwordError = validatePassword(password);
  const confirmError = confirm !== password
      ? "Pastikan isian kata sandi dan konfirmasi kata sandi Kamu sama."
      : null;

  // Errors only surface after a field is left or the form is submitted, so a
  // pristine form still shows the neutral state from the design.
  const shownNamaError = touched.nama ? namaError : null;
  const shownEmailError = touched.email ? emailError : null;
  // Kata sandi dinilai begitu ada yang diketik, tidak menunggu kolomnya
  // ditinggalkan: syaratnya sudah tertulis di bawah kolom, jadi pengguna perlu
  // tahu saat itu juga bahwa yang diketiknya belum memenuhi.
  const shownPasswordError = touched.password || password.length > 0 ? passwordError : null;
  const shownConfirmError = touched.confirm ? confirmError : null;
  const hasVisibleError = Boolean(
    shownNamaError || shownEmailError || shownPasswordError || shownConfirmError
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched({ nama: true, email: true, password: true, confirm: true });
    setFormError(null);

    if (namaError || emailError || passwordError || confirmError) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // Setelah verifikasi, pengguna baru langsung masuk ke onboarding —
          // itu langkah berikutnya yang memang harus dia kerjakan.
          emailRedirectTo: siteUrl("/onboarding"),
          // Nama lengkap ikut tersimpan di akun sejak pendaftaran. Onboarding
          // menyalinnya ke profil; sapaan dan sertifikat membacanya dari sana.
          data: { full_name: rapikanNama(nama) },
        },
      });

      if (error) {
        if (/already registered|already exists/i.test(error.message)) {
          setEmailTaken(true);
        } else {
          setFormError(pesanAuth(error));
        }
        return;
      }

      // With email confirmation on, Supabase hides existing accounts by
      // returning a user with no identities instead of an error.
      if (data.user && data.user.identities?.length === 0) {
        setEmailTaken(true);
        return;
      }

      lacak("daftar_berhasil");
      router.push(`/verifikasi?email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal membuat akun. Coba lagi sebentar."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPageShell cancelHref="/">
      <AuthBrandHeader className="hidden sm:flex" />

      {/* Ponsel: ilustrasi menggantikan lockup di atas formulir. */}
      <div className="relative h-[180px] overflow-hidden sm:hidden">
        <Image
          src="/auth/signup-illustration-tablet.webp"
          alt="Mulai perjalanan kariermu bersama Navika"
          fill
          sizes="100vw"
          className="object-cover object-center"
          priority
        />
      </div>

      <div className="mx-auto w-full max-w-[1013px] px-5 pt-6 sm:px-11 sm:pt-0 lg:px-0">
        <div className="lg:grid lg:grid-cols-[1.61fr_1fr] lg:overflow-hidden lg:rounded-3xl lg:bg-white lg:shadow-xl">
          <SignupIllustrationPanel className="hidden lg:block min-h-[574px]" />

          <div className="lg:px-6 lg:py-8">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Buat Akun Kamu
            </h1>
            <p className="mt-1.5 hidden text-sm text-[#525252] leading-relaxed sm:block">
              Mulai perjalanan karier Kamu bersama Navika dan dapatkan rekomendasi karier
              yang sesuai dengan minat, keahlian, dan tujuan Kamu.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4 sm:mt-8" noValidate>
              <AuthField
                label="Nama Lengkap"
                icon={UserRound}
                type="text"
                value={nama}
                onChange={setNama}
                onBlur={() => setTouched((t) => ({ ...t, nama: true }))}
                placeholder="Nama lengkap Kamu"
                autoComplete="name"
                hint={NAMA_HINT}
                error={shownNamaError}
              />

              <AuthField
                label="Email"
                icon={Mail}
                type="email"
                value={email}
                onChange={(v) => {
                  setEmail(v);
                  setEmailTaken(false);
                }}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                placeholder="nama@email.com"
                autoComplete="email"
                error={shownEmailError}
              />

              <AuthField
                label="Kata Sandi"
                icon={Lock}
                type="password"
                value={password}
                onChange={setPassword}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                placeholder="Buat kata sandi kamu"
                autoComplete="new-password"
                hint={PASSWORD_HINT}
                error={shownPasswordError}
              />

              <AuthField
                label="Konfirmasi Kata Sandi"
                icon={Lock}
                type="password"
                value={confirm}
                onChange={setConfirm}
                onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                placeholder="Konfirmasi kata sandi kamu"
                autoComplete="new-password"
                error={shownConfirmError}
              />

              {formError && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-[#E54B4F]">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || hasVisibleError}
                className="w-full rounded-full py-3 text-sm font-semibold text-white transition-colors cursor-pointer bg-[#7033FF] hover:bg-[#5f27e6] disabled:bg-[#B698FE] disabled:cursor-not-allowed"
              >
                {submitting ? "Membuat akun..." : "Buat Akun"}
              </button>
            </form>

            <p className="mt-5 text-center text-sm font-medium text-slate-900">
              Sudah punya akun?{" "}
              <Link href={ROUTES.login} className="font-bold underline cursor-pointer">
                Masuk
              </Link>
            </p>
          </div>
        </div>

        {/* Tablet keeps the wide artwork, but below the form instead of beside it. */}
        <SignupIllustrationBlock className="hidden sm:block lg:hidden mt-10 rounded-2xl" />

        <p className="pt-8 text-center text-xs text-[#525252] sm:py-8 sm:text-sm">
          Dengan membuat akun, Kamu telah menyetujui{" "}
          <Link href={ROUTES.syaratLayanan} className="text-[#1E69DC] cursor-pointer">
            Syarat Layanan
          </Link>{" "}
          dan{" "}
          <Link href={ROUTES.kebijakanPrivasi} className="text-[#1E69DC] cursor-pointer">
            Kebijakan Privasi
          </Link>
          .
        </p>

        <AuthFooterMobile />
      </div>
    </AuthPageShell>
  );
}
