/**
 * Kartu "Rencana waktumu" di tab Persiapan (0062).
 *
 * Menjawab pertanyaan yang sebelumnya tidak dijawab Roadmap: kapan. Isinya
 * tiga angka nyata (sisa quest, minggu sampai lulus, quest selesai dalam empat
 * minggu terakhir) dan satu kalimat yang menyimpulkannya: lajunya cukup, perlu
 * dipercepat, atau belum bergerak.
 *
 * Semua angka dan statusnya dihitung roadmap_waktu(); komponen ini hanya
 * memilih kalimat. Tiap angka ditulis bersama satuannya dan dari mana asalnya,
 * supaya "157" tidak pernah berdiri sendiri.
 */

import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { kalimatLaju, type RoadmapWaktu } from "@/lib/roadmapJourney";
import { ROUTES } from "@/lib/routes";
import { bulanTahun } from "@/lib/tanggal";

type Pesan = { nada: "baik" | "awas" | "netral"; judul: string; isi: string };

const NADA: Record<Pesan["nada"], string> = {
  baik: "bg-emerald-50 text-emerald-900",
  awas: "bg-amber-50 text-amber-900",
  netral: "bg-slate-100 text-slate-800",
};

/** Kalimat kesimpulan. Dipakai juga oleh halaman cetak. */
export function pesanLaju(w: RoadmapWaktu): Pesan {
  const sisa = w.n_quest - w.n_selesai;
  const perlu = w.laju_perlu ? kalimatLaju(w.laju_perlu) : null;
  const kira = w.perkiraan_tuntas ? bulanTahun(w.perkiraan_tuntas) : null;

  switch (w.status_laju) {
    case "TUNTAS":
      return {
        nada: "baik",
        judul: "Semua quest sudah selesai",
        isi: `Ke-${w.n_quest} quest untuk profesi ini tuntas.`,
      };
    case "CUKUP":
      return {
        nada: "baik",
        judul: "Lajumu cukup",
        isi: `Supaya tuntas sebelum lulus cukup ${perlu}.${
          kira ? ` Dengan lajumu sekarang, sisa quest selesai sekitar ${kira}.` : ""
        }`,
      };
    case "KURANG":
      return {
        nada: "awas",
        judul: "Perlu sedikit dipercepat",
        isi: `Butuh ${perlu} supaya tuntas sebelum lulus.${
          kira ? ` Dengan lajumu sekarang baru selesai sekitar ${kira}.` : ""
        }`,
      };
    case "BELUM_BERGERAK":
      return {
        nada: "netral",
        judul: "Belum ada quest selesai dalam 4 minggu terakhir",
        isi: `Supaya tuntas sebelum lulus cukup ${perlu}. Mulai dari satu quest minggu ini.`,
      };
    case "MENUNGGU":
      return {
        nada: "netral",
        judul: "Sisa quest masih menunggu syarat",
        isi: `${w.n_tertahan} quest belum bisa dikerjakan sekarang. Alasannya tertulis di tahapnya di bawah.`,
      };
    default:
      if (!w.posisi) {
        return {
          nada: "netral",
          judul: "Pendidikanmu belum diisi",
          isi: "Isi jenjang dan kelas atau semester di Profil supaya rencana waktunya bisa disusun.",
        };
      }
      return {
        nada: "netral",
        judul: "Tanpa tenggat lulus",
        isi: kira
          ? `Kamu sudah lulus, jadi rencananya mengikuti lajumu sendiri. Dengan lajumu sekarang, sisa ${sisa} quest selesai sekitar ${kira}.`
          : "Kamu sudah lulus, jadi rencananya mengikuti lajumu sendiri. Selesaikan satu quest untuk melihat perkiraannya.",
      };
  }
}

function Angka({ nilai, label }: { nilai: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col-reverse justify-end rounded-xl bg-slate-50 px-2.5 py-3 text-center">
      <dt className="mt-1.5 text-[11.5px] leading-snug text-slate-500">{label}</dt>
      <dd className="text-[20px] font-bold leading-none tracking-tight text-slate-900">{nilai}</dd>
    </div>
  );
}

export default function RencanaWaktu({ w }: { w: RoadmapWaktu }) {
  const pesan = pesanLaju(w);
  const sisa = w.n_quest - w.n_selesai;

  return (
    <section
      aria-labelledby="judul-rencana"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
          <CalendarClock className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="judul-rencana" className="text-[15.5px] font-bold text-slate-900">
            Rencana waktumu
          </h2>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-600">
            {w.posisi ?? "Pendidikan belum diisi"}
            {w.target_lulus && (
              <>
                {" · "}target lulus{" "}
                <span className="font-semibold text-slate-900">{bulanTahun(w.target_lulus)}</span>
              </>
            )}
          </p>
          {w.sumber_target && (
            <p className="mt-1 text-[12px] leading-snug text-slate-500">
              {w.sumber_target === "PROFIL" ? (
                "Target dari tahun lulus yang kamu isi saat mendaftar."
              ) : (
                <>
                  Target diperkirakan Navika dari kelas atau semestermu.{" "}
                  <Link href={ROUTES.profil} className="font-semibold text-violet-700">
                    Perbarui di Profil
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <dl className="mt-3.5 flex gap-2">
        <Angka nilai={String(sisa)} label={`quest tersisa dari ${w.n_quest}`} />
        {w.minggu_tersisa != null && (
          <Angka nilai={String(w.minggu_tersisa)} label="minggu sampai target lulus" />
        )}
        <Angka nilai={String(w.selesai_4_minggu)} label="quest selesai, 4 minggu terakhir" />
      </dl>

      <div className={`mt-3 rounded-xl px-3.5 py-3 ${NADA[pesan.nada]}`}>
        <p className="text-[13.5px] font-semibold">{pesan.judul}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed">
          {pesan.isi}
          {w.status_laju === "TANPA_TARGET" && !w.posisi && (
            <>
              {" "}
              <Link href={ROUTES.profil} className="font-semibold underline">
                Buka Profil
              </Link>
            </>
          )}
        </p>
      </div>

      {w.n_tertahan > 0 && w.status_laju !== "MENUNGGU" && (
        <p className="mt-2 text-[12px] leading-snug text-slate-500">
          {w.n_tertahan} quest belum bisa dikerjakan sekarang dan tidak dihitung di rencana ini.
        </p>
      )}
    </section>
  );
}
