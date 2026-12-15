"use client";

/**
 * Roadmap ringkas untuk dicetak (0062).
 *
 * Satu dokumen yang bisa dibawa keluar dari Navika: profesi tujuan, posisi
 * studi dan target lulus, lima tahap dengan kemajuan dan bulan targetnya,
 * jalur pendidikan yang dipilih, lisensi profesi, dan sertifikat praktikum.
 * Gunanya untuk ditunjukkan ke orang tua, guru BK, atau dosen wali, yang
 * tidak punya akun dan tidak perlu punya.
 *
 * Tidak ada data baru di sini; semuanya dari fungsi yang sudah dipakai layar
 * Roadmap dan Progress. Yang wajib hanya roadmap_state(); sisanya pelengkap,
 * dan bagian yang datanya kosong tidak dicetak.
 *
 * Tampilan cetaknya bertumpu pada aturan @media print di globals.css yang
 * menyembunyikan nav, header, dan button. Kop dokumennya memakai <section>,
 * dan batang kemajuan diberi print-color-adjust supaya ikut tercetak: tanpa
 * itu peramban membuang warna latar.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Printer } from "@/components/ikon";
import { AppTopNav } from "@/components/explore/AppNav";
import { pesanLaju } from "@/components/roadmap/RencanaWaktu";
import { LABEL_LISENSI, ambilLisensi, type Lisensi } from "@/lib/peluang";
import { ambilProfil } from "@/lib/profil";
import {
  LABEL_STATUS,
  ambilJalur,
  ambilRoadmapState,
  ambilRoadmapWaktu,
  type Jalur,
  type RoadmapState,
  type RoadmapWaktu,
  type Tahap,
  type TahapWaktu,
} from "@/lib/roadmapJourney";
import { ROUTES, sertifikatPath } from "@/lib/routes";
import { ambilSertifikatSaya, type SertifikatSaya } from "@/lib/sertifikat";
import { siteUrl } from "@/lib/siteUrl";
import { bulanTahun, hariIniIso, tanggalDariWaktu, tanggalPanjang } from "@/lib/tanggal";

const CETAK_WARNA = "[-webkit-print-color-adjust:exact] [print-color-adjust:exact]";

const LABEL_TAHAP: Record<Tahap["status"], string> = {
  SELESAI: "Selesai",
  AKTIF: "Berjalan",
  TERKUNCI: "Belum terbuka",
};

function Angka({ nilai, label }: { nilai: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col-reverse justify-end rounded-xl border border-slate-200 bg-white px-2.5 py-3 text-center">
      <dt className="mt-1.5 text-[11.5px] leading-snug text-slate-600">{label}</dt>
      <dd className="text-[19px] font-bold leading-none tracking-tight text-slate-900">{nilai}</dd>
    </div>
  );
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="border-b border-slate-200 pb-1.5 text-[16px] font-bold tracking-tight text-slate-900">
        {judul}
      </h2>
      {children}
    </section>
  );
}

function BarisTahap({ t, tw }: { t: Tahap; tw?: TahapWaktu }) {
  const selesai = t.status === "SELESAI";
  const kapan = selesai ? null : (tw?.target ?? tw?.perkiraan ?? null);
  return (
    <li className="break-inside-avoid py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="text-[14.5px] font-semibold text-slate-900">
          {t.urutan}. {t.nama}
        </h3>
        <p className="text-[12.5px] text-slate-600">
          <span className={selesai ? "font-semibold text-emerald-700" : "font-semibold text-slate-900"}>
            {LABEL_TAHAP[t.status]}
          </span>
          {kapan && (
            <>
              {" · "}
              {tw?.target ? "target" : "perkiraan"} {bulanTahun(kapan)}
            </>
          )}
        </p>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className={`h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 ${CETAK_WARNA}`}>
          <div
            className={`h-full rounded-full ${selesai ? "bg-emerald-500" : "bg-violet-600"} ${CETAK_WARNA}`}
            style={{ width: `${Math.min(t.persen, 100)}%` }}
          />
        </div>
        <p className="shrink-0 text-[12px] text-slate-700">
          {tw && tw.n_quest > 0 ? `${tw.n_selesai} dari ${tw.n_quest} quest` : `${t.persen}%`}
        </p>
      </div>

      {tw && tw.n_tertahan > 0 && tw.catatan && (
        <p className="mt-1.5 text-[12px] leading-snug text-slate-600">
          {tw.n_tertahan} quest menunggu: {tw.catatan}
        </p>
      )}
    </li>
  );
}

export default function RoadmapCetak() {
  const router = useRouter();
  const [state, setState] = useState<RoadmapState | null>(null);
  const [waktu, setWaktu] = useState<RoadmapWaktu | null>(null);
  const [nama, setNama] = useState<string | null>(null);
  const [jalur, setJalur] = useState<Jalur | null>(null);
  const [lisensi, setLisensi] = useState<Lisensi[]>([]);
  const [sertifikat, setSertifikat] = useState<SertifikatSaya[]>([]);
  const [muat, setMuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        const s = await ambilRoadmapState();
        if (batal) return;
        setState(s);
        if (s?.career_id) {
          // Jalur pendidikan pelengkap: kalau gagal, bagiannya tidak dicetak.
          const semua = await ambilJalur(s.career_id).catch(() => [] as Jalur[]);
          if (!batal) setJalur(semua.find((j) => j.dipilih) ?? null);
        }
      } catch {
        if (!batal) setGalat("Gagal memuat roadmap. Coba muat ulang halaman.");
      } finally {
        if (!batal) setMuat(false);
      }
    })();
    void ambilRoadmapWaktu().then((w) => {
      if (!batal) setWaktu(w);
    });
    ambilProfil()
      .then((p) => {
        if (!batal) setNama(p?.nama_tampil ?? null);
      })
      .catch(() => {});
    ambilLisensi()
      .then((l) => {
        if (!batal) setLisensi(l);
      })
      .catch(() => {});
    void ambilSertifikatSaya().then((d) => {
      if (!batal) setSertifikat(d);
    });
    return () => {
      batal = true;
    };
  }, []);

  function kembali() {
    if (window.history.length > 1) router.back();
    else router.push(ROUTES.roadmap);
  }

  const perTahap = new Map((waktu?.tahap ?? []).map((x) => [x.kode, x]));
  const pesan = waktu?.has_career ? pesanLaju(waktu) : null;
  const tiba = jalur
    ? ([...jalur.langkah].reverse().find((l) => l.perkiraan != null)?.perkiraan ?? null)
    : null;
  const adaPerkiraan = Boolean(waktu?.target_lulus) || tiba != null;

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
          <p className="text-[14.5px] font-semibold text-slate-900">Cetak roadmap</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-5 sm:px-6 print:max-w-none print:px-0 print:pt-0">
        {galat && (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-[13px] text-rose-700 print:hidden">
            {galat}
          </p>
        )}

        {muat ? (
          <div className="space-y-4" aria-busy>
            <div className="h-36 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : !state?.has_career ? (
          !galat && (
            <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
              <h1 className="text-[16px] font-bold text-slate-900">Roadmap belum bisa dicetak</h1>
              <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-600">
                Roadmap disusun mengikuti satu profesi tujuan. Pilih profesinya dulu di Explore.
              </p>
              <Link
                href={ROUTES.explore}
                className="mt-4 inline-flex rounded-full bg-violet-600 px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
              >
                Jelajahi profesi
              </Link>
            </div>
          )
        ) : (
          <>
            {/* Kop dokumen. <section>, bukan <header>: header disembunyikan saat dicetak. */}
            <section className="rounded-2xl bg-[#EFEBFB] p-5 print:rounded-none print:bg-white print:p-0">
              <p className="text-[12px] font-bold text-violet-700">Roadmap karier</p>
              <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight text-slate-900">
                {nama ?? state.career_name}
              </h1>
              {nama && (
                <p className="mt-1 text-[14.5px] text-slate-700">
                  Menuju <strong className="font-semibold text-slate-900">{state.career_name}</strong>
                </p>
              )}
              {waktu?.posisi && (
                <p className="mt-0.5 text-[13px] text-slate-600">
                  {waktu.posisi}
                  {waktu.target_lulus && (
                    <>
                      {" · "}target lulus {bulanTahun(waktu.target_lulus)}
                      {waktu.sumber_target === "PERKIRAAN" && " (perkiraan Navika)"}
                    </>
                  )}
                </p>
              )}
            </section>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-full bg-[#7033FF] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-violet-700"
              >
                <Printer className="size-4" aria-hidden />
                Cetak / simpan PDF
              </button>
            </div>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-500 print:hidden">
              Hanya Kamu yang bisa melihat halaman ini. Cetak atau simpan sebagai PDF kalau mau
              menunjukkannya ke orang tua, guru BK, atau dosen wali.
            </p>

            {waktu?.has_career && pesan && (
              <Bagian judul="Rencana waktu">
                <dl className="mt-3 flex gap-2">
                  <Angka
                    nilai={String(waktu.n_quest - waktu.n_selesai)}
                    label={`quest tersisa dari ${waktu.n_quest}`}
                  />
                  {waktu.minggu_tersisa != null && (
                    <Angka
                      nilai={String(waktu.minggu_tersisa)}
                      label="minggu sampai target lulus"
                    />
                  )}
                  <Angka
                    nilai={String(waktu.selesai_4_minggu)}
                    label="quest selesai, 4 minggu terakhir"
                  />
                </dl>
                <p className="mt-3 text-[13.5px] leading-relaxed text-slate-800">
                  <strong className="font-semibold text-slate-900">{pesan.judul}.</strong>{" "}
                  {pesan.isi}
                </p>
              </Bagian>
            )}

            <Bagian judul="Lima tahap persiapan">
              <ol className="divide-y divide-slate-100">
                {(state.tahap ?? []).map((t) => (
                  <BarisTahap key={t.kode} t={t} tw={perTahap.get(t.kode)} />
                ))}
              </ol>
            </Bagian>

            <Bagian judul="Jalur pendidikan">
              {jalur ? (
                <>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-slate-800">
                    <strong className="font-semibold text-slate-900">{jalur.title_id}</strong>
                    {tiba != null && <> · perkiraan tiba di tujuan sekitar {tiba}</>}
                  </p>
                  <ol className="mt-1 divide-y divide-slate-100">
                    {jalur.langkah.map((l) => (
                      <li
                        key={l.urutan}
                        className="flex break-inside-avoid items-baseline justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium leading-snug text-slate-900">
                            {l.urutan}. {l.judul}
                          </p>
                          {l.catatan && (
                            <p className="mt-0.5 text-[12px] leading-snug text-slate-600">{l.catatan}</p>
                          )}
                        </div>
                        <p className="shrink-0 text-right text-[12.5px] text-slate-700">
                          <span
                            className={
                              l.status === "SELESAI"
                                ? "font-semibold text-emerald-700"
                                : "font-semibold text-slate-900"
                            }
                          >
                            {LABEL_STATUS[l.status]}
                          </span>
                          {l.perkiraan != null && l.status !== "SELESAI" && <> · ±{l.perkiraan}</>}
                        </p>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="mt-3 text-[13.5px] leading-relaxed text-slate-600">
                  Belum ada jalur pendidikan yang dipilih.{" "}
                  <Link href={ROUTES.roadmap} className="font-semibold text-violet-700 print:hidden">
                    Pilih di Roadmap
                  </Link>
                </p>
              )}
            </Bagian>

            {lisensi.length > 0 && (
              <Bagian judul="Lisensi dan sertifikasi profesi">
                <ul className="divide-y divide-slate-100">
                  {lisensi.map((l) => (
                    <li key={l.code} className="break-inside-avoid py-2.5">
                      <p className="text-[13.5px] font-medium leading-snug text-slate-900">{l.nama}</p>
                      <p className="mt-0.5 text-[12px] leading-snug text-slate-600">
                        <span className="font-semibold text-slate-800">
                          {LABEL_LISENSI[l.jenis] ?? "Sertifikasi"}
                        </span>
                        {l.penerbit && <> · {l.penerbit}</>}
                      </p>
                    </li>
                  ))}
                </ul>
              </Bagian>
            )}

            {sertifikat.length > 0 && (
              <Bagian judul="Sertifikat praktikum Navika">
                <ul className="divide-y divide-slate-100">
                  {sertifikat.map((s) => (
                    <li key={s.kode} className="break-inside-avoid py-2.5">
                      <p className="text-[13.5px] font-medium leading-snug text-slate-900">{s.judul}</p>
                      <p className="mt-0.5 text-[12px] leading-snug text-slate-600">
                        {s.jenis} · terbit {tanggalDariWaktu(s.terbit_at)}
                      </p>
                      {/* Alamatnya ditulis utuh supaya bisa dicek dari versi cetak. */}
                      <Link
                        href={sertifikatPath(s.kode)}
                        className="mt-0.5 inline-block break-all text-[12px] font-medium text-[#7033FF]"
                      >
                        {siteUrl(sertifikatPath(s.kode)).replace(/^https?:\/\//, "")}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Bagian>
            )}

            <p className="mt-7 text-[12px] leading-relaxed text-slate-600">
              {adaPerkiraan &&
                "Bulan dan tahun target di dokumen ini adalah perkiraan Navika dari posisi studi, lama studi tiap langkah, dan jumlah quest yang tersisa, bukan jadwal resmi. "}
              Kemajuan dihitung dari quest yang sudah diselesaikan di Navika.
            </p>
            <p className="mt-2 hidden text-[11.5px] text-slate-500 print:block">
              Disusun dengan Navika{nama ? ` untuk ${nama}` : ""}. Dicetak {tanggalPanjang(hariIniIso())}.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
