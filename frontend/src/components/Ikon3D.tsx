/**
 * Ikon 3D untuk momen penting (Desember 2026): streak, Kilat, profesi tujuan,
 * tenggat, quest tuntas, sertifikat, dan sejenisnya.
 *
 * Gambarnya Fluent Emoji 3D dari Microsoft (lisensi MIT, salinan lisensinya di
 * public/ikon-3d/LICENSE-fluent-emoji.txt), diperkecil ke 160 px WebP, sekitar
 * 2-7 KB per berkas. Ikon garis biasa tetap lewat components/ikon.tsx; yang
 * 3D dipakai hemat, satu per kartu, supaya tetap terasa istimewa.
 *
 * Selalu dekoratif (alt kosong): maknanya sudah dibawa teks di sebelahnya.
 */

import Image from "next/image";

export type Nama3D =
  | "api"
  | "kilat"
  | "target"
  | "kalender"
  | "pesta"
  | "jam-pasir"
  | "surat"
  | "toga"
  | "buku"
  | "trofi";

export default function Ikon3D({
  nama,
  className = "size-8",
  redup = false,
}: {
  nama: Nama3D;
  className?: string;
  /** Abu-abu dan pudar, mis. api yang belum menyala. */
  redup?: boolean;
}) {
  return (
    <Image
      src={`/ikon-3d/${nama}.webp`}
      alt=""
      aria-hidden
      width={160}
      height={160}
      unoptimized
      draggable={false}
      className={`${className} shrink-0 select-none object-contain ${redup ? "opacity-40 grayscale" : ""}`}
    />
  );
}
