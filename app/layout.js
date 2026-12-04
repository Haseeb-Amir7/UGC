import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata = { title: "UGC Studio", description: "AI product photoshoots and UGC video ads, free" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
