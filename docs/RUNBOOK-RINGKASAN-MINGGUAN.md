# Ringkasan mingguan lewat email

## Apa ini

Satu email tiap Senin untuk pengguna yang **menyalakannya sendiri** (kartu di
Beranda atau sakelar di Profil → Notifikasi). Isinya sama dengan Beranda:
satu langkah berikutnya, tenggat terdekat, dan ajakan check-in kalau semester
sudah berganti.

Ini satu-satunya bagian Navika yang mendatangi pengguna. Notifikasi lain hidup
di dalam aplikasi, jadi hanya terlihat oleh orang yang sudah membukanya.

Bawaannya **mati**. Sebelum langkah di bawah selesai, tidak ada email yang
terkirim dan tidak ada yang rusak: sakelarnya tetap bisa dinyalakan pengguna,
hanya belum ada yang mengirim.

## Bagian-bagiannya

| Bagian | Letak | Tugas |
|---|---|---|
| Preferensi dan antrean | `supabase/migrations/0056_ringkasan_email.sql` | Siapa yang dikirimi pekan ini dan apa isinya |
| Pengirim | `frontend/src/app/api/ringkasan-mingguan/route.ts` | Mengambil antrean, mengirim lewat Resend, mencatat hasil |
| Isi email | `frontend/src/lib/emailRingkasan.ts` | Subjek, HTML, dan teks polos |
| Berhenti langganan | `/berhenti-email` dan `/api/berhenti-email` | Tautan di kaki email dan tombol bawaan Gmail |

Database yang memutuskan penerimanya. Seseorang **tidak** dikirimi kalau:

- belum menyalakan ringkasan mingguan,
- emailnya belum terverifikasi,
- sudah dikirimi pekan ini (satu email per orang per pekan),
- tidak ada aktivitas apa pun 60 hari terakhir.

## Memasang

### 1. Jalankan migrasi

`0052` sampai `0056`, berurutan. Lihat `RUNBOOK-MIGRATION.md`.

### 2. Siapkan pengirim di Resend

Domain pengirim harus terverifikasi (SPF dan DKIM). Kalau SMTP Supabase sudah
memakai Resend (`RUNBOOK-EMAIL.md`), domain dan kunci API yang sama bisa
dipakai.

Belum punya domain? `onboarding@resend.dev` bisa dipakai untuk mencoba, tetapi
Resend hanya mengantarnya ke alamat email pemilik akun Resend itu sendiri.

### 3. Isi variabel lingkungan di hosting

| Nama | Isi |
|---|---|
| `CRON_SECRET` | Teks acak panjang. Buat dengan `openssl rand -hex 32` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → `service_role` |
| `RESEND_API_KEY` | Resend → API Keys |
| `EMAIL_FROM` | Misalnya `Navika <halo@domainmu.id>`. Domainnya harus terverifikasi di Resend; alamat Gmail tidak bisa dipakai di sini |
| `EMAIL_REPLY_TO` | Opsional. Tujuan balasan, boleh alamat mana pun (misalnya Gmail tim) |
| `NEXT_PUBLIC_SITE_URL` | Sudah ada. Wajib berisi domain produksi lengkap dengan `https://`, karena tautan di email dibangun dari sini |

Keempat nilai pertama **tidak boleh** diberi awalan `NEXT_PUBLIC_`. Kunci
`service_role` melewati seluruh RLS; kalau sampai ke peramban, siapa pun bisa
membaca data semua pengguna.

Setelah diisi, deploy ulang supaya nilainya terbaca.

### 4. Coba sekali dengan tangan

Nyalakan ringkasan mingguan di akunmu sendiri, lalu:

```bash
curl -X POST "https://<domain>/api/ringkasan-mingguan" -H "Authorization: Bearer <CRON_SECRET>"
```

Jawaban yang diharapkan:

```json
{ "pekan": "2026-W50", "diambil": 1, "terkirim": 1, "gagal": 0, "ditunda": 0, "sisa": false }
```

| Jawaban | Artinya |
|---|---|
| `503` dengan `kurang: [...]` | Variabel lingkungan yang disebut belum terisi |
| `401` | `CRON_SECRET` di perintah tidak sama dengan yang di hosting |
| `diambil: 0` | Tidak ada yang perlu dikirimi: belum ada yang menyalakan, atau semua sudah terkirim pekan ini |
| `502` | Resend menolak kunci API atau alamat pengirim |
| `gagal > 0` | Lihat kolom `galat` di tabel `email_digest_log` |

Memanggilnya dua kali tidak mengirim dua email: orang yang sudah terkirim
pekan ini tidak dikembalikan lagi oleh database.

### 5. Jadwalkan

Sekali sepekan, **Senin pukul 07.00 WIB** (= Senin 00.00 UTC). Pilih salah satu.

**Vercel Cron (sudah terpasang).** Jadwalnya ada di `frontend/vercel.json`:

```json
{
  "crons": [
    { "path": "/api/ringkasan-mingguan", "schedule": "0 0 * * 1" },
    { "path": "/api/ringkasan-mingguan", "schedule": "0 2 * * 1" }
  ]
}
```

Jamnya selalu UTC: baris pertama Senin 07.00 WIB, baris kedua Senin 09.00 WIB.
Baris kedua adalah panggilan susulan untuk penerima ke-41 dan seterusnya, yang
gagal, dan yang tersangkut; orang yang sudah terkirim tidak dikirimi lagi.

Vercel memanggilnya dengan `GET` dan otomatis menyertakan
`Authorization: Bearer $CRON_SECRET` kalau variabel itu ada di proyek. Yang
perlu diingat:

- Jadwal hanya jalan di deployment **produksi**, bukan preview.
- `CRON_SECRET` dibaca saat build. Setelah mengisi atau menggantinya di
  Vercel, deploy ulang dulu.
- Di paket Hobby jamnya tidak tepat: `0 0 * * 1` berangkat kapan saja antara
  07.00 dan 07.59 WIB. Hobby juga menolak deploy kalau ada jadwal yang jalan
  lebih dari sekali sehari, jadi jangan diganti ke "tiap 10 menit" di paket itu.
- Vercel tidak mengulang panggilan yang gagal dan sesekali bisa melewatkannya.
  Itu sebabnya ada baris kedua.
- Berkasnya harus di Root Directory proyek Vercel. Di repo ini itu `frontend`.

**GitHub Actions (dipakai setelah pindah ke Cloudflare).** Sudah terpasang di
`.github/workflows/ringkasan-mingguan.yml` dengan dua jadwal yang sama
(Senin 00.00 dan 02.00 UTC), tetapi diam sampai dinyalakan:

1. GitHub repo > Settings > Secrets and variables > Actions.
2. Tab **Secrets**: `CRON_SECRET`, nilainya sama persis dengan yang di
   Cloudflare.
3. Tab **Variables**: `SITUS_URL` = `https://navigasikarir.id`.
4. Coba sekali dari tab Actions > Ringkasan mingguan > **Run workflow**.
   Jawaban yang benar berupa angka, sama seperti langkah 4 di atas.

Selama Vercel masih jalan, Vercel Cron dan GitHub Actions boleh aktif
bersamaan; tidak ada yang dikirimi dua kali. Jadwal GitHub bisa terlambat
beberapa menit sampai puluhan menit. Jadwal hanya dibaca dari cabang `master`.

Di Cloudflare paket gratis, satu permintaan hanya boleh memakai 10 ms waktu
prosesor (menunggu Supabase dan Resend tidak dihitung). Kalau log Actions
menunjukkan galat `1102`, kecilkan jumlah per panggilan dengan
`?limit=10` di alamatnya dan tambah baris jadwal, atau pakai Workers Paid.

**Supabase pg_cron + pg_net** juga bisa, dengan memanggil alamat yang sama.

Satu panggilan mengirim paling banyak 40 email, jadi dua baris jadwal di atas
cukup untuk sekitar 80 pelanggan sepekan. Kalau jawabannya `"sisa": true`,
masih ada penerima lain: panggil lagi dengan tangan, atau tambah baris jadwal
(`0 3 * * 1`, `0 4 * * 1`, dan seterusnya; di paket Pro boleh tiap beberapa
menit). Aman, karena tidak ada yang dikirimi dua kali.

## Memantau

```sql
-- Hasil pekan ini
select pekan, status, count(*) from public.email_digest_log
group by 1, 2 order by 1 desc, 2;

-- Yang gagal dan alasannya
select pekan, percobaan, galat, updated_at from public.email_digest_log
where status = 'GAGAL' order by updated_at desc limit 20;

-- Berapa orang yang menyalakan
select count(*) filter (where mingguan) as aktif, count(*) as pernah_mengatur
from public.user_email_prefs;
```

Kiriman yang gagal dicoba lagi pada panggilan berikutnya, paling banyak tiga
kali per orang per pekan.

## Mematikan sementara

Hapus jadwalnya, atau kosongkan `CRON_SECRET` lalu deploy ulang (rute menjawab
503). Preferensi pengguna tidak berubah, jadi pengiriman lanjut begitu jadwal
dipasang lagi.

## Yang perlu diputuskan tim

- **Kebijakan Privasi** sudah menyebut email ini dan Resend sebagai
  pengirimnya (`frontend/src/app/kebijakan-privasi/page.tsx`). Dua hal yang
  masih harus dijaga tangan: tanggal "Berlaku sejak" harus sama dengan tanggal
  halaman itu benar-benar terbit, dan kalau penyedia emailnya diganti, nama di
  bagian "Dengan siapa data dibagikan" ikut diganti.
- **WhatsApp** belum dibuat. Butuh akun WhatsApp Business API dan templat pesan
  yang disetujui Meta; alur persetujuan dan antreannya bisa memakai tabel yang
  sama.
