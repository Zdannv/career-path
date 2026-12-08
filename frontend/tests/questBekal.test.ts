import { describe, expect, it, vi } from "vitest";

/** Jawaban klien Supabase palsu, diatur per tes. */
const palsu = vi.hoisted(() => ({
  baris: null as unknown,
  galat: null as unknown,
  token: "token-uji" as string | null,
}));

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    rpc: () => ({ maybeSingle: async () => ({ data: palsu.baris, error: palsu.galat }) }),
    auth: {
      getSession: async () => ({
        data: { session: palsu.token ? { access_token: palsu.token } : null },
      }),
    },
  },
}));

import { ambilBekal, galatSementara, type Bekal } from "@/lib/questBekal";

const BEKAL: Bekal = {
  ringkas: "Logika pemrograman adalah cara menyusun langkah.",
  contoh: "Frontend Developer memakainya saat menulis validasi formulir.",
  istilah: [{ nama: "Percabangan", arti: "memilih langkah dari sebuah syarat" }],
  coba: "Tulis langkah membuat teh sebagai urutan perintah.",
  kriteria: ["Langkahnya berurutan"],
  cari: ["dasar logika pemrograman"],
};
const KONTEKS = { career_id: 1, jenis: "HARD_SKILL", kode: "LOGIKA" };

type Panggilan = { alamat: string; init: RequestInit | undefined };

/** Server palsu: mencatat panggilan dan menjawab seperti yang diminta. */
function server(jawab: () => Response | Promise<Response>): Panggilan[] {
  const panggilan: Panggilan[] = [];
  vi.stubGlobal("fetch", async (alamat: RequestInfo | URL, init?: RequestInit) => {
    panggilan.push({ alamat: String(alamat), init });
    return jawab();
  });
  return panggilan;
}

const json = (badan: unknown, status = 200) =>
  new Response(JSON.stringify(badan), { status, headers: { "Content-Type": "application/json" } });

function atur(baris: unknown, galat: unknown = null) {
  palsu.baris = baris;
  palsu.galat = galat;
  palsu.token = "token-uji";
}

describe("galatSementara", () => {
  it("menganggap galat server, waktu habis, dan batas laju layak dicoba lagi", () => {
    for (const status of [429, 500, 502, 504]) expect(galatSementara(status), `${status}`).toBe(true);
  });

  it("tidak menganggap 503 (fitur belum dipasang) dan galat permintaan layak dicoba lagi", () => {
    for (const status of [400, 401, 404, 503]) expect(galatSementara(status), `${status}`).toBe(false);
  });
});

describe("ambilBekal", () => {
  it("membaca bekal yang sudah tersimpan tanpa memanggil server", async () => {
    atur({ isi: BEKAL, konteks: null });
    const panggilan = server(() => json({}));
    const saatMenyusun = vi.fn();

    expect(await ambilBekal("hard-skill", "TERSIMPAN", saatMenyusun)).toEqual({
      status: "ada",
      bekal: BEKAL,
    });
    expect(panggilan).toHaveLength(0);
    expect(saatMenyusun).not.toHaveBeenCalled();
  });

  it("melaporkan tidak ada untuk grup yang memang tidak berbekal", async () => {
    atur(null);
    const panggilan = server(() => json({}));
    expect(await ambilBekal("magang", "TANPA_BEKAL")).toEqual({ status: "tidak_ada" });
    expect(panggilan).toHaveLength(0);
  });

  it("meminta server menyusun bekal yang belum ada, dengan token pengguna", async () => {
    atur({ isi: null, konteks: KONTEKS });
    const panggilan = server(() => json({ bekal: BEKAL }));
    const saatMenyusun = vi.fn();

    expect(await ambilBekal("hard-skill", "BARU", saatMenyusun)).toEqual({
      status: "ada",
      bekal: BEKAL,
    });
    expect(saatMenyusun).toHaveBeenCalledTimes(1);
    expect(panggilan).toHaveLength(1);
    expect(panggilan[0].alamat).toBe("/api/quest/bekal");
    expect(new Headers(panggilan[0].init?.headers).get("Authorization")).toBe("Bearer token-uji");
    expect(JSON.parse(String(panggilan[0].init?.body))).toEqual({ slug: "hard-skill", kode: "BARU" });
  });

  // Inilah yang dulu membuat kartu Bekal hilang tanpa jejak di produksi.
  it.each([500, 502, 504, 429])("melaporkan gagal kalau server menjawab %i", async (status) => {
    atur({ isi: null, konteks: KONTEKS });
    server(() => json({ error: "gagal" }, status));
    expect(await ambilBekal("hard-skill", `GAGAL_${status}`)).toEqual({ status: "gagal" });
  });

  it("melaporkan gagal kalau jaringan putus", async () => {
    atur({ isi: null, konteks: KONTEKS });
    server(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await ambilBekal("hard-skill", "JARINGAN")).toEqual({ status: "gagal" });
  });

  it("diam saja kalau fiturnya belum dipasang di server (503)", async () => {
    atur({ isi: null, konteks: KONTEKS });
    server(() => json({ error: "Bekal belum tersedia." }, 503));
    expect(await ambilBekal("hard-skill", "BELUM_DIPASANG")).toEqual({ status: "tidak_ada" });
  });

  it("tetap memakai bekal lama kalau penyusunan ulangnya gagal", async () => {
    atur({ isi: BEKAL, konteks: KONTEKS });
    server(() => json({ error: "gagal" }, 502));
    expect(await ambilBekal("hard-skill", "LAMA")).toEqual({ status: "ada", bekal: BEKAL });
  });

  it("melaporkan tidak ada kalau fungsi databasenya belum terpasang", async () => {
    atur(null, { message: "function quest_bekal does not exist" });
    const panggilan = server(() => json({}));
    expect(await ambilBekal("hard-skill", "TANPA_MIGRASI")).toEqual({ status: "tidak_ada" });
    expect(panggilan).toHaveLength(0);
  });

  it("tidak memanggil server kalau pengguna belum masuk", async () => {
    atur({ isi: null, konteks: KONTEKS });
    palsu.token = null;
    const panggilan = server(() => json({ bekal: BEKAL }));
    expect(await ambilBekal("hard-skill", "TANPA_SESI")).toEqual({ status: "tidak_ada" });
    expect(panggilan).toHaveLength(0);
  });
});
