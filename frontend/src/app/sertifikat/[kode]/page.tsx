import type { Metadata } from "next";
import SertifikatView from "@/components/sertifikat/SertifikatView";

/**
 * Halaman verifikasi satu sertifikat praktikum (0060). Dibuka tanpa login.
 * Memuat nama orang, jadi tidak untuk diindeks mesin pencari: yang sampai ke
 * sini adalah orang yang diberi tautannya.
 */
export const metadata: Metadata = {
  title: "Sertifikat Praktikum · Navika",
  description: "Verifikasi sertifikat praktikum yang diterbitkan Navika.",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  return <SertifikatView kode={decodeURIComponent(kode)} />;
}
