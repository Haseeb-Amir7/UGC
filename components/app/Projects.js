"use client";
import { useMemo, useState } from "react";
import { useLibrary, Card, Skeletons } from "./library";

const KINDS = [["all", "All"], ["shoot", "Photoshoots"], ["video", "Videos"]];
export default function Projects() {
  const lib = useLibrary(), [kind, setKind] = useState("all"), [q, setQ] = useState(""), [sort, setSort] = useState("new"), L = lib.list, me = lib.me;
  const shown = useMemo(() => (L || []).filter((x) => (kind === "all" || x.kind === kind) && x.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "old" ? a.at - b.at : b.at - a.at)), [L, kind, q, sort]);
  return (
    <main className="pg" data-testid="projects">
      <header className="pg-head"><h1>Projects</h1><a href="/dashboard" className="btn-key">New project</a></header>
      {lib.me.user === null && me.accounts && <p className="pg-note"><span>Your work is only in this browser. A free account keeps it and opens it on your phone too.</span><a href="/signup?next=/projects" className="btn-line sm">Create account</a></p>}
      {lib.err && <p className="pg-err" role="alert">{lib.err}</p>}
      {L?.length > 0 && <div className="pg-bar"><div className="seg" role="radiogroup" aria-label="Show">{KINDS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} data-testid={`pr-${k}`}>{l}</button>)}</div><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search projects" data-testid="pr-search" /><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">By name</option></select></div>}
      {L === null ? <Skeletons n={10} /> : !L.length ? <div className="pg-none"><h2>Nothing saved yet</h2><p>Photoshoots you save and video ads you make are kept here.</p><div><a href="/studio" className="btn-key">Start a photoshoot</a><a href="/video" className="btn-line">Make a video ad</a></div></div> : shown.length ? <div className="lb-grid">{shown.map((x) => <Card key={x.id} x={x} lib={lib} />)}</div> : <p className="pg-miss">No project matches that.</p>}
    </main>
  );
}
