import { describe, expect, it } from "vitest";
import {
  PEMBACA,
  promptBekal,
  promptMentor,
  rapikanBekal,
  tingkatSah,
  type KonteksBekal,
  type KonteksMentor,
} from "@/lib/questAi";

const KONTEKS: KonteksBekal = {
  career_id: 1,
  profesi: "Fisioterapis Olahraga",
  tentang_profesi: null,
  jenis: "SOFT_SKILL",
  kode: "MEMBANTU",
  judul: "Membantu & Melayani",
  subjudul: null,
  tentang_item: null,
  tujuan: null,
  pekerjaan: null,
  quest: [{ label: "Quest 1", teks: "Ceritakan saat kamu membantu teman." }],
};

const MENTOR: KonteksMentor = {
  user_id: "u",
  career_id: 1,
  profesi: "Fisioterapis Olahraga",
  jenis: "SOFT_SKILL",
  judul: "Membantu & Melayani",
  label: "Quest 1",
  pertanyaan: "Ceritakan saat kamu membantu teman.",
  jawaban: "Saya membantu teman yang cedera saat latihan basket.",
  umpan_balik: null,
};

describe("tingkatSah", () => {
  it("menerima kelima tingkat jenjang dan UMUM", () => {
    for (const t of ["UMUM", "SMP", "SMA", "SMK", "KULIAH", "LULUS"]) expect(tingkatSah(t)).toBe(t);
  });

  it("menganggap nilai kosong atau asing sebagai UMUM", () => {
    expect(tingkatSah(null)).toBe("UMUM");
    expect(tingkatSah(undefined)).toBe("UMUM");
    expect(tingkatSah("smp")).toBe("UMUM");
    expect(tingkatSah("constructor")).toBe("UMUM");
  });
});

describe("promptBekal per jenjang", () => {
  it("menyebut pembaca sesuai tingkatnya", () => {
    expect(promptBekal({ ...KONTEKS, tingkat: "SMP" }).pengguna).toContain(PEMBACA.SMP.siapa);
    expect(promptBekal({ ...KONTEKS, tingkat: "SMK" }).pengguna).toContain(PEMBACA.SMK.siapa);
  });

  it("memakai pembaca umum untuk database sebelum 0064 (tanpa tingkat)", () => {
    expect(promptBekal(KONTEKS).pengguna).toContain(PEMBACA.UMUM.siapa);
  });

  it("tidak mengirim kelas, semester, atau jurusan ke model", () => {
    const p = promptBekal({ ...KONTEKS, tingkat: "KULIAH" }).pengguna;
    expect(p).not.toMatch(/semester|kelas \d|jurusan [A-Z]/);
  });

  it("meminta isi yang hanya dasar dari quest-nya", () => {
    expect(promptBekal(KONTEKS).sistem).toContain("hanya DASAR dari pertanyaan quest");
  });
});

describe("promptMentor per jenjang", () => {
  it("menyebut jenjang penulis", () => {
    expect(promptMentor({ ...MENTOR, tingkat: "SMA" }).pengguna).toContain(PEMBACA.SMA.siapa);
  });
});

describe("rapikanBekal", () => {
  it("memotong arti istilah yang terlalu rinci untuk kartu kilat", () => {
    const b = rapikanBekal({
      ringkas: "Membantu orang lain adalah dasar kerja fisioterapis yang menangani atlet cedera.",
      contoh: "Fisioterapis menenangkan atlet sebelum terapi.",
      istilah: [{ nama: "Empati", arti: "x ".repeat(120) }],
      coba: "Tulis tiga cara menenangkan teman yang cedera.",
      kriteria: [],
      cari: [],
    });
    expect(b?.istilah[0].arti.length).toBeLessThanOrEqual(101);
  });
});
