import { describe, expect, it } from "vitest";
import { tenggatTerdekat, waktuPeluang, type Peluang, type WaktuPeluang } from "@/lib/peluang";

function waktu(isi: Partial<WaktuPeluang>): WaktuPeluang {
  return {
    sumber: "KURASI",
    fase: "DIBUKA",
    status_tanggal: "PASTI",
    buka: null,
    tutup: null,
    hari_lagi: null,
    ...isi,
  };
}

function peluang(judul: string, isi: Partial<Peluang>): Peluang {
  return {
    ...waktu({}),
    tenggat_id: null,
    code: null,
    kind: "BEASISWA",
    judul,
    penyelenggara: null,
    ringkasan: null,
    sasaran: null,
    url: null,
    catatan_tanggal: null,
    dicek: null,
    tanggal_acuan: null,
    relevan: false,
    disimpan: false,
    selesai: false,
    ...isi,
  };
}

describe("waktuPeluang", () => {
  it("jadwal perkiraan hanya menyebut bulan dan tidak pernah dihitung mundur", () => {
    const segera = waktuPeluang(
      waktu({ fase: "SEGERA", status_tanggal: "PERKIRAAN", buka: "2027-02-01", tutup: "2027-02-28", hari_lagi: 5 }),
    );
    expect(segera).toEqual({ teks: "Perkiraan dibuka Februari 2027", desakan: "kira" });

    const berjalan = waktuPeluang(
      waktu({ fase: "DIBUKA", status_tanggal: "PERKIRAAN", buka: "2027-03-01", tutup: "2027-04-30" }),
    );
    expect(berjalan).toEqual({ teks: "Perkiraan berlangsung Maret-April 2027", desakan: "kira" });
  });

  it("peluang tanpa jadwal tidak diberi tanggal", () => {
    expect(waktuPeluang(waktu({ fase: "TANPA_JADWAL", tutup: "2027-02-14", hari_lagi: 2 }))).toEqual({
      teks: "Dibuka per gelombang",
      desakan: "kira",
    });
  });

  it("menandai tenggat yang tinggal tujuh hari atau kurang sebagai dekat", () => {
    expect(waktuPeluang(waktu({ tutup: "2027-02-14", hari_lagi: 7 }))).toEqual({
      teks: "Tutup 14 Februari 2027 · 7 hari lagi",
      desakan: "dekat",
    });
    expect(waktuPeluang(waktu({ tutup: "2027-02-14", hari_lagi: 0 })).teks).toBe("Tutup 14 Februari 2027 · hari ini");
    expect(waktuPeluang(waktu({ tutup: "2027-02-14", hari_lagi: 8 })).desakan).toBe("biasa");
  });

  it("peluang yang belum dibuka menyebut tanggal bukanya", () => {
    expect(waktuPeluang(waktu({ fase: "SEGERA", buka: "2027-03-01", hari_lagi: 3 }))).toEqual({
      teks: "Dibuka 1 Maret 2027 · 3 hari lagi",
      desakan: "dekat",
    });
  });

  it("peluang yang dibuka tanpa tanggal tutup menyebut sejak kapan", () => {
    expect(waktuPeluang(waktu({ buka: "2027-01-10" }))).toEqual({
      teks: "Dibuka sejak Januari 2027",
      desakan: "biasa",
    });
  });

  it("tenggat pribadi yang terlewat ditandai lewat", () => {
    expect(
      waktuPeluang(waktu({ sumber: "PRIBADI", fase: "LEWAT", tutup: "2026-12-05", hari_lagi: -3 })),
    ).toEqual({ teks: "5 Desember 2026 · lewat 3 hari", desakan: "lewat" });
  });

  it("tenggat pribadi yang akan datang menyebut tanggal dan sisa harinya", () => {
    expect(waktuPeluang(waktu({ sumber: "PRIBADI", tutup: "2026-12-20", hari_lagi: 5 }))).toEqual({
      teks: "20 Desember 2026 · 5 hari lagi",
      desakan: "dekat",
    });
    expect(waktuPeluang(waktu({ sumber: "PRIBADI", tutup: "2027-03-20", hari_lagi: 40 })).desakan).toBe("biasa");
  });
});

describe("tenggatTerdekat", () => {
  const semua = [
    peluang("Saran relevan A", { relevan: true }),
    peluang("Milikku 1", { disimpan: true }),
    peluang("Milikku selesai", { disimpan: true, selesai: true }),
    peluang("Tidak relevan", {}),
    peluang("Milikku 2", { disimpan: true, sumber: "PRIBADI" }),
    peluang("Saran tanpa jadwal", { relevan: true, fase: "TANPA_JADWAL" }),
    peluang("Saran relevan B", { relevan: true }),
  ];

  it("mendahulukan yang disimpan dan belum selesai, lalu saran yang relevan", () => {
    expect(tenggatTerdekat(semua, 10).map((p) => p.judul)).toEqual([
      "Milikku 1",
      "Milikku 2",
      "Saran relevan A",
      "Saran relevan B",
    ]);
  });

  it("membatasi jumlahnya, tiga secara bawaan", () => {
    expect(tenggatTerdekat(semua).map((p) => p.judul)).toEqual(["Milikku 1", "Milikku 2", "Saran relevan A"]);
    expect(tenggatTerdekat(semua, 1)).toHaveLength(1);
    expect(tenggatTerdekat([])).toEqual([]);
  });
});
