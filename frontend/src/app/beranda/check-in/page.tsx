import RequireAuth from "@/components/RequireAuth";
import CheckinView from "@/components/beranda/CheckinView";

export default function Page() {
  return (
    <RequireAuth pesan="Membuka check-in…">
      <CheckinView />
    </RequireAuth>
  );
}
