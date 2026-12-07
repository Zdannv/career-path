/**
 * Isi email "Ringkasan mingguan" (migrasi 0056).
 *
 * Fungsi murni: menerima `isi` dari ringkasan_mingguan_antrean() dan
 * mengembalikan subjek, HTML, dan teks polos. Tidak menyentuh jaringan, jadi
 * bisa diuji tanpa penyedia email.
 *
 * Gayanya mengikuti docs/email/confirm-signup.html: tabel dan gaya inline
 * (klien email membuang stylesheet dan tidak mengenal flexbox), tanpa gambar
 * (Gmail memblokirnya untuk pengirim baru).
 *
 * Isinya sama dengan Beranda: satu langkah berikutnya, tenggat terdekat, dan
 * check-in kalau jatuh tempo. Email ini mengajak membuka aplikasi; ia tidak
 * mencoba menggantikannya.
 *
 * Setiap teks yang berasal dari pengguna atau database (nama, kalimat quest,
 * judul tenggat pribadi) di-escape sebelum masuk ke HTML.
 */

import { waktuPeluang, type WaktuPeluang } from "@/lib/peluang";
import { rentangMenit } from "@/lib/quest";
import { ROUTES, daftarBarisPath, questGrupPath } from "@/lib/routes";
import { hariLagi } from "@/lib/tanggal";

export type IsiRingkasan = {
  nama: string | null;
  has_dna: boolean;
  career_name: string | null;
  quest: {
    /** Label jenis quest, misalnya "Soft Skill". */
    jenis: string;
    label: string;
    teks: string;
    slug: string;
    kode: string;
    min_menit: number | null;
    max_menit: number | null;
    xp: number;
    status: string;
    total: number;
  } | null;
  selesai_pekan_lalu: number;
  minggu_beruntun: number;
  n_selesai: number;
  n_total: number;
  tenggat: (WaktuPeluang & { judul: string })[];
  checkin: boolean | null;
};

export type SuratRingkasan = { subjek: string; html: string; teks: string };

type Ajakan = { eyebrow: string; judul: string; meta: string | null; tombol: string; href: string };

const FONT = "font-family:system-ui,-apple-system,'Segoe UI',Arial,sans-serif;";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Satu baris, dipotong di batas kata. Subjek email tidak boleh memuat baris baru. */
function ringkas(s: string, maks: number): string {
  const satu = s.replace(/\s+/g, " ").trim();
  if (satu.length <= maks) return satu;
  const potong = satu.slice(0, maks);
  return `${potong.slice(0, Math.max(potong.lastIndexOf(" "), maks - 15)).trimEnd()}…`;
}

function ajakan(isi: IsiRingkasan, url: (path: string) => string): Ajakan {
  const q = isi.quest;
  if (q) {
    const durasi = rentangMenit(q.min_menit, q.max_menit);
    return {
      eyebrow: `Langkah berikutnya · ${q.jenis}`,
      judul: q.teks,
      meta: [durasi, `+${q.xp} XP`].filter(Boolean).join(" · "),
      tombol: q.status === "DIAMBIL" ? "Lanjutkan quest" : "Kerjakan sekarang",
      href: url(questGrupPath(q.slug, q.kode)),
    };
  }
  if (isi.career_name && isi.n_total > 0 && isi.n_selesai >= isi.n_total) {
    return {
      eyebrow: "Semua quest selesai",
      judul: `Portofoliomu untuk ${isi.career_name} siap dicetak atau disalin ke CV`,
      meta: null,
      tombol: "Buka portofolio",
      href: url(ROUTES.portofolio),
    };
  }
  if (isi.career_name) {
    return {
      eyebrow: "Langkah berikutnya",
      judul: "Quest berikutnya menunggu syaratnya terpenuhi",
      meta: "Lihat syaratnya di layar Quest",
      tombol: "Buka Quest",
      href: url(ROUTES.quest),
    };
  }
  if (isi.has_dna) {
    return {
      eyebrow: "Langkah berikutnya",
      judul: "Pilih profesi yang mau Kamu tuju",
      meta: "Rekomendasimu sudah siap",
      tombol: "Lihat profesi yang cocok",
      href: url(daftarBarisPath("match")),
    };
  }
  return {
    eyebrow: "Langkah berikutnya",
    judul: "Temukan profesi yang cocok lewat Career Discovery",
    meta: null,
    tombol: "Mulai Career Discovery",
    href: url(ROUTES.careerDna),
  };
}

function subjek(isi: IsiRingkasan): string {
  const dekat = isi.tenggat.find(
    (t) => t.status_tanggal === "PASTI" && t.hari_lagi != null && t.hari_lagi >= 0 && t.hari_lagi <= 7,
  );
  if (dekat && dekat.hari_lagi != null) return `${ringkas(dekat.judul, 48)}: ${hariLagi(dekat.hari_lagi)}`;
  if (isi.quest) {
    return isi.career_name
      ? `Langkahmu pekan ini menuju ${ringkas(isi.career_name, 40)}`
      : "Langkahmu pekan ini di Navika";
  }
  if (isi.checkin) return "Saatnya check-in semester di Navika";
  if (!isi.career_name) return "Rencana kariermu menunggu di Navika";
  return "Ringkasan pekan ini dari Navika";
}

function kalimatPekanLalu(isi: IsiRingkasan): string {
  if (!isi.career_name) return "Rencana kariermu tinggal selangkah lagi dari mulai.";
  const total = isi.n_total > 0 ? ` Sejauh ini ${isi.n_selesai} dari ${isi.n_total} quest selesai.` : "";
  if (isi.selesai_pekan_lalu > 0) {
    const beruntun = isi.minggu_beruntun > 1 ? `, dan sudah ${isi.minggu_beruntun} pekan beruntun` : "";
    return `Pekan lalu Kamu menyelesaikan ${isi.selesai_pekan_lalu} quest${beruntun}.${total}`;
  }
  return `Pekan lalu belum ada quest yang selesai. Pekan ini cukup mulai dari satu.${total}`;
}

export function susunEmailRingkasan(
  isi: IsiRingkasan,
  v: {
    /** Mengubah path aplikasi jadi alamat lengkap, misalnya siteUrl. */
    url: (path: string) => string;
    /** Alamat halaman berhenti langganan untuk penerima ini. */
    berhenti: string;
  },
): SuratRingkasan {
  const depan = (isi.nama ?? "").trim().split(/\s+/)[0] || "Sobat";
  const a = ajakan(isi, v.url);
  const pembuka = kalimatPekanLalu(isi);
  const tenggat = isi.tenggat.slice(0, 3);

  const barisTenggat = tenggat
    .map(
      (t) => `
                      <tr>
                        <td style="padding:0 0 10px 0;${FONT}">
                          <div style="font-size:14px;line-height:1.45;font-weight:600;color:#0F172A;">${esc(t.judul)}</div>
                          <div style="font-size:12.5px;line-height:1.5;color:#64748B;">${esc(waktuPeluang(t).teks)}</div>
                        </td>
                      </tr>`,
    )
    .join("");

  const html = `<div style="margin:0;padding:0;background:#F1F5F9;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;height:0;width:0;">
    ${esc(ringkas(a.judul, 110))}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1F5F9;">
    <tr>
      <td align="center" style="padding:32px 16px;">

        <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E2E8F0;">

          <tr>
            <td style="background:#7033FF;padding:26px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="padding-right:12px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="36" height="36" align="center" valign="middle" style="background:#FFFFFF;border-radius:10px;${FONT}font-size:20px;font-weight:700;color:#7033FF;">N</td>
                      </tr>
                    </table>
                  </td>
                  <td style="${FONT}">
                    <div style="font-size:19px;font-weight:700;color:#FFFFFF;line-height:1.2;">Navika</div>
                    <div style="font-size:12.5px;color:#DDD6FE;line-height:1.4;">Ringkasan mingguan</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:32px 32px 8px 32px;${FONT}">
              <h1 style="margin:0 0 10px 0;font-size:23px;line-height:1.3;font-weight:700;color:#0F172A;">
                Halo, ${esc(depan)}
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:#475569;">
                ${esc(pembuka)}
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 32px 4px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F3FF;border-radius:14px;">
                <tr>
                  <td style="padding:20px;${FONT}">
                    <div style="font-size:12px;font-weight:700;color:#7033FF;padding-bottom:6px;">${esc(a.eyebrow)}</div>
                    <div style="font-size:17px;line-height:1.4;font-weight:700;color:#0F172A;">${esc(a.judul)}</div>
                    ${a.meta ? `<div style="font-size:13px;line-height:1.5;color:#64748B;padding-top:6px;">${esc(a.meta)}</div>` : ""}
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;">
                      <tr>
                        <td align="center" bgcolor="#7033FF" style="background:#7033FF;border-radius:999px;">
                          <a href="${esc(a.href)}"
                             style="display:inline-block;padding:13px 26px;${FONT}font-size:14.5px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">
                            ${esc(a.tombol)}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
${
  tenggat.length > 0
    ? `
          <tr>
            <td style="padding:20px 32px 0 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F8FAFC;border-radius:14px;">
                <tr>
                  <td style="padding:18px 20px 8px 20px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="padding:0 0 12px 0;${FONT}font-size:13px;font-weight:700;color:#0F172A;">Tenggat terdekat</td>
                      </tr>${barisTenggat}
                      <tr>
                        <td style="padding:0 0 10px 0;${FONT}font-size:13px;">
                          <a href="${esc(v.url(ROUTES.peluang))}" style="color:#7033FF;text-decoration:none;font-weight:600;">Lihat semua peluang dan tenggat</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
    : ""
}${
    isi.checkin
      ? `
          <tr>
            <td style="padding:20px 32px 0 32px;${FONT}">
              <p style="margin:0;font-size:14px;line-height:1.65;color:#475569;">
                <strong style="color:#0F172A;">Semester sudah berganti.</strong>
                Perbarui posisi studimu supaya quest dan perkiraan waktunya tetap pas; sekitar 2 menit.
                <a href="${esc(v.url(ROUTES.checkIn))}" style="color:#7033FF;text-decoration:none;font-weight:600;">Mulai check-in</a>
              </p>
            </td>
          </tr>`
      : ""
  }

          <tr>
            <td style="padding:26px 32px 26px 32px;${FONT}">
              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748B;">
                Tombolnya tidak bisa ditekan? Buka
                <a href="${esc(v.url(ROUTES.beranda))}" style="color:#7033FF;text-decoration:none;">${esc(v.url(ROUTES.beranda))}</a>
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 32px 26px 32px;border-top:1px solid #E2E8F0;${FONT}">
              <p style="margin:0 0 6px 0;font-size:12.5px;line-height:1.6;color:#64748B;">
                Kamu menerima email ini karena menyalakan Ringkasan mingguan di Navika.
                <a href="${esc(v.berhenti)}" style="color:#64748B;text-decoration:underline;">Berhenti menerima email ini</a>
              </p>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#94A3B8;">
                Navika · Career path journey · Sub1 Studio
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</div>`;

  const teks = [
    `Halo, ${depan}`,
    "",
    pembuka,
    "",
    a.eyebrow.toUpperCase(),
    a.judul,
    ...(a.meta ? [a.meta] : []),
    `${a.tombol}: ${a.href}`,
    ...(tenggat.length > 0
      ? [
          "",
          "TENGGAT TERDEKAT",
          ...tenggat.map((t) => `- ${t.judul} (${waktuPeluang(t).teks})`),
          `Lihat semua: ${v.url(ROUTES.peluang)}`,
        ]
      : []),
    ...(isi.checkin
      ? ["", `Semester sudah berganti. Check-in sekitar 2 menit: ${v.url(ROUTES.checkIn)}`]
      : []),
    "",
    "--",
    "Kamu menerima email ini karena menyalakan Ringkasan mingguan di Navika.",
    `Berhenti menerima email ini: ${v.berhenti}`,
  ].join("\n");

  return { subjek: subjek(isi), html, teks };
}
