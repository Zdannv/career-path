import type { MetadataRoute } from "next";
import { PROTECTED_ROUTES, ROUTES } from "@/lib/routes";
import { alamatDasar } from "@/lib/siteUrl";

/**
 * robots.txt.
 *
 * Halaman publik boleh dirayapi. Layar aplikasi hanya berisi sesuatu setelah
 * masuk, jadi bagi perayap isinya layar "sedang memuat" lalu pengalihan ke
 * halaman masuk: tidak ada gunanya diindeks.
 *
 * Halaman satu sertifikat (/sertifikat/<kode>) sengaja TIDAK dilarang di
 * sini. Ia memuat nama orang dan sudah membawa tanda noindex di halamannya;
 * perayap harus boleh membukanya supaya tanda itu terbaca. Melarangnya di
 * sini justru bisa membuat alamatnya tetap muncul di hasil pencarian.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        ...PROTECTED_ROUTES,
        ROUTES.onboarding,
        ROUTES.verifikasi,
        ROUTES.resetSandi,
        ROUTES.berhentiEmail,
      ],
    },
    sitemap: `${alamatDasar()}/sitemap.xml`,
  };
}
