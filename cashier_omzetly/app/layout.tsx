import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeSync } from "@/components/theme-sync";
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
  title: {
    default: "Omzetly Kasir",
    template: "%s | Omzetly Kasir",
  },
  description: "Aplikasi kasir Omzetly untuk transaksi, penjualan, stok, dan bahan.",
  icons: {
    icon: "/omzetly_logo.png",
    shortcut: "/omzetly_logo.png",
    apple: "/omzetly_logo.png",
  },
};

const themeInitScript = `
(() => {
  try {
    const stored = localStorage.getItem("omzetly-theme");
    const preference = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = preference === "system" ? (prefersDark ? "dark" : "light") : preference;
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.dataset.theme = preference;
    root.style.colorScheme = resolved;
  } catch {
    // no-op
  }
})();
`;

const feOrigin = (process.env.NEXT_PUBLIC_FE_URL ?? "https://admin.omzetly.online").replace(/\/+$/, "");

const oauthFallbackScript = `
(() => {
  try {
    const isFeLogin = document.cookie.split("; ").some((item) => item.startsWith("omzetly_oauth_origin=fe"));
    if (!isFeLogin || window.location.pathname !== "/") return;
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken) return;
    document.cookie = "omzetly_oauth_origin=; Path=/; Max-Age=0; SameSite=Lax";
    const forwarded = new URLSearchParams();
    for (const key of ["access_token", "refresh_token", "expires_at", "expires_in", "token_type", "type"]) {
      const value = params.get(key);
      if (value) forwarded.set(key, value);
    }
    window.location.replace("${feOrigin}/auth/callback#" + forwarded.toString());
  } catch {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: oauthFallbackScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
