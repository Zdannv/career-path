import RequireAuth from "@/components/RequireAuth";
import RoadmapCetak from "@/components/roadmap/RoadmapCetak";

export default function Page() {
  return (
    <RequireAuth pesan="Menyusun roadmap…">
      <RoadmapCetak />
    </RequireAuth>
  );
}
