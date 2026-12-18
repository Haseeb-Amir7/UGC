import "./globals.css";
import "./studio-fx.css";
import "./landing.css";
import "./editorial.css";
import AppShell from "@/components/AppShell";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

export const metadata = {
  title: "Lumio",
  description: "AI product photoshoots and UGC video ads, free",
  applicationName: "Lumio",
  appleWebApp: { capable: true, title: "Lumio", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-icon.png" },
};
export const viewport = { themeColor: "#f5f2ea", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
