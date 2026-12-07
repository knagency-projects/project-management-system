import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Suspense } from "react";
import { TopProgress } from "@/components/top-progress";
import { MotionRoot } from "@/components/motion";
import { ServiceWorker } from "@/components/install-app";

const urbanist = localFont({ src: "./fonts/urbanist-latin-wght-normal.woff2", weight: "100 900", variable: "--font-urbanist", display: "swap" });

export const metadata: Metadata = {
  title: { default: "KN Agency Workspace", template: "%s · KN Agency" },
  description: "Private delivery workspace for KN Agency.",
  robots: { index: false, follow: false },
  applicationName: "KN Agency",
  appleWebApp: { capable: true, title: "KN Agency", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#17603F", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={urbanist.variable}>
      <body><MotionRoot><Suspense fallback={null}><TopProgress /></Suspense><ServiceWorker />{children}</MotionRoot></body>
    </html>
  );
}
