import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import { PwaRegistrar } from "@/components/PwaRegistrar";

export const metadata: Metadata = {
  title: "AyuEdu — Class 10 Board Exam Preparation",
  description:
    "All-in-one Class 10 Board Exam PWA: PYQs (2019–2026), Custom Practice, vAyu AI Vision Tutor, Board Test Series & Community Doubt Forum.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AyuEdu",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#1d4ed8",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans bg-slate-50 text-slate-900 antialiased selection:bg-sky-200 selection:text-blue-950">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
