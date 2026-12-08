import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Tes otomatis untuk logika murni di src/lib dan berkas metadata.
 *
 * Lingkungannya Node, tanpa DOM: yang dites adalah aturan (validasi, format,
 * penjaga alamat, penyusun email), bukan tampilan komponen. Tampilan tetap
 * dicek lewat build dan pengecekan manual. Kalau nanti perlu tes komponen,
 * tambahkan jsdom dan @testing-library/react (lihat panduan Next soal Vitest).
 *
 * Aturan yang diputuskan database (RPC, RLS) tidak terjangkau dari sini.
 */
export default defineConfig({
  resolve: {
    // Sama dengan "paths" di tsconfig.json.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Tes yang mengubah variabel lingkungan atau jam tidak boleh bocor ke tes lain.
    unstubEnvs: true,
    unstubGlobals: true,
    restoreMocks: true,
  },
});
