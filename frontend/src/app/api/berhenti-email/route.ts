/**
 * Berhenti langganan satu ketukan (RFC 8058).
 *
 * Gmail dan Apple Mail menampilkan tombol "Berhenti berlangganan" di samping
 * nama pengirim kalau email membawa header List-Unsubscribe. Saat ditekan,
 * penyedia email itu sendiri yang mengirim POST ke alamat ini -- tanpa
 * peramban, tanpa sesi -- jadi rutenya harus bekerja hanya dari token.
 *
 * Hanya POST. Tautan di badan email menuju halaman /berhenti-email yang
 * meminta satu ketukan konfirmasi; kalau GET saja sudah menghentikan
 * langganan, pemindai tautan milik penyedia email akan melakukannya tanpa
 * sepengetahuan penerima.
 *
 * Jawabannya sama untuk token yang dikenali maupun tidak, supaya rute ini
 * tidak bisa dipakai menebak token.
 */

import { createClient } from "@supabase/supabase-js";
import { tokenSah } from "@/lib/emailMingguan";
import { alamatSupabase } from "@/lib/supabaseUrl";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  if (!tokenSah(token)) return Response.json({ ok: false }, { status: 400 });

  const url = alamatSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anon) return Response.json({ ok: false }, { status: 503 });

  // berhenti_email_mingguan() terbuka untuk anon: tokennya sendiri buktinya.
  const klien = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await klien.rpc("berhenti_email_mingguan", { p_token: token });
  if (error) return Response.json({ ok: false }, { status: 500 });

  return Response.json({ ok: true });
}
