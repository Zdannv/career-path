"use client";

/**
 * Kartu "Bekal dari Navika" di atas daftar quest (0057).
 *
 * Sebelum ini tiap quest hanya satu pertanyaan dan tiga tombol pencarian ke
 * luar aplikasi. Bekal memberi sesuatu untuk dibaca dan dicoba di tempat:
 * ringkasan topik untuk profesi pengguna, satu contoh di pekerjaan, tiga
 * istilah, satu tantangan praktik, dan kata kunci yang sudah siap dicari.
 *
 * Isinya disusun model bahasa sekali per profesi x grup lalu disimpan, jadi
 * hanya orang pertama yang membuka sebuah grup yang menunggu beberapa detik.
 * Kalau bekal tidak tersedia (belum dikonfigurasi, model tidak menjawab,
 * grup tanpa pertanyaan) kartu ini tidak tampil sama sekali.
 *
 * Sejak 0058 Bekal juga membawa dua hal yang dikerjakan, bukan dibaca:
 * kartu kilat dari ketiga istilahnya, dan kartu Praktikum di bawahnya yang
 * tugasnya adalah tantangan "Coba sekarang" dan hasilnya diperiksa reviewer.
 * Keduanya dimuat setelah bekalnya ada; kalau 0058 belum jalan, Bekal tampil
 * seperti di 0057.
 */

import { useEffect, useState } from "react";
import { ChevronDown, FlaskConical, Sparkles } from "lucide-react";
import KartuKilat from "@/components/quest/KartuKilat";
import PraktikumQuest from "@/components/quest/PraktikumQuest";
import { IkonGoogle, IkonYoutube } from "@/components/quest/TipsBanner";
import { ambilBekal, tautanCari, type Bekal } from "@/lib/questBekal";
import { ambilTambahan, type Tambahan } from "@/lib/questPraktik";

type Keadaan =
  | { tahap: "diam" }
  | { tahap: "menyusun" }
  | { tahap: "ada"; bekal: Bekal };

function Judul({ anak }: { anak: string }) {
  return <p className="text-[12px] font-semibold text-violet-700">{anak}</p>;
}

export default function BekalQuest({
  slug,
  kode,
  awalBuka,
}: {
  slug: string;
  kode: string;
  /** Terbuka kalau belum ada quest di grup ini yang selesai. */
  awalBuka: boolean;
}) {
  const [k, setK] = useState<Keadaan>({ tahap: "diam" });
  // Kartu "Kilat hari ini" di Beranda menautkan ke sini dengan #kilat.
  const [buka, setBuka] = useState(
    () => awalBuka || (typeof window !== "undefined" && window.location.hash === "#kilat"),
  );
  const [tambahan, setTambahan] = useState<Tambahan | null>(null);

  useEffect(() => {
    let batal = false;
    ambilBekal(slug, kode, () => {
      if (!batal) setK({ tahap: "menyusun" });
    }).then((bekal) => {
      if (batal) return;
      setK(bekal ? { tahap: "ada", bekal } : { tahap: "diam" });
      // Praktikum dan kartu kilat bergantung pada bekal yang sudah tersimpan.
      if (bekal) {
        void ambilTambahan(slug, kode).then((t) => {
          if (!batal) setTambahan(t);
        });
      }
    });
    return () => {
      batal = true;
    };
  }, [slug, kode]);

  if (k.tahap === "diam") return null;

  if (k.tahap === "menyusun") {
    return (
      <section
        aria-busy
        aria-label="Bekal dari Navika"
        className="mt-4 rounded-[20px] border border-violet-100 bg-white px-4 py-4"
      >
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-violet-600">
          <Sparkles className="size-3.5" aria-hidden />
          Navika sedang menyiapkan bekal untukmu…
        </p>
        <div className="mt-3 space-y-2">
          <div className="h-3 w-full animate-pulse rounded-full bg-slate-100" />
          <div className="h-3 w-11/12 animate-pulse rounded-full bg-slate-100" />
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-slate-100" />
        </div>
      </section>
    );
  }

  const b = k.bekal;
  const praktikum = tambahan?.praktikum ?? null;
  return (
    <>
    <section
      id="kilat"
      aria-label="Bekal dari Navika"
      className="mt-4 scroll-mt-28 overflow-hidden rounded-[20px] border border-violet-100 bg-white"
    >
      <button
        type="button"
        onClick={() => setBuka((v) => !v)}
        aria-expanded={buka}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#EEEAFE] text-violet-700">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-slate-900">Bekal dari Navika</span>
          <span className="block text-[12px] text-slate-500">
            Baca 2 menit sebelum mengerjakan quest
          </span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-slate-500 transition-transform ${buka ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {buka && (
        <div className="space-y-4 px-4 pb-4">
          <p className="text-[14px] leading-relaxed text-slate-700">{b.ringkas}</p>

          {b.contoh && (
            <div>
              <Judul anak="Contoh di pekerjaan" />
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-700">{b.contoh}</p>
            </div>
          )}

          {b.istilah.length > 0 && (
            <div>
              <Judul anak="Istilah yang perlu kamu kenal" />
              <dl className="mt-1.5 space-y-1.5">
                {b.istilah.map((i) => (
                  <div key={i.nama} className="text-[13.5px] leading-snug">
                    <dt className="inline font-semibold text-slate-900">{i.nama}</dt>
                    <dd className="inline text-slate-600">: {i.arti}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {tambahan?.kilat && (
            <KartuKilat slug={slug} kode={kode} istilah={b.istilah} awal={tambahan.kilat} />
          )}

          {/* Kalau praktikumnya ada, tantangan ini tampil di kartu Praktikum di bawah. */}
          {!praktikum && (
            <div className="rounded-2xl bg-[#EEEAFE] px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-violet-700">
                <FlaskConical className="size-3.5" aria-hidden />
                Coba sekarang, 15 sampai 30 menit
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-800">{b.coba}</p>
            </div>
          )}

          {b.cari.length > 0 && (
            <div>
              <Judul anak="Cari lebih lanjut" />
              <ul className="mt-1.5 space-y-1.5">
                {b.cari.map((frasa) => {
                  const t = tautanCari(frasa);
                  return (
                    <li key={frasa} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13px] text-slate-700">{frasa}</span>
                      <a
                        href={t.youtube}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Cari "${frasa}" di YouTube`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-[12px] font-medium text-slate-800 transition-colors hover:bg-slate-50"
                      >
                        <IkonYoutube />
                        Video
                      </a>
                      <a
                        href={t.google}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Cari "${frasa}" di Google`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-[12px] font-medium text-slate-800 transition-colors hover:bg-slate-50"
                      >
                        <IkonGoogle />
                        Artikel
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="text-[11.5px] leading-snug text-slate-400">
            Disusun AI dari data profesi di Navika. Bisa keliru, jadi cek sumber lain untuk hal
            yang penting.
          </p>
        </div>
      )}
    </section>

    {praktikum && <PraktikumQuest slug={slug} kode={kode} awal={praktikum} />}
    </>
  );
}
