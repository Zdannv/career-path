import { describe, expect, it } from "vitest";
import { susunEmailRingkasan, type IsiRingkasan } from "@/lib/emailRingkasan";

const DASAR = "https://navika.example";
const BERHENTI = `${DASAR}/berhenti-email?t=token-uji`;
const pengaturan = { url: (path: string) => `${DASAR}${path}`, berhenti: BERHENTI };

function isi(ubah: Partial<IsiRingkasan> = {}): IsiRingkasan {
  return {
    nama: "Siti Nur Aisyah",
    has_dna: true,
    career_name: "Game Developer",
    quest: {
      jenis: "Hard Skill",
      label: "Dasar",
      teks: "Pelajari dasar logika pemrograman",
      slug: "hard-skill",
      kode: "LOGIKA",
      min_menit: 10,
      max_menit: 15,
      xp: 50,
      status: "TERBUKA",
      total: 4,
    },
    selesai_pekan_lalu: 2,
    minggu_beruntun: 3,
    n_selesai: 5,
    n_total: 20,
    tenggat: [],
    checkin: false,
    ...ubah,
  };
}

function tenggat(judul: string, hariLagi: number | null, status: "PASTI" | "PERKIRAAN" = "PASTI") {
  return {
    judul,
    sumber: "KURASI" as const,
    fase: "DIBUKA" as const,
    status_tanggal: status,
    buka: "2027-01-01",
    tutup: "2027-02-14",
    hari_lagi: hariLagi,
  };
}

describe("susunEmailRingkasan", () => {
  it("menyapa dengan nama depan, atau Sobat kalau nama belum diisi", () => {
    expect(susunEmailRingkasan(isi(), pengaturan).teks.split("\n")[0]).toBe("Halo, Siti");
    expect(susunEmailRingkasan(isi({ nama: null }), pengaturan).teks.split("\n")[0]).toBe("Halo, Sobat");
    expect(susunEmailRingkasan(isi({ nama: "   " }), pengaturan).html).toContain("Halo, Sobat");
  });

  it("mengajak ke grup quest berikutnya dengan alamat lengkap", () => {
    const surat = susunEmailRingkasan(isi(), pengaturan);
    expect(surat.html).toContain(`href="${DASAR}/quest/hard-skill/LOGIKA"`);
    expect(surat.teks).toContain(`Kerjakan sekarang: ${DASAR}/quest/hard-skill/LOGIKA`);
    expect(surat.teks).toContain("10-15 menit · +50 XP");
    expect(surat.subjek).toBe("Langkahmu pekan ini menuju Game Developer");
  });

  it("mengajak ke Career Discovery kalau Career DNA belum diisi", () => {
    const surat = susunEmailRingkasan(
      isi({ has_dna: false, career_name: null, quest: null, n_total: 0, n_selesai: 0 }),
      pengaturan,
    );
    expect(surat.teks).toContain(`Mulai Career Discovery: ${DASAR}/career-dna`);
    expect(surat.subjek).toBe("Rencana kariermu menunggu di Navika");
  });

  it("meng-escape teks dari pengguna dan database sebelum masuk ke HTML", () => {
    const jahat = '<script>alert("x")</script>';
    const surat = susunEmailRingkasan(
      isi({
        nama: `${jahat} Aisyah`,
        quest: { ...isi().quest!, teks: `Baca ${jahat} & catat` },
        tenggat: [tenggat(`Tenggat ${jahat}`, 20)],
      }),
      pengaturan,
    );
    expect(surat.html).not.toContain("<script>");
    expect(surat.html).toContain("Baca &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; catat");
    expect(surat.html).toContain("Tenggat &lt;script&gt;");
  });

  it("mengangkat tenggat pasti yang tinggal tujuh hari ke subjek, dalam satu baris", () => {
    const surat = susunEmailRingkasan(
      isi({ tenggat: [tenggat("Beasiswa\nUnggulan  2027", 3), tenggat("Lomba UI", 20)] }),
      pengaturan,
    );
    expect(surat.subjek).toBe("Beasiswa Unggulan 2027: 3 hari lagi");
    expect(surat.subjek).not.toMatch(/[\r\n]/);
  });

  it("tidak mengangkat jadwal perkiraan ke subjek", () => {
    const surat = susunEmailRingkasan(isi({ tenggat: [tenggat("SNBT 2027", null, "PERKIRAAN")] }), pengaturan);
    expect(surat.subjek).toBe("Langkahmu pekan ini menuju Game Developer");
    expect(surat.teks).toContain("- SNBT 2027 (Perkiraan berlangsung Januari-Februari 2027)");
  });

  it("menampilkan paling banyak tiga tenggat", () => {
    const surat = susunEmailRingkasan(
      isi({ tenggat: ["A", "B", "C", "D"].map((j) => tenggat(`Tenggat ${j}`, 30)) }),
      pengaturan,
    );
    expect(surat.teks).toContain("- Tenggat C");
    expect(surat.teks).not.toContain("Tenggat D");
    expect(surat.html).not.toContain("Tenggat D");
  });

  it("menyebut check-in hanya saat jatuh tempo", () => {
    expect(susunEmailRingkasan(isi(), pengaturan).teks).not.toContain("Check-in");
    const surat = susunEmailRingkasan(isi({ checkin: true }), pengaturan);
    expect(surat.teks).toContain(`${DASAR}/beranda/check-in`);
    expect(surat.html).toContain(`href="${DASAR}/beranda/check-in"`);
  });

  it("selalu membawa tautan berhenti berlangganan, di HTML dan di teks polos", () => {
    const surat = susunEmailRingkasan(isi(), pengaturan);
    expect(surat.html).toContain(`href="${BERHENTI}"`);
    expect(surat.teks).toContain(`Berhenti menerima email ini: ${BERHENTI}`);
  });
});
