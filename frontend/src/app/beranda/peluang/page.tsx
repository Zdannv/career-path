import RequireAuth from "@/components/RequireAuth";
import PeluangView from "@/components/beranda/PeluangView";

export default function Page() {
  return (
    <RequireAuth pesan="Membuka peluang…">
      <PeluangView />
    </RequireAuth>
  );
}
