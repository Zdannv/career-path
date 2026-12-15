"use client";

/**
 * Layar Peluang dan Tenggat (migrasi 0053).
 *
 * Tiga hal dalam satu layar, urut dari yang paling milik pengguna:
 *
 *   Tenggatku     peluang yang ia simpan dan tenggat yang ia catat sendiri
 *   Peluang       daftar kurasi tim: seleksi masuk, beasiswa, magang
 *   Lisensi       lisensi dan sertifikasi profesi yang sedang dituju
 *
 * Tanggal di luar kendali Navika adalah alasan orang kembali yang tidak bisa
 * dibuat-buat. Justru karena itu layar ini tidak boleh berlagak tahu: jadwal
 * yang belum diumumkan penyelenggaranya ditandai "Perkiraan", hanya menyebut
 * bulan, tidak dihitung mundur, dan selalu membawa tautan ke situs resminya.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  Circle,
  CircleCheck,
  GraduationCap,
  Loader2,
  Plus,
  Trash2,
} from "@/components/ikon";
import { AppTopNav } from "@/components/explore/AppNav";
import Sheet from "@/components/profesi/Sheet";
import {
  ambilLisensi,
  ambilPeluang,
  hapusTenggat,
  KELAS_DESAKAN,
  LABEL_JENIS,
  LABEL_LISENSI,
  lepasPeluang,
  MAKS_JUDUL_TENGGAT,
  MIN_JUDUL_TENGGAT,
  simpanPeluang,
  tambahTenggat,
  tandaiTenggat,
  waktuPeluang,
  type Lisensi,
  type Peluang,
} from "@/lib/peluang";
import { pesanGalat } from "@/lib/quest";
import { ROUTES, profesiPath } from "@/lib/routes";
import { hariIniIso, tanggalPanjang } from "@/lib/tanggal";

const TAB = [
  { kode: "untukmu", label: "Untukmu" },
  { kode: "semua", label: "Semua" },
] as const;

type Tab = (typeof TAB)[number]["kode"];

/** Galat tabel (bukan RPC) tidak membawa kalimat untuk pengguna; beri yang umum. */
function pesanTulis(e: unknown): string {
  const kode = (e as { code?: string })?.code;
  if (kode === "23514") return "Judul tenggat 3 sampai 120 karakter, dan tanggalnya wajib diisi.";
  const m = (e as { message?: string })?.message ?? "";
  // Pemicu batas jumlah (0053) menulis "user_deadlines: <kalimat>".
  return m.startsWith("user_deadlines: ") ? pesanGalat(e) : "Gagal menyimpan. Periksa koneksimu lalu coba lagi.";
}

// ── potongan tampilan ───────────────────────────────────────────────────────

function BarisTenggat({
  p,
  sibuk,
  onTandai,
  onHapus,
}: {
  p: Peluang;
  sibuk: boolean;
  onTandai: () => void;
  onHapus: () => void;
}) {
  const w = waktuPeluang(p);
  return (
    <li className="flex items-start gap-3 rounded-2xl bg-[#FAFAFA] p-3.5">
      <button
        type="button"
        onClick={onTandai}
        disabled={sibuk}
        aria-pressed={p.selesai}
        aria-label={p.selesai ? `Batalkan selesai: ${p.judul}` : `Tandai selesai: ${p.judul}`}
        className="mt-0.5 shrink-0 rounded-full transition-opacity hover:opacity-70 disabled:opacity-50"
      >
        {p.selesai ? (
          <CircleCheck className="size-6 text-emerald-500" aria-hidden />
        ) : (
          <Circle className="size-6 text-slate-300" aria-hidden />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-medium text-violet-600">{LABEL_JENIS[p.kind] ?? "Peluang"}</p>
        <h3
          className={`mt-0.5 text-[14.5px] font-semibold leading-snug ${
            p.selesai ? "text-slate-400 line-through" : "text-slate-900"
          }`}
        >
          {p.judul}
        </h3>
        <p className={`mt-0.5 text-[12.5px] ${p.selesai ? "text-slate-400" : KELAS_DESAKAN[w.desakan]}`}>
          {p.selesai ? "Selesai" : w.teks}
        </p>
      </div>

      <button
        type="button"
        onClick={onHapus}
        disabled={sibuk}
        aria-label={p.sumber === "PRIBADI" ? `Hapus tenggat: ${p.judul}` : `Lepas simpanan: ${p.judul}`}
        className="shrink-0 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 disabled:opacity-50"
      >
        {p.sumber === "PRIBADI" ? (
          <Trash2 className="size-4" aria-hidden />
        ) : (
          <BookmarkCheck className="size-4" aria-hidden />
        )}
      </button>
    </li>
  );
}

function KartuPeluang({ p, sibuk, onSimpan }: { p: Peluang; sibuk: boolean; onSimpan: () => void }) {
  const w = waktuPeluang(p);
  const perkiraan = p.status_tanggal === "PERKIRAAN" && p.fase !== "TANPA_JADWAL";
  return (
    <li>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-[12.5px] font-medium text-violet-600">
            {LABEL_JENIS[p.kind] ?? "Peluang"}
            {p.penyelenggara && <span className="font-normal text-slate-500"> · {p.penyelenggara}</span>}
          </p>
          {perkiraan && (
            <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-700 ring-1 ring-amber-200">
              Perkiraan
            </span>
          )}
        </div>
        <h3 className="mt-1 text-[16px] font-semibold leading-snug text-slate-900">{p.judul}</h3>
        {p.ringkasan && (
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{p.ringkasan}</p>
        )}

        <p className={`mt-3 flex items-start gap-1.5 text-[13px] font-medium ${KELAS_DESAKAN[w.desakan]}`}>
          <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {w.teks}
        </p>
        {p.catatan_tanggal && (
          <p className="mt-1 pl-[22px] text-[12.5px] leading-relaxed text-slate-500">{p.catatan_tanggal}</p>
        )}
        {p.sasaran && (
          <p className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-slate-500">
            <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden />
            {p.sasaran}
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimpan}
            disabled={sibuk}
            aria-pressed={p.disimpan}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors disabled:opacity-60 ${
              p.disimpan
                ? "bg-violet-100 text-violet-700 hover:bg-violet-200"
                : "bg-violet-600 text-white hover:bg-violet-700"
            }`}
          >
            {p.disimpan ? (
              <BookmarkCheck className="size-3.5" aria-hidden />
            ) : (
              <Bookmark className="size-3.5" aria-hidden />
            )}
            {p.disimpan ? "Tersimpan" : "Simpan ke tenggatku"}
          </button>
          {p.url && (
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
            >
              Situs resmi
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
      </article>
    </li>
  );
}

// ── layar ───────────────────────────────────────────────────────────────────

export default function PeluangView() {
  const router = useRouter();
  const [semua, setSemua] = useState<Peluang[]>([]);
  const [lisensi, setLisensi] = useState<Lisensi[]>([]);
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);
  /** Kunci baris yang sedang ditulis, supaya tombolnya tidak ditekan dua kali. */
  const [sibuk, setSibuk] = useState<string | null>(null);

  // lembar "Tambah tenggat"
  const [tambah, setTambah] = useState(false);
  const [judul, setJudul] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [galatTambah, setGalatTambah] = useState<string | null>(null);

  // lembar konfirmasi hapus tenggat pribadi
  const [hapus, setHapus] = useState<Peluang | null>(null);

  useEffect(() => {
    let batal = false;
    void ambilLisensi().then((l) => {
      if (!batal) setLisensi(l);
    });
    ambilPeluang()
      .then((d) => {
        if (!batal) setSemua(d);
      })
      .catch(() => {
        if (!batal) setGalat("Gagal memuat peluang. Coba muat ulang halaman.");
      })
      .finally(() => {
        if (!batal) setMuat(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  /** Jalankan satu perubahan lalu baca ulang daftarnya dari database. */
  const ubah = useCallback(async (kunci: string, kerja: () => Promise<void>) => {
    setSibuk(kunci);
    setGalat(null);
    try {
      await kerja();
      setSemua(await ambilPeluang());
    } catch (e) {
      setGalat(pesanTulis(e));
    } finally {
      setSibuk(null);
    }
  }, []);

  async function kirimTambah(e: React.FormEvent) {
    e.preventDefault();
    if (judul.trim().length < MIN_JUDUL_TENGGAT || !tanggal) return;
    setMenyimpan(true);
    setGalatTambah(null);
    try {
      await tambahTenggat(judul, tanggal);
      setSemua(await ambilPeluang());
      setTambah(false);
      setJudul("");
      setTanggal("");
    } catch (err) {
      setGalatTambah(pesanTulis(err));
    } finally {
      setMenyimpan(false);
    }
  }

  function kembali() {
    if (window.history.length > 1) router.back();
    else router.push(ROUTES.beranda);
  }

  const kunci = (p: Peluang) => p.code ?? `t${p.tenggat_id}`;
  const milikku = semua.filter((p) => p.disimpan);
  const kurasi = semua.filter((p) => p.sumber === "KURASI");
  const relevan = kurasi.filter((p) => p.relevan);
  // Tab bawaan mengikuti isi: "Untukmu" yang kosong bukan sambutan yang baik.
  const tabAktif: Tab = tab ?? (relevan.length > 0 ? "untukmu" : "semua");
  const tampil = tabAktif === "untukmu" ? relevan : kurasi;
  const dicek = kurasi.map((p) => p.dicek).filter(Boolean).sort().pop() ?? null;
  const adaPerkiraan = kurasi.some((p) => p.status_tanggal === "PERKIRAAN");
  const bisaTambah = judul.trim().length >= MIN_JUDUL_TENGGAT && !!tanggal;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3 sm:px-6 lg:max-w-5xl lg:px-8">
          <button
            type="button"
            onClick={kembali}
            aria-label="Kembali"
            className="-ml-1 rounded-full p-1.5 text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <p className="text-[14.5px] font-semibold text-slate-900">Peluang &amp; Tenggat</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-5 sm:px-6 lg:max-w-5xl lg:px-8">
        {galat && (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {galat}
          </p>
        )}

        {muat ? (
          <div className="space-y-4" aria-busy>
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
            {/* ── kiri: milik pengguna ───────────────────────────────────── */}
            <div>
              <section>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[17px] font-bold tracking-tight text-slate-900">Tenggatku</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setGalatTambah(null);
                      setTambah(true);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    <Plus className="size-3.5" aria-hidden />
                    Tambah tenggat
                  </button>
                </div>
                <p className="mt-0.5 text-[13px] text-slate-500">
                  Peluang yang Kamu simpan dan tenggat yang Kamu catat sendiri
                </p>

                {milikku.length === 0 ? (
                  <p className="mt-3 rounded-2xl bg-[#FAFAFA] px-4 py-5 text-[13.5px] leading-relaxed text-slate-500">
                    Belum ada. Simpan peluang dari daftar, atau catat tenggatmu sendiri, misalnya
                    batas kirim lamaran magang atau pendaftaran lomba.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {milikku.map((p) => (
                      <BarisTenggat
                        key={kunci(p)}
                        p={p}
                        sibuk={sibuk === kunci(p)}
                        onTandai={() =>
                          p.tenggat_id != null &&
                          void ubah(kunci(p), () => tandaiTenggat(p.tenggat_id as number, !p.selesai))
                        }
                        onHapus={() =>
                          p.sumber === "PRIBADI"
                            ? setHapus(p)
                            : p.code && void ubah(kunci(p), () => lepasPeluang(p.code as string))
                        }
                      />
                    ))}
                  </ul>
                )}
              </section>

              {lisensi.length > 0 && (
                <section className="mt-8">
                  <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                    Lisensi &amp; sertifikasi {lisensi[0].career_name}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-slate-500">
                    Tidak bertanggal, tetapi inilah yang ditanyakan saat Kamu melamar
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {lisensi.map((l) => (
                      <li key={l.code} className="rounded-2xl bg-[#FAFAFA] p-3.5">
                        <p
                          className={`text-[12.5px] font-medium ${
                            l.jenis === "WAJIB" ? "text-rose-600" : "text-violet-600"
                          }`}
                        >
                          {LABEL_LISENSI[l.jenis] ?? "Sertifikasi"}
                          {l.penerbit && <span className="font-normal text-slate-500"> · {l.penerbit}</span>}
                        </p>
                        <h3 className="mt-0.5 text-[14.5px] font-semibold leading-snug text-slate-900">
                          {l.nama}
                        </h3>
                        {l.deskripsi && (
                          <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{l.deskripsi}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={profesiPath(lisensi[0].career_id)}
                    className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-violet-600 transition-colors hover:text-violet-700"
                  >
                    Lihat detail profesi
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                </section>
              )}
            </div>

            {/* ── kanan: daftar kurasi ───────────────────────────────────── */}
            <section className="mt-8 lg:mt-0">
              <h2 className="text-[17px] font-bold tracking-tight text-slate-900">Peluang</h2>
              <p className="mt-0.5 text-[13px] text-slate-500">
                Seleksi masuk, beasiswa, dan magang yang dikurasi tim Navika
              </p>

              <div
                role="tablist"
                aria-label="Saring peluang"
                className="mt-3 inline-flex rounded-full bg-slate-100 p-1"
              >
                {TAB.map((t) => {
                  const on = t.kode === tabAktif;
                  return (
                    <button
                      key={t.kode}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setTab(t.kode)}
                      className={`rounded-full px-4 py-1.5 text-[13.5px] transition-colors ${
                        on ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {tampil.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-[#FAFAFA] px-4 py-5 text-[13.5px] leading-relaxed text-slate-500">
                  {tabAktif === "untukmu"
                    ? "Belum ada peluang yang cocok dengan jenjang dan posisi studimu sekarang. Lihat tab Semua untuk daftar lengkapnya."
                    : "Belum ada peluang yang sedang berjalan. Daftarnya diperbarui tim Navika."}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {tampil.map((p) => (
                    <KartuPeluang
                      key={kunci(p)}
                      p={p}
                      sibuk={sibuk === kunci(p)}
                      onSimpan={() =>
                        p.code &&
                        void ubah(kunci(p), () =>
                          p.disimpan ? lepasPeluang(p.code as string) : simpanPeluang(p.code as string),
                        )
                      }
                    />
                  ))}
                </ul>
              )}

              {kurasi.length > 0 && (
                <p className="mt-4 px-1 text-[12.5px] leading-relaxed text-slate-400">
                  {adaPerkiraan &&
                    "Jadwal bertanda Perkiraan belum diumumkan penyelenggaranya, jadi bulannya bisa bergeser. "}
                  Selalu periksa situs resmi sebelum mendaftar.
                  {dicek && ` Terakhir dicek ${tanggalPanjang(dicek)}.`}
                </p>
              )}
            </section>
          </div>
        )}
      </main>

      <Sheet
        buka={tambah}
        onTutup={() => setTambah(false)}
        judul="Tambah tenggat"
        garis={false}
      >
        <form onSubmit={kirimTambah} className="px-4 pb-5 pt-1 sm:px-6">
          <label htmlFor="judul-tenggat" className="text-[13.5px] font-semibold text-slate-900">
            Apa yang harus selesai?
          </label>
          <input
            id="judul-tenggat"
            type="text"
            value={judul}
            maxLength={MAKS_JUDUL_TENGGAT}
            onChange={(e) => setJudul(e.target.value)}
            placeholder="Contoh: kirim lamaran magang"
            className="mt-2 w-full rounded-full border border-slate-200 px-4 py-3 text-[14.5px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-400"
          />

          <label htmlFor="tanggal-tenggat" className="mt-4 block text-[13.5px] font-semibold text-slate-900">
            Paling lambat tanggal
          </label>
          <input
            id="tanggal-tenggat"
            type="date"
            value={tanggal}
            min={hariIniIso()}
            onChange={(e) => setTanggal(e.target.value)}
            className="mt-2 w-full rounded-full border border-slate-200 px-4 py-3 text-[14.5px] text-slate-900 outline-none focus:border-violet-400"
          />

          {galatTambah && (
            <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
              {galatTambah}
            </p>
          )}

          <button
            type="submit"
            disabled={!bisaTambah || menyimpan}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#7033FF] py-3 text-[15px] font-medium text-white transition-colors hover:bg-violet-700 disabled:bg-violet-300"
          >
            {menyimpan && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Simpan tenggat
          </button>
        </form>
      </Sheet>

      <Sheet
        buka={hapus !== null}
        onTutup={() => setHapus(null)}
        judul="Hapus tenggat ini?"
        garis={false}
        footer={
          <div
            className="space-y-2.5 px-4 pb-5 pt-2 sm:px-6"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
          >
            <button
              type="button"
              onClick={() => {
                const p = hapus;
                setHapus(null);
                if (p?.tenggat_id != null) {
                  void ubah(kunci(p), () => hapusTenggat(p.tenggat_id as number));
                }
              }}
              className="w-full rounded-full bg-rose-600 py-3 text-[15px] font-medium text-white transition-colors hover:bg-rose-700"
            >
              Ya, hapus
            </button>
            <button
              type="button"
              onClick={() => setHapus(null)}
              className="w-full rounded-full border border-slate-200 bg-white py-3 text-[15px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
            >
              Batalkan
            </button>
          </div>
        }
      >
        <p className="px-4 pb-4 pt-1 text-[14.5px] leading-relaxed text-slate-600 sm:px-6">
          <strong className="font-semibold text-slate-900">{hapus?.judul}</strong> akan dihapus dari
          tenggatmu dan tidak bisa dikembalikan.
        </p>
      </Sheet>
    </div>
  );
}
