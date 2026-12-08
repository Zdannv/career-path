"use client";

/**
 * Galat di kerangka paling luar (layout akar).
 *
 * Berkas ini menggantikan layout akar saat aktif, jadi ia membawa <html> dan
 * <body> sendiri dan TIDAK mendapat globals.css maupun huruf aplikasi. Karena
 * itu gayanya ditulis langsung di elemen, dan isinya sengaja sesederhana
 * mungkin: tidak ada komponen aplikasi yang boleh ikut gagal di sini.
 */

import { useEffect } from "react";

export default function GalatAkar({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          padding: 24,
          textAlign: "center",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          background: "#F8FAFC",
          color: "#0F172A",
        }}
      >
        <title>Ada kendala · Navika</title>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Navika gagal dimuat</h1>
        <p style={{ margin: 0, maxWidth: 360, fontSize: 14, lineHeight: 1.6, color: "#64748B" }}>
          Datamu aman. Coba muat ulang halaman ini.
        </p>
        <button
          type="button"
          onClick={() => unstable_retry()}
          style={{
            marginTop: 8,
            padding: "10px 22px",
            border: 0,
            borderRadius: 999,
            background: "#7C3AED",
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Coba lagi
        </button>
        {error.digest && (
          <p style={{ margin: 0, fontSize: 11.5, color: "#94A3B8" }}>Kode galat: {error.digest}</p>
        )}
      </body>
    </html>
  );
}
