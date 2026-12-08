import { describe, expect, it } from "vitest";
import { tujuanAman } from "@/lib/postAuth";

/**
 * tujuanAman() menyaring `?next=` di halaman masuk. Kalau ia meloloskan alamat
 * situs lain, tautan masuk Navika yang sah bisa dipakai mengantar orang ke
 * situs tiruan setelah ia berhasil masuk.
 */
describe("tujuanAman", () => {
  it("meloloskan path di dalam aplikasi apa adanya", () => {
    expect(tujuanAman("/roadmap")).toBe("/roadmap");
    expect(tujuanAman("/feedback?kategori=hapus_data")).toBe("/feedback?kategori=hapus_data");
    expect(tujuanAman("/profile?tab=pendidikan#tahun")).toBe("/profile?tab=pendidikan#tahun");
  });

  it("menganggap nilai kosong sebagai tidak ada tujuan", () => {
    expect(tujuanAman(null)).toBeNull();
    expect(tujuanAman(undefined)).toBeNull();
    expect(tujuanAman("")).toBeNull();
  });

  it("menolak alamat situs lain", () => {
    expect(tujuanAman("https://situs-lain.example")).toBeNull();
    expect(tujuanAman("//situs-lain.example")).toBeNull();
    expect(tujuanAman("situs-lain.example")).toBeNull();
    expect(tujuanAman("javascript:alert(1)")).toBeNull();
  });

  it("menolak alamat yang oleh peramban dibaca sebagai situs lain", () => {
    // Peramban membaca "\" sebagai "/" dan membuang tab serta baris baru.
    expect(tujuanAman("/\\situs-lain.example")).toBeNull();
    expect(tujuanAman("/\t/situs-lain.example")).toBeNull();
    expect(tujuanAman("/\n/situs-lain.example")).toBeNull();
    expect(tujuanAman("/\r/situs-lain.example")).toBeNull();
  });

  it("tetap meloloskan garis miring terbalik yang sudah di-encode, karena itu hanya path", () => {
    expect(tujuanAman("/%5Csitus-lain.example")).toBe("/%5Csitus-lain.example");
  });
});
