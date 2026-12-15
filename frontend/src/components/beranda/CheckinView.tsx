"use client";

/**
 * Alur Check-in semester (migrasi 0055).
 *
 * Dua kali setahun, saat semester berganti, pengguna diminta dua hal:
 *
 *   1. Posisi studi   kelas atau semester sekarang. Ini yang membuka quest
 *                     bersyarat (magang, lamaran kerja) dan menggeser
 *                     perkiraan waktu di roadmap.
 *   2. Masih yakin?   apakah profesi yang dituju masih tujuannya.
 *
 * Posisi studi disimpan lewat aturan yang sama dengan tab Pendidikan di
 * Profil (simpan_pendidikan), termasuk "lulus tidak bisa dibatalkan". Layar
 * hasil hanya menyebut quest baru kalau memang ada yang terbuka: jumlahnya
 * dihitung database dengan membandingkan sebelum dan sesudah.
 *
 * Check-in tidak mengubah skor kecocokan. Yang ragu atau ingin ganti diarahkan
 * ke daftar rekomendasi dan Career DNA; profesi tujuannya sendiri baru berganti
 * kalau pengguna memilih yang lain.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Loader2,
  Shuffle,
  ThumbsUp,
  type IkonKomponen,
} from "@/components/ikon";
import { AppTopNav } from "@/components/explore/AppNav";
import { Kotak } from "@/components/profil/ProfilView";
import {
  ambilCheckin,
  LABEL_KEYAKINAN,
  MAKS_CATATAN_CHECKIN,
  posisiStudi,
  simpanCheckin,
  type CheckinState,
  type HasilCheckin,
  type Keyakinan,
} from "@/lib/checkin";
import { pesanGalat } from "@/lib/quest";
import { ROUTES, daftarBarisPath, questGrupPath } from "@/lib/routes";
import { tanggalDariWaktu } from "@/lib/tanggal";

type Langkah = "posisi" | "yakin" | "hasil";

const PILIHAN: { kode: Keyakinan; ikon: IkonKomponen; judul: string; isi: string }[] = [
  {
    kode: "YAKIN",
    ikon: ThumbsUp,
    judul: "Masih yakin",
    isi: "Tujuanku belum berubah. Lanjutkan roadmap yang sekarang.",
  },
  {
    kode: "RAGU",
    ikon: CircleHelp,
    judul: "Mulai ragu",
    isi: "Aku ingin membandingkannya lagi dengan profesi lain.",
  },
  {
    kode: "GANTI",
    ikon: Shuffle,
    judul: "Ingin ganti profesi",
    isi: "Minatku sudah bergeser ke arah lain.",
  },
];

const tombolUtama =
  "flex w-full items-center justify-center gap-2 rounded-full bg-[#7033FF] py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-violet-700 disabled:bg-violet-300";
const tombolKedua =
  "flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white py-3.5 text-[15px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50";

export default function CheckinView() {
  const router = useRouter();
  const [data, setData] = useState<CheckinState | null>(null);
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [langkah, setLangkah] = useState<Langkah>("posisi");
  const [menyimpan, setMenyimpan] = useState(false);
  const [hasil, setHasil] = useState<HasilCheckin | null>(null);

  // langkah 1
  const [status, setStatus] = useState<"sedang_studi" | "sudah_lulus">("sedang_studi");
  const [kelas, setKelas] = useState<number | null>(null);
  const [semester, setSemester] = useState<number | null>(null);
  const [akhir, setAkhir] = useState(false);

  // langkah 2
  const [keyakinan, setKeyakinan] = useState<Keyakinan | null>(null);
  const [catatan, setCatatan] = useState("");

  useEffect(() => {
    let batal = false;
    ambilCheckin()
      .then((d) => {
        if (batal || !d) return;
        setData(d);
        setStatus(d.graduation_status ?? "sedang_studi");
        setKelas(d.grade_level);
        setSemester(d.semester);
        setAkhir(d.is_final_semester);
      })
      .catch(() => {
        if (!batal) setGalat("Gagal memuat check-in. Coba muat ulang halaman.");
      })
      .finally(() => {
        if (!batal) setMuat(false);
      });
    return () => {
      batal = true;
    };
  }, []);

  function kembali() {
    if (langkah === "yakin") {
      setGalat(null);
      setLangkah("posisi");
      return;
    }
    if (window.history.length > 1) router.back();
    else router.push(ROUTES.beranda);
  }

  const adaProfesi = data?.career_id != null;
  const sudahLulus = data?.graduation_status === "sudah_lulus";
  const jadiLulus = !sudahLulus && status === "sudah_lulus";
  const posisiLengkap =
    !!data && (status === "sudah_lulus" || (data.pakai_kelas ? kelas != null : semester != null));
  const jumlahLangkah = adaProfesi ? 2 : 1;

  async function simpan() {
    if (!data || !posisiLengkap || (adaProfesi && !keyakinan)) return;
    setMenyimpan(true);
    setGalat(null);
    try {
      const studi = status === "sedang_studi";
      const h = await simpanCheckin({
        keyakinan: adaProfesi ? keyakinan : null,
        catatan,
        status,
        kelas: studi && data.pakai_kelas ? kelas : null,
        semester: studi && !data.pakai_kelas ? semester : null,
        semesterAkhir: studi && !data.pakai_kelas ? akhir : false,
      });
      setHasil(h);
      setLangkah("hasil");
      window.scrollTo({ top: 0 });
      // Riwayat di bawah layar ikut diperbarui; gagal pun hasilnya sudah tersimpan.
      void ambilCheckin()
        .then((d) => d && setData(d))
        .catch(() => undefined);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppTopNav />

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={kembali}
            aria-label="Kembali"
            className="-ml-1 rounded-full p-1.5 text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <p className="flex-1 text-[14.5px] font-semibold text-slate-900">Check-in</p>
          {data && langkah !== "hasil" && (
            <p className="text-[12.5px] text-slate-500">
              Langkah {langkah === "posisi" ? 1 : 2} dari {jumlahLangkah}
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-5 sm:px-6">
        {muat ? (
          <div className="flex min-h-[40vh] items-center justify-center" aria-busy>
            <Loader2 className="size-7 animate-spin text-violet-600" aria-hidden />
          </div>
        ) : !data ? (
          <p className="mt-6 rounded-2xl border border-slate-200 px-5 py-8 text-center text-[13.5px] text-slate-500">
            {galat ?? "Check-in belum bisa dibuka. Coba muat ulang halaman."}
          </p>
        ) : langkah === "hasil" && hasil ? (
          // ── hasil ──────────────────────────────────────────────────────────
          <section>
            <div className="rounded-2xl bg-emerald-50 px-5 py-6 text-center">
              <CircleCheck className="mx-auto size-9 text-emerald-500" aria-hidden />
              <h1 className="mt-3 text-[20px] font-bold tracking-tight text-emerald-900">
                Check-in {data.periode_label} tersimpan
              </h1>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-emerald-800">
                {posisiStudi({ status, kelas, semester }) || "Posisi studimu"} sudah tercatat
                {status === "sedang_studi" && hasil.sisa_bulan != null && hasil.sisa_bulan > 0
                  ? `, kira-kira ${hasil.sisa_bulan} bulan lagi sampai lulus.`
                  : "."}
              </p>
            </div>

            {adaProfesi && (
              <div className="mt-6">
                <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                  {hasil.quest_baru.length > 0
                    ? `${hasil.quest_baru.length} quest baru terbuka`
                    : "Belum ada quest baru yang terbuka"}
                </h2>
                {hasil.quest_baru.length === 0 ? (
                  <p className="mt-1 text-[13.5px] leading-relaxed text-slate-500">
                    Posisi studimu belum memenuhi syarat quest berikutnya. Quest yang sedang
                    terbuka tetap bisa Kamu kerjakan.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {hasil.quest_baru.map((q) => (
                      <li key={q.key}>
                        <Link
                          href={questGrupPath(q.slug, q.kode)}
                          className="flex items-center gap-3 rounded-2xl bg-[#FAFAFA] p-3.5 transition-colors hover:bg-slate-100"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-[12.5px] font-medium text-violet-600">{q.jenis}</span>
                            <span className="mt-0.5 block text-[14.5px] font-semibold leading-snug text-slate-900">
                              {q.label}
                            </span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {adaProfesi && keyakinan && keyakinan !== "YAKIN" && (
              <div className="mt-6 rounded-2xl bg-[#EFEBFB] p-4">
                <h2 className="text-[16px] font-bold tracking-tight text-slate-900">
                  {keyakinan === "RAGU" ? "Wajar untuk ragu" : "Saatnya melihat pilihan lain"}
                </h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">
                  {keyakinan === "RAGU"
                    ? `Bandingkan ${data.career_name} dengan profesi lain yang cocok dengan Career DNA-mu sebelum memutuskan.`
                    : "Lihat profesi lain yang cocok dengan Career DNA-mu. Kalau minatmu sudah banyak berubah, isi ulang Career DNA dulu supaya rekomendasinya ikut berubah."}{" "}
                  Profesi tujuanmu baru berganti kalau Kamu memilih yang lain.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={daftarBarisPath("match")}
                    className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-violet-700"
                  >
                    Lihat profesi yang cocok
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                  <Link
                    href={ROUTES.careerDna}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-medium text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    Isi ulang Career DNA
                  </Link>
                </div>
              </div>
            )}

            <Link href={ROUTES.beranda} className={`mt-7 ${tombolUtama}`}>
              Kembali ke Home
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </section>
        ) : langkah === "posisi" ? (
          // ── langkah 1: posisi studi ────────────────────────────────────────
          <section>
            <p className="text-[12px] font-bold text-violet-600">Check-in {data.periode_label}</p>
            <h1 className="mt-1 text-[24px] font-bold leading-tight tracking-tight text-slate-900">
              Di mana posisi studimu sekarang?
            </h1>
            <p className="mt-1.5 text-[14px] leading-relaxed text-slate-500">
              Quest dan perkiraan waktu di roadmap mengikuti posisi ini.
              {posisiStudi({
                status: data.graduation_status,
                kelas: data.grade_level,
                semester: data.semester,
              }) &&
                ` Yang tercatat sekarang: ${posisiStudi({
                  status: data.graduation_status,
                  kelas: data.grade_level,
                  semester: data.semester,
                })}.`}
            </p>

            {data.sudah && (
              <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-[13px] leading-relaxed text-slate-600 ring-1 ring-slate-200">
                Kamu sudah check-in periode ini
                {data.terakhir ? ` pada ${tanggalDariWaktu(data.terakhir)}` : ""}. Mengisinya lagi
                akan memperbarui jawabanmu, bukan menambah riwayat baru.
              </p>
            )}

            <div className="mt-5 space-y-4">
              <Kotak label="Jenjang Pendidikan" kunci>
                <p className="text-[14.5px] text-slate-500">
                  {[data.level_label, data.study_label].filter(Boolean).join(" · ") || "Belum diisi"}
                </p>
              </Kotak>

              <Kotak label="Status Saat Ini" kunci={sudahLulus}>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as typeof status)}
                  disabled={sudahLulus}
                  aria-label="Status saat ini"
                  className={`w-full bg-transparent text-[14.5px] outline-none ${
                    sudahLulus ? "appearance-none text-slate-500" : "text-slate-900"
                  }`}
                >
                  <option value="sedang_studi">Sedang menempuh studi</option>
                  <option value="sudah_lulus">Sudah lulus</option>
                </select>
              </Kotak>

              {status === "sedang_studi" &&
                (data.pakai_kelas ? (
                  <Kotak label="Kelas Saat ini">
                    <select
                      value={kelas ?? ""}
                      onChange={(e) => setKelas(e.target.value ? Number(e.target.value) : null)}
                      aria-label="Kelas saat ini"
                      className="w-full bg-transparent text-[14.5px] text-slate-900 outline-none"
                    >
                      <option value="">Pilih kelas</option>
                      {(data.level_code === "SMP" ? [7, 8, 9] : [10, 11, 12]).map((k) => (
                        <option key={k} value={k}>
                          Kelas {k}
                        </option>
                      ))}
                    </select>
                  </Kotak>
                ) : (
                  <>
                    <Kotak label="Semester Saat ini">
                      <select
                        value={semester ?? ""}
                        onChange={(e) => setSemester(e.target.value ? Number(e.target.value) : null)}
                        aria-label="Semester saat ini"
                        className="w-full bg-transparent text-[14.5px] text-slate-900 outline-none"
                      >
                        <option value="">Pilih semester</option>
                        {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>
                            Semester {n}
                          </option>
                        ))}
                      </select>
                    </Kotak>

                    <label className="flex items-center gap-2.5 px-1 text-[13.5px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={akhir}
                        onChange={(e) => setAkhir(e.target.checked)}
                        className="size-4 rounded border-slate-300 accent-violet-600"
                      />
                      Sedang di semester akhir (tinggal tugas akhir)
                    </label>
                  </>
                ))}

              {jadiLulus && (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-800 ring-1 ring-amber-200">
                  Status lulus tidak bisa dikembalikan setelah disimpan. Roadmap dan quest-mu akan
                  dihitung ulang untuk tahap setelah lulus; quest yang sudah selesai dan XP-mu tidak
                  berubah.
                </p>
              )}
              {sudahLulus && (
                <p className="px-1 text-[12.5px] leading-relaxed text-slate-400">
                  Status lulus sudah tersimpan dan tidak bisa diubah.
                </p>
              )}
            </div>

            {galat && (
              <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
                {galat}
              </p>
            )}

            <button
              type="button"
              disabled={!posisiLengkap || menyimpan}
              onClick={() => {
                if (adaProfesi) {
                  setGalat(null);
                  setLangkah("yakin");
                  window.scrollTo({ top: 0 });
                } else void simpan();
              }}
              className={`mt-6 ${tombolUtama}`}
            >
              {menyimpan && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {adaProfesi ? "Lanjut" : "Simpan check-in"}
              {adaProfesi && <ArrowRight className="size-4" aria-hidden />}
            </button>
          </section>
        ) : (
          // ── langkah 2: masih yakin? ────────────────────────────────────────
          <section>
            <p className="text-[12px] font-bold text-violet-600">Check-in {data.periode_label}</p>
            <h1 className="mt-1 text-[24px] font-bold leading-tight tracking-tight text-slate-900">
              Masih yakin dengan {data.career_name}?
            </h1>
            <p className="mt-1.5 text-[14px] leading-relaxed text-slate-500">
              Tidak ada jawaban yang salah. Minat boleh berubah, dan lebih baik ketahuan sekarang.
            </p>

            <div role="radiogroup" aria-label="Seberapa yakin" className="mt-5 space-y-2.5">
              {PILIHAN.map(({ kode, ikon: Ikon, judul, isi }) => {
                const on = keyakinan === kode;
                return (
                  <button
                    key={kode}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setKeyakinan(kode)}
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors ${
                      on
                        ? "border-violet-400 bg-violet-50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                        on ? "bg-violet-600 text-white" : "bg-violet-100 text-violet-600"
                      }`}
                    >
                      <Ikon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-slate-900">{judul}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">{isi}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <label htmlFor="catatan-checkin" className="mt-6 block text-[15px] font-bold text-slate-900">
              Apa yang berubah sejak terakhir kali?{" "}
              <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <p className="mt-1 text-[13.5px] text-slate-500">
              Catatan untuk dirimu sendiri; akan tampil di riwayat check-in.
            </p>
            <textarea
              id="catatan-checkin"
              value={catatan}
              maxLength={MAKS_CATATAN_CHECKIN}
              onChange={(e) => setCatatan(e.target.value)}
              rows={3}
              placeholder="Contoh: ikut kelas data dan ternyata suka analisisnya"
              className="mt-3 w-full resize-none rounded-2xl border border-slate-200 px-4 py-3 text-[14.5px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-400"
            />
            <p className="mt-1 text-right text-[12px] text-slate-400">
              {catatan.length}/{MAKS_CATATAN_CHECKIN}
            </p>

            {galat && (
              <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
                {galat}
              </p>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={!keyakinan || menyimpan}
                onClick={() => void simpan()}
                className={tombolUtama}
              >
                {menyimpan && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Simpan check-in
              </button>
              <button type="button" onClick={kembali} disabled={menyimpan} className={tombolKedua}>
                Kembali
              </button>
            </div>
          </section>
        )}

        {/* Riwayat: satu baris per periode, yang terbaru di atas. */}
        {data && data.riwayat.length > 0 && langkah !== "yakin" && (
          <section className="mt-10">
            <h2 className="text-[17px] font-bold tracking-tight text-slate-900">Riwayat check-in</h2>
            <ul className="mt-3 space-y-2.5">
              {data.riwayat.map((r) => (
                <li key={r.periode} className="rounded-2xl bg-[#FAFAFA] p-3.5">
                  <p className="text-[12.5px] font-medium text-violet-600">{r.label}</p>
                  <p className="mt-0.5 text-[14.5px] font-semibold leading-snug text-slate-900">
                    {[
                      posisiStudi({ status: r.status, kelas: r.kelas, semester: r.semester }),
                      r.keyakinan ? LABEL_KEYAKINAN[r.keyakinan] : null,
                      r.profesi,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Check-in tersimpan"}
                  </p>
                  {r.catatan && (
                    <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-slate-600">
                      {r.catatan}
                    </p>
                  )}
                  <p className="mt-1 text-[12px] text-slate-400">{tanggalDariWaktu(r.waktu)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
