"use client";

/**
 * Layar pencarian profesi.
 *
 * Hasilnya mengikuti ketikan dan filter, tanpa perlu menekan Enter:
 *
 *   kotak kosong, tanpa filter   profesi yang paling cocok dengan Career DNA
 *                                (atau paling diminati kalau DNA belum diisi)
 *   mengetik atau memfilter      hasil berupa kartu, diperbarui selagi mengetik
 *
 * Sebelumnya layar ini punya tiga keadaan: daftar "Terpopuler", saran nama
 * selagi mengetik, lalu kartu hasil setelah Enter. Saran dan hasil adalah dua
 * jawaban untuk pertanyaan yang sama, dari dua fungsi yang berbeda, dan yang
 * lebih lengkap justru tersembunyi di balik Enter. Sekarang satu sumber
 * (search_careers) dan satu bentuk tampilan.
 *
 * Chip keahlian di atas hasil adalah jalan pintas ke filter yang sama: menekan
 * satu chip sama dengan mencentangnya di lembar Filters, jadi tidak ada dua
 * sumber kebenaran untuk keadaan filter.
 *
 * Kata awal bisa datang dari alamat (?q=...), dikirim kotak pencarian Explore.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Search, SlidersHorizontal, X } from "@/components/ikon";
import KartuHasil from "@/components/profesi/KartuHasil";
import FilterSheet from "@/components/profesi/FilterSheet";
import {
  getFilterOptions,
  searchCareers,
  type Filter,
  type KartuProfesi,
  type OpsiFilter,
} from "@/lib/careerDetail";

/** Filter tanpa kata kunci: kata kunci disimpan terpisah karena berubah tiap ketikan. */
type FilterSaja = Omit<Filter, "query">;

const MAKS_HASIL = 30;

function jumlahFilter(f: FilterSaja): number {
  return (
    (f.industries?.length ?? 0) +
    (f.skills?.length ?? 0) +
    (f.rankMax ? 1 : 0) +
    (f.salaryMin || f.salaryMax ? 1 : 0)
  );
}

export default function PencarianView() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const [filter, setFilter] = useState<FilterSaja>({});
  const [hasil, setHasil] = useState<KartuProfesi[]>([]);
  /** Kunci (kata + filter) pemilik `hasil`. NULL: belum pernah memuat. */
  const [untuk, setUntuk] = useState<string | null>(null);
  const [opsi, setOpsi] = useState<OpsiFilter | null>(null);
  const [filterBuka, setFilterBuka] = useState(false);
  const kotak = useRef<HTMLInputElement>(null);

  const teks = q.trim();
  const kunci = useMemo(() => JSON.stringify([teks, filter]), [teks, filter]);
  const mencari = untuk !== kunci;
  const nFilter = jumlahFilter(filter);
  const polos = teks === "" && nFilter === 0;

  useEffect(() => {
    void getFilterOptions().then(setOpsi);
    kotak.current?.focus();
  }, []);

  useEffect(() => {
    if (untuk === kunci) return;
    // Pencarian yang tertinggal tidak boleh menimpa hasil yang lebih baru.
    let batal = false;
    const t = setTimeout(
      async () => {
        const r = await searchCareers({ ...filter, query: teks }, MAKS_HASIL, 0).catch(() => []);
        if (batal) return;
        setHasil(r);
        setUntuk(kunci);
      },
      // Muatan pertama langsung jalan; ketikan dan perubahan filter ditunda
      // sebentar supaya satu kata tidak berubah jadi banyak panggilan.
      untuk === null ? 0 : 250,
    );
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [kunci, untuk, filter, teks]);

  const toggleChip = useCallback((kode: string) => {
    setFilter((f) => {
      const kini = f.skills ?? [];
      return {
        ...f,
        skills: kini.includes(kode) ? kini.filter((x) => x !== kode) : [...kini, kode],
      };
    });
  }, []);

  // Dimemo: lembar Filters menyetel ulang isiannya tiap kali `awal` berganti,
  // dan tanpa memo itu terjadi di setiap render layar ini.
  const awalFilter = useMemo<Filter>(() => ({ ...filter, query: teks }), [filter, teks]);

  const total = Number(hasil[0]?.total ?? hasil.length);
  const adaSkor = hasil.some((h) => h.match_score != null);
  const keterangan = polos
    ? adaSkor
      ? "Paling cocok dengan Career DNA-mu"
      : "Paling diminati"
    : hasil.length === 0
      ? "Tidak ada profesi yang cocok"
      : total > hasil.length
        ? `${total} profesi ditemukan, ${hasil.length} teratas ditampilkan`
        : `${total} profesi ditemukan`;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-2.5 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Kembali"
            className="-ml-1 shrink-0 rounded-full p-1.5 text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>

          <form
            role="search"
            className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-slate-300 px-3.5 py-2 focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100"
            onSubmit={(e) => {
              // Hasil sudah mengikuti ketikan; Enter cukup menutup papan ketik ponsel.
              e.preventDefault();
              kotak.current?.blur();
            }}
          >
            {mencari && untuk !== null ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-slate-400" aria-hidden />
            ) : (
              <Search className="size-4 shrink-0 text-slate-400" aria-hidden />
            )}
            <input
              ref={kotak}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Cari profesi"
              placeholder="Cari profesi impian Kamu.."
              autoComplete="off"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-slate-900 outline-none placeholder:text-slate-400"
            />
            {q !== "" && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  kotak.current?.focus();
                }}
                aria-label="Hapus kata pencarian"
                className="-mr-1 shrink-0 rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={() => setFilterBuka(true)}
            aria-label={nFilter > 0 ? `Filter, ${nFilter} aktif` : "Filter"}
            className="relative shrink-0 rounded-full border border-slate-300 p-2 text-slate-700 transition-colors hover:bg-slate-50"
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            {nFilter > 0 && (
              <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-violet-600 text-[10px] font-bold text-white">
                {nFilter}
              </span>
            )}
          </button>
        </div>

        {(opsi?.keahlian.length ?? 0) > 0 && (
          <div className="mx-auto max-w-3xl overflow-x-auto px-4 pb-3 sm:px-6">
            <ul className="flex w-max gap-2">
              {opsi!.keahlian.map((k) => {
                const on = (filter.skills ?? []).includes(k.code);
                return (
                  <li key={k.code}>
                    <button
                      type="button"
                      onClick={() => toggleChip(k.code)}
                      aria-pressed={on}
                      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${
                        on
                          ? "border-violet-300 bg-violet-50 font-semibold text-violet-700"
                          : "border-slate-300 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {k.nama}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-10 pt-4 sm:px-6">
        {untuk === null ? (
          <div className="space-y-3" aria-busy>
            <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : (
          <>
            <p className="mb-3 text-[12.5px] text-slate-600" aria-live="polite">
              {keterangan}
            </p>

            {hasil.length === 0 ? (
              <div className="rounded-2xl bg-[#FAFAFA] px-5 py-8 text-center">
                <p className="text-[14px] font-semibold text-slate-900">
                  {teks ? <>Belum ada hasil untuk &ldquo;{teks}&rdquo;</> : "Belum ada hasil"}
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-slate-600">
                  {nFilter > 0
                    ? "Coba kurangi filter, atau pakai kata yang lebih umum."
                    : "Coba kata yang lebih umum, misalnya nama bidangnya."}
                </p>
                {nFilter > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilter({})}
                    className="mt-3.5 inline-flex rounded-full border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    Hapus {nFilter} filter
                  </button>
                )}
              </div>
            ) : (
              <ul className={`flex flex-col gap-3 transition-opacity ${mencari ? "opacity-60" : ""}`}>
                {hasil.map((k) => (
                  <KartuHasil key={k.career_id} kartu={k} chips />
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      {opsi && (
        <FilterSheet
          buka={filterBuka}
          onTutup={() => setFilterBuka(false)}
          opsi={opsi}
          awal={awalFilter}
          onTerapkan={(f) =>
            setFilter({
              industries: f.industries,
              skills: f.skills,
              rankMax: f.rankMax,
              salaryMin: f.salaryMin,
              salaryMax: f.salaryMax,
            })
          }
        />
      )}
    </div>
  );
}
