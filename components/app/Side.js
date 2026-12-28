"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/lib/engine/account";
import { Ico } from "@/components/SiteNav";
import { GROUPS, WORK } from "@/lib/ui/nav";

const P = { home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z", box: "M3.5 7.5a1 1 0 0 1 1-1h4.6l2 2.2h8.4a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z", me: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4.5 20a7.5 7.5 0 0 1 15 0", fold: "M4.5 5h15v14h-15z M9.5 5v14" };
const Line = ({ d, s = 20 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

export default function Side({ credits }) {
  const path = usePathname(), me = useMe(), work = WORK.includes(path), [pref, setPref] = useState(null), slim = pref ? pref === "slim" : work;
  useEffect(() => { try { setPref(localStorage.getItem(work ? "editside.side.work" : "editside.side")); } catch { /* no storage, no memory */ } }, [work]);
  const flip = () => { const v = slim ? "wide" : "slim"; setPref(v); try { localStorage.setItem(work ? "editside.side.work" : "editside.side", v); } catch { /* same */ } };
  const go = (href, label, icon) => <a key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined} data-tip={label} data-testid={`side-${href.slice(1)}`}>{icon}<span>{label}</span></a>;
  return (
    <aside className={`esb ${slim ? "slim" : ""}`} data-testid="side" aria-label="Editside">
      <div className="esb-top"><a href="/" className="h-logo" aria-label="Editside home"><img src="/editside-mark.svg" alt="" width="28" height="28" className="lm-mark" /><b className="lm-word">Editside</b></a><button type="button" onClick={flip} aria-label={slim ? "Widen the side bar" : "Narrow the side bar"} aria-expanded={!slim} data-testid="side-fold"><Line d={P.fold} s={18} /></button></div>
      <nav aria-label="App">
        <div>{go("/dashboard", "Home", <Line d={P.home} />)}{go("/projects", "Projects", <Line d={P.box} />)}</div>
        {GROUPS.map((g) => <div key={g.name}><h2>{g.name}</h2>{g.items.map((t) => go(t.href, t.name, <Ico n={t.id} s={20} />))}</div>)}
      </nav>
      <div className="esb-end">{credits}{me.user ? <a href="/account" className="esb-me" data-testid="nav-me" data-tip="Account" aria-label="Your account"><i>{(me.user.name || me.user.email)[0].toUpperCase()}</i><span>{me.user.name || me.user.email}</span></a> : <a href="/signin" className="esb-me" data-testid="nav-signin" data-tip="Sign in"><Line d={P.me} /><span>Sign in</span></a>}</div>
    </aside>
  );
}
