import type { Metadata } from "next";
import Link from "next/link";

// A page title and a main landmark let screen reader users know where they
// landed (WCAG 2.4.2 Page Titled, 1.3.1). Bilingual because no locale is known here.
export const metadata: Metadata = {
  title: "Halaman tidak ditemukan · Page not found · SIK Aceh",
};

export default function NotFound() {
  return (
    <html lang="id">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          margin: "4rem auto",
          maxWidth: "32rem",
          padding: "0 1rem",
        }}
      >
        <main>
          <h1>404: Halaman tidak ditemukan</h1>
          <p lang="en">Page not found.</p>
          <p>
            <Link href="/id">Kembali ke beranda SIK Aceh</Link>
          </p>
        </main>
      </body>
    </html>
  );
}
