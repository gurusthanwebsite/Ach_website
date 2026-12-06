import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { siteConfig } from "@/data/site";

export const metadata: Metadata = {
  title: {
    default: "GURUSTHAN – ARUNACHALAM | Stillness at the Foot of Arunachala",
    template: "%s | GURUSTHAN – ARUNACHALAM",
  },
  description:
    "A sacred space for meditation, deep silence (Mounam), pyramid meditation, spiritual learning, and selfless Guruprasadam annadanam in Tiruvannamalai, Tamil Nadu. Established by Vasudhaika Foundation.",
  keywords: [
    "Gurusthan Arunachalam",
    "Vasudhaika Foundation",
    "Arunachala Meditation",
    "Tiruvannamalai Ashram",
    "Pyramid Meditation",
    "Anapanasati Meditation",
    "Mouna Dhyanam",
    "Guruprasadam",
    "Annadanam Tiruvannamalai",
    "Ramana Maharshi Ashram Girivalam",
    "Patriji Anapanasati"
  ],
  authors: [{ name: "Vasudhaika Foundation" }],
  creator: "Vasudhaika Foundation",
  publisher: "Gurusthan Arunachalam",
  formatDetection: {
    email: true,
    address: true,
    telephone: true,
  },
  openGraph: {
    title: "GURUSTHAN – ARUNACHALAM | Stillness at the Foot of Arunachala",
    description:
      "A sacred sanctuary for meditation, pyramid silence, and selfless vegetarian annadanam service at the sacred foothills of Arunachala.",
    siteName: "Gurusthan Arunachalam",
    locale: "en_IN",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen flex flex-col bg-spiritual-ivory text-spiritual-charcoal selection:bg-spiritual-gold/30 selection:text-spiritual-earth">
        <Header />
        <main className="flex-grow">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
