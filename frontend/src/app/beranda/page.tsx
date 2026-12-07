import RequireAuth from "@/components/RequireAuth";
import BerandaView from "@/components/beranda/BerandaView";

export default function Page() {
  return (
    <RequireAuth pesan="Menyiapkan Beranda…">
      <BerandaView />
    </RequireAuth>
  );
}
