import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SDEB Rockslope Inventory & Inspection",
  description: "Field inspection UI for Senai-Desaru Expressway rockslope assets",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
