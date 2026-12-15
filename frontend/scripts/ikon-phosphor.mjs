#!/usr/bin/env node
/**
 * Menulis src/components/ikon-bentuk.ts dari SVG Phosphor (@phosphor-icons/core).
 *
 * Dijalankan dengan `npm run ikon` setiap kali daftar ikon di
 * src/components/ikon.tsx berubah. Hanya bobot yang benar-benar dipakai yang
 * disalin: bobot bawaan tiap ikon (duo -> duotone, glif -> bold, pejal ->
 * fill), ditambah fill untuk ikon di JUGA_PEJAL.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const sumber = readFileSync(join(akar, "src/components/ikon.tsx"), "utf8");
const aset = join(akar, "node_modules/@phosphor-icons/core/assets");

const BOBOT = { duo: "duotone", glif: "bold", pejal: "fill" };

const juga = new Set(
  [...(sumber.match(/JUGA_PEJAL = new Set\(\[([^\]]*)\]\)/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]),
);

/** Nama Phosphor -> bobot yang dibutuhkan. */
const butuh = new Map();
for (const [, ekspor, fn, nama] of sumber.matchAll(/export const (\w+) = (duo|glif|pejal)\("(\w+)", "\w+"\);/g)) {
  const set = butuh.get(nama) ?? new Set();
  set.add(BOBOT[fn]);
  if (juga.has(ekspor)) set.add("fill");
  butuh.set(nama, set);
}
if (butuh.size === 0) throw new Error("Tidak ada ikon terbaca dari ikon.tsx");

const kebab = (n) => n.replace(/(?<!^)(?=[A-Z])/g, "-").toLowerCase();

const baris = [];
for (const nama of [...butuh.keys()].sort()) {
  const bobot = [];
  for (const b of [...butuh.get(nama)].sort()) {
    const berkas = join(aset, b, `${kebab(nama)}${b === "regular" ? "" : `-${b}`}.svg`);
    if (!existsSync(berkas)) throw new Error(`Ikon Phosphor tidak ada: ${nama} (${b}) di ${berkas}`);
    const svg = readFileSync(berkas, "utf8");
    const isi = svg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, "");
    const jalur = [...isi.matchAll(/<path d="([^"]+)"(?: opacity="([\d.]+)")?\s*\/>/g)];
    // Phosphor core hanya berisi <path>; kalau suatu hari ada elemen lain, berhenti.
    if (jalur.map((m) => m[0]).join("") !== isi.trim()) {
      throw new Error(`Bentuk tak terduga di ${berkas}`);
    }
    const isiJalur = jalur.map(([, d, o]) => (o ? `["${d}", ${o}]` : `["${d}"]`)).join(", ");
    bobot.push(`${b}: [${isiJalur}]`);
  }
  baris.push(`  ${nama}: { ${bobot.join(", ")} },`);
}

const keluaran = `/**
 * DIBUAT OTOMATIS oleh scripts/ikon-phosphor.mjs (npm run ikon). Jangan disunting.
 *
 * Bentuk ikon dari Phosphor Icons, https://phosphoricons.com
 * MIT License, Copyright (c) 2023 Phosphor Icons.
 * Hanya bobot yang dipakai di components/ikon.tsx yang disalin.
 */

export type Bobot = "duotone" | "bold" | "fill";

export const BENTUK = {
${baris.join("\n")}
} as const;
`;

writeFileSync(join(akar, "src/components/ikon-bentuk.ts"), keluaran);
console.log(`ikon-bentuk.ts: ${butuh.size} bentuk, ${Math.round(keluaran.length / 1024)} KB`);
