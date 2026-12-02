import "./globals.css";
import Nav from "@/components/Nav";

export const metadata = { title: "UGC Ad Studio", description: "Product-first AI UGC ad generator" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <a href="/" className="brand"><span className="brand-mark"><span /></span>UGC Ad Studio</a>
          <Nav />
        </header>
        {children}
      </body>
    </html>
  );
}
