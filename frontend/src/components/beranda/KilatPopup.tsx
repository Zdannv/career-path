"use client";

/**
 * Pop-up "Kilat hari ini" di Beranda.
 *
 * Kartu kilat dulu ada di dalam Bekal di layar grup quest, dan kartu di
 * Beranda hanya menautkan ke sana. Sejak QA per jenjang (Desember 2026) kuisnya
 * dimainkan langsung di sini: ketuk "Mulai", soal pertama tampil di lembar
 * yang naik dari bawah, dan Beranda tidak ditinggalkan.
 *
 * Istilahnya dibaca dari Bekal yang tersimpan untuk jenjang pengguna (0064),
 * sama dengan yang diperiksa server di selesaikan_kilat(). Tidak ada model
 * bahasa yang dipanggil: kilat_harian() hanya menyarankan grup yang Bekalnya
 * sudah ada.
 */

import { useEffect, useState } from "react";
import { Loader2 } from "@/components/ikon";
import Sheet from "@/components/profesi/Sheet";
import KartuKilat from "@/components/quest/KartuKilat";
import { ambilBekal, type Bekal } from "@/lib/questBekal";
import type { HasilKilat, KilatHarian } from "@/lib/questPraktik";

type Keadaan = { tahap: "muat" } | { tahap: "kosong" } | { tahap: "siap"; istilah: Bekal["istilah"] };

export default function KilatPopup({
  k,
  buka,
  onTutup,
  onSelesai,
}: {
  k: KilatHarian;
  buka: boolean;
  onTutup: () => void;
  onSelesai: (h: HasilKilat) => void;
}) {
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: "muat" });

  useEffect(() => {
    if (!buka) return;
    let batal = false;
    void ambilBekal(k.slug, k.kode).then((h) => {
      if (batal) return;
      const istilah = h.status === "ada" ? h.bekal.istilah : [];
      setKeadaan(istilah.length >= 2 ? { tahap: "siap", istilah } : { tahap: "kosong" });
    });
    return () => {
      batal = true;
    };
  }, [buka, k.slug, k.kode]);

  return (
    <Sheet buka={buka} onTutup={onTutup} judul="Kilat hari ini">
      <div className="px-4 pb-8 pt-1 sm:px-6">
        <p className="text-[13px] text-slate-500">
          Dari quest <span className="font-semibold text-slate-800">{k.judul}</span>
        </p>
        <div className="mt-3">
          {keadaan.tahap === "muat" && (
            <p className="flex items-center gap-2 py-6 text-[13.5px] text-slate-500" aria-busy>
              <Loader2 className="size-4 animate-spin text-violet-600" aria-hidden />
              Menyiapkan kartu…
            </p>
          )}
          {keadaan.tahap === "kosong" && (
            <p className="py-6 text-[13.5px] text-slate-600">
              Kartu kilat untuk quest ini belum siap. Coba lagi nanti.
            </p>
          )}
          {keadaan.tahap === "siap" && (
            <KartuKilat
              slug={k.slug}
              kode={k.kode}
              istilah={keadaan.istilah}
              awal={{ kali: k.sudah_hari_ini ? 1 : 0, hari_ini: k.sudah_hari_ini, xp: 0 }}
              langsungMulai
              onSelesai={onSelesai}
            />
          )}
        </div>
      </div>
    </Sheet>
  );
}
