/**
 * Umpan balik Mentor atas jawaban satu quest (0057).
 *
 *   POST /api/quest/umpan-balik   { key }
 *   Authorization: Bearer <token sesi pengguna>
 *
 *   GET  /api/quest/umpan-balik   -> { tersedia }
 *   Hanya menjawab apakah Mentor terpasang, supaya lembar jawaban bisa
 *   memberi tahu pengguna SEBELUM ia menulis bahwa jawabannya dibaca AI.
 *
 * Dipanggil layar quest untuk quest yang sudah dijawab tapi belum punya
 * umpan balik. Pertanyaan dan jawabannya dibaca dari database dengan token
 * pengguna (quest_mentor_konteks), tidak dari kiriman peramban, jadi:
 *   - orang hanya bisa meminta umpan balik untuk jawabannya sendiri
 *   - teks yang dinilai adalah yang benar-benar tersimpan
 *   - satu quest mendapat satu umpan balik; permintaan berikutnya
 *     mengembalikan yang sudah ada tanpa memanggil model lagi
 *
 * Yang dikirim ke model: nama profesi, pertanyaan quest, dan jawabannya.
 * Nama, email, dan identitas pengguna tidak ikut.
 *
 * Variabel lingkungan (hanya server): GROQ_API_KEY dan
 * SUPABASE_SERVICE_ROLE_KEY. GROQ_MODEL opsional. Kalau belum diisi route
 * ini menjawab 503 dan quest tampil tanpa umpan balik.
 */

import { susunUmpanBalik, type KonteksMentor, type UmpanBalik } from "@/lib/questAi";
import {
  bearer,
  env,
  klienAdmin,
  klienPengguna,
  modelPilihan,
  tokenDitolak,
  tolak,
} from "@/lib/questServer";

export const maxDuration = 30;
// GET di bawah membaca variabel lingkungan saat diminta, bukan saat build.
export const dynamic = "force-dynamic";

const BELUM_SIAP = "Umpan balik belum tersedia.";

export async function GET() {
  return Response.json({
    tersedia: Boolean(env("GROQ_API_KEY") && env("SUPABASE_SERVICE_ROLE_KEY")),
  });
}

/** Yang tersimpan sudah berbentuk akhir (punya `nilai`), bukan keluaran mentah model. */
function tersimpan(v: unknown): UmpanBalik | null {
  const o = v as Partial<UmpanBalik> | null;
  return o && typeof o === "object" && typeof o.nilai === "string" && typeof o.bagus === "string"
    ? (o as UmpanBalik)
    : null;
}

export async function POST(request: Request) {
  const token = bearer(request);
  if (!token) return tolak(401, "Masuk dulu untuk meminta umpan balik.");

  const badan = (await request.json().catch(() => null)) as { key?: unknown } | null;
  const key = typeof badan?.key === "string" ? badan.key.trim() : "";
  if (!key || key.length > 160) return tolak(400, "Permintaan tidak lengkap.");

  const pengguna = klienPengguna(token);
  if (!pengguna) return tolak(503, BELUM_SIAP);

  const { data, error, status } = await pengguna
    .rpc("quest_mentor_konteks", { p_quest_key: key })
    .maybeSingle();
  if (error) {
    if (tokenDitolak(status)) return tolak(401, "Sesi berakhir. Masuk lagi.");
    console.error("[quest/umpan-balik] quest_mentor_konteks gagal:", status, error.message);
    return tolak(500, "Jawaban gagal dimuat.");
  }
  if (!data) return tolak(404, "Quest ini belum punya jawaban.");

  const konteks = data as KonteksMentor;
  const ada = tersimpan(konteks.umpan_balik);
  if (ada) return Response.json({ umpan_balik: ada });

  const kunci = env("GROQ_API_KEY");
  const admin = klienAdmin();
  if (!kunci || !admin) return tolak(503, BELUM_SIAP);

  const hasil = await susunUmpanBalik(kunci, konteks, modelPilihan());
  if (!hasil.ok) {
    console.error("[quest/umpan-balik] gagal menyusun:", hasil.galat);
    return tolak(502, "Mentor belum bisa membaca jawabanmu. Coba lagi nanti.");
  }

  const simpan = await admin.rpc("simpan_umpan_balik_quest", {
    p_user: konteks.user_id,
    p_career_id: konteks.career_id,
    p_quest_key: key,
    p_isi: hasil.isi,
  });
  if (simpan.error) console.error("[quest/umpan-balik] gagal menyimpan:", simpan.error.message);

  return Response.json({ umpan_balik: tersimpan(simpan.data) ?? hasil.isi });
}
