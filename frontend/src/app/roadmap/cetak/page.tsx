import { redirect } from "next/navigation";
import RequireAuth from "@/components/RequireAuth";
import RoadmapCetak from "@/components/roadmap/RoadmapCetak";
import { FITUR } from "@/lib/fitur";
import { ROUTES } from "@/lib/routes";

export default function Page() {
  // Disiapkan untuk versi Premium (lib/fitur.ts).
  if (!FITUR.CETAK_ROADMAP) redirect(ROUTES.roadmap);
  return (
    <RequireAuth pesan="Menyusun roadmap…">
      <RoadmapCetak />
    </RequireAuth>
  );
}
