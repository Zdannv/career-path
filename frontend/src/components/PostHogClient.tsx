"use client";

/**
 * Menyalakan analitik sekali di akar aplikasi.
 *
 * Aturan apa yang dicatat dan apa yang tidak ada di lib/analitik.ts. Tanpa
 * NEXT_PUBLIC_POSTHOG_KEY komponen ini tidak berbuat apa-apa.
 */

import { useEffect } from "react";
import { mulaiAnalitik } from "@/lib/analitik";

export default function PostHogClient() {
  useEffect(() => {
    mulaiAnalitik();
  }, []);

  return null;
}
