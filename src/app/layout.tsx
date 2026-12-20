import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata: Metadata = {
  title: "AyuEdu — Class 10 Board Exam Companion",
  description:
    "Next-gen Class 10 CBSE Board Exam PWA: 8,538 PYQs (2022–2026), Custom Practice Arena, vAyu AI Vision Tutor, High-Yield Short Notes & Community Doubt Forum.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "AyuEdu",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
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
      <body className="font-sans bg-[#f4f7fc] text-slate-900 antialiased selection:bg-sky-200 selection:text-blue-950">
        <PwaRegistrar />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
