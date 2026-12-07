import BerhentiEmailContent from "./BerhentiEmailContent";

/**
 * Tujuan tautan "Berhenti menerima email ini" di kaki ringkasan mingguan.
 * Dibuka tanpa login: tokennya sendiri yang jadi bukti.
 */
export default async function BerhentiEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const raw = (await searchParams).t;
  const token = Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");

  return <BerhentiEmailContent token={token} />;
}
