import RequireAuth from "@/components/RequireAuth";
import ReviewView from "@/components/review/ReviewView";

export default function Page() {
  return (
    <RequireAuth pesan="Membuka antrean review…">
      <ReviewView />
    </RequireAuth>
  );
}
