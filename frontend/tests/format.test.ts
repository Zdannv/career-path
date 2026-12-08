import { describe, expect, it } from "vitest";
import { AMBANG_BAND, bandDariSkor, labelBand } from "@/lib/bandSkor";
import { gajiKartu, gajiPanjang } from "@/lib/careerDetail";
import { majorKindForLevel, ruleFor, type StepRule } from "@/lib/education";
import { formatDuration, formatSalary } from "@/lib/explore";
import { pesanGalat, rentangMenit, tautanSumber } from "@/lib/quest";
import { rapikanKode } from "@/lib/sertifikat";

describe("pita Career Match Score", () => {
  it("mengikuti ambang 80 dan 50", () => {
    expect(AMBANG_BAND).toEqual({ sangat: 80, direkomendasikan: 50 });
    expect(bandDariSkor(92)).toBe("HIGHLY_RECOMMENDED");
    expect(bandDariSkor(80)).toBe("HIGHLY_RECOMMENDED");
    expect(bandDariSkor(79)).toBe("RECOMMENDED");
    expect(bandDariSkor(50)).toBe("RECOMMENDED");
    expect(bandDariSkor(49)).toBe("EXPLORE");
    expect(bandDariSkor(0)).toBe("EXPLORE");
  });

  it("dihitung dari angka yang ditampilkan, supaya warna tidak bertentangan dengan angkanya", () => {
    // 79,6 tampil sebagai "80%", jadi pitanya harus pita 80.
    expect(bandDariSkor(79.6)).toBe("HIGHLY_RECOMMENDED");
    expect(bandDariSkor(79.4)).toBe("RECOMMENDED");
    expect(bandDariSkor(49.4)).toBe("EXPLORE");
  });

  it("menerima skor berupa teks dari database, dan null kalau belum ada skor", () => {
    expect(bandDariSkor("85.25")).toBe("HIGHLY_RECOMMENDED");
    expect(bandDariSkor(null)).toBeNull();
    expect(bandDariSkor(undefined)).toBeNull();
    expect(bandDariSkor("belum")).toBeNull();
  });

  it("punya label untuk setiap pita", () => {
    expect(labelBand("HIGHLY_RECOMMENDED")).toBe("Sangat Direkomendasikan");
    expect(labelBand("RECOMMENDED")).toBe("Direkomendasikan");
    expect(labelBand("EXPLORE")).toBe("Belum Direkomendasikan");
    expect(labelBand(null)).toBe("Belum dinilai");
  });
});

describe("format gaji", () => {
  it("menulis rentang dalam juta dengan koma desimal", () => {
    expect(gajiPanjang(6_800_000, 12_000_000)).toBe("Rp 6,8-12 juta");
    expect(gajiPanjang(5_000_000, 9_000_000)).toBe("Rp 5-9 juta");
    expect(gajiKartu(6_000_000, 14_000_000)).toBe("Rp 6-14 Juta");
    expect(formatSalary(5_900_000, 9_200_000)).toBe("Rp5,9-9,2Juta");
  });

  it("menangani satu ujung yang kosong", () => {
    expect(gajiPanjang(null, 8_000_000)).toBe("Rp 8 juta");
    expect(gajiPanjang(4_500_000, null)).toBe("Rp 4,5 juta");
    expect(formatSalary(7_000_000, 7_000_000)).toBe("Rp7Juta");
  });

  it("mengatakan terus terang kalau datanya belum ada", () => {
    expect(gajiPanjang(null, null)).toBe("Belum ada data gaji");
    expect(formatSalary(null, null)).toBe("Belum ada data gaji");
  });
});

describe("formatDuration", () => {
  it("menulis bulan dan tahun bulat", () => {
    expect(formatDuration(8)).toBe("8 bulan");
    expect(formatDuration(60)).toBe("5 tahun");
  });

  it("tidak menampilkan angka untuk durasi yang belum dihitung", () => {
    expect(formatDuration(null)).toBe("Durasi belum dihitung");
    expect(formatDuration(0)).toBe("Durasi belum dihitung");
  });
});

describe("penyajian quest", () => {
  it("menulis rentang menit", () => {
    expect(rentangMenit(10, 15)).toBe("10-15 menit");
    expect(rentangMenit(15, null)).toBe("15 menit");
    expect(rentangMenit(15, 15)).toBe("15 menit");
    expect(rentangMenit(null, 5)).toBeNull();
  });

  it("mengambil alasan dari galat database dan membuang nama fungsinya", () => {
    expect(pesanGalat({ message: "ambil_quest: quest ini belum terbuka" })).toBe("Quest ini belum terbuka");
  });

  it("memberi pesan umum kalau galatnya tidak membawa alasan", () => {
    const umum = "Gagal menyimpan. Periksa koneksimu lalu coba lagi.";
    expect(pesanGalat({ message: "Failed to fetch" })).toBe(umum);
    expect(pesanGalat(null)).toBe(umum);
    expect(pesanGalat({})).toBe(umum);
  });

  it("meng-encode kalimat quest di tautan pencarian", () => {
    const t = tautanSumber("apa itu UI/UX & riset?");
    const q = "apa%20itu%20UI%2FUX%20%26%20riset%3F";
    expect(t.google).toBe(`https://www.google.com/search?q=${q}`);
    expect(t.youtube).toBe(`https://www.youtube.com/results?search_query=${q}`);
    expect(t.ai.endsWith(`?q=${q}`)).toBe(true);
  });
});

describe("rapikanKode sertifikat", () => {
  it("menerima kode dengan huruf kecil dan spasi di tepi", () => {
    expect(rapikanKode(" nvk-1a2b-3c4d-5e6f-7a8b ")).toBe("NVK-1A2B-3C4D-5E6F-7A8B");
  });

  it("menolak yang bentuknya bukan kode sertifikat", () => {
    expect(rapikanKode("")).toBeNull();
    expect(rapikanKode("NVK-1A2B-3C4D-5E6F")).toBeNull();
    expect(rapikanKode("NVK-1A2B-3C4D-5E6F-7A8G")).toBeNull();
    expect(rapikanKode("ABC-1A2B-3C4D-5E6F-7A8B")).toBeNull();
    expect(rapikanKode("NVK-1A2B-3C4D-5E6F-7A8B/../x")).toBeNull();
  });
});

describe("percabangan onboarding pendidikan", () => {
  it("menanyakan konsentrasi untuk SMK dan program studi untuk perguruan tinggi", () => {
    expect(majorKindForLevel("SMK")).toBe("smk_concentration");
    expect(majorKindForLevel("D3")).toBe("study_program");
    expect(majorKindForLevel("S1")).toBe("study_program");
  });

  it("tidak menanyakan jurusan untuk SMP dan SMA", () => {
    expect(majorKindForLevel("SMP")).toBeNull();
    expect(majorKindForLevel("SMA")).toBeNull();
    expect(majorKindForLevel(null)).toBeNull();
  });

  it("memilih aturan sesuai jenjang dan status kelulusan", () => {
    const aturan: StepRule[] = [
      { level_code: "S1", graduation_status: "sedang_studi", major_kind: "study_program", needs_grade: false, needs_semester: true },
      { level_code: "S1", graduation_status: "sudah_lulus", major_kind: "study_program", needs_grade: false, needs_semester: false },
    ];
    expect(ruleFor(aturan, "S1", "sedang_studi")?.needs_semester).toBe(true);
    expect(ruleFor(aturan, "S1", "sudah_lulus")?.needs_semester).toBe(false);
    expect(ruleFor(aturan, "SMA", "sedang_studi")).toBeNull();
    expect(ruleFor(aturan, null, "sedang_studi")).toBeNull();
    expect(ruleFor(aturan, "S1", null)).toBeNull();
  });
});
