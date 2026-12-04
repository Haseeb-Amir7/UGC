"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV = [
  { href: "/", label: "Photoshoot", icon: "M4 7h3l2-2h6l2 2h3v12H4z M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" },
  { href: "/video", label: "Video ads", icon: "M4 6h12v12H4z M16 10l4-2v8l-4-2z" },
];

function Icon({ d }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

export default function AppShell({ children }) {
  const path = usePathname();
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState(null);
  useEffect(() => {
    try { setOpen(localStorage.getItem("ugc-nav") !== "0"); } catch {}
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => {});
  }, []);
  const toggle = () => setOpen((o) => { try { localStorage.setItem("ugc-nav", o ? "0" : "1"); } catch {} return !o; });
  const engines = status?.photoshoot?.engines || [];
  const dot = (ok) => <span className={`sdot ${ok ? "on" : ""}`} />;
  return (
    <div className={`shell ${open ? "" : "collapsed"}`}>
      <aside className="side">
        <div className="side-top">
          <a href="/" className="logo"><span className="logo-mark" />{open && <span>UGC Studio</span>}</a>
          <button type="button" className="icon-btn" onClick={toggle} aria-label="Toggle sidebar">
            <Icon d={open ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
          </button>
        </div>
        {open && <div className="side-label">Create</div>}
        <nav className="side-nav">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className={path === n.href ? "active" : ""} title={n.label}><Icon d={n.icon} />{open && <span>{n.label}</span>}</a>
          ))}
        </nav>
        {open && status && (
          <div className="side-status">
            <div className="side-label">Free engines</div>
            {engines.map((e) => <div key={e.id} className="srow" title={e.daily}>{dot(e.configured)}{e.label.replace(/ \(.+\)/, "")}</div>)}
            <div className="srow">{dot(status.photoshoot?.vision?.length)}Vision analysis</div>
            <div className="srow">{dot(status.voice?.gemini)}Voice</div>
          </div>
        )}
      </aside>
      <div className="shell-main">{children}</div>
    </div>
  );
}
