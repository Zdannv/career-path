/**
 * Perkakas bersama dua route quest (app/api/quest/*). HANYA untuk server.
 *
 * Kedua route bekerja dengan dua klien Supabase:
 *
 *   klienPengguna(token)   memakai token milik pengguna, jadi database yang
 *                          memutuskan apa yang boleh dimintanya (profesi
 *                          pilihannya sendiri, quest-nya sendiri)
 *   klienAdmin()           service_role, hanya untuk menulis hasil model;
 *                          apa yang ditulis dan untuk siapa selalu diambil
 *                          dari jawaban klienPengguna, bukan dari kiriman
 *                          peramban
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { alamatSupabase } from "@/lib/supabaseUrl";

export function env(nama: string): string | null {
  const v = process.env[nama]?.trim();
  return v ? v : null;
}

/**
 * NEXT_PUBLIC_* dibaca dengan nama tertulis, bukan lewat env(nama): hanya
 * bentuk ini yang ditanam Next saat build. Di Cloudflare variabel ini hanya
 * ada saat build, jadi process.env[nama] di server bernilai kosong dan route
 * quest menjawab 503 (Bekal dan Mentor hilang dari layar).
 */
function rapi(v: string | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}
const urlPublik = () => rapi(process.env.NEXT_PUBLIC_SUPABASE_URL);
const anonPublik = () => rapi(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** Token dari header "Authorization: Bearer ...". */
export function bearer(request: Request): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

const TANPA_SESI = { persistSession: false, autoRefreshToken: false } as const;

export function klienPengguna(token: string): SupabaseClient | null {
  const url = alamatSupabase(urlPublik());
  const anon = anonPublik();
  if (!url || !anon) return null;
  return createClient(url, anon, {
    auth: TANPA_SESI,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export function klienAdmin(): SupabaseClient | null {
  const url = alamatSupabase(urlPublik());
  const kunci = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !kunci) return null;
  return createClient(url, kunci, { auth: TANPA_SESI });
}

/** GROQ_MODEL boleh berisi beberapa model dipisah koma; kosong = bawaan modul. */
export function modelPilihan(): string[] | undefined {
  const daftar = (env("GROQ_MODEL") ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return daftar.length > 0 ? daftar : undefined;
}

export function tolak(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** PostgREST menjawab 401/403 kalau token kedaluwarsa atau tidak sah. */
export function tokenDitolak(status: number): boolean {
  return status === 401 || status === 403;
}
