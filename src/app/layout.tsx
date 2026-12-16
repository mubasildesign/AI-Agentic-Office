import type { Metadata } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { ThemeSync } from "@/components/theme-sync";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "AI Office Studio",
  description: "Design, run, and deploy a portable company of collaborating AI agents.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${GeistMono.variable}`}>
        <Script id="theme" strategy="beforeInteractive">{`(function(){try{var t=localStorage.getItem("ai-office-theme")||"system";var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`}</Script>
        <ThemeSync />
        <a className="skip-link" href="#main">Skip to content</a>
        <div id="main">{children}</div>
      </body>
    </html>
  );
}
