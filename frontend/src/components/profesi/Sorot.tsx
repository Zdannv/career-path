/**
 * Menebalkan bagian teks yang cocok dengan yang diketik.
 *
 * Dipakai saran pencarian di Explore dan layar pencarian, supaya orang
 * langsung melihat kenapa sebuah profesi muncul untuk ketikannya.
 */
export default function Sorot({ teks, kata }: { teks: string; kata: string }) {
  const k = kata.trim();
  const i = k ? teks.toLowerCase().indexOf(k.toLowerCase()) : -1;
  if (i < 0) return <>{teks}</>;
  return (
    <>
      {teks.slice(0, i)}
      <strong className="font-bold text-violet-700">{teks.slice(i, i + k.length)}</strong>
      {teks.slice(i + k.length)}
    </>
  );
}
