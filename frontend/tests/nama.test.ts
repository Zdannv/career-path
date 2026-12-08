import { describe, expect, it } from "vitest";
import { NAMA_MAKS, galatNama, rapikanNama } from "@/lib/nama";

describe("rapikanNama", () => {
  it("membuang spasi di tepi dan merapatkan spasi ganda", () => {
    expect(rapikanNama("  Siti   Nur Aisyah ")).toBe("Siti Nur Aisyah");
    expect(rapikanNama("Budi\tSantoso\n")).toBe("Budi Santoso");
  });

  it("mengembalikan teks kosong untuk nilai yang tidak ada", () => {
    expect(rapikanNama(null)).toBe("");
    expect(rapikanNama(undefined)).toBe("");
    expect(rapikanNama("   ")).toBe("");
  });
});

describe("galatNama", () => {
  it("menerima nama lengkap biasa", () => {
    expect(galatNama("Siti Nur Aisyah")).toBeNull();
    expect(galatNama("O'Connor")).toBeNull();
    expect(galatNama("Nguyễn Văn An")).toBeNull();
  });

  it("menerima nama satu kata, karena banyak nama Indonesia memang satu kata", () => {
    expect(galatNama("Budi")).toBeNull();
    expect(galatNama("Suharto")).toBeNull();
  });

  it("menolak nama kosong atau satu huruf", () => {
    expect(galatNama("")).toBe("Isi nama lengkap Kamu.");
    expect(galatNama("   ")).toBe("Isi nama lengkap Kamu.");
    expect(galatNama(" a ")).toBe("Isi nama lengkap Kamu.");
    expect(galatNama(null)).toBe("Isi nama lengkap Kamu.");
  });

  it("menghitung panjang setelah dirapikan, dengan batas yang sama dengan database", () => {
    expect(NAMA_MAKS).toBe(60);
    expect(galatNama(`  ${"a".repeat(NAMA_MAKS)}  `)).toBeNull();
    expect(galatNama("a".repeat(NAMA_MAKS + 1))).toBe("Nama terlalu panjang, maksimal 60 karakter.");
  });

  it("menolak isian tanpa huruf", () => {
    expect(galatNama("12345")).toBe("Nama perlu memuat huruf.");
    expect(galatNama("---")).toBe("Nama perlu memuat huruf.");
  });
});
