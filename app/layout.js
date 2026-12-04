import "./globals.css";

export const metadata = { title: "UGC Ad Studio", description: "Product-first AI UGC ads, rendered in your browser" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <a href="/" className="brand"><span className="brand-mark"><span /></span>UGC Ad Studio</a>
          <nav className="nav"><a href="/photoshoot">Photoshoot</a><a href="/">Video ads</a></nav>
        </header>
        {children}
      </body>
    </html>
  );
}
