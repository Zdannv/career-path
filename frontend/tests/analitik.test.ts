import posthog from "posthog-js";
import { describe, expect, it, vi } from "vitest";
import { alamatAman } from "@/lib/analitik";

/**
 * Yang dijaga di sini adalah janji di Kebijakan Privasi: analitik tidak
 * membawa email, token sesi, maupun kode sertifikat ke pihak ketiga.
 */

const KODE = "NVK-1A2B-3C4D-5E6F-7A8B";

describe("alamatAman", () => {
  it("membuang query, tempat /verifikasi membawa alamat email", () => {
    expect(alamatAman("https://navika.example/verifikasi?email=siti%40contoh.id")).toBe(
      "https://navika.example/verifikasi",
    );
  });

  it("membuang hash, tempat link verifikasi dan reset sandi membawa token sesi", () => {
    expect(alamatAman("https://navika.example/reset-sandi#access_token=rahasia&type=recovery")).toBe(
      "https://navika.example/reset-sandi",
    );
  });

  it("menyamarkan kode sertifikat, karena memegang kodenya adalah izinnya", () => {
    expect(alamatAman(`https://navika.example/sertifikat/${KODE}`)).toBe(
      "https://navika.example/sertifikat/[kode]",
    );
    expect(alamatAman(`/sertifikat/${KODE}?dari=email`)).toBe("/sertifikat/[kode]");
  });

  it("menangani path tanpa domain", () => {
    expect(alamatAman("/verifikasi?email=siti%40contoh.id#x")).toBe("/verifikasi");
    expect(alamatAman("/sertifikat")).toBe("/sertifikat");
    expect(alamatAman("/explore/12")).toBe("/explore/12");
  });
});

/** Memuat ulang modul supaya kunci dibaca dari lingkungan tes ini. */
async function muatAnalitik() {
  vi.resetModules();
  return import("@/lib/analitik");
}

describe("mulaiAnalitik dan lacak", () => {
  it("tanpa kunci tidak menyalakan PostHog dan tidak mengirim apa pun", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    vi.stubGlobal("window", {});
    const init = vi.spyOn(posthog, "init").mockReturnValue(posthog);
    const kirim = vi.spyOn(posthog, "capture").mockReturnValue(undefined);

    const { mulaiAnalitik, lacak } = await muatAnalitik();
    mulaiAnalitik();
    lacak("quest_selesai", { tahap: "EKSPLORASI" });
    await new Promise((r) => setTimeout(r, 20));

    expect(init).not.toHaveBeenCalled();
    expect(kirim).not.toHaveBeenCalled();
  });

  it("dengan kunci menyala tanpa autocapture, tanpa rekaman sesi, dan tanpa cookie", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "kunci-uji");
    vi.stubGlobal("window", {});
    const init = vi.spyOn(posthog, "init").mockReturnValue(posthog);

    const { mulaiAnalitik } = await muatAnalitik();
    mulaiAnalitik();
    mulaiAnalitik();

    // Pustakanya dimuat belakangan (import dinamis), jadi init menyusul.
    await vi.waitFor(() => expect(init).toHaveBeenCalled());
    expect(init).toHaveBeenCalledTimes(1);
    const [kunci, opsi] = init.mock.calls[0];
    expect(kunci).toBe("kunci-uji");
    expect(opsi).toMatchObject({
      autocapture: false,
      disable_session_recording: true,
      person_profiles: "identified_only",
      persistence: "localStorage",
    });
  });

  it("menyaring setiap alamat di dalam peristiwa sebelum dikirim", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "kunci-uji");
    vi.stubGlobal("window", {});
    const init = vi.spyOn(posthog, "init").mockReturnValue(posthog);

    const { mulaiAnalitik } = await muatAnalitik();
    mulaiAnalitik();
    await vi.waitFor(() => expect(init).toHaveBeenCalled());

    const saring = init.mock.calls[0][1]?.before_send;
    if (typeof saring !== "function") throw new Error("before_send harus berupa fungsi");

    const peristiwa = {
      uuid: "uji",
      event: "$pageview",
      properties: {
        $current_url: "https://navika.example/verifikasi?email=siti%40contoh.id",
        $referrer: "https://navika.example/reset-sandi#access_token=rahasia",
        $pathname: `/sertifikat/${KODE}`,
        tahap: "EKSPLORASI",
        jumlah: 3,
      },
      $set: { $current_url: `https://navika.example/sertifikat/${KODE}?x=1` },
      $set_once: { $initial_current_url: "https://navika.example/verifikasi?email=siti%40contoh.id" },
    };
    const hasil = saring(peristiwa);

    expect(hasil?.properties).toEqual({
      $current_url: "https://navika.example/verifikasi",
      $referrer: "https://navika.example/reset-sandi",
      $pathname: "/sertifikat/[kode]",
      tahap: "EKSPLORASI",
      jumlah: 3,
    });
    expect(hasil?.$set).toEqual({ $current_url: "https://navika.example/sertifikat/[kode]" });
    expect(hasil?.$set_once).toEqual({ $initial_current_url: "https://navika.example/verifikasi" });
    expect(JSON.stringify(hasil)).not.toMatch(/contoh\.id|rahasia|NVK-/);
  });
});
