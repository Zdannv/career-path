/**
 * Bekal satu grup quest (0057).
 *
 *   POST /api/quest/bekal   { slug, kode }
 *   Authorization: Bearer <token sesi pengguna>
 *
 * Layar membaca bekal langsung dari database (quest_bekal). Route ini hanya
 * dipanggil kalau bekalnya belum ada: ia menyusunnya lewat model bahasa,
 * menyimpannya untuk semua pengguna profesi itu di tingkat yang sama (SMP,
 * SMA, SMK, kuliah, lulusan; 0064), lalu mengembalikannya.
 *
 * Yang menjaga supaya tidak bisa disalahgunakan:
 *   - konteksnya datang dari quest_bekal() dengan token pengguna, jadi orang
 *     hanya bisa meminta bekal grup yang ada di profesi pilihannya sendiri
 *   - bekal yang sudah ada tidak pernah disusun ulang atau ditimpa
 *
 * Variabel lingkungan (hanya server): GROQ_API_KEY dan
 * SUPABASE_SERVICE_ROLE_KEY. GROQ_MODEL opsional. Kalau belum diisi route
 * ini menjawab 503 dan layar quest tampil tanpa bekal.
 */

import { rapikanBekal, susunBekal, tingkatSah, type KonteksBekal } from "@/lib/questAi";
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

const BELUM_SIAP = "Bekal belum tersedia.";

export async function POST(request: Request) {
  const token = bearer(request);
  if (!token) return tolak(401, "Masuk dulu untuk membuka bekal.");

  const badan = (await request.json().catch(() => null)) as { slug?: unknown; kode?: unknown } | null;
  const slug = typeof badan?.slug === "string" ? badan.slug.trim() : "";
  const kode = typeof badan?.kode === "string" ? badan.kode.trim() : "";
  if (!slug || !kode || slug.length > 40 || kode.length > 80) {
    return tolak(400, "Permintaan tidak lengkap.");
  }

  const pengguna = klienPengguna(token);
  if (!pengguna) return tolak(503, BELUM_SIAP);

  const { data, error, status } = await pengguna
    .rpc("quest_bekal", { p_slug: slug, p_group_code: kode })
    .maybeSingle();
  if (error) {
    if (tokenDitolak(status)) return tolak(401, "Sesi berakhir. Masuk lagi.");
    // Tanpa catatan ini kegagalan di sini tidak terlihat di mana pun: layar
    // hanya menyembunyikan kartunya.
    console.error("[quest/bekal] quest_bekal gagal:", status, error.message);
    return tolak(500, "Bekal gagal dimuat.");
  }
  if (!data) return tolak(404, "Grup quest ini tidak punya bekal.");

  const baris = data as { isi: unknown; konteks: KonteksBekal | null };
  const tersimpan = rapikanBekal(baris.isi);
  const konteks = baris.konteks;
  // Database hanya mengirim konteks kalau bekalnya belum ada, atau bekal lama
  // yang belum punya kriteria praktikum (0058) dan perlu disusun ulang sekali.
  if (tersimpan && !konteks) return Response.json({ bekal: tersimpan });
  if (!konteks) return tolak(404, "Grup quest ini tidak punya bekal.");

  const kunci = env("GROQ_API_KEY");
  const admin = klienAdmin();
  if (!kunci || !admin) {
    return tersimpan ? Response.json({ bekal: tersimpan }) : tolak(503, BELUM_SIAP);
  }

  const hasil = await susunBekal(kunci, konteks, modelPilihan());
  if (!hasil.ok) {
    console.error("[quest/bekal] gagal menyusun:", hasil.galat);
    // Bekal lama tetap lebih baik daripada tidak ada bekal.
    return tersimpan
      ? Response.json({ bekal: tersimpan })
      : tolak(502, "Bekal belum bisa disusun. Coba lagi nanti.");
  }

  // Kalau orang lain lebih dulu menyimpan, yang dikembalikan bekal miliknya:
  // semua pengguna profesi ini membaca bekal yang sama.
  // Bekal disimpan per tingkat pembaca (0064). Database sebelum 0064 tidak
  // mengirim tingkat dan fungsinya belum menerima p_tingkat, jadi argumen itu
  // hanya ikut kalau konteksnya membawa tingkat.
  const simpan = await admin.rpc("simpan_quest_materi", {
    p_career_id: konteks.career_id,
    p_group_kind: konteks.jenis,
    p_group_code: konteks.kode,
    p_isi: hasil.isi,
    p_model: hasil.model,
    ...(konteks.tingkat ? { p_tingkat: tingkatSah(konteks.tingkat) } : {}),
  });
  if (simpan.error) console.error("[quest/bekal] gagal menyimpan:", simpan.error.message);

  return Response.json({ bekal: rapikanBekal(simpan.data) ?? hasil.isi });
}
