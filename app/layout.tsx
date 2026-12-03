import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jadwalin — jadwal mingguan yang auto rapi",
  description:
    "Kelola jadwal tetap dan jadwal tambahan. Tambah kegiatan baru, AI langsung menyusun ulang jadwal mingguanmu.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
