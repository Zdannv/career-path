"use client";

/**
 * Banner promosi di kolom kiri Explore.
 *
 * Dulu ketiganya dipasang sebagai satu gambar utuh — teks dan tombolnya ikut
 * tergambar di dalamnya. Hasilnya kabur: berkas kiriman hanya 341 piksel,
 * sedangkan kolomnya 380 dan layar retina menuntut dua kali lipat.
 *
 * Sekarang gambar hanya jadi latar, sedangkan judul, keterangan, dan tombolnya
 * teks sungguhan. Selain tajam di ukuran berapa pun, teksnya jadi bisa dipilih,
 * dibaca pembaca layar, dan diubah tanpa menunggu ekspor ulang dari desainer.
 *
 * Banner "Artikel & Tips" berisi kartu Rekomendasi Karier 10 tahun ke depan.
 * Halamannya belum didesain, jadi tujuannya layar "segera hadir" — bukan
 * halaman kosong yang terlihat rusak.
 */

import Link from "next/link";
import { ArrowRight } from "@/components/ikon";

type Banner = {
  /** Warna latar kartu; ilustrasi dipudarkan ke warna ini di sisi kiri. */
  bg: string;
  /** Ilustrasi untuk wadah sempit: ponsel dan kolom kiri desktop. */
  art: string;
  /** Ilustrasi untuk wadah lebar: tablet, tempat banner memenuhi lebar layar. */
  artWide: string;
  eyebrow: string;
  title: string;
  body: string;
  /** Kosong berarti kartu tanpa tombol — seluruh kartunya yang bisa ditekan. */
  cta: string;
  /** Lebar kolom teks — sisanya dibiarkan kosong untuk ilustrasi di kanan. */
  textW: string;
};

export const BANNERS: Record<string, Banner> = {
  discovery: {
    bg: "#EFEBFB",
    art: "/explore/discovery-art.webp",
    artWide: "/explore/discovery-art-wide.webp",
    textW: "max-w-[80%] sm:max-w-[62%]",
    eyebrow: "Career Discovery",
    title: "Masih bingung mau jadi apa?",
    body: "Merekomendasikan profesi yang paling sesuai dengan minat dan keahlianmu",
    cta: "Mulai Career Discovery",
  },
  dna: {
    bg: "#EFEBFB",
    art: "/explore/dna-art.webp",
    artWide: "/explore/dna-art-wide.webp",
    textW: "max-w-[76%] sm:max-w-[58%]",
    eyebrow: "Career DNA",
    title: "Selangkah lagi!",
    body: "Lengkapi data minat dan keahlian untuk menyusun rencana belajar yang paling pas.",
    cta: "Personalisasi Sekarang",
  },
  artikel: {
    bg: "#E3EDFB",
    art: "/explore/artikel-tips.webp",
    artWide: "/explore/artikel-tips.webp",
    textW: "max-w-[72%] sm:max-w-[54%]",
    eyebrow: "Artikel & Tips",
    title: "Rekomendasi Karier 10 tahun ke depan",
    body: "Cari tau prediksi karier menjanjikan 10 tahun ke depan yang minim tergeser oleh teknologi dan AI.",
    cta: "",
  },
};

type Props = {
  variant: keyof typeof BANNERS;
  href: string;
  className?: string;
  /**
   * Menimpa teks banner. Dipakai banner Career DNA saat pengisiannya sudah
   * berjalan sebagian: eyebrow-nya menyebut langkah keberapa dan tombolnya
   * berbunyi "Lanjutkan progress-mu", bukan mengajak mulai dari awal.
   */
  overrides?: { eyebrow?: string; cta?: string };
  /**
   * Sorot banner ini sebagai langkah pertama: bingkai ungu dan pita "Mulai di
   * sini". Dipakai Career Discovery untuk pengguna yang belum mulai — di
   * usability test November 2026 dua dari lima partisipan tidak menyadari
   * banner ini adalah pintunya.
   */
  sorot?: boolean;
  /**
   * Warna celah antara banner dan bingkai sorotnya; harus sama dengan latar
   * tempat banner berada. Bawaannya abu-abu kolom kiri Explore; Beranda
   * berlatar putih.
   */
  celahSorot?: string;
};

export default function PromoBanner({
  variant,
  href,
  className = "",
  overrides,
  sorot = false,
  celahSorot = "ring-offset-[#E7EAF2]",
}: Props) {
  const b = BANNERS[variant];

  return (
    <Link
      href={href}
      style={{ backgroundColor: b.bg }}
      className={`group relative block min-h-[200px] overflow-hidden rounded-2xl transition-opacity hover:opacity-95 sm:min-h-[180px] lg:min-h-[200px] ${
        sorot ? `ring-2 ring-violet-500 ring-offset-2 ${celahSorot}` : ""
      } ${className}`}
    >
      {sorot && (
        <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-white" />
          </span>
          Mulai di sini
        </span>
      )}
      {/* Dua berkas untuk satu ilustrasi karena wadahnya berubah bentuk:
          4:1 saat memenuhi lebar tablet, 1,7:1 di ponsel dan di kolom kiri
          desktop. Memakai satu berkas untuk keduanya berarti salah satunya
          terpotong parah — persis yang terjadi sebelum ini. */}
      <div
        className="absolute inset-0 bg-cover bg-right-bottom bg-no-repeat sm:hidden lg:block"
        style={{ backgroundImage: `url('${b.art}')` }}
        aria-hidden
      />
      <div
        className="absolute inset-0 hidden bg-cover bg-right-bottom bg-no-repeat sm:block lg:hidden"
        style={{ backgroundImage: `url('${b.artWide}')` }}
        aria-hidden
      />
      <div
        className="absolute inset-0"
        style={{ backgroundImage: `linear-gradient(to right, ${b.bg}, ${b.bg}d9 55%, transparent)` }}
        aria-hidden
      />

      <div className={`relative flex flex-col gap-1.5 p-5 ${b.textW}`}>
        <p className="text-[12px] font-bold text-violet-600">{overrides?.eyebrow ?? b.eyebrow}</p>
        <h3 className="text-[18px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[19px]">
          {b.title}
        </h3>
        <p className="text-[12.5px] leading-relaxed text-slate-600">{b.body}</p>
        {/* Tombolnya harus tetap satu baris: di kolom kiri desktop yang cuma 340px,
            "Mulai Career Discovery" pecah jadi dua baris dan bentuk pilnya rusak. */}
        {(overrides?.cta ?? b.cta) && (
          <span className="mt-3 inline-flex w-fit items-center gap-2 whitespace-nowrap rounded-full bg-violet-600 px-4 py-2 text-[12px] font-semibold text-white transition-colors group-hover:bg-violet-700 sm:text-[12.5px]">
            {overrides?.cta ?? b.cta}
            <ArrowRight className="size-3.5" aria-hidden />
          </span>
        )}
      </div>
    </Link>
  );
}
