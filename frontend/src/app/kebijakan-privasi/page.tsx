import Link from "next/link";
import type { Metadata } from "next";
import DokumenLegal, { type BagianLegal } from "@/components/DokumenLegal";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Kebijakan Privasi · Navika",
  description: "Data apa yang Navika kumpulkan, untuk apa dipakai, dan bagaimana menghapusnya.",
};

/**
 * Isi mengikuti data yang benar-benar disimpan aplikasi (profil, pendidikan,
 * Career DNA, progres dan jawaban quest, tenggat, check-in, preferensi email,
 * avatar di Storage, tabel feedback). Kalau ada data baru yang dikumpulkan,
 * bagian 2 dan 4 wajib diperbarui.
 *
 * Desember 2026: ditambah tenggat (0053), check-in (0055), dan ringkasan
 * mingguan lewat email beserta Resend sebagai pengirimnya (0056). Kalau
 * penyedia emailnya diganti, nama di bagian 4 ikut diganti.
 *
 * Desember 2026 (0057): jawaban quest dibaca model bahasa lewat Groq untuk
 * tanggapan Mentor, dan bekal quest disusun model yang sama. Kalau penyedia
 * modelnya diganti, atau yang dikirim ke sana bertambah, bagian 2, 3, dan 4
 * ikut diperbarui.
 *
 * Desember 2026 (0058): praktikum dikirim pengguna dan diperiksa reviewer
 * MANUSIA dari tim Navika. Laporan dan tautannya TIDAK dikirim ke model
 * bahasa. Reviewer tidak melihat nama atau email pengirim; kalau itu berubah,
 * bagian 2 dan 4 wajib diperbarui dulu.
 *
 * Desember 2026 (0060): praktikum yang lulus mendapat sertifikat dengan
 * halaman verifikasi PUBLIK (/sertifikat/<kode>, tanpa login) yang memuat
 * nama pemilik. Kalau yang tampil di halaman itu bertambah, bagian 2 dan 4
 * wajib diperbarui dulu.
 *
 * Desember 2026: nama lengkap diminta saat mendaftar (dipakai di sapaan dan
 * sertifikat). Analitik (PostHog) dibatasi di lib/analitik.ts: anonim, tanpa
 * klik, tanpa rekaman sesi, tanpa cookie, alamat tanpa query dan hash. Kalau
 * batas itu dilonggarkan, bagian 2 dan 4 wajib diperbarui dulu.
 *
 * Desember 2026 (0064): bekal quest dan Mentor menerima TINGKAT pendidikan
 * (SMP, SMA, SMK, kuliah, lulus). Kelas, semester, jurusan, dan nama sekolah
 * atau kampus tidak dikirim; kalau itu berubah, bagian Groq wajib diperbarui.
 */
const BAGIAN: BagianLegal[] = [
  {
    id: "tentang",
    judul: "Tentang kebijakan ini",
    isi: (
      <>
        <p>
          Navika adalah platform perencanaan karier yang dikembangkan oleh Sub1 Studio
          (&ldquo;kami&rdquo;). Kebijakan ini menjelaskan data pribadi apa yang kami kumpulkan saat
          Kamu memakai Navika, untuk apa data itu dipakai, dan hak yang Kamu miliki atasnya,
          sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.
        </p>
        <p>
          Dengan membuat akun, Kamu menyatakan telah membaca kebijakan ini. Kalau Kamu berusia di
          bawah 18 tahun, pastikan orang tua atau walimu mengetahui dan menyetujui pemakaian
          Navika.
        </p>
      </>
    ),
  },
  {
    id: "data",
    judul: "Data yang kami kumpulkan",
    isi: (
      <>
        <p>Kami hanya mengumpulkan data yang diperlukan untuk menjalankan fitur Navika:</p>
        <ul>
          <li>
            <strong>Data akun:</strong> alamat email dan kata sandi. Kata sandi disimpan dalam
            bentuk terenkripsi (hash) dan tidak bisa dibaca oleh siapa pun, termasuk tim kami.
          </li>
          <li>
            <strong>Data profil:</strong> nama lengkap, yang Kamu isi saat mendaftar dan bisa
            Kamu ubah di Profil, serta foto profil kalau Kamu mengunggahnya.
          </li>
          <li>
            <strong>Data pendidikan:</strong> jenjang, jurusan atau program studi, status
            kelulusan, serta kelas atau semester.
          </li>
          <li>
            <strong>Jawaban Career DNA:</strong> pilihan minat, aktivitas, dan kecenderungan yang
            Kamu isi.
          </li>
          <li>
            <strong>Data aktivitas:</strong> profesi yang Kamu simpan atau pilih, jalur pendidikan,
            progres roadmap dan journey, quest yang diselesaikan beserta jawaban yang Kamu tulis
            dan tanggapan Mentor atas jawaban itu, XP, badge, dan notifikasi.
          </li>
          <li>
            <strong>Praktikum:</strong> laporan dan tautan hasil yang Kamu kirim untuk diperiksa,
            beserta keputusan dan catatan reviewer. Juga hari ketika Kamu menuntaskan kartu kilat.
          </li>
          <li>
            <strong>Sertifikat praktikum:</strong> untuk tiap praktikum yang lulus, sebuah kode
            sertifikat, tanggal terbit, serta nama profesi dan judul praktikumnya.
          </li>
          <li>
            <strong>Tenggat dan check-in:</strong> peluang yang Kamu simpan, tenggat yang Kamu
            catat sendiri, serta jawaban dan catatan yang Kamu isi saat check-in semester.
          </li>
          <li>
            <strong>Preferensi email:</strong> pilihanmu untuk menerima ringkasan mingguan, kapan
            Kamu menyalakannya, dan catatan apakah email tiap pekannya terkirim.
          </li>
          <li>
            <strong>Masukan:</strong> isi pesan, penilaian, dan email yang Kamu kirim lewat halaman
            Feedback, beserta halaman asal dan jenis peramban.
          </li>
          <li>
            <strong>Data teknis:</strong> catatan akses standar seperti waktu masuk dan jenis
            perangkat, yang dipakai untuk keamanan dan memperbaiki gangguan.
          </li>
        </ul>
        <p>
          Kami tidak meminta nomor identitas, alamat rumah, data keuangan, maupun data kesehatan.
        </p>
      </>
    ),
  },
  {
    id: "penggunaan",
    judul: "Untuk apa data dipakai",
    isi: (
      <ul>
        <li>Membuat dan mengamankan akunmu, termasuk verifikasi email dan reset kata sandi.</li>
        <li>
          Menghitung kecocokanmu dengan setiap profesi dan menyusun rekomendasi, roadmap, serta
          quest yang sesuai dengan latar pendidikanmu.
        </li>
        <li>
          Menampilkan progres, level, dan pencapaianmu, mengingatkan tenggat yang Kamu simpan,
          serta menyusun portofolio dari jawaban quest-mu. Portofolio hanya bisa dibuka dari
          akunmu sendiri; kami tidak menerbitkannya.
        </li>
        <li>
          Mengirim ringkasan mingguan lewat email, <strong>hanya kalau Kamu menyalakannya</strong>.
          Isinya langkah berikutnya, tenggat terdekat, dan ajakan check-in. Bawaannya mati, dan
          Kamu bisa mematikannya lagi kapan saja.
        </li>
        <li>
          Menyusun materi singkat (&ldquo;Apa yang Kamu dapatkan&rdquo;) di tiap quest dan memberi tanggapan atas jawaban quest-mu.
          Keduanya ditulis oleh model bahasa (AI), bukan oleh orang. Isinya bisa keliru, jadi
          anggap sebagai masukan dan bukan penilaian resmi atas kemampuanmu.
        </li>
        <li>
          Memeriksa praktikum yang Kamu kirim. Pemeriksanya reviewer dari tim Navika, yaitu orang,
          bukan AI. Praktikum yang lulus masuk ke portofoliomu.
        </li>
        <li>
          Menerbitkan sertifikat untuk praktikum yang lulus, dan menyediakan halaman tempat orang
          yang Kamu beri tautannya bisa memeriksa keasliannya.
        </li>
        <li>Membalas pertanyaan dan menindaklanjuti laporan yang Kamu kirim.</li>
        <li>
          Memahami cara Navika dipakai secara keseluruhan agar fitur dan perhitungannya bisa
          diperbaiki. Untuk keperluan ini kami memakai data gabungan yang tidak menunjuk ke orang
          tertentu.
        </li>
      </ul>
    ),
  },
  {
    id: "berbagi",
    judul: "Dengan siapa data dibagikan",
    isi: (
      <>
        <p>
          Kami <strong>tidak menjual</strong> data pribadimu dan tidak membagikannya kepada
          pihak lain untuk iklan. Data hanya diproses oleh penyedia layanan yang membantu Navika
          berjalan, dengan perjanjian untuk menjaganya:
        </p>
        <ul>
          <li>
            <strong>Supabase:</strong> penyimpanan database, autentikasi akun, dan penyimpanan
            foto profil.
          </li>
          <li>
            <strong>Penyedia hosting aplikasi:</strong> menjalankan situs Navika.
          </li>
          <li>
            <strong>Resend:</strong> mengirim email ringkasan mingguan. Yang diteruskan hanya
            alamat emailmu dan isi email itu sendiri (nama depan, profesi yang Kamu tuju, quest
            berikutnya, dan judul tenggatmu), dan hanya kalau Kamu menyalakan ringkasan mingguan.
          </li>
          <li>
            <strong>Groq:</strong> menjalankan model bahasa untuk materi singkat quest dan tanggapan
            Mentor. Supaya bahasanya pas, keduanya menerima tingkat pendidikanmu (SMP, SMA, SMK,
            kuliah, atau sudah lulus), tanpa kelas, semester, jurusan, atau nama sekolah dan
            kampus. Untuk tanggapan Mentor, yang diteruskan juga nama profesi yang Kamu tuju,
            pertanyaan quest, dan jawaban yang Kamu tulis. Nama, alamat email, dan identitas
            akunmu tidak ikut dikirim. Karena isi jawaban ikut terkirim, jangan menulis data
            pribadi di kolom jawaban quest.
          </li>
          <li>
            <strong>Layanan analitik:</strong> mencatat halaman yang dibuka dan tonggak pemakaian
            (misalnya onboarding selesai atau quest selesai) untuk memahami pemakaian secara
            umum. Catatannya anonim: tanpa nama, email, isi jawaban, atau rekaman layar, dan
            tanpa cookie.
          </li>
        </ul>
        <p>
          Di dalam tim Navika sendiri, reviewer praktikum membaca laporan dan tautan hasil yang
          Kamu kirim. Mereka tidak melihat nama, alamat email, maupun identitas akunmu, jadi
          jangan menuliskannya di laporan. Kalau tautanmu membuka berkas di layanan lain, misalnya
          Google Drive, apa yang terlihat di sana mengikuti pengaturan berbagi yang Kamu pilih.
          Laporan praktikum tidak dikirim ke model bahasa.
        </p>
        <p>
          Tiap sertifikat praktikum punya halaman verifikasi dengan alamat yang memuat kode
          acaknya. Halaman itu bisa dibuka tanpa login oleh siapa pun yang memegang alamatnya, dan
          menampilkan namamu (nama di Profil, atau nama akun kalau Profil kosong), profesi, judul
          dan tugas praktikum, kriteria yang dipenuhi, dan tanggal terbit. Laporan, tautan hasil,
          catatan reviewer, dan alamat emailmu tidak ditampilkan. Kami tidak memuat halaman itu
          di daftar mana pun dan memintanya tidak diindeks mesin pencari, jadi orang lain
          sampai ke sana hanya kalau Kamu membagikan alamat atau kodenya.
        </p>
        <p>
          Sebagian penyedia tersebut dapat menyimpan data di server luar Indonesia. Kami memilih
          penyedia yang menerapkan standar pelindungan data yang setara. Data juga dapat kami
          serahkan bila diwajibkan oleh peraturan perundang-undangan atau perintah aparat yang
          berwenang.
        </p>
      </>
    ),
  },
  {
    id: "keamanan",
    judul: "Keamanan data",
    isi: (
      <p>
        Data dikirim melalui koneksi terenkripsi (HTTPS). Akses ke database dibatasi dengan aturan
        per baris, sehingga setiap akun hanya bisa membaca datanya sendiri. Meski begitu, tidak
        ada sistem yang sepenuhnya kebal. Jaga kerahasiaan kata sandimu dan segera beri tahu kami
        kalau Kamu menduga akunmu disalahgunakan.
      </p>
    ),
  },
  {
    id: "penyimpanan",
    judul: "Berapa lama data disimpan",
    isi: (
      <p>
        Data disimpan selama akunmu aktif. Setelah Kamu meminta penghapusan, akun beserta seluruh
        data yang terkait dengannya kami hapus paling lambat 14 hari kerja. Pesan feedback yang
        tidak terhubung ke akun disimpan paling lama 2 tahun, lalu dihapus.
      </p>
    ),
  },
  {
    id: "hak",
    judul: "Hak Kamu",
    isi: (
      <>
        <p>Sebagai pemilik data, Kamu berhak untuk:</p>
        <ul>
          <li>Melihat dan memperbarui data profil serta pendidikan lewat halaman Profil.</li>
          <li>Meminta salinan data pribadi yang kami simpan tentangmu.</li>
          <li>Meminta koreksi atas data yang tidak bisa Kamu ubah sendiri.</li>
          <li>
            Berhenti menerima ringkasan mingguan kapan saja, lewat halaman Profil di tab
            Notifikasi atau tautan berhenti di kaki setiap email, tanpa perlu masuk ke akun.
          </li>
          <li>Menarik persetujuan dan meminta penghapusan akun beserta seluruh datanya.</li>
        </ul>
        <p>
          Kirim permintaan lewat{" "}
          <Link href={`${ROUTES.feedback}?kategori=hapus_data`} className="font-semibold text-[#7033FF]">
            halaman Feedback
          </Link>{" "}
          dari akun yang bersangkutan. Kami menanggapi paling lambat 3 × 24 jam dan
          menyelesaikannya dalam waktu yang disebutkan di atas.
        </p>
      </>
    ),
  },
  {
    id: "perubahan",
    judul: "Perubahan kebijakan",
    isi: (
      <p>
        Kebijakan ini dapat diperbarui ketika Navika menambah fitur atau ketika aturan berubah.
        Tanggal berlaku di bagian atas halaman akan ikut berubah. Untuk perubahan penting, kami
        memberi tahu lewat notifikasi di aplikasi atau email sebelum perubahan berlaku.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <DokumenLegal
      judul="Kebijakan Privasi"
      ringkas="Data apa saja yang Navika kumpulkan, untuk apa dipakai, berapa lama disimpan, dan bagaimana cara menghapusnya."
      berlaku="14 Desember 2026"
      bagian={BAGIAN}
    />
  );
}
