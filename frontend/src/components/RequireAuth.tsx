"use client";

/**
 * Penjaga rute untuk layar yang menuntut sesi masuk.
 *
 * Sebelum ini tiap halaman menulis pemeriksaannya sendiri — enam salinan
 * `supabase.auth.getSession()` yang hampir sama tapi tidak persis: sebagian
 * memulangkan ke /login, sebagian tidak memeriksa onboarding sama sekali,
 * sehingga pengguna yang belum onboarding bisa mendarat di Explore dan melihat
 * layar yang datanya setengah.
 *
 * Dua pemeriksaan, berurutan:
 *   1. Tidak ada sesi          -> /login?next=<halaman yang tadi dituju>
 *   2. Onboarding belum tuntas -> /onboarding
 *
 * Keduanya memakai `replace`, bukan `push`: halaman yang ditolak tidak pantas
 * masuk riwayat peramban — tombol "kembali" akan memantulkan pengguna ke sana
 * lagi dan lagi.
 *
 * Desember 2026: onboarding yang sudah tuntas diingat (memori + sessionStorage
 * tab ini). Onboarding tidak bisa "batal tuntas", jadi tidak perlu ditanyakan
 * ulang ke database setiap kali pindah fitur; sebelumnya pertanyaan itu
 * menahan setiap layar satu putaran jaringan sebelum datanya sendiri mulai
 * dimuat.
 */

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "@/components/ikon";
import { supabase } from "@/lib/supabaseClient";
import { sudahOnboarding } from "@/lib/postAuth";
import { ROUTES } from "@/lib/routes";
import { aturPemilik } from "@/lib/cacheLayar";

type Keadaan = "memeriksa" | "boleh";

const KUNCI_ONBOARDING = "navika.onboarding-tuntas";
const onboardingTuntas = new Set<string>();

function tuntasDiingat(userId: string): boolean {
  if (onboardingTuntas.has(userId)) return true;
  try {
    if (window.sessionStorage.getItem(KUNCI_ONBOARDING) === userId) {
      onboardingTuntas.add(userId);
      return true;
    }
  } catch {
    // sessionStorage bisa ditolak (mode privat tertentu): cukup ingatan memori.
  }
  return false;
}

function ingatTuntas(userId: string): void {
  onboardingTuntas.add(userId);
  try {
    window.sessionStorage.setItem(KUNCI_ONBOARDING, userId);
  } catch {
    // lihat tuntasDiingat()
  }
}

/** Dipanggil saat keluar akun. */
export function lupakanOnboarding(): void {
  onboardingTuntas.clear();
  try {
    window.sessionStorage.removeItem(KUNCI_ONBOARDING);
  } catch {
    // lihat tuntasDiingat()
  }
}

export default function RequireAuth({
  children,
  /** Career DNA butuh sesi tapi tidak menuntut onboarding tuntas. */
  perluOnboarding = true,
  pesan = "Memeriksa akun…",
}: {
  children: React.ReactNode;
  perluOnboarding?: boolean;
  pesan?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [keadaan, setKeadaan] = useState<Keadaan>("memeriksa");

  useEffect(() => {
    let hidup = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!hidup) return;

      const user = data.session?.user;
      aturPemilik(user?.id ?? null);
      if (!user) {
        router.replace(`${ROUTES.login}?next=${encodeURIComponent(pathname)}`);
        return;
      }

      if (perluOnboarding && !tuntasDiingat(user.id)) {
        if (!(await sudahOnboarding(user.id))) {
          if (!hidup) return;
          router.replace(ROUTES.onboarding);
          return;
        }
        ingatTuntas(user.id);
      }

      if (hidup) setKeadaan("boleh");
    })();
    return () => {
      hidup = false;
    };
  }, [router, pathname, perluOnboarding]);

  if (keadaan === "memeriksa") {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-7 animate-spin text-violet-600" aria-hidden />
        <p className="text-[12px] font-semibold text-slate-500">{pesan}</p>
      </div>
    );
  }

  return <>{children}</>;
}
