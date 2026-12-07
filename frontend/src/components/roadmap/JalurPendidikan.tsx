"use client";

/**
 * Tab "Jalur Pendidikan": dua keadaan dalam satu komponen.
 *
 *   belum memilih   kartu perbandingan Vokasi dan Akademik, masing-masing
 *                   dengan lama tempuh dan tiga keunggulan
 *   sudah memilih   ringkasan jalur + tabel langkah berstatus
 *
 * Status langkah datang dari dua sumber. Langkah pendidikan yang sudah tuntas
 * menurut profil tercentang sendiri — mahasiswa semester 7 melihat "Lulus
 * SMA/SMK" sudah hijau tanpa perlu menyentuhnya, dan kotaknya terkunci.
 * Langkah lain (uji kompetensi, STR, mulai bekerja) dicentang pengguna, dengan
 * satu aturan: langkah sebelumnya harus sudah selesai. Aturan itu dijaga
 * database; kotak yang mati di sini hanya petunjuknya.
 *
 * Desember 2026 (0062):
 *   - tiap langkah yang belum selesai membawa perkiraan tahunnya, dan jalur
 *     terpilih menulis perkiraan tahun tiba di tujuan;
 *   - langkah "berlangsung" tidak lagi bercentang seperti yang sudah selesai:
 *     kotaknya berisi titik;
 *   - di bawahnya ada daftar lisensi dan sertifikasi profesi. Sebelumnya
 *     daftar itu hanya ada di Beranda, padahal sebagian besar isinya tidak
 *     muncul sebagai langkah di jalur mana pun.
 */

import { useState } from "react";
import { ArrowUpRight, BadgeCheck, Check, GraduationCap, ScrollText } from "lucide-react";
import StatusPill from "@/components/roadmap/StatusPill";
import { LABEL_LISENSI, type Lisensi } from "@/lib/peluang";
import { rentangTahun, type Jalur } from "@/lib/roadmapJourney";

/** Berapa lisensi yang tampil sebelum tombol "Lihat semua". */
const LISENSI_RINGKAS = 4;

// ── kartu pilihan ───────────────────────────────────────────────────────────

function KartuPilihan({
  jalur,
  utama,
  sibuk,
  onPilih,
}: {
  jalur: Jalur;
  /** Kartu kedua digambar terbalik — biru pekat dengan teks putih. */
  utama: boolean;
  sibuk: boolean;
  onPilih: () => void;
}) {
  const Ikon = jalur.kind_code === "VOKASI" ? ScrollText : GraduationCap;
  return (
    <article
      className={`rounded-2xl p-5 ${
        utama ? "bg-blue-600 text-white" : "border border-slate-200 bg-white"
      }`}
    >
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${
          utama ? "bg-emerald-400 text-emerald-950" : "bg-blue-600 text-white"
        }`}
      >
        <Ikon className="size-3.5" aria-hidden />
        {jalur.kind_label}
      </span>

      <h3
        className={`mt-3.5 text-[17px] font-bold tracking-tight ${
          utama ? "text-white" : "text-slate-900"
        }`}
      >
        {jalur.title_id}
      </h3>
      <p
        className={`mt-1.5 text-[13.5px] leading-relaxed ${
          utama ? "text-blue-100" : "text-slate-500"
        }`}
      >
        {jalur.tagline_id}
      </p>

      <p className="mt-4 flex items-baseline gap-1.5">
        <span className={`text-[30px] font-bold leading-none ${utama ? "text-white" : "text-slate-900"}`}>
          {rentangTahun(jalur.years_min, jalur.years_max)}
        </span>
        <span className={`text-[13px] ${utama ? "text-blue-100" : "text-slate-500"}`}>Tahun</span>
      </p>

      <button
        type="button"
        onClick={onPilih}
        disabled={sibuk}
        className={`mt-4 w-full rounded-full px-4 py-3 text-[14px] font-semibold transition-colors disabled:opacity-60 ${
          utama
            ? "bg-white text-slate-900 hover:bg-blue-50"
            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
        }`}
      >
        {jalur.cta_label_id}
      </button>

      <ul className="mt-4 space-y-2.5">
        {jalur.keunggulan.map((k) => (
          <li key={k} className="flex items-start gap-2.5 text-[13.5px] leading-relaxed">
            <Check
              className={`mt-0.5 size-4 shrink-0 ${utama ? "text-white" : "text-slate-400"}`}
              aria-hidden
            />
            <span className={utama ? "text-white" : "text-slate-700"}>{k}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

// ── jalur yang sudah dipilih ────────────────────────────────────────────────

function JalurTerpilih({
  jalur,
  sibuk,
  onUbah,
  onCentang,
}: {
  jalur: Jalur;
  sibuk: boolean;
  onUbah: () => void;
  onCentang: (pathId: number, urutan: number, selesai: boolean) => void;
}) {
  const Ikon = jalur.kind_code === "VOKASI" ? ScrollText : GraduationCap;
  // Tahun langkah terakhir yang punya perkiraan: saat tiba di tujuan.
  const tiba = [...jalur.langkah].reverse().find((l) => l.perkiraan != null)?.perkiraan ?? null;
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <header className="flex items-center gap-3 px-4 py-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-violet-600 text-white">
          <Ikon className="size-[18px]" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-violet-700">{jalur.kind_label}</p>
          <h3 className="truncate text-[15.5px] font-bold text-slate-900">{jalur.title_id}</h3>
        </div>
      </header>

      <div className="flex items-end justify-between gap-3 bg-slate-100 px-4 py-3.5">
        <div>
          <p className="text-[12.5px] text-slate-500">Estimasi Waktu</p>
          <p className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-[26px] font-bold leading-none text-slate-900">
              {rentangTahun(jalur.years_min, jalur.years_max)}
            </span>
            <span className="text-[13px] text-slate-500">Tahun</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onUbah}
          disabled={sibuk}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          Ubah jalur lain
          <ArrowUpRight className="size-4" aria-hidden />
        </button>
      </div>

      {tiba != null && (
        <p className="bg-violet-50 px-4 py-2.5 text-[13px] leading-snug text-slate-700">
          Dengan posisi studimu sekarang, perkiraan tiba di tujuan sekitar{" "}
          <span className="font-semibold text-violet-700">{tiba}</span>.
        </p>
      )}

      <div className="flex items-center justify-between gap-3 bg-slate-200/70 px-4 py-2.5">
        <span className="text-[13.5px] font-semibold text-slate-700">{jalur.table_label_id}</span>
        <span className="text-[13.5px] font-semibold text-slate-700">Status</span>
      </div>

      <ol>
        {jalur.langkah.map((l) => (
          <li
            key={l.urutan}
            className="flex items-start gap-3 border-b border-slate-100 px-4 py-3.5 last:border-b-0"
          >
            {/* Kotak centang. Yang mengikuti profil dan yang pendahulunya
                belum selesai tampil mati; sisanya bisa ditekan. */}
            <button
              type="button"
              role="checkbox"
              aria-checked={l.status === "SELESAI"}
              aria-label={`Tandai "${l.judul}" selesai`}
              disabled={!l.bisa || sibuk}
              title={
                l.otomatis
                  ? "Mengikuti data pendidikan di profilmu"
                  : !l.bisa && !l.dicentang
                    ? "Selesaikan langkah sebelumnya dulu"
                    : undefined
              }
              onClick={() => onCentang(jalur.path_id, l.urutan, !l.dicentang)}
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded transition-colors ${
                l.status === "SELESAI"
                  ? l.otomatis
                    ? "bg-violet-200 text-white"
                    : "bg-violet-600 text-white hover:bg-violet-700"
                  : l.status === "BERLANGSUNG"
                    ? "border-2 border-violet-600 bg-white"
                    : l.bisa
                      ? "border-2 border-violet-400 bg-white hover:bg-violet-50"
                      : "border border-slate-200 bg-slate-100"
              } ${l.bisa && !sibuk ? "cursor-pointer" : "cursor-not-allowed"}`}
            >
              {/* Centang hanya untuk yang selesai; yang berlangsung berisi titik. */}
              {l.status === "SELESAI" && <Check className="size-3.5" aria-hidden />}
              {l.status === "BERLANGSUNG" && (
                <span className="size-2 rounded-full bg-violet-600" aria-hidden />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-snug text-slate-900">{l.judul}</p>
              {l.catatan && (
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">{l.catatan}</p>
              )}
              {l.perkiraan != null && l.status !== "SELESAI" && (
                <p className="mt-1 text-[12px] font-medium text-violet-700">
                  {l.status === "BERLANGSUNG" ? "Perkiraan selesai" : "Perkiraan"} ±{l.perkiraan}
                </p>
              )}
            </div>

            <StatusPill status={l.status} />
          </li>
        ))}
      </ol>

      {tiba != null && (
        <p className="border-t border-slate-100 px-4 py-3 text-[12px] leading-relaxed text-slate-500">
          Tahun di tiap langkah adalah perkiraan Navika dari target lulusmu dan lama studi tiap
          langkah, bukan jadwal resmi.
        </p>
      )}
    </article>
  );
}

// ── lisensi dan sertifikasi profesi ─────────────────────────────────────────

function LisensiProfesi({ lisensi, langkah }: { lisensi: Lisensi[]; langkah: string[] }) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? lisensi : lisensi.slice(0, LISENSI_RINGKAS);
  const sisa = lisensi.length - LISENSI_RINGKAS;

  return (
    <section aria-labelledby="judul-lisensi">
      <h2 id="judul-lisensi" className="text-[17px] font-bold tracking-tight text-slate-900">
        Lisensi dan sertifikasi {lisensi[0].career_name}
      </h2>
      <p className="mt-1 text-[13.5px] leading-relaxed text-slate-500">
        {lisensi.length} lisensi atau sertifikasi yang dikenal untuk profesi ini.
        {lisensi.some((l) => l.jenis === "WAJIB") &&
          " Yang bertanda Wajib harus dimiliki sebelum boleh bekerja."}
      </p>

      <ul id="daftar-lisensi" className="mt-3 space-y-2">
        {tampil.map((l) => (
          <li
            key={l.code}
            className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3"
          >
            <span
              className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                l.jenis === "WAJIB" ? "bg-rose-100 text-rose-600" : "bg-violet-100 text-violet-700"
              }`}
            >
              <BadgeCheck className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-snug text-slate-900">{l.nama}</p>
              <p className="mt-0.5 text-[12px] leading-snug">
                <span
                  className={`font-semibold ${
                    l.jenis === "WAJIB" ? "text-rose-600" : "text-violet-700"
                  }`}
                >
                  {LABEL_LISENSI[l.jenis] ?? "Sertifikasi"}
                </span>
                {l.penerbit && <span className="text-slate-500"> · {l.penerbit}</span>}
              </p>
              {l.deskripsi && (
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{l.deskripsi}</p>
              )}
              {langkah.includes(l.nama) && (
                <p className="mt-1 text-[12px] font-medium text-emerald-700">
                  Ada di langkah jalurmu di atas
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {sisa > 0 && (
        <button
          type="button"
          onClick={() => setSemua((v) => !v)}
          aria-expanded={semua}
          aria-controls="daftar-lisensi"
          className="mt-2.5 text-[13.5px] font-semibold text-violet-700 hover:underline"
        >
          {semua ? "Tampilkan lebih sedikit" : `Lihat ${sisa} lainnya`}
        </button>
      )}
    </section>
  );
}

// ── penampung ───────────────────────────────────────────────────────────────

export default function JalurPendidikan({
  jalur,
  lisensi = [],
  sibuk,
  onPilih,
  onUbah,
  onCentang,
}: {
  jalur: Jalur[];
  /** Lisensi dan sertifikasi profesi pilihan; kosong kalau belum ada datanya. */
  lisensi?: Lisensi[];
  sibuk: boolean;
  onPilih: (pathId: number) => void;
  onUbah: () => void;
  onCentang: (pathId: number, urutan: number, selesai: boolean) => void;
}) {
  const terpilih = jalur.find((j) => j.dipilih);
  const blokLisensi = lisensi.length > 0 && (
    <div className="mt-8">
      <LisensiProfesi lisensi={lisensi} langkah={(terpilih?.langkah ?? []).map((l) => l.judul)} />
    </div>
  );

  if (!jalur.length) {
    return (
      <>
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-6 text-center text-[13.5px] text-slate-500">
          Jalur pendidikan untuk profesi ini belum tersedia.
        </p>
        {blokLisensi}
      </>
    );
  }

  return (
    <section>
      <h2 className="text-[19px] font-bold tracking-tight text-slate-900">Jalur Pendidikan</h2>
      <p className="mt-1 text-[13.5px] leading-relaxed text-slate-500">
        {terpilih
          ? "Langkah yang perlu Kamu tempuh di jalur ini."
          : "Pilih jalur pendidikan yang sesuai dengan tujuan dan rencana Kamu."}
      </p>

      <div className="mt-4 space-y-5">
        {terpilih ? (
          <JalurTerpilih jalur={terpilih} sibuk={sibuk} onUbah={onUbah} onCentang={onCentang} />
        ) : (
          jalur.map((j, i) => (
            <KartuPilihan
              key={j.path_id}
              jalur={j}
              utama={jalur.length > 1 && i === jalur.length - 1}
              sibuk={sibuk}
              onPilih={() => onPilih(j.path_id)}
            />
          ))
        )}
      </div>

      {blokLisensi}
    </section>
  );
}
