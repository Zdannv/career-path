/**
 * Jembatan antara tahap Journey dan grup quest.
 *
 * Dipakai Journey dan Roadmap untuk hal yang sama: dari sebuah tahap, grup
 * quest mana yang sekarang terbuka dan pantas dituju tombolnya. Ditulis sekali
 * supaya kedua layar tidak mengirim pengguna ke tempat berbeda.
 */

import type { JenisGrup, KartuGrup, QuestBeranda } from "@/lib/quest";

/** Jenis quest per tahap Journey; sama dengan quest_group_kinds.stage_code. */
export const JENIS_TAHAP: Record<string, JenisGrup[]> = {
  EKSPLORASI: ["EKSPLORASI"],
  PONDASI: ["SOFT_SKILL"],
  KEAHLIAN: ["HARD_SKILL", "TOOL"],
  PENGALAMAN: ["PENGALAMAN"],
  BERKARIER: ["BERKARIER"],
};

/** Grup quest pertama yang terbuka dan belum selesai di tahap ini. */
export function grupTahap(stage: string, b: QuestBeranda | null): KartuGrup | undefined {
  const jenis = JENIS_TAHAP[stage] ?? [];
  return b?.grup.find((x) => jenis.includes(x.jenis));
}
