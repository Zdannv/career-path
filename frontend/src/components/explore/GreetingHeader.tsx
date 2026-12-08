"use client";

/**
 * Sapaan, avatar, dan kolom pencarian di puncak Explore.
 *
 * Pencariannya ada di KotakCari: saran muncul begitu kotaknya disentuh dan
 * menyempit selagi mengetik.
 */

import Image from "next/image";
import Link from "next/link";
import KotakCari from "@/components/explore/KotakCari";
import { AVATAR_BAWAAN, inisial } from "@/lib/profil";
import { ROUTES } from "@/lib/routes";

export default function GreetingHeader({
  name,
  avatarUrl,
}: {
  name: string | null;
  avatarUrl: string | null;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[17px] font-bold tracking-tight text-slate-900">
            Halo, {name?.split(" ")[0] ?? "Sobat"}
          </p>
          <p className="mt-0.5 text-[12.5px] text-slate-500">
            Teruslah belajar dan capai profesi impianmu!
          </p>
        </div>
        {/* Avatar adalah satu-satunya pintu ke layar Profile, sesuai desain. */}
        <Link
          href={ROUTES.profil}
          aria-label="Buka profil"
          className="shrink-0 rounded-full transition-transform hover:scale-105"
        >
          <Image
            src={avatarUrl ?? AVATAR_BAWAAN}
            alt={`Profil ${inisial(name)}`}
            width={40}
            height={40}
            unoptimized={!!avatarUrl}
            className="size-10 rounded-full object-cover"
          />
        </Link>
      </div>

      <KotakCari />
    </div>
  );
}
