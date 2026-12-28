import "./globals.css";
import "./studio-fx.css";
import "./landing.css";
import "./editorial.css";
import "./type.css";
import "./templates.css";
import "./machine.css";
import "./home.css";
import "./app.css";
import AppShell from "@/components/AppShell";

export const metadata = {
  title: "Editside",
  description: "AI product photoshoots and UGC video ads, free",
  applicationName: "Editside",
  appleWebApp: { capable: true, title: "Editside", statusBarStyle: "black" },
  icons: { icon: [{ url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-icon.png" },
};
export const viewport = { themeColor: "#0b0b0a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/Lumio-Inter-Base.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/HostGrotesk.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* the next page is fetched when a link is about to be pressed, so it opens at once */}
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/api/*" } }] }, eagerness: "moderate" }] }) }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
