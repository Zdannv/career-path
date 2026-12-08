import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { klienAdmin, klienPengguna } from "@/lib/questServer";
import { alamatSupabase } from "@/lib/supabaseUrl";

const DASAR = "https://contoh.supabase.co";

describe("alamatSupabase", () => {
  it("membiarkan alamat proyek yang sudah bersih", () => {
    expect(alamatSupabase(DASAR)).toBe(DASAR);
    expect(alamatSupabase("http://localhost:54321")).toBe("http://localhost:54321");
  });

  it("membuang akhiran /rest/v1, garis miring di ujung, dan spasi", () => {
    const kotor = [
      `${DASAR}/`,
      `${DASAR}/rest/v1`,
      `${DASAR}/rest/v1/`,
      `${DASAR}/REST/V1/`,
      `${DASAR}//rest/v1//`,
      `  ${DASAR}/rest/v1/\n`,
    ];
    for (const nilai of kotor) expect(alamatSupabase(nilai), nilai).toBe(DASAR);
  });

  it("hanya membuang /rest/v1 di ujung, bukan di tengah alamat", () => {
    expect(alamatSupabase("https://api.contoh.id/rest/v1/navika/")).toBe(
      "https://api.contoh.id/rest/v1/navika",
    );
  });

  it("mengembalikan null untuk nilai kosong", () => {
    for (const nilai of [null, undefined, "", "   ", "/", "/rest/v1/"]) {
      expect(alamatSupabase(nilai)).toBeNull();
    }
  });
});

/**
 * Kejadian Desember 2026: NEXT_PUBLIC_SUPABASE_URL di produksi berakhiran
 * "/rest/v1", server memanggil ".../rest/v1/rest/v1/rpc/quest_bekal", dan
 * Supabase menjawab 404. Tes ini mengulang persis keadaan itu.
 */
describe("klien Supabase di server", () => {
  function pasang(alamat: string): string[] {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", alamat);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "kunci-anon-uji");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "kunci-admin-uji");
    const dipanggil: string[] = [];
    vi.stubGlobal("fetch", async (masukan: RequestInfo | URL) => {
      dipanggil.push(masukan instanceof Request ? masukan.url : String(masukan));
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    return dipanggil;
  }

  it.each([DASAR, `${DASAR}/`, `${DASAR}/rest/v1`, `${DASAR}/rest/v1/`])(
    "memanggil /rest/v1/rpc sekali saja kalau env berisi %s",
    async (alamat) => {
      const dipanggil = pasang(alamat);
      await klienPengguna("token-uji")!.rpc("quest_bekal", { p_slug: "hard-skill", p_group_code: "LOGIKA" });
      await klienAdmin()!.rpc("simpan_quest_materi", {});
      expect(dipanggil).toEqual([
        `${DASAR}/rest/v1/rpc/quest_bekal`,
        `${DASAR}/rest/v1/rpc/simpan_quest_materi`,
      ]);
    },
  );

  it("tidak membuat klien kalau alamatnya kosong", () => {
    pasang("   ");
    expect(klienPengguna("token-uji")).toBeNull();
    expect(klienAdmin()).toBeNull();
  });
});

/**
 * Penjaga supaya klien baru tidak lagi membaca alamat mentah dari env.
 * Yang diperiksa: setiap berkas yang mengimpor createClient juga memakai
 * alamatSupabase().
 */
describe("setiap pembuat klien Supabase memakai alamatSupabase()", () => {
  const SRC = fileURLToPath(new URL("../src", import.meta.url));
  const IMPOR_KLIEN = /import\s*\{[^}]*\bcreateClient\b[^}]*\}\s*from\s*["']@supabase\/supabase-js["']/;

  function semuaBerkas(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const jalur = join(dir, e.name);
      if (e.isDirectory()) return semuaBerkas(jalur);
      return /\.tsx?$/.test(e.name) ? [jalur] : [];
    });
  }

  const pembuat = semuaBerkas(SRC)
    .map((jalur) => ({ nama: relative(SRC, jalur), isi: readFileSync(jalur, "utf8") }))
    .filter((b) => IMPOR_KLIEN.test(b.isi));

  it("menemukan pembuat klien yang sudah dikenal", () => {
    expect(pembuat.map((b) => b.nama).sort()).toEqual(
      expect.arrayContaining([
        "app/api/berhenti-email/route.ts",
        "app/api/ringkasan-mingguan/route.ts",
        "lib/questServer.ts",
        "lib/supabaseClient.ts",
      ]),
    );
  });

  it.each(pembuat.map((b) => [b.nama, b.isi] as const))("%s", (_nama, isi) => {
    expect(isi).toMatch(/\balamatSupabase\(/);
  });
});
