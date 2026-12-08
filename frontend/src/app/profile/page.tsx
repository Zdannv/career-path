import { Suspense } from "react";
import RequireAuth from "@/components/RequireAuth";
import ProfilView from "@/components/profil/ProfilView";

export default function Page() {
  return (
    <RequireAuth pesan="Membuka profil…">
      {/* useSearchParams (?tab=) menuntut batas Suspense saat halaman dipra-render. */}
      <Suspense fallback={<div className="min-h-screen bg-white" />}>
        <ProfilView />
      </Suspense>
    </RequireAuth>
  );
}
