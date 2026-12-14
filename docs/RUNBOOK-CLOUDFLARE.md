# Runbook: pindah ke Cloudflare dan domain navigasikarir.id

Frontend Navika (Next.js) berpindah dari Vercel ke **Cloudflare Workers**
lewat adapter [OpenNext](https://opennext.js.org/cloudflare), dengan domain
**navigasikarir.id** (dibeli di Hostinger). Supabase, Groq, Resend, dan
PostHog tidak berubah.

Kenapa pindah: paket gratis Vercel (Hobby) hanya untuk pemakaian pribadi
non-komersial, sedangkan Navika produk perusahaan. Di Vercel itu berarti paket
Pro, $20 per orang per bulan.

## Biaya

Dicek 14 Desember 2026 di halaman harga Cloudflare.

| Bagian | Gratis | Kalau lewat |
|---|---|---|
| Workers Free | 100.000 request per hari, 10 ms waktu prosesor per request | Request ditolak (galat 1027 / 1102), tidak ditagih |
| Workers Paid | $5 per bulan per akun: 10 juta request dan 30 juta ms prosesor per bulan | $0,30 per juta request, $0,02 per juta ms prosesor |
| Berkas statis (JS, CSS, gambar, halaman yang sudah jadi saat build) | Tanpa batas, tidak dihitung sebagai request Worker | - |
| Optimasi gambar (`next/image`) | 5.000 transformasi unik per bulan | Transformasi baru ditolak (galat 9422) sampai bulan berganti; paket gratis tidak ditagih |
| DNS, SSL, CDN | Gratis | - |

Perkiraan untuk Navika:
- **Optimasi gambar:** ada 70 gambar di `public/`. Kalau tiap gambar dipakai di
  sekitar 10 lebar, totalnya sekitar 700 transformasi per bulan, masih jauh di
  bawah 5.000.
- **Batas 10 ms:** sebagian besar halaman sudah jadi saat build, jadi tidak
  terkena batas ini. Yang dirender saat dibuka (detail profesi, halaman quest,
  rute API) bisa saja melewatinya. Untuk uji coba paket gratis cukup; untuk
  rilis resmi pakai Workers Paid.

## Yang sudah disiapkan di repo

- Next 16.5.1. Adapter terbaru mensyaratkan Next 16.4.5 ke atas.
- `frontend/wrangler.jsonc`: nama Worker `navika`, binding gambar, dan log.
- `frontend/open-next.config.ts`: cache untuk halaman statis, tanpa R2.
- Skrip `npm run preview`, `deploy`, dan `upload` di `frontend/package.json`.
- CI GitHub ikut mem-build versi Cloudflare (langkah "Build Cloudflare").
- Jadwal email mingguan versi GitHub Actions
  (`.github/workflows/ringkasan-mingguan.yml`). Diam sampai dinyalakan.
- Build di Cloudflare sengaja gagal kalau `NEXT_PUBLIC_SITE_URL` kosong.

Vercel tetap jalan seperti biasa selama pindahan. Kode yang sama dibangun di
keduanya.

## Langkah

### 1. Akun Cloudflare dan domain

1. Daftar di dash.cloudflare.com.
2. Pilih **Add a domain**, isi `navigasikarir.id`, lalu pilih paket **Free**.
3. Cloudflare memindai DNS lama dan memberi **dua nameserver**, misalnya
   `xxx.ns.cloudflare.com` dan `yyy.ns.cloudflare.com`.

### 2. Ganti nameserver di Hostinger

1. Buka Hostinger > Domain > navigasikarir.id > **DNS/Nameserver**.
2. Pilih ubah nameserver, lalu isi dua nameserver dari Cloudflare.
3. Tunggu sampai Cloudflare menandai domain **Active**. Untuk domain `.id`
   biasanya beberapa jam, paling lama sekitar 24 jam. Cloudflare juga mengirim
   email saat domainnya aktif.

Selama menunggu, langkah 3 dan 4 sudah bisa dikerjakan.

### 3. Buat Worker dari repo GitHub

Workers & Pages > **Create** > **Import a repository** > pilih
`Zdannv/career-path`. Isi:

| Isian | Nilai |
|---|---|
| Project name | `navika` (harus sama dengan `name` di `wrangler.jsonc`) |
| Production branch | `master` |
| Root directory | `frontend` |
| Build command | kosongkan (skrip deploy sudah mem-build) |
| Deploy command | `npm run deploy` |
| Builds for non-production branches | matikan (`master` dan branch kerja di-push bersamaan, jadi build ganda tidak berguna) |

Deploy pertama **akan gagal** dengan pesan `NEXT_PUBLIC_SITE_URL belum
diisi`. Itu memang disengaja; lanjutkan ke langkah 4, lalu **Retry build**.

### 4. Isi variabel

Nilainya sama dengan yang sekarang ada di Vercel (Vercel > Settings >
Environment Variables). Jangan disalin ke chat, berkas, atau git.

**Build variables.** Settings > Build > **Variables and secrets**. Dibaca
saat build dan ditanam ke halaman:

| Nama | Isi |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | kunci anon/publishable |
| `NEXT_PUBLIC_SITE_URL` | `https://navigasikarir.id` |
| `NEXT_PUBLIC_POSTHOG_KEY` | kalau sudah punya |
| `NEXT_PUBLIC_POSTHOG_HOST` | opsional |

**Runtime secrets.** Settings > **Variables and Secrets**, jenis **Secret**.
Dibaca server saat jalan:

| Nama | Isi |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | kunci service role |
| `GROQ_API_KEY` | kunci Groq |
| `GROQ_MODEL` | opsional |
| `RESEND_API_KEY` | kunci Resend |
| `EMAIL_FROM` | sementara tetap `…@zdann.me`; ganti di langkah 7 |
| `EMAIL_REPLY_TO` | opsional |
| `CRON_SECRET` | sama dengan di Vercel |

Setelah semuanya terisi, **Retry build**. Kalau berhasil, Navika bisa dibuka
di `https://navika.<nama-akun>.workers.dev`.

**Uji di alamat itu:** halaman awal, login dengan akun uji, buka satu grup
quest (Bekal tampil), dan kartu "Kilat hari ini".

Link di email verifikasi dan reset sandi sudah menunjuk ke
`navigasikarir.id`. Link itu baru jalan setelah langkah 5 dan 6.

### 5. Pasang domain

1. Worker `navika` > Settings > **Domains & Routes** > **Add** > **Custom
   domain** > `navigasikarir.id`. DNS dan sertifikat dibuat otomatis.
2. Untuk `www`, arahkan ke domain utama:
   - DNS > Add record: tipe `A`, nama `www`, isi `192.0.2.1`, **Proxied**
     (alamat itu hanya pengisi; permintaan tidak pernah sampai ke sana).
   - Rules > **Redirect Rules** > Create rule dari template **Redirect from
     WWW to root**.

### 6. Supabase

Authentication > **URL Configuration**:

- Ganti **Site URL** ke `https://navigasikarir.id`.
- Tambahkan `https://navigasikarir.id/**` ke **Redirect URLs**.
- Biarkan alamat Vercel di daftar itu sampai langkah 10, supaya link di email
  lama tetap jalan.

### 7. Email dari domain sendiri (disarankan)

Saat ini email dikirim dari `zdann.me`.

1. Resend > Domains > **Add domain** > `navigasikarir.id`.
2. Masukkan record yang diminta Resend (TXT/MX untuk DKIM dan SPF) ke DNS
   Cloudflare dengan status **DNS only**, bukan Proxied. Lalu **Verify**.
3. Ganti secret `EMAIL_FROM` di Cloudflare, misalnya
   `Navika <halo@navigasikarir.id>`.
4. Supabase > Authentication > **SMTP Settings**: ganti alamat pengirim ke
   domain yang sama.
5. Opsional: Cloudflare **Email Routing** (gratis) untuk menerima email ke
   `halo@navigasikarir.id` dan meneruskannya ke Gmail. Record MX-nya ada di
   domain utama, sedangkan record kirim Resend ada di subdomain, jadi
   keduanya tidak bentrok.

### 8. Jadwal email mingguan

Ikuti bagian "GitHub Actions" di `docs/RUNBOOK-RINGKASAN-MINGGUAN.md`:
secret `CRON_SECRET` dan variabel `SITUS_URL=https://navigasikarir.id` di
GitHub, lalu coba sekali dengan **Run workflow**.

### 9. Uji akhir di navigasikarir.id

Pakai akun uji:

- daftar akun baru dan klik link verifikasi di email;
- lupa sandi;
- onboarding;
- satu grup quest (Bekal dan Mentor);
- kartu kilat di Beranda;
- Profil > Notifikasi.

Bagikan juga link ke WhatsApp untuk mengecek gambar pratinjaunya.

Kalau ada yang error: Worker `navika` > **Logs** (Workers Logs).

### 10. Lepas Vercel

1. Biarkan Vercel jalan 1–2 minggu, karena email yang sudah terkirim masih
   berisi link ke alamat Vercel.
2. Setelah itu hapus atau jeda proyek Vercel.
3. Hapus alamat Vercel dari Redirect URLs Supabase.
4. Hapus `frontend/vercel.json`. Jadwal emailnya sudah digantikan GitHub
   Actions.

## Kembali ke Vercel kalau perlu

Selama langkah 10 belum dijalankan, Vercel masih hidup dengan kode yang sama:

1. Kembalikan Site URL Supabase ke alamat Vercel.
2. Kalau domain ingin tetap dipakai, tambahkan `navigasikarir.id` di Vercel >
   Domains.
3. Lepas custom domain dari Worker, lalu buat record DNS di Cloudflare sesuai
   petunjuk Vercel.

## Sehari-hari

- **Pengembangan:** tetap `npm run dev`.
- **Menguji di runtime Cloudflare di laptop:** `npm run preview`, lalu buka
  `http://localhost:8787`.
- **Deploy:** cukup push ke `master`; Cloudflare dan Vercel sama-sama
  membangunnya.
- **Jangan menjalankan `npm run deploy` dari laptop.** Build lokal ikut
  membaca `.env.local`, jadi deploy hanya lewat push ke GitHub.
- **Saat menaikkan versi Next:** cek dulu rentang `next` yang didukung
  `@opennextjs/cloudflare`. Langkah "Build Cloudflare" di CI akan gagal kalau
  versinya tidak cocok.
