import { beforeEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  APP_SHELL_ROUTES,
  CHROMELESS_ROUTES,
  HOME_AFTER_ONBOARDING,
  PROTECTED_ROUTES,
  ROUTES,
  cocok,
  kategoriPath,
  profesiPath,
  questGrupPath,
  sertifikatPath,
} from "@/lib/routes";

const DASAR = "https://navika.example";

describe("tabel rute", () => {
  it("setiap rute diawali garis miring, tanpa garis miring di akhir, dan tidak kembar", () => {
    const semua = Object.values(ROUTES);
    for (const r of semua) {
      expect(r.startsWith("/"), r).toBe(true);
      if (r !== "/") expect(r.endsWith("/"), r).toBe(false);
    }
    expect(new Set(semua).size).toBe(semua.length);
  });

  it("tujuan setelah onboarding adalah layar yang dijaga", () => {
    expect(cocok(HOME_AFTER_ONBOARDING, PROTECTED_ROUTES)).toBe(true);
  });
});

describe("cocok", () => {
  it("mengenali rute itu sendiri dan semua halaman di bawahnya", () => {
    expect(cocok("/roadmap", PROTECTED_ROUTES)).toBe(true);
    expect(cocok("/roadmap/cetak", PROTECTED_ROUTES)).toBe(true);
    expect(cocok("/explore/kategori/TI", PROTECTED_ROUTES)).toBe(true);
  });

  it("tidak tertipu awalan yang kebetulan sama", () => {
    expect(cocok("/roadmapku", PROTECTED_ROUTES)).toBe(false);
    expect(cocok("/explorer", PROTECTED_ROUTES)).toBe(false);
  });
});

describe("rute yang dijaga", () => {
  it("memuat semua layar aplikasi dan Career DNA", () => {
    for (const r of [...APP_SHELL_ROUTES, ROUTES.careerDna]) {
      expect(cocok(r, PROTECTED_ROUTES), r).toBe(true);
    }
    for (const r of [ROUTES.beranda, ROUTES.peluang, ROUTES.portofolio, ROUTES.review, ROUTES.profil]) {
      expect(cocok(r, PROTECTED_ROUTES), r).toBe(true);
    }
  });

  it("tidak memuat halaman yang harus bisa dibuka tanpa masuk", () => {
    const publik = [
      ROUTES.landing,
      ROUTES.login,
      ROUTES.daftar,
      ROUTES.verifikasi,
      ROUTES.lupaSandi,
      ROUTES.resetSandi,
      ROUTES.syaratLayanan,
      ROUTES.kebijakanPrivasi,
      ROUTES.bantuan,
      ROUTES.feedback,
      ROUTES.berhentiEmail,
      ROUTES.sertifikat,
      sertifikatPath("NVK-1A2B-3C4D-5E6F-7A8B"),
    ];
    for (const r of publik) expect(cocok(r, PROTECTED_ROUTES), r).toBe(false);
  });

  it("alur masuk dan onboarding tampil tanpa menu aplikasi", () => {
    for (const r of [ROUTES.login, ROUTES.daftar, ROUTES.onboarding, ROUTES.careerDna]) {
      expect(cocok(r, CHROMELESS_ROUTES), r).toBe(true);
    }
  });
});

describe("penyusun path", () => {
  it("meng-encode bagian yang datang dari data", () => {
    expect(profesiPath(12)).toBe("/explore/12");
    expect(kategoriPath("TI & Data")).toBe("/explore/kategori/TI%20%26%20Data");
    expect(questGrupPath("hard-skill", "A/B")).toBe("/quest/hard-skill/A%2FB");
    expect(sertifikatPath("NVK-1A2B-3C4D-5E6F-7A8B")).toBe("/sertifikat/NVK-1A2B-3C4D-5E6F-7A8B");
  });
});

describe("robots.txt", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", DASAR));

  it("melarang perayapan setiap rute yang dijaga dan /api", () => {
    const aturan = robots().rules;
    const larangan = Array.isArray(aturan) ? [] : [aturan.disallow ?? []].flat();
    for (const r of PROTECTED_ROUTES) expect(larangan, r).toContain(r);
    expect(larangan).toContain("/api/");
    expect(larangan).toContain(ROUTES.onboarding);
  });

  it("tidak melarang halaman sertifikat, supaya tanda noindex-nya terbaca", () => {
    const aturan = robots().rules;
    const larangan = Array.isArray(aturan) ? [] : [aturan.disallow ?? []].flat();
    expect(cocok(sertifikatPath("NVK-1A2B-3C4D-5E6F-7A8B"), larangan)).toBe(false);
  });

  it("menunjuk sitemap dengan alamat lengkap", () => {
    expect(robots().sitemap).toBe(`${DASAR}/sitemap.xml`);
  });
});

describe("sitemap", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", DASAR));

  it("hanya memuat halaman publik, dengan alamat lengkap dan tidak kembar", () => {
    const alamat = sitemap().map((h) => h.url);
    expect(alamat.length).toBeGreaterThan(0);
    expect(new Set(alamat).size).toBe(alamat.length);
    for (const a of alamat) {
      expect(a.startsWith(DASAR), a).toBe(true);
      const path = a.slice(DASAR.length) || "/";
      expect(cocok(path, PROTECTED_ROUTES), a).toBe(false);
      expect(path === "/" || Object.values<string>(ROUTES).includes(path), a).toBe(true);
    }
  });

  it("memuat halaman utama dan halaman daftar", () => {
    const alamat = sitemap().map((h) => h.url);
    expect(alamat).toContain(DASAR);
    expect(alamat).toContain(`${DASAR}${ROUTES.daftar}`);
  });
});
