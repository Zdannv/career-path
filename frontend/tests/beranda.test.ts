import { describe, expect, it } from "vitest";
import { hariAktifPekan, hariIsoWib, sapaanWaktu, streakSetelahKilat } from "@/lib/beranda";
import { hariIniPanjang, tanggalLencana } from "@/lib/tanggal";

describe("hariAktifPekan", () => {
  it("menyalakan hari quest dan hari dalam rangkaian streak yang berujung hari ini", () => {
    // Kamis (4); streak 3 hari termasuk hari ini: Selasa-Kamis. Quest hanya Senin.
    expect(hariAktifPekan([1], 4, { hari: 3, hari_ini: true })).toEqual([1, 2, 3, 4]);
  });

  it("rangkaian yang belum terhitung hari ini berujung kemarin", () => {
    expect(hariAktifPekan([], 4, { hari: 2, hari_ini: false })).toEqual([2, 3]);
  });

  it("kilat hari ini menyalakan titik hari ini walau tidak ada quest", () => {
    expect(hariAktifPekan([], 3, { hari: 1, hari_ini: true })).toEqual([3]);
  });

  it("rangkaian yang lebih panjang dari pekan ini dipotong di Senin", () => {
    expect(hariAktifPekan([], 2, { hari: 10, hari_ini: true })).toEqual([1, 2]);
  });

  it("tanpa streak hanya hari quest, dan tidak pernah melewati hari ini", () => {
    expect(hariAktifPekan([1, 3, 6], 3, null)).toEqual([1, 3]);
    expect(hariAktifPekan([2], 5, { hari: 0, hari_ini: false })).toEqual([2]);
  });
});

describe("streakSetelahKilat", () => {
  it("rangkaian yang masih hidup bertambah satu", () => {
    expect(streakSetelahKilat({ hari: 4, hari_ini: false, total_hari: 9 })).toEqual({
      hari: 5,
      hari_ini: true,
      total_hari: 10,
    });
  });

  it("rangkaian yang putus mulai lagi dari satu", () => {
    expect(streakSetelahKilat({ hari: 0, hari_ini: false, total_hari: 9 })).toEqual({
      hari: 1,
      hari_ini: true,
      total_hari: 10,
    });
  });

  it("hari yang sudah terhitung tidak dihitung dua kali", () => {
    const s = { hari: 4, hari_ini: true, total_hari: 9 };
    expect(streakSetelahKilat(s)).toBe(s);
    expect(streakSetelahKilat(null)).toBeNull();
  });
});

describe("sapaan dan tanggal", () => {
  it("sapaan mengikuti jam", () => {
    expect(sapaanWaktu(6)).toBe("Selamat pagi");
    expect(sapaanWaktu(12)).toBe("Selamat siang");
    expect(sapaanWaktu(16)).toBe("Selamat sore");
    expect(sapaanWaktu(20)).toBe("Selamat malam");
    expect(sapaanWaktu(2)).toBe("Selamat malam");
  });

  it("hari dan tanggal dibaca menurut WIB", () => {
    // 14 Des 2026 20.00 UTC = Selasa 15 Des 03.00 WIB.
    const kini = new Date(Date.UTC(2026, 11, 14, 20, 0));
    expect(hariIniPanjang(kini)).toBe("Selasa, 15 Desember");
    expect(hariIsoWib(kini)).toBe(2);
    // Minggu menurut WIB adalah hari ke-7.
    expect(hariIsoWib(new Date(Date.UTC(2026, 11, 20, 3, 0)))).toBe(7);
  });

  it("lencana tanggal dipecah sebagai teks", () => {
    expect(tanggalLencana("2027-02-01")).toEqual({ tanggal: 1, bulan: "Feb" });
    expect(tanggalLencana(null)).toBeNull();
  });
});
