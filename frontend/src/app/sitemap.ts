import type { MetadataRoute } from "next";
import { ROUTES } from "@/lib/routes";
import { alamatDasar } from "@/lib/siteUrl";

/**
 * Sitemap: hanya halaman yang bisa dibuka tanpa masuk dan layak ditemukan
 * lewat mesin pencari. Layar aplikasi dan halaman satu sertifikat tidak ada
 * di sini (lihat robots.ts).
 */
const HALAMAN: { path: string; prioritas: number }[] = [
  { path: ROUTES.landing, prioritas: 1 },
  { path: ROUTES.daftar, prioritas: 0.8 },
  { path: ROUTES.login, prioritas: 0.5 },
  { path: ROUTES.bantuan, prioritas: 0.5 },
  { path: ROUTES.sertifikat, prioritas: 0.4 },
  { path: ROUTES.syaratLayanan, prioritas: 0.2 },
  { path: ROUTES.kebijakanPrivasi, prioritas: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const dasar = alamatDasar();
  return HALAMAN.map(({ path, prioritas }) => ({
    url: `${dasar}${path === "/" ? "" : path}`,
    changeFrequency: "monthly",
    priority: prioritas,
  }));
}
