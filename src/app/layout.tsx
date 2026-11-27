import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "TagihWA — Pengingat Tagihan & Pelacakan Faktur Otomatis via WhatsApp",
  description:
    "Micro-SaaS Multi-Tenant asisten penagihan piutang dan pelacakan faktur otomatis via WhatsApp untuk UMKM, kos-kosan, RT/RW Net, vendor acara, agensi, dan lembaga kursus.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={jakarta.className}>{children}</body>
    </html>
  );
}
