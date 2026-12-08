import { describe, expect, it } from "vitest";
import { pesanAuth } from "@/lib/pesanAuth";

describe("pesanAuth", () => {
  it("menerjemahkan galat masuk dan daftar yang umum", () => {
    expect(pesanAuth({ message: "Invalid login credentials" })).toBe("Email atau kata sandi salah.");
    expect(pesanAuth({ message: "Email not confirmed" })).toBe(
      "Email Kamu belum diverifikasi. Cek inbox untuk link verifikasi.",
    );
    expect(pesanAuth({ message: "User already registered" })).toBe(
      "Email ini sudah terdaftar. Coba masuk, atau pakai email lain.",
    );
    expect(pesanAuth({ message: "Password should be at least 8 characters." })).toBe(
      "Kata sandi terlalu pendek. Pakai minimal 8 karakter.",
    );
  });

  it("membedakan batas kirim email dari batas percobaan biasa", () => {
    // Urutan aturan penting: "email rate limit" juga memuat kata "rate limit".
    expect(pesanAuth({ message: "email rate limit exceeded" })).toBe(
      "Terlalu banyak email terkirim dalam waktu singkat. Tunggu sekitar satu jam, lalu coba lagi.",
    );
    expect(pesanAuth({ message: "Request rate limit reached" })).toBe(
      "Terlalu banyak percobaan. Coba lagi beberapa saat.",
    );
    expect(pesanAuth("For security purposes, you can only request this after 42 seconds.")).toBe(
      "Tunggu sebentar sebelum mencoba lagi.",
    );
  });

  it("menerjemahkan galat jaringan", () => {
    expect(pesanAuth(new TypeError("Failed to fetch"))).toBe(
      "Tidak bisa menghubungi server. Periksa koneksimu lalu coba lagi.",
    );
  });

  it("mengembalikan pesan yang tidak dikenali apa adanya, daripada pesan kosong makna", () => {
    expect(pesanAuth({ message: "Database error saving new user" })).toBe("Database error saving new user");
  });

  it("memberi pesan umum kalau galatnya tidak membawa teks", () => {
    expect(pesanAuth(null)).toBe("Terjadi kesalahan. Coba lagi sebentar.");
    expect(pesanAuth({})).toBe("Terjadi kesalahan. Coba lagi sebentar.");
    expect(pesanAuth("")).toBe("Terjadi kesalahan. Coba lagi sebentar.");
  });
});
