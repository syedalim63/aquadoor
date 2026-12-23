import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AquaDoor | Pure water. At your doorstep.", description: "Order 20L drinking-water cans for delivery in Chittoor." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
