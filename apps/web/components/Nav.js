"use client";
import { usePathname } from "next/navigation";

export default function Nav() {
  const p = usePathname();
  const link = (href, label) => (
    <a href={href} className={(href === "/" ? p === "/" || p.startsWith("/ads") : p.startsWith(href)) ? "active" : ""}>{label}</a>
  );
  return <nav className="nav">{link("/", "Studio")}{link("/system", "Providers")}</nav>;
}
