import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { ResearchBanner } from "@/components/layout/ResearchBanner";

export const metadata: Metadata = {
  title: "AI Facial Health Monitor — rPPG & Optical Biomarker Research",
  description:
    "Experimental research prototype exploring facial rPPG heart-rate estimation and optical biomarker modeling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#040814] text-slate-100 bg-navy-grid">
        <ResearchBanner />
        <Navbar />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
