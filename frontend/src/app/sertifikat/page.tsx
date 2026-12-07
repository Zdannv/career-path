import type { Metadata } from "next";
import CekSertifikat from "@/components/sertifikat/CekSertifikat";

export const metadata: Metadata = {
  title: "Cek Sertifikat · Navika",
  description: "Masukkan kode sertifikat praktikum Navika untuk memeriksa keasliannya.",
};

export default function Page() {
  return <CekSertifikat />;
}
