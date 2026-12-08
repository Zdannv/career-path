import { ImageResponse } from "next/og";

/**
 * Gambar pratinjau saat tautan Navika dibagikan (WhatsApp, LinkedIn, X).
 *
 * Digambar dari kode saat build, bukan berkas gambar: teksnya sama dengan
 * puncak landing, jadi kalau kalimat di sana berubah cukup ubah di sini juga.
 * Hurufnya huruf bawaan next/og (satu ketebalan), karena itu penekanan dibuat
 * lewat ukuran dan warna, bukan lewat huruf tebal.
 */
export const alt = "Navika: temukan profesi impianmu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LANGKAH = ["Career DNA", "Roadmap", "Quest", "Sertifikat"];

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #2B1170 0%, #4B21B5 55%, #7033FF 100%)",
          color: "#FFFFFF",
        }}
      >
        {/* Lockup yang sama dengan bar atas: "Navika | Career path journey".
            Ditulis sebagai teks; berkas logo yang ada terlalu kecil untuk
            diperbesar ke ukuran ini tanpa pecah. */}
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", fontSize: 44, letterSpacing: -0.5 }}>Navika</div>
          <div style={{ display: "flex", width: 2, height: 34, background: "rgba(255,255,255,0.4)" }} />
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.75)" }}>
            Career path journey
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", fontSize: 92, lineHeight: 1.05, letterSpacing: -2.5 }}>
            Temukan Profesi Impianmu.
          </div>
          <div
            style={{
              display: "flex",
              maxWidth: 900,
              fontSize: 32,
              lineHeight: 1.4,
              color: "rgba(255,255,255,0.86)",
            }}
          >
            Kenali dirimu, pilih profesi yang cocok, lalu jalani roadmap langkah demi langkah.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {LANGKAH.map((teks) => (
            <div
              key={teks}
              style={{
                display: "flex",
                padding: "10px 24px",
                borderRadius: 999,
                fontSize: 26,
                background: "rgba(255,255,255,0.14)",
                border: "1px solid rgba(255,255,255,0.3)",
              }}
            >
              {teks}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
