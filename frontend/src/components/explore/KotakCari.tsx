"use client";

/**
 * Kotak pencarian Explore dengan saran langsung.
 *
 * Begitu kotaknya disentuh, sebelum satu huruf pun diketik, daftar di bawahnya
 * sudah berisi: profesi yang paling cocok dengan Career DNA pengguna, atau
 * yang paling diminati kalau DNA-nya belum diisi. Tiap huruf yang diketik
 * mempersempit daftar itu; tidak ada yang perlu ditekan Enter.
 *
 * Sumbernya search_careers(), fungsi yang sama dengan layar pencarian
 * berfilter. Sebelumnya kotak ini memakai explore_search() sendiri, jadi dua
 * kotak pencarian bisa memberi hasil dan urutan yang berbeda untuk kata yang
 * sama.
 *
 * Papan ketik: panah atas/bawah memilih baris, Enter membuka baris yang
 * dipilih (atau semua hasil kalau belum ada yang dipilih), Esc menutup.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search, SlidersHorizontal } from "@/components/ikon";
import Sorot from "@/components/profesi/Sorot";
import { kelasChipSkor } from "@/lib/bandSkor";
import { gajiKartu, searchCareers, type KartuProfesi } from "@/lib/careerDetail";
import { ROUTES, profesiPath } from "@/lib/routes";

/** Jumlah baris saran. Selebihnya ada di layar pencarian. */
const MAKS_SARAN = 6;
const ID_DAFTAR = "saran-cari-profesi";

/** Layar pencarian berfilter, membawa kata yang sedang diketik. */
function tujuanCari(teks: string): string {
  return teks ? `${ROUTES.exploreCari}?q=${encodeURIComponent(teks)}` : ROUTES.exploreCari;
}

export default function KotakCari() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<KartuProfesi[]>([]);
  /** Kata kunci pemilik `hasil`. NULL: belum pernah memuat. */
  const [untuk, setUntuk] = useState<string | null>(null);
  const [terbuka, setTerbuka] = useState(false);
  /** Baris yang dipilih lewat papan ketik; -1 berarti tidak ada. */
  const [aktif, setAktif] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);

  const teks = q.trim();
  const mencari = terbuka && untuk !== teks;

  useEffect(() => {
    if (!terbuka || untuk === teks) return;
    // Pencarian yang tertinggal tidak boleh menimpa hasil yang lebih baru.
    let batal = false;
    // Saran awal (kotak kosong) dimuat seketika; ketikan ditunda sebentar
    // supaya satu kata tidak berubah jadi delapan panggilan jaringan.
    const t = setTimeout(
      async () => {
        const r = await searchCareers({ query: teks }, MAKS_SARAN).catch(() => []);
        if (batal) return;
        setHasil(r);
        setUntuk(teks);
      },
      teks === "" ? 0 : 200,
    );
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [teks, terbuka, untuk]);

  useEffect(() => {
    function keluar(e: MouseEvent) {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setTerbuka(false);
    }
    document.addEventListener("mousedown", keluar);
    return () => document.removeEventListener("mousedown", keluar);
  }, []);

  function tekan(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setTerbuka(true);
      setAktif((i) => Math.min(i + 1, hasil.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAktif((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pilih = aktif >= 0 ? hasil[aktif] : undefined;
      if (pilih) router.push(profesiPath(pilih.career_id));
      else if (teks) router.push(tujuanCari(teks));
    } else if (e.key === "Escape") {
      setTerbuka(false);
      setAktif(-1);
    }
  }

  const total = Number(hasil[0]?.total ?? hasil.length);
  const adaSkor = hasil.some((h) => h.match_score != null);
  const judul =
    teks === ""
      ? adaSkor
        ? "Paling cocok dengan Career DNA-mu"
        : "Paling diminati"
      : `${total} profesi cocok dengan “${teks}”`;

  return (
    <div className="flex items-center gap-2">
      <div ref={wrap} className="relative flex-1">
        <label htmlFor="cari-profesi" className="sr-only">
          Cari profesi impian kamu
        </label>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <input
          id="cari-profesi"
          type="search"
          role="combobox"
          aria-expanded={terbuka}
          aria-controls={ID_DAFTAR}
          aria-autocomplete="list"
          aria-activedescendant={aktif >= 0 && hasil[aktif] ? `saran-${hasil[aktif].career_id}` : undefined}
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setTerbuka(true);
            setAktif(-1);
          }}
          onFocus={() => setTerbuka(true)}
          onKeyDown={tekan}
          placeholder="Cari profesi impian kamu.."
          className="w-full rounded-full border border-slate-200 bg-white py-3 pl-11 pr-10 text-[13.5px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
        />
        {mencari && (
          <Loader2
            className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-slate-400"
            aria-hidden
          />
        )}

        {terbuka && untuk !== null && (
          <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
            {hasil.length === 0 ? (
              !mencari && (
                <p className="px-4 py-4 text-[13px] leading-relaxed text-slate-600">
                  Tidak ada profesi yang cocok dengan &ldquo;{teks}&rdquo;. Coba kata lain, atau
                  jelajahi dengan filter.
                </p>
              )
            ) : (
              <>
                <p className="px-4 pb-1 pt-3 text-[11.5px] font-semibold text-slate-500">{judul}</p>
                <div
                  id={ID_DAFTAR}
                  role="listbox"
                  aria-label="Saran profesi"
                  className={`max-h-[60vh] overflow-y-auto transition-opacity ${
                    mencari ? "opacity-60" : ""
                  }`}
                >
                  {hasil.map((c, i) => {
                    const skor = c.match_score == null ? null : Math.round(Number(c.match_score));
                    const rinci = [
                      c.sub_industry,
                      c.salary_min != null || c.salary_max != null
                        ? gajiKartu(c.salary_min, c.salary_max)
                        : null,
                    ].filter(Boolean);
                    return (
                      <Link
                        key={c.career_id}
                        id={`saran-${c.career_id}`}
                        role="option"
                        aria-selected={i === aktif}
                        href={profesiPath(c.career_id)}
                        onClick={() => setTerbuka(false)}
                        onMouseEnter={() => setAktif(i)}
                        className={`flex items-center gap-3 px-4 py-2.5 ${
                          i === aktif ? "bg-violet-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium text-slate-900">
                            <Sorot teks={c.career_name} kata={teks} />
                          </span>
                          {rinci.length > 0 && (
                            <span className="mt-0.5 block truncate text-[12px] text-slate-500">
                              {rinci.join(" · ")}
                            </span>
                          )}
                        </span>
                        {skor != null && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${kelasChipSkor(skor)}`}
                            title="Skor kecocokan dengan Career DNA-mu"
                          >
                            {skor}% cocok
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </>
            )}

            <Link
              href={tujuanCari(teks)}
              onClick={() => setTerbuka(false)}
              className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3 text-[13px] font-semibold text-violet-700 hover:bg-slate-100"
            >
              {teks && total > hasil.length
                ? `Lihat semua ${total} hasil`
                : "Jelajahi semua profesi dengan filter"}
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Link>
          </div>
        )}
      </div>

      {/* Filter gaji, jenjang, dan keahlian butuh ruang satu layar penuh. Kata
          yang sedang diketik ikut dibawa, jadi tidak perlu diketik ulang. */}
      <Link
        href={tujuanCari(teks)}
        aria-label="Cari dengan filter"
        className="grid size-11 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
