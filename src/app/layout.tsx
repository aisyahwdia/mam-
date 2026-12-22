import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { OfflineProvider } from "@/components/OfflineProvider";

export const metadata: Metadata = {
  title: "MAM! — Personal Culinary Journal & Food Map",
  description:
    "Jurnal makan pribadi bergaya komik hitam-putih dengan peta album foto interaktif dan dukungan offline-first.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#111111",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Gaegu:wght@400;700&family=Nunito:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-body antialiased bg-paper-canvas text-ink-black min-h-screen">
        <OfflineProvider>{children}</OfflineProvider>
      </body>
    </html>
  );
}
