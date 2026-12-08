import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import PostHogClient from "@/components/PostHogClient";
import { alamatDasar } from "@/lib/siteUrl";

/**
 * The Figma file specifies SF Pro, which Apple does not license for the web.
 * Apple devices get it natively through the system stack in globals.css; Inter
 * is the closest open face and covers every other platform.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Judul dan deskripsi bawaan, sama dengan kalimat di puncak landing. Inilah
 * yang tampil di tab peramban, di hasil pencarian, dan di pratinjau saat
 * tautan Navika dibagikan lewat WhatsApp atau media sosial. Gambarnya dari
 * opengraph-image.tsx di folder ini.
 *
 * Halaman yang punya judul sendiri menulisnya lengkap ("... · Navika"), jadi
 * di sini sengaja tidak dipakai pola judul (`title.template`).
 */
const JUDUL = "Navika · Temukan Profesi Impianmu";
const DESKRIPSI =
  "Navika membantumu menemukan profesi yang tepat, menyusun roadmap personal, dan menjalani langkah kecil setiap hari menuju karier impian.";

export const metadata: Metadata = {
  metadataBase: new URL(alamatDasar()),
  title: JUDUL,
  description: DESKRIPSI,
  applicationName: "Navika",
  openGraph: {
    type: "website",
    siteName: "Navika",
    locale: "id_ID",
    url: "/",
    title: JUDUL,
    description: DESKRIPSI,
  },
  twitter: { card: "summary_large_image", title: JUDUL, description: DESKRIPSI },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-slate-50" suppressHydrationWarning>
        <PostHogClient />
        <Navbar />
        <main className="flex-1 w-full flex flex-col">
          {children}
        </main>
      </body>
    </html>
  );
}
