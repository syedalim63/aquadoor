import type { Metadata } from "next";
import "./globals.css";
import { SITE_URL } from "@/lib/site";
import PwaInstall from "./pwa-install";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "AquaDoor | Pure water. At your doorstep.",
  description: "Enquire about 20-litre drinking-water can delivery and empty-can exchange in Chittoor, Andhra Pradesh. AquaDoor confirms availability and final pricing.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "AquaDoor",
    title: "AquaDoor | Pure water. At your doorstep.",
    description: "20-litre drinking-water delivery enquiries for Chittoor, Andhra Pradesh.",
    locale: "en_IN",
  },
  twitter: {
    card: "summary",
    title: "AquaDoor | Pure water. At your doorstep.",
    description: "20-litre drinking-water delivery enquiries for Chittoor, Andhra Pradesh.",
  },
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon-192.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "AquaDoor", statusBarStyle: "default" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<PwaInstall /></body></html>;
}
