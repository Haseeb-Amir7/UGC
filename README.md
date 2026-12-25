# UGC Ad Studio

Product-first UGC video ads (5, 8 or 10 seconds; 9:16, 1:1 or 16:9; English, Urdu, Hindi), made **in the browser**.
No server to keep running, no GPU, no paid services.

```
Browser (any laptop)                                   Vercel (free)            Free APIs (optional keys)
────────────────────                                   ─────────────            ─────────────────────────
product photo ─► background removal (silueta, ONNX)
                                     script ◄──────── /api/script ───────────► Groq ► OpenRouter ► templates
                                     voice  ◄──────── /api/voice  ───────────► Gemini TTS (1 request per ad)
                              backgrounds   ◄──────── /api/background ───────► Cloudflare Workers AI (or built-in)
motion + captions + music ─► WebCodecs H.264 ─► MP4 ─► quality checks ─► download / saved in this browser
```

## Deploy on Vercel

1. Import the GitHub repo in Vercel. It is detected as Next.js automatically: no `vercel.json` needed.
2. Optional: add free API keys from `.env.example` under **Settings → Environment Variables**, then redeploy.
3. Optional: accounts and saved work. In the Vercel project open **Storage → Create Database → Neon** (or Supabase), pick the free plan and connect it to this project. Vercel adds `DATABASE_URL` / `POSTGRES_URL` by itself. **Redeploy** once. The tables are created on first use, there is no SQL to run.
4. Open the site, upload a product photo, Generate. Keep the tab open about a minute while it renders.

## Run locally

```bash
npm install          # also copies the ONNX runtime into public/ort
npm run dev          # http://localhost:3000
```

## Browser support

Chrome or Edge (Windows / Mac) give H.264 video + AAC audio. On Linux Chrome, audio is Opus
(plays everywhere in browsers, but some social apps prefer AAC). Phones work but are slower.

## Tests

`tests/e2e.mjs` drives the real UI in headless Chromium; `tests/mock-providers.mjs` stands in for the
hosted APIs offline. See `docs/IMPLEMENTATION_STATUS.md` for what is verified.

## Video editor (/editor)
Raw footage in, finished edit out: silences and fillers cut, captions, zooms, colour, music, transitions, B-roll. Every edit can be changed by typing (`/api/editor`: Groq, OpenRouter or Gemini free tiers, with built-in English and Roman Urdu rules when none answers) or by hand on the timeline. Rendering runs in the browser (WebCodecs). Noise removal: RNNoise, `public/rnnoise` (Apache-2.0, Jitsi build). Logic tests: `node --import ./tests/alias.mjs tests/editor.test.mjs`.

## Accounts and database
`lib/server/db.js` works with any Postgres (Neon, Supabase). Everything lives in the schema `editside` with row level security on, so the Supabase public API cannot read it. Passwords are scrypt hashes, sessions are random tokens kept as a hash in an HttpOnly cookie, a recovery code replaces email resets. Signed in: credits, shoots (pictures up to 1280 px) and video covers are kept online, `USER_STORAGE_MB` (default 25) per person. Video files stay on the device that made them. Without a database every tool still works, only accounts are off.
