import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Adapter OpenNext untuk Cloudflare Workers (docs/RUNBOOK-CLOUDFLARE.md).
 *
 * Halaman statis disajikan dari aset hasil build. Navika tidak memakai ISR
 * atau revalidate, jadi tidak perlu cache R2 (yang berbayar per pemakaian):
 * halaman dinamis dirender ulang setiap dibuka, sama seperti di Vercel.
 * Kalau nanti ada halaman dengan `revalidate`, ganti ke r2IncrementalCache.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
