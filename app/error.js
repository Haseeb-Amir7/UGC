"use client";
export default function Error({ reset }) {
  return <main className="er"><h1>This page did not open</h1><p>Your saved work is safe. Try again, or go back to your projects.</p><div><button type="button" className="btn-key" onClick={() => reset()}>Try again</button><a href="/dashboard" className="btn-line">My projects</a></div></main>;
}
