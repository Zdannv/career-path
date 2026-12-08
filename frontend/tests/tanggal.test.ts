import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bulanTahun,
  hariIniIso,
  hariLagi,
  rentangBulan,
  tanggalDariWaktu,
  tanggalPanjang,
  tanggalPendek,
} from "@/lib/tanggal";

describe("tanggal dari kolom tanggal (YYYY-MM-DD)", () => {
  it("ditulis dalam bahasa Indonesia", () => {
    expect(tanggalPanjang("2027-02-14")).toBe("14 Februari 2027");
    expect(tanggalPendek("2027-08-05")).toBe("5 Agu 2027");
    expect(bulanTahun("2026-12-31")).toBe("Desember 2026");
  });

  it("tanggal 1 tetap tanggal 1 di zona waktu mana pun", () => {
    // Dipecah sebagai teks, jadi tidak pernah bergeser ke tanggal 31 bulan lalu.
    expect(tanggalPanjang("2027-02-01")).toBe("1 Februari 2027");
    expect(tanggalPanjang("2027-01-01")).toBe("1 Januari 2027");
  });

  it("mengembalikan teks kosong untuk nilai yang tidak terbaca", () => {
    expect(tanggalPanjang(null)).toBe("");
    expect(tanggalPanjang("bukan tanggal")).toBe("");
    expect(tanggalPendek(undefined)).toBe("");
    expect(bulanTahun("")).toBe("");
  });
});

describe("tanggalDariWaktu", () => {
  it("menghitung tanggal menurut WIB, bukan UTC", () => {
    // 22.00 UTC tanggal 13 sudah pukul 05.00 WIB tanggal 14.
    expect(tanggalDariWaktu("2027-02-13T22:00:00Z")).toBe("14 Februari 2027");
    expect(tanggalDariWaktu("2027-02-14T16:59:59Z")).toBe("14 Februari 2027");
    expect(tanggalDariWaktu("2027-02-14T17:00:00Z")).toBe("15 Februari 2027");
  });

  it("melewati pergantian tahun dengan benar", () => {
    expect(tanggalDariWaktu("2026-12-31T18:30:00Z")).toBe("1 Januari 2027");
  });

  it("mengembalikan teks kosong untuk nilai yang tidak terbaca", () => {
    expect(tanggalDariWaktu(null)).toBe("");
    expect(tanggalDariWaktu("bukan waktu")).toBe("");
  });
});

describe("rentangBulan", () => {
  it("menyebut bulan saja, tanpa tanggal", () => {
    expect(rentangBulan("2027-02-01", "2027-02-28")).toBe("Februari 2027");
    expect(rentangBulan("2027-03-01", "2027-04-30")).toBe("Maret-April 2027");
    expect(rentangBulan("2026-12-01", "2027-01-31")).toBe("Desember 2026-Januari 2027");
  });

  it("memakai satu ujung kalau ujung lainnya tidak ada", () => {
    expect(rentangBulan(null, "2027-05-31")).toBe("Mei 2027");
    expect(rentangBulan("2027-05-01", null)).toBe("Mei 2027");
    expect(rentangBulan(null, null)).toBe("");
  });
});

describe("hariLagi", () => {
  it("menulis jarak hari sebagai kalimat", () => {
    expect(hariLagi(0)).toBe("hari ini");
    expect(hariLagi(1)).toBe("besok");
    expect(hariLagi(12)).toBe("12 hari lagi");
    expect(hariLagi(-3)).toBe("lewat 3 hari");
  });
});

describe("hariIniIso", () => {
  afterEach(() => vi.useRealTimers());

  it("mengembalikan tanggal hari ini di jam setempat", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 5, 23, 30));
    expect(hariIniIso()).toBe("2027-01-05");
  });
});
