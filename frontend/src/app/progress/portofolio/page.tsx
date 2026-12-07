import RequireAuth from "@/components/RequireAuth";
import PortofolioView from "@/components/progress/PortofolioView";

export default function Page() {
  return (
    <RequireAuth pesan="Menyusun portofolio…">
      <PortofolioView />
    </RequireAuth>
  );
}
