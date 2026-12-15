import { beforeEach, describe, expect, it } from "vitest";
import { aturPemilik, ingat, ingatan, lupakanSemua } from "@/lib/cacheLayar";

describe("cacheLayar", () => {
  beforeEach(() => lupakanSemua());

  it("menyimpan hasil untuk kunjungan berikutnya", async () => {
    aturPemilik("a");
    expect(ingatan("beranda")).toBeUndefined();
    await expect(ingat("beranda", Promise.resolve({ x: 1 }))).resolves.toEqual({ x: 1 });
    expect(ingatan("beranda")).toEqual({ x: 1 });
  });

  it("tidak menyimpan hasil kosong", async () => {
    aturPemilik("a");
    await ingat("explore", Promise.resolve(null));
    expect(ingatan("explore")).toBeUndefined();
  });

  it("tidak menyimpan apa pun sebelum tahu siapa yang masuk", async () => {
    await ingat("beranda", Promise.resolve(1));
    expect(ingatan("beranda")).toBeUndefined();
  });

  it("mengosongkan isi saat akun berganti", async () => {
    aturPemilik("a");
    await ingat("beranda", Promise.resolve(1));
    aturPemilik("b");
    expect(ingatan("beranda")).toBeUndefined();
  });

  it("membuang hasil yang datang setelah akun berganti", async () => {
    aturPemilik("a");
    let lepas!: (v: number) => void;
    const janji = ingat("beranda", new Promise<number>((r) => (lepas = r)));
    aturPemilik("b");
    lepas(1);
    await janji;
    expect(ingatan("beranda")).toBeUndefined();
  });

  it("aturPemilik dengan akun yang sama tidak mengosongkan isi", async () => {
    aturPemilik("a");
    await ingat("beranda", Promise.resolve(1));
    aturPemilik("a");
    expect(ingatan("beranda")).toBe(1);
  });
});
