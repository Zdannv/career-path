import { describe, expect, it, vi } from "vitest";
import { alamatDasar, siteUrl } from "@/lib/siteUrl";

function lingkungan(situs: string, vercel = "", workersCi = "") {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", situs);
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", vercel);
  vi.stubEnv("WORKERS_CI", workersCi);
}

describe("alamatDasar", () => {
  it("melengkapi domain yang ditulis tanpa skema", () => {
    // Panel Vercel menyalin domain tanpa "https://". Tanpa pelengkapan ini link
    // verifikasi di email pernah mendarat di domain Supabase.
    lingkungan("career-path-two-alpha.vercel.app");
    expect(alamatDasar()).toBe("https://career-path-two-alpha.vercel.app");
  });

  it("membuang garis miring di akhir", () => {
    lingkungan("https://navika.example/");
    expect(alamatDasar()).toBe("https://navika.example");
  });

  it("memakai http untuk alamat lokal", () => {
    lingkungan("localhost:3000");
    expect(alamatDasar()).toBe("http://localhost:3000");
  });

  it("jatuh ke domain produksi Vercel kalau NEXT_PUBLIC_SITE_URL kosong", () => {
    lingkungan("", "navika.vercel.app");
    expect(alamatDasar()).toBe("https://navika.vercel.app");
  });

  it("mendahulukan NEXT_PUBLIC_SITE_URL daripada domain Vercel", () => {
    lingkungan("https://navika.example", "navika.vercel.app");
    expect(alamatDasar()).toBe("https://navika.example");
  });

  it("jatuh ke localhost kalau tidak ada yang diisi, supaya build lokal tidak gagal", () => {
    lingkungan("");
    expect(alamatDasar()).toBe("http://localhost:3000");
  });

  it("mengabaikan nilai yang tidak bisa diurai", () => {
    lingkungan("alamat tidak sah", "navika.vercel.app");
    expect(alamatDasar()).toBe("https://navika.vercel.app");
  });

  it("menggagalkan build Cloudflare yang lupa NEXT_PUBLIC_SITE_URL", () => {
    // Workers Builds tidak punya domain produksi bawaan: tanpa penjaga ini
    // metadata produksi akan berisi localhost.
    lingkungan("", "", "1");
    expect(() => alamatDasar()).toThrow(/NEXT_PUBLIC_SITE_URL belum diisi/);
  });

  it("build Cloudflare yang mengisi NEXT_PUBLIC_SITE_URL berjalan biasa", () => {
    lingkungan("navigasikarir.id", "", "1");
    expect(alamatDasar()).toBe("https://navigasikarir.id");
  });
});

describe("siteUrl", () => {
  it("menempelkan path ke alamat dasar", () => {
    lingkungan("https://navika.example");
    expect(siteUrl("/onboarding")).toBe("https://navika.example/onboarding");
    expect(siteUrl("onboarding")).toBe("https://navika.example/onboarding");
    expect(siteUrl()).toBe("https://navika.example/");
  });

  it("memakai asal peramban kalau NEXT_PUBLIC_SITE_URL kosong", () => {
    lingkungan("");
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
    expect(siteUrl("/onboarding")).toBe("http://localhost:3000/onboarding");
  });
});
