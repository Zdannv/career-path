/**
 * Pengirim "Ringkasan mingguan" (migrasi 0056).
 *
 * Dipanggil penjadwal sekali sepekan (Senin pagi), bukan oleh peramban:
 *
 *   curl -X POST https://<domain>/api/ringkasan-mingguan \
 *        -H "Authorization: Bearer $CRON_SECRET"
 *
 * GET juga diterima karena sebagian penjadwal (Vercel Cron) hanya bisa GET.
 *
 * Alurnya:
 *   1. ringkasan_mingguan_antrean(n)  database memilih siapa yang dikirimi
 *                                     pekan ini dan merakit isinya, sekaligus
 *                                     menandai "ANTRE"
 *   2. kirim satu per satu lewat Resend
 *   3. catat_ringkasan_terkirim(...)  hasilnya, per penerima
 *
 * Aman dipanggil berulang: database tidak mengembalikan orang yang sudah
 * terkirim pekan ini, yang gagal dicoba lagi sampai tiga kali, dan kunci
 * idempoten di sisi Resend menahan email ganda kalau langkah 3 sempat gagal.
 *
 * Empat variabel lingkungan, semuanya HANYA di server (tanpa NEXT_PUBLIC_):
 *   CRON_SECRET                 rahasia bersama dengan penjadwal
 *   SUPABASE_SERVICE_ROLE_KEY   kunci service role; antrean tidak bisa dibaca
 *                               dengan kunci anon
 *   RESEND_API_KEY              kunci API penyedia email
 *   EMAIL_FROM                  pengirim, misalnya "Navika <halo@domainmu.id>"
 * Kalau salah satunya kosong rute ini menjawab 503 dan tidak mengirim apa pun.
 * Satu lagi boleh ada, tidak wajib:
 *   EMAIL_REPLY_TO              tujuan balasan, kalau alamat pengirim bukan
 *                               kotak surat yang dibaca orang
 *
 * Jawabannya hanya angka. Alamat email penerima tidak pernah ikut dikembalikan.
 */

import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { susunEmailRingkasan, type IsiRingkasan } from "@/lib/emailRingkasan";
import { ROUTES } from "@/lib/routes";
import { siteUrl } from "@/lib/siteUrl";
import { alamatSupabase } from "@/lib/supabaseUrl";

export const maxDuration = 60;

/** Penerima per panggilan. Sisanya diambil panggilan berikutnya. */
const BATAS_BAWAAN = 40;
const BATAS_MAKS = 100;
/** Berhenti mengirim sebelum batas waktu fungsi, supaya hasil sempat dicatat. */
const ANGGARAN_MS = 45_000;
/** Jeda antar-kiriman; Resend membatasi beberapa permintaan per detik. */
const JEDA_MS = 350;

type Baris = { user_id: string; email: string; token: string; pekan: string; isi: IsiRingkasan };
type HasilKirim = { ok: true } | { ok: false; status: number; galat: string };

function env(nama: string): string | null {
  const v = process.env[nama]?.trim();
  return v ? v : null;
}

function samaAman(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function kirim(
  kunci: string,
  badan: Record<string, unknown>,
  idem: string,
): Promise<HasilKirim> {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${kunci}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idem,
      },
      body: JSON.stringify(badan),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok) return { ok: true };
    const isi = await r.text().catch(() => "");
    return { ok: false, status: r.status, galat: `HTTP ${r.status} ${isi.slice(0, 200)}`.trim() };
  } catch (e) {
    return { ok: false, status: 0, galat: e instanceof Error ? e.message : "penyedia email tidak terjangkau" };
  }
}

async function jalankan(request: Request): Promise<Response> {
  const rahasia = env("CRON_SECRET");
  if (!rahasia) {
    return Response.json({ error: "Ringkasan mingguan belum dikonfigurasi." }, { status: 503 });
  }
  const bawa = request.headers.get("authorization") ?? "";
  if (!samaAman(bawa, `Bearer ${rahasia}`)) {
    return Response.json({ error: "Tidak berwenang." }, { status: 401 });
  }

  const supabaseUrl = alamatSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || null);
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = env("RESEND_API_KEY");
  const dari = env("EMAIL_FROM");
  const balasKe = env("EMAIL_REPLY_TO");
  // Tanpa alamat dasar, tautan di email jadi relatif dan tidak bisa dibuka.
  const adaSitus = /^https?:\/\//.test(siteUrl("/"));
  const kurang = [
    !supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL",
    !serviceKey && "SUPABASE_SERVICE_ROLE_KEY",
    !resendKey && "RESEND_API_KEY",
    !dari && "EMAIL_FROM",
    !adaSitus && "NEXT_PUBLIC_SITE_URL",
  ].filter(Boolean);
  if (!supabaseUrl || !serviceKey || !resendKey || !dari || !adaSitus) {
    return Response.json({ error: "Ringkasan mingguan belum dikonfigurasi.", kurang }, { status: 503 });
  }

  const minta = Number(new URL(request.url).searchParams.get("limit"));
  const batas = Number.isInteger(minta) && minta > 0 ? Math.min(minta, BATAS_MAKS) : BATAS_BAWAAN;

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await admin.rpc("ringkasan_mingguan_antrean", { p_limit: batas });
  if (error) {
    return Response.json({ error: "Antrean gagal dibaca.", detail: error.message }, { status: 500 });
  }
  const antrean = (data ?? []) as Baris[];

  const mulai = Date.now();
  let terkirim = 0;
  let gagal = 0;
  let ditunda = 0;
  let berhenti: string | null = null;

  for (const b of antrean) {
    // Yang tidak sempat dikirim tetap "ANTRE" dan diambil lagi sejam kemudian.
    if (berhenti || Date.now() - mulai > ANGGARAN_MS) {
      ditunda++;
      continue;
    }

    const halamanBerhenti = `${siteUrl(ROUTES.berhentiEmail)}?t=${b.token}`;
    const surat = susunEmailRingkasan(b.isi, { url: siteUrl, berhenti: halamanBerhenti });
    const badan = {
      from: dari,
      to: [b.email],
      ...(balasKe ? { reply_to: balasKe } : {}),
      subject: surat.subjek,
      html: surat.html,
      text: surat.teks,
      headers: {
        // Tombol "Berhenti berlangganan" bawaan Gmail dan Apple Mail (RFC 8058).
        "List-Unsubscribe": `<${siteUrl("/api/berhenti-email")}?t=${b.token}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    };
    const idem = `ringkasan-${b.user_id}-${b.pekan}`;

    let hasil = await kirim(resendKey, badan, idem);
    if (!hasil.ok && hasil.status === 429) {
      await jeda(1_500);
      hasil = await kirim(resendKey, badan, idem);
    }

    await admin.rpc("catat_ringkasan_terkirim", {
      p_user: b.user_id,
      p_pekan: b.pekan,
      p_berhasil: hasil.ok,
      p_galat: hasil.ok ? null : hasil.galat,
    });

    if (hasil.ok) terkirim++;
    else {
      gagal++;
      // Kunci atau pengirim ditolak: semua kiriman berikutnya pasti gagal
      // dengan alasan yang sama, jadi tidak ada gunanya menghabiskan percobaan.
      if (hasil.status === 401 || hasil.status === 403) {
        berhenti = "Penyedia email menolak kunci API atau alamat pengirim.";
      }
    }
    await jeda(JEDA_MS);
  }

  return Response.json(
    {
      pekan: antrean[0]?.pekan ?? null,
      diambil: antrean.length,
      terkirim,
      gagal,
      ditunda,
      // true: mungkin masih ada penerima lain; panggil lagi.
      sisa: antrean.length === batas,
      ...(berhenti ? { error: berhenti } : {}),
    },
    { status: berhenti ? 502 : 200 },
  );
}

export async function POST(request: Request) {
  return jalankan(request);
}

export async function GET(request: Request) {
  return jalankan(request);
}
