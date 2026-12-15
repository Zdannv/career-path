"use client";

/**
 * Tanggapan Mentor di bawah jawaban quest yang sudah selesai (0057).
 *
 * Sebelum ini jawaban ditulis, disimpan, lalu tidak terjadi apa-apa. Sekarang
 * tiap jawaban dibalas: apa yang sudah tepat, apa yang bisa ditambah, satu
 * hal baru, dan satu langkah kecil berikutnya.
 *
 * Kalau quest belum punya umpan balik, komponen ini memintanya sekali saat
 * tampil. Yang baru saja diminta tampil terbuka; yang sudah lama tersimpan
 * tampil sebagai satu baris ringkas supaya daftar quest tetap pendek.
 * Kalau Mentor tidak tersedia, tidak ada apa pun yang tampil.
 */

import { useEffect, useState } from "react";
import { ChevronDown, Loader2, MessageCircle } from "@/components/ikon";
import { LABEL_NILAI, mintaUmpanBalik, type UmpanBalik } from "@/lib/questBekal";

function Bagian({ judul, isi }: { judul: string; isi: string }) {
  if (!isi) return null;
  return (
    <div>
      <p className="text-[12px] font-semibold text-violet-700">{judul}</p>
      <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate-700">{isi}</p>
    </div>
  );
}

export default function UmpanBalikMentor({
  questKey,
  awal,
}: {
  questKey: string;
  awal: UmpanBalik | null;
}) {
  const [baru, setBaru] = useState<UmpanBalik | null>(null);
  const [menunggu, setMenunggu] = useState(false);
  // Yang baru diminta di kunjungan ini langsung terbuka.
  const [buka, setBuka] = useState(!awal);

  useEffect(() => {
    if (awal) return;
    let batal = false;
    // Kalau Mentor tidak dikonfigurasi, server menolak dalam sekejap; tulisan
    // "sedang membaca" baru ditampilkan kalau memang ada yang ditunggu.
    const tunda = setTimeout(() => {
      if (!batal) setMenunggu(true);
    }, 500);
    mintaUmpanBalik(questKey).then((u) => {
      clearTimeout(tunda);
      if (batal) return;
      setMenunggu(false);
      if (u) setBaru(u);
    });
    return () => {
      batal = true;
      clearTimeout(tunda);
    };
  }, [questKey, awal]);

  const u = awal ?? baru;

  if (!u) {
    if (!menunggu) return null;
    return (
      <p
        aria-live="polite"
        className="mt-2.5 flex items-center gap-2 rounded-2xl bg-white px-3.5 py-3 text-[13px] text-slate-600 ring-1 ring-violet-100"
      >
        <Loader2 className="size-4 shrink-0 animate-spin text-violet-600" aria-hidden />
        Mentor Navika sedang membaca jawabanmu…
      </p>
    );
  }

  const nilai = LABEL_NILAI[u.nilai] ?? LABEL_NILAI.CUKUP;
  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl bg-white ring-1 ring-violet-100">
      <button
        type="button"
        onClick={() => setBuka((v) => !v)}
        aria-expanded={buka}
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left"
      >
        <MessageCircle className="size-4 shrink-0 text-violet-600" aria-hidden />
        <span className="min-w-0 flex-1 text-[13px] font-semibold text-slate-900">Mentor Navika</span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ${nilai.kelas}`}
        >
          {nilai.teks}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-slate-500 transition-transform ${buka ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {buka && (
        <div className="space-y-3 px-3.5 pb-3.5">
          <p className="text-[13.5px] leading-relaxed text-slate-700">{u.bagus}</p>
          <Bagian judul="Bisa ditambah" isi={u.tambah} />
          <Bagian judul="Tahukah kamu" isi={u.wawasan} />
          <Bagian judul="Langkah berikutnya" isi={u.lanjut} />
          <p className="text-[11.5px] leading-snug text-slate-400">
            Ditulis AI berdasarkan jawabanmu. Anggap sebagai masukan, bukan penilaian resmi.
          </p>
        </div>
      )}
    </div>
  );
}
