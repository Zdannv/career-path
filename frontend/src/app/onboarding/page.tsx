"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookMarked, AlertCircle, ArrowRight, ChevronsUpDown, Compass } from "@/components/ikon";
import { supabase } from "@/lib/supabaseClient";
import { HOME_AFTER_ONBOARDING, ROUTES } from "@/lib/routes";
import { sudahOnboarding } from "@/lib/postAuth";
import { dibukaDariLinkEmail, umumkanTerverifikasi } from "@/lib/verifikasiTab";
import AuthBrandHeader from "@/components/AuthBrandHeader";
import ProgressHeader from "@/components/onboarding/ProgressHeader";
import ChipGroup, { type ChipOption } from "@/components/onboarding/ChipGroup";
import TipCallout from "@/components/onboarding/TipCallout";
import StepFooter from "@/components/onboarding/StepFooter";
import ReviewCard from "@/components/onboarding/ReviewCard";
import StartScreen from "@/components/onboarding/StartScreen";
import StepSidebar, { type StepMeta } from "@/components/onboarding/StepSidebar";
import OnboardingIllustration from "@/components/onboarding/OnboardingIllustration";
import StudyProgramCombobox, {
  type StudyProgramValue,
} from "@/components/onboarding/StudyProgramCombobox";
import {
  getEducationLevels,
  getStepRules,
  getSmkPrograms,
  ruleFor,
  majorKindForLevel,
  saveEducation,
  type EducationLevel,
  type StepRule,
  type SmkProgram,
  type LevelCode,
  type GraduationStatus,
} from "@/lib/education";
import { NAMA_HINT, NAMA_MAKS, galatNama, rapikanNama } from "@/lib/nama";
import { lacak } from "@/lib/analitik";

/** Judul langkah dipakai dua kali: di kartu progres dan di stepper desktop. */
const STEPS: StepMeta[] = [
  { title: "Latar belakang pendidikan", description: "Informasi riwayat pendidikanmu" },
  { title: "Status Kelulusan", description: "Masih studi atau sudah lulus dari jenjang ini" },
  { title: "Review dan Selesai!", description: "Rangkuman latar belakang pendidikanmu" },
];

/** Rentang kelas per jenjang sekolah. SMP 7–9, SMA/SMK 10–12. */
function gradeOptions(level: LevelCode | null): ChipOption[] {
  const range = level === "SMP" ? [7, 8, 9] : [10, 11, 12];
  return range.map((n) => ({ value: String(n), label: `Kelas ${n}` }));
}

/** Semester 1–8 plus "Semester Akhir" untuk yang sedang menunggu wisuda. */
const SEMESTER_OPTIONS: ChipOption[] = [
  ...Array.from({ length: 8 }, (_, i) => ({
    value: String(i + 1),
    label: `Semester ${i + 1}`,
  })),
  { value: "akhir", label: "Semester Akhir" },
];

export default function OnboardingPage() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [rules, setRules] = useState<StepRule[]>([]);
  const [smk, setSmk] = useState<SmkProgram[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  // Link verifikasi dibuka di tab baru dan tab lama sudah mengambil alih.
  const [diambilTabLain, setDiambilTabLain] = useState(false);
  // Peramban hanya mengizinkan window.close() untuk tab yang dibuka skrip;
  // tab dari email biasanya bukan. Kalau ditolak, katakan cara menutupnya.
  const [tutupDitolak, setTutupDitolak] = useState(false);

  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(0);
  // Nama lengkap dari pendaftaran. Kosong untuk akun yang dibuat sebelum
  // pendaftaran menanyakannya: hanya akun seperti itu yang ditanya di sini.
  const [namaAkun, setNamaAkun] = useState("");
  const [nama, setNama] = useState("");
  const [namaDisentuh, setNamaDisentuh] = useState(false);
  const [level, setLevel] = useState<LevelCode | null>(null);
  // Status dijawab lewat satu kotak centang "Ya, sudah lulus": tidak dicentang
  // berarti masih studi, jadi nilai awalnya bukan kosong.
  const [status, setStatus] = useState<GraduationStatus>("sedang_studi");
  const [grade, setGrade] = useState<string | null>(null);
  const [semester, setSemester] = useState<string | null>(null);
  const [smkConcentrationId, setSmkConcentrationId] = useState<number | null>(null);
  const [studyProgram, setStudyProgram] = useState<StudyProgramValue>({
    id: null,
    label: null,
    custom: false,
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // ── muat sesi + data referensi ────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    // Dibaca sebelum klien Supabase menghapus token dari address bar.
    const dariEmail = dibukaDariLinkEmail();
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) {
        router.replace(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.onboarding)}`);
        return;
      }
      // Tab layar verifikasi masih terbuka? Biar ia yang melanjutkan
      // (lib/verifikasiTab); tab ini cukup memberi tahu.
      if (dariEmail && (await umumkanTerverifikasi())) {
        if (!alive) return;
        setDiambilTabLain(true);
        setReady(true);
        return;
      }
      // Link verifikasi email mendarat di sini. Yang sudah pernah menuntaskan
      // onboarding tidak perlu mengisinya lagi — langsung ke layar utama.
      if (await sudahOnboarding(data.session.user.id)) {
        router.replace(HOME_AFTER_ONBOARDING);
        return;
      }
      if (!alive) return;
      setUserId(data.session.user.id);
      setNamaAkun(rapikanNama(String(data.session.user.user_metadata?.full_name ?? "")));

      try {
        const [lv, rl, sk] = await Promise.all([
          getEducationLevels(),
          getStepRules(),
          getSmkPrograms(),
        ]);
        if (!alive) return;
        setLevels(lv);
        setRules(rl);
        setSmk(sk);
      } catch {
        if (!alive) return;
        // Paling sering karena migration 0005 belum dijalankan. Katakan apa
        // adanya, jangan tampilkan layar kosong tanpa penjelasan.
        setLoadError(
          "Data pendidikan belum tersedia di server. Pastikan migration terbaru sudah dijalankan."
        );
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  const levelOptions: ChipOption[] = useMemo(
    () => levels.map((l) => ({ value: l.code, label: l.level_name })),
    [levels]
  );

  const rule = ruleFor(rules, level, status);
  // Kelas/semester selalu ditampilkan, tetapi pudar saat "sudah lulus"
  // dicentang. Bidang mana yang tampil ditentukan aturan untuk yang masih studi.
  const ruleStudi = ruleFor(rules, level, "sedang_studi");
  const majorKind = majorKindForLevel(level);

  /**
   * Ganti jenjang berarti jawaban turunannya tidak berlaku lagi.
   *
   * Ini bukan kerapian belaka: constraint di database menolak baris seperti
   * "SMA punya jurusan SMK". Kalau sisa jawaban lama tidak dibersihkan, user
   * akan melihat error simpan yang tidak ada hubungannya dengan apa yang baru
   * saja dia klik.
   */
  const changeLevel = useCallback((next: string) => {
    setLevel(next as LevelCode);
    setSmkConcentrationId(null);
    setStudyProgram({ id: null, label: null, custom: false });
    setGrade(null);
    setSemester(null);
  }, []);

  const changeStatus = useCallback((next: GraduationStatus) => {
    setStatus(next);
    setGrade(null);
    setSemester(null);
  }, []);

  const perluNama = namaAkun === "";
  const namaError = perluNama ? galatNama(nama) : null;

  // ── syarat lanjut per langkah ─────────────────────────────────────────────
  const step1Complete =
    namaError === null &&
    level !== null &&
    (majorKind === null ||
      (majorKind === "smk_concentration" && smkConcentrationId !== null) ||
      (majorKind === "study_program" && (studyProgram.id !== null || !!studyProgram.label)));

  const step2Complete =
    (!rule?.needs_grade || grade !== null) &&
    (!rule?.needs_semester || semester !== null);

  const labelOf = (code: LevelCode | null) =>
    levels.find((l) => l.code === code)?.level_name ?? "—";

  /**
   * Nilai kolom "Jurusan / Program Studi" di layar review.
   *
   * SMP dan SMA tidak punya jurusan, dan desain menampilkan "Umum" di sana —
   * bukan baris yang dihilangkan. Barisnya selalu ada supaya grid dua kolom di
   * desktop tetap seimbang dan user melihat semua yang tersimpan tentang dia,
   * termasuk yang kosong.
   */
  const majorLabel = () => {
    if (majorKind === "smk_concentration") {
      const c = smk
        .flatMap((p) => p.concentrations)
        .find((x) => x.id === smkConcentrationId);
      return c?.name_id ?? "-";
    }
    if (majorKind === "study_program") {
      return studyProgram.label ?? "-";
    }
    return "Umum";
  };

  const isSchoolLevel = level === "SMP" || level === "SMA" || level === "SMK";

  /** Kelas untuk siswa, Semester untuk mahasiswa; tidak ada kalau sudah lulus. */
  const periodRow = () => {
    if (status === "sudah_lulus") return [];
    return [periodValue()];
  };
  const periodValue = () => {
    if (isSchoolLevel) {
      return { label: "Kelas saat ini", value: grade ? `Kelas ${grade}` : "-" };
    }
    if (!semester) return { label: "Semester saat ini", value: "-" };
    return {
      label: "Semester saat ini",
      value: semester === "akhir" ? "Semester Akhir" : `Semester ${semester}`,
    };
  };

  /** Ringkasan yang sama di layar review dan layar selesai. */
  const summaryRows = () => [
    ...(perluNama ? [{ label: "Nama Lengkap", value: rapikanNama(nama) || "-" }] : []),
    { label: "Jenjang Pendidikan", value: labelOf(level) },
    { label: "Jurusan / Program Studi", value: majorLabel() },
    {
      label: "Status Saat Ini",
      value: status === "sudah_lulus" ? "Sudah lulus" : "Sedang menempuh studi",
    },
    ...periodRow(),
  ];

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    setSaveError(null);
    try {
      await saveEducation(userId, {
        level: level as LevelCode,
        status,
        gradeLevel: grade ? Number(grade) : null,
        semester: semester && semester !== "akhir" ? Number(semester) : null,
        isFinalSemester: semester === "akhir",
        smkConcentrationId,
        studyProgramId: studyProgram.id,
        studyProgramCustom: studyProgram.custom ? studyProgram.label : null,
        // Nama dari pendaftaran disalin ke profil di sini, supaya profil jadi
        // satu-satunya tempat nama itu dibaca dan diubah.
        fullName: namaAkun || rapikanNama(nama),
      });
      lacak("onboarding_selesai");
      setStep(4);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Gagal menyimpan. Coba lagi sebentar."
      );
    } finally {
      setSaving(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────
  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#7033FF] motion-reduce:animate-none" />
      </div>
    );
  }

  if (diambilTabLain) {
    return (
      <div className="flex flex-1 flex-col bg-white">
        <AuthBrandHeader />
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center justify-center px-5 pb-16 text-center">
          <OnboardingIllustration name="done" className="h-auto w-[220px]" priority />
          <h1 className="mt-6 text-xl font-bold text-slate-900">Email kamu sudah terverifikasi ✓</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#525252]">
            Lanjutkan di tab sebelumnya — halaman itu sudah otomatis pindah ke langkah berikutnya.
            Tab ini boleh kamu tutup.
          </p>
          <button
            type="button"
            onClick={() => {
              window.close();
              window.setTimeout(() => setTutupDitolak(true), 300);
            }}
            className="mt-7 w-full cursor-pointer rounded-full bg-[#7033FF] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#5f27e6]"
          >
            Tutup tab ini
          </button>
          {tutupDitolak && (
            <p className="mt-3 text-xs leading-relaxed text-[#525252]">
              Peramban tidak mengizinkan tab ini ditutup otomatis. Tutup lewat tombol × di tab,
              lalu kembali ke tab Navika sebelumnya.
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.replace(ROUTES.onboarding)}
            className="mt-3 cursor-pointer text-sm font-semibold text-[#7033FF] hover:underline"
          >
            Lanjut di tab ini saja
          </button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-1 flex-col bg-white">
        <AuthBrandHeader />
        <div className="mx-auto w-full max-w-[560px] px-5">
          <div className="flex gap-3 rounded-xl bg-red-50 px-5 py-4 text-sm text-[#E54B4F]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{loadError}</p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 4) {
    return (
      <div className="flex flex-1 flex-col bg-white lg:bg-[#CBD5E1]">
        <AuthBrandHeader />

        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-4 sm:px-6 lg:mb-12 lg:max-w-[600px] lg:flex-none lg:px-0">
          <div className="flex flex-1 flex-col lg:flex-none lg:rounded-2xl lg:bg-white lg:p-8 lg:shadow-lg">
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center lg:flex-none lg:py-0">
              <OnboardingIllustration
                name="done"
                className="h-auto w-[260px] sm:w-[300px] lg:w-[320px]"
                priority
              />
              <h1 className="mt-8 text-xl font-bold text-slate-900 sm:text-2xl">
                Yay! Data kamu tersimpan 🎉
              </h1>
              <p className="mx-auto mt-3 max-w-[420px] text-sm leading-relaxed text-[#525252]">
                Terima kasih! Langkah berikutnya: kenali minat dan kebiasaanmu lewat Career
                Discovery, supaya Navika bisa menyarankan profesi yang paling cocok.
              </p>

              <dl className="mt-8 w-full text-left">
                {summaryRows().map((row) => (
                  <div key={row.label} className="border-b border-slate-200 py-3">
                    <dt className="text-sm text-[#525252]">{row.label}</dt>
                    <dd className="mt-0.5 text-sm font-bold text-slate-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Di desktop tombolnya menyatu di dalam kartu, bukan bilah footer
                terpisah seperti langkah 1-3.

                Tombol utamanya Career Discovery, bukan Dashboard: di usability
                test November 2026 dua dari lima partisipan tidak menemukan
                pintu Career Discovery di Explore. Explore tetap satu ketukan. */}
            <div className="sticky bottom-0 -mx-4 space-y-2.5 bg-[#F1EBFF] px-4 py-4 sm:static sm:mx-0 sm:rounded-xl sm:px-6 lg:mt-7 lg:bg-transparent lg:p-0">
              {/* Hanya di desktop tombolnya menyempit dan terpusat (C-01); di
                  mobile dan tablet ia melebar penuh di dalam bilah lilac. */}
              <button
                type="button"
                onClick={() => router.push(ROUTES.careerDna)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#7033FF] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#5f27e6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7033FF] lg:mx-auto lg:w-auto lg:min-w-[320px] lg:px-8"
              >
                <Compass className="h-4 w-4" />
                Mulai Career Discovery
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => router.push(HOME_AFTER_ONBOARDING)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-[#7033FF] transition-colors hover:bg-white/60 lg:mx-auto lg:w-auto lg:min-w-[320px]"
              >
                Jelajahi profesi dulu
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const illustration = step === 1 ? "step1" : step === 2 ? "step2" : "step3";

  return (
    // Latar abu-abu hanya dari `lg`: di situ desain memakai kartu melayang.
    // Di mobile dan tablet halamannya putih penuh tanpa kartu.
    <div className="flex flex-1 flex-col bg-white lg:bg-[#CBD5E1]">
      <AuthBrandHeader />

      {step === 0 ? (
        <StartScreen onStart={() => setStep(1)} steps={STEPS} />
      ) : (
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-4 sm:max-w-[750px] sm:px-6 lg:mb-12 lg:max-w-[1120px] lg:px-0">
          <div className="flex flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:overflow-hidden lg:rounded-2xl lg:bg-white lg:shadow-lg">
            <StepSidebar step={step} steps={STEPS} illustration={illustration} />

            <div className="flex flex-1 flex-col lg:min-h-[620px]">
              <ProgressHeader step={step} steps={STEPS} illustration={illustration} />

              <div className="flex-1 space-y-8 py-7 lg:px-6">
                {step === 1 && (
                  <>
                    {perluNama && (
                      <div className="border-b border-slate-200 pb-7">
                        <label
                          htmlFor="nama-lengkap"
                          className="block text-lg font-bold text-slate-900 sm:text-xl"
                        >
                          Nama lengkap
                        </label>
                        <p id="nama-lengkap-ket" className="mt-1 text-sm text-[#525252]">
                          {NAMA_HINT}
                        </p>
                        <input
                          id="nama-lengkap"
                          type="text"
                          value={nama}
                          maxLength={NAMA_MAKS}
                          autoComplete="name"
                          onChange={(e) => setNama(e.target.value)}
                          onBlur={() => setNamaDisentuh(true)}
                          aria-describedby="nama-lengkap-ket"
                          aria-invalid={namaDisentuh && namaError !== null}
                          placeholder="Nama lengkap Kamu"
                          className="mt-4 w-full rounded-full border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#7033FF]"
                        />
                        {namaDisentuh && namaError && (
                          <p className="mt-2 text-sm text-[#E54B4F]">{namaError}</p>
                        )}
                      </div>
                    )}

                    <ChipGroup
                      name="jenjang"
                      legend="Jenjang pendidikan saat ini"
                      description="Pilih jenjang yang sedang kamu jalani. Sudah lulus? Pilih jenjang terakhirmu."
                      options={levelOptions}
                      value={level}
                      onChange={changeLevel}
                    />

                    {majorKind === "smk_concentration" && (
                      <div className="border-t border-slate-200 pt-7">
                        <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Jurusan</h2>
                        <p className="mt-1 text-sm text-[#525252]">
                          Pilih konsentrasi keahlian yang Kamu ambil.
                        </p>
                        {/* Dropdown, bukan deretan chip: konsentrasi SMK jumlahnya
                            ratusan, dan sebagai chip daftarnya memenuhi beberapa
                            layar. Dikelompokkan per program keahlian supaya yang
                            dicari cepat ketemu. */}
                        <div className="relative mt-4">
                          <select
                            aria-label="Jurusan SMK"
                            value={smkConcentrationId ?? ""}
                            onChange={(e) =>
                              setSmkConcentrationId(e.target.value ? Number(e.target.value) : null)
                            }
                            className={`w-full appearance-none rounded-full border border-slate-200 bg-white py-3 pl-4 pr-11 text-sm outline-none transition-colors focus:border-[#7033FF] ${
                              smkConcentrationId ? "text-slate-900" : "text-slate-400"
                            }`}
                          >
                            <option value="">Pilih jurusan</option>
                            {smk.map((p) => (
                              <optgroup key={p.code} label={p.name_id}>
                                {p.concentrations.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name_id}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                          <ChevronsUpDown
                            className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                            aria-hidden
                          />
                        </div>
                      </div>
                    )}

                    {majorKind === "study_program" && (
                      <div className="border-t border-slate-200 pt-7">
                        <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                          Program studi
                        </h2>
                        <p className="mt-1 text-sm text-[#525252]">
                          Pilih program studi yang Kamu ambil. Tidak ada di daftar? Ketik saja
                          namanya di kolom pencarian.
                        </p>
                        <div className="mt-4">
                          <StudyProgramCombobox value={studyProgram} onChange={setStudyProgram} />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {step === 2 && (
                  <>
                    <fieldset className="min-w-0">
                      <legend className="text-lg font-bold text-slate-900 sm:text-xl">
                        Status Saat Ini
                      </legend>
                      <p className="mt-1 text-sm text-[#525252]">
                        Apakah Kamu sudah lulus dari jenjang ini?
                      </p>
                      <label className="mt-4 inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-900">
                        <input
                          type="checkbox"
                          checked={status === "sudah_lulus"}
                          onChange={(e) => changeStatus(e.target.checked ? "sudah_lulus" : "sedang_studi")}
                          className="size-4 cursor-pointer rounded accent-[#7033FF]"
                        />
                        Ya, sudah lulus
                      </label>
                    </fieldset>

                    {ruleStudi?.needs_grade && (
                      <div className="border-t border-slate-200 pt-7">
                        <ChipGroup
                          name="kelas"
                          legend="Kelas saat ini"
                          description="Saat ini ada di kelas berapa?"
                          options={gradeOptions(level)}
                          value={grade}
                          onChange={setGrade}
                          disabled={status === "sudah_lulus"}
                        />
                      </div>
                    )}

                    {ruleStudi?.needs_semester && (
                      <div className="space-y-4 border-t border-slate-200 pt-7">
                        <ChipGroup
                          name="semester"
                          legend="Semester saat ini"
                          description="Pilih semester yang sedang kamu jalani."
                          options={SEMESTER_OPTIONS}
                          value={semester}
                          onChange={setSemester}
                          disabled={status === "sudah_lulus"}
                        />
                        <TipCallout muted={status === "sudah_lulus"}>
                          <strong className="font-bold">Tips:</strong> Sudah di tahap akhir kuliah
                          menunggu wisuda? Pilih{" "}
                          <strong className="font-bold">&ldquo;Semester Akhir&rdquo;</strong>.
                        </TipCallout>
                      </div>
                    )}
                  </>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    <ReviewCard
                      icon={BookMarked}
                      title="Pendidikan kamu"
                      subtitle="Informasi pendidikanmu saat ini"
                      rows={summaryRows()}
                    />

                    {saveError && (
                      <div className="flex gap-3 rounded-xl bg-red-50 px-5 py-4 text-sm text-[#E54B4F]">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                        <p>{saveError}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {step === 1 && (
                <StepFooter
                  primaryLabel="Lanjut ke Step 2"
                  onPrimary={() => setStep(2)}
                  primaryDisabled={!step1Complete}
                  onSecondary={() => setStep(0)}
                />
              )}
              {step === 2 && (
                <StepFooter
                  primaryLabel="Lanjut ke Step 3"
                  onPrimary={() => setStep(3)}
                  primaryDisabled={!step2Complete}
                  secondaryLabel="Step 1"
                  onSecondary={() => setStep(1)}
                />
              )}
              {step === 3 && (
                <StepFooter
                  primaryLabel="Simpan"
                  primaryIcon="check"
                  onPrimary={handleSave}
                  primaryBusy={saving}
                  secondaryLabel="Step 2"
                  onSecondary={() => setStep(2)}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
