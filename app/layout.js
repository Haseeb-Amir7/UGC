import "./globals.css";
import "./studio-fx.css";
import AppShell from "@/components/AppShell";

export const metadata = {
  title: "UGC Studio",
  description: "AI product photoshoots and UGC video ads, free",
  applicationName: "UGC Studio",
  appleWebApp: { capable: true, title: "UGC Studio", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-icon.png" },
};
export const viewport = { themeColor: "#f6f5f1", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
