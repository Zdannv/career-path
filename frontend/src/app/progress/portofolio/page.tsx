import { redirect } from "next/navigation";
import RequireAuth from "@/components/RequireAuth";
import PortofolioView from "@/components/progress/PortofolioView";
import { FITUR } from "@/lib/fitur";
import { ROUTES } from "@/lib/routes";

export default function Page() {
  // Disiapkan untuk versi Premium (lib/fitur.ts).
  if (!FITUR.PORTOFOLIO) redirect(ROUTES.progress);
  return (
    <RequireAuth pesan="Menyusun portofolio…">
      <PortofolioView />
    </RequireAuth>
  );
}
