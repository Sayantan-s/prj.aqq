import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Aqqrue — Bank Feed Triage & QuickBooks Sync Studio",
  description:
    "AI-assisted bookkeeping workspace for QuickBooks Online bank-feed review, matching, payroll splits, and sync verification.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full select-none antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
