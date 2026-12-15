"use client";

/**
 * Peta lima tahap di layar Journey.
 *
 * Menggantikan deretan tombol pil: tahap digambar sebagai pemberhentian di
 * satu jalur berkelok, supaya terlihat mana yang sudah dilewati, di mana
 * pengguna sekarang, dan apa yang menunggu di depan. Menekan satu
 * pemberhentian membuka isi tahap itu, termasuk yang masih terkunci.
 *
 * Semua datanya dari roadmap_state(): urutan, persen, dan status tiap tahap.
 * Komponen ini tidak menghitung progres sendiri.
 *
 * Jalurnya satu SVG yang ditarik selebar wadah: sumbu x dalam persen, sumbu y
 * dalam piksel karena tinggi petanya tetap. Pemberhentiannya tombol biasa yang
 * ditaruh di titik yang sama, jadi peta tetap bisa dipakai dengan keyboard dan
 * pembaca layar tanpa perlakuan khusus.
 */

import { Check, Lock } from "@/components/ikon";
import type { Tahap } from "@/lib/roadmapJourney";

const TINGGI = 180;
/** Pusat bulatan: baris atas untuk tahap ganjil, baris bawah untuk tahap genap. */
const BARIS = [58, 100];
/** Setengah bulatan 44 px. */
const JARI = 22;
const KELILING = 2 * Math.PI * 19;

function titik(i: number, n: number) {
  return { x: ((i + 0.5) / n) * 100, y: BARIS[i % 2] };
}

/** Ruas jalur antara dua tahap: sudah dilewati, sedang terbuka, atau belum. */
function kelasRuas(a: Tahap, b: Tahap): { kelas: string; putus: boolean } {
  if (a.status === "SELESAI") return { kelas: "stroke-emerald-500", putus: false };
  if (b.status !== "TERKUNCI") return { kelas: "stroke-violet-300", putus: false };
  return { kelas: "stroke-slate-300", putus: true };
}

function keterangan(t: Tahap): string {
  if (t.status === "SELESAI") return "Selesai";
  if (t.status === "TERKUNCI") return "Terkunci";
  return `${t.persen}%`;
}

function Bulatan({ t, dipilih }: { t: Tahap; dipilih: boolean }) {
  const cincin = dipilih ? "ring-[3px] ring-violet-600 ring-offset-2 ring-offset-white" : "";

  if (t.status === "SELESAI") {
    return (
      <span
        className={`grid size-11 place-items-center rounded-full bg-emerald-500 text-white shadow-sm ${cincin}`}
      >
        <Check className="size-5" aria-hidden />
      </span>
    );
  }
  if (t.status === "TERKUNCI") {
    return (
      <span
        className={`grid size-11 place-items-center rounded-full border border-slate-200 bg-slate-100 text-slate-400 ${cincin}`}
      >
        <Lock className="size-[17px]" aria-hidden />
      </span>
    );
  }
  // Sedang berjalan: cincin terisi sesuai persen, nomor tahap di tengah.
  return (
    <span
      className={`relative grid size-11 place-items-center rounded-full bg-white shadow-sm ${cincin}`}
    >
      <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r="19" fill="none" strokeWidth="4" className="stroke-violet-100" />
        {t.persen > 0 && (
          <circle
            cx="22"
            cy="22"
            r="19"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={KELILING}
            strokeDashoffset={KELILING * (1 - Math.min(t.persen, 100) / 100)}
            className="stroke-violet-600"
          />
        )}
      </svg>
      <span className="relative text-[14px] font-bold text-violet-700">{t.urutan}</span>
    </span>
  );
}

export default function PetaTahap({
  daftar,
  dipilih,
  onPilih,
}: {
  daftar: Tahap[];
  /** Kode tahap yang isinya sedang dibuka. */
  dipilih: string;
  onPilih: (kode: string) => void;
}) {
  const n = daftar.length;
  const selesai = daftar.filter((t) => t.status === "SELESAI").length;
  // Tempat pengguna berada: tahap pertama yang sedang berjalan.
  const sekarang = daftar.find((t) => t.status === "AKTIF")?.kode;

  return (
    <nav
      aria-label="Peta tahap"
      className="rounded-2xl border border-slate-200 bg-white px-2 pb-1 pt-3.5 shadow-sm"
    >
      <div className="flex items-baseline justify-between gap-3 px-2">
        <h2 className="text-[14px] font-bold text-slate-900">Peta perjalananmu</h2>
        <p className="text-[12.5px] text-slate-500">
          {selesai} dari {n} tahap selesai
        </p>
      </div>

      <div className="relative" style={{ height: TINGGI }}>
        <svg
          viewBox={`0 0 100 ${TINGGI}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-hidden
        >
          {daftar.slice(0, -1).map((a, i) => {
            const p = titik(i, n);
            const q = titik(i + 1, n);
            const tengah = (p.x + q.x) / 2;
            const { kelas, putus } = kelasRuas(a, daftar[i + 1]);
            return (
              <path
                key={a.kode}
                d={`M ${p.x} ${p.y} C ${tengah} ${p.y}, ${tengah} ${q.y}, ${q.x} ${q.y}`}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={putus ? "1 8" : undefined}
                vectorEffect="non-scaling-stroke"
                className={kelas}
              />
            );
          })}
        </svg>

        <ol>
          {daftar.map((t, i) => {
            const { x, y } = titik(i, n);
            const on = t.kode === dipilih;
            const kunci = t.status === "TERKUNCI";
            const diSini = t.kode === sekarang;
            return (
              <li
                key={t.kode}
                className="absolute -translate-x-1/2"
                style={{ left: `${x}%`, top: y - JARI, width: `${100 / n}%` }}
              >
                <button
                  type="button"
                  onClick={() => onPilih(t.kode)}
                  aria-current={on ? "step" : undefined}
                  aria-label={`Tahap ${t.urutan}, ${t.nama}: ${keterangan(t)}${
                    diSini ? ". Kamu di sini" : ""
                  }`}
                  className="group relative flex w-full flex-col items-center rounded-xl pb-1 outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
                >
                  {diSini && (
                    <span
                      aria-hidden
                      className="absolute -top-[27px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900 px-2 py-1 text-[10px] font-semibold leading-none text-white after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-4 after:border-transparent after:border-t-slate-900"
                    >
                      Kamu di sini
                    </span>
                  )}
                  <span className="transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none">
                    <Bulatan t={t} dipilih={on} />
                  </span>
                  <span
                    className={`mt-2 block px-0.5 text-center text-[10.5px] leading-[1.2] sm:text-[11.5px] ${
                      on
                        ? "font-bold text-violet-700"
                        : kunci
                          ? "font-medium text-slate-400"
                          : "font-semibold text-slate-700"
                    }`}
                  >
                    {t.nama}
                  </span>
                  <span
                    className={`mt-0.5 block text-[10.5px] leading-tight ${
                      t.status === "SELESAI"
                        ? "font-semibold text-emerald-600"
                        : kunci
                          ? "text-slate-400"
                          : "font-semibold text-violet-600"
                    }`}
                  >
                    {keterangan(t)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
