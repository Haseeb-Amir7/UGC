"use client";
import { useState } from "react";
// The last thing on the page is the first thing to do: a real drop area.
export default function End({ onFiles }) {
  const [over, setOver] = useState(false);
  return (
    <section className="fin hw"><label className={over ? "over" : ""} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}>
      <input type="file" hidden multiple accept="video/*,image/*" onChange={(e) => onFiles(e.target.files)} data-testid="end-files" />
      <h2>Drop your clips here</h2><span className="fin-b">Choose files</span><small>Your videos are edited on your own device.</small></label></section>
  );
}
