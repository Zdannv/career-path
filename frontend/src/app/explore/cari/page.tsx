import { Suspense } from "react";
import RequireAuth from "@/components/RequireAuth";
import PencarianView from "@/components/profesi/PencarianView";

/** Pencarian profesi beserta lembar Filters. */
export default function Page() {
  return (
    <RequireAuth pesan="Menyiapkan pencarian…">
      {/* useSearchParams (?q=) menuntut batas Suspense saat halaman dipra-render. */}
      <Suspense fallback={<div className="min-h-screen bg-white" />}>
        <PencarianView />
      </Suspense>
    </RequireAuth>
  );
}
