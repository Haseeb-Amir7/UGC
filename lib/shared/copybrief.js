// Ad copy written by the chosen AI brain from the product profile (server or Puter in the browser).
const clip = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

export function copyMessages(profile) {
  const p = profile || {};
  const facts = {
    name: p.name, brand: p.brand, product_type: p.product_type, category: p.category,
    colors: (p.colors || []).map((c) => c.name || c), materials: p.materials, printed_text: p.visible_text,
    positioning: p.positioning, audience: p.audience, current: p.ad_copy,
  };
  return [
    { role: "system", content: "You are a senior DTC copywriter for social ads. Write short, specific, scroll-stopping copy. No hashtags, no emojis, no claims you cannot know (no medical claims, prices or discounts). Reply with JSON only." },
    { role: "user", content: `Product facts (JSON): ${JSON.stringify(facts).slice(0, 2500)}

Return JSON exactly like:
{"ad_copy": {"masthead": brand as printed (max 3 words), "title": product name in 1 to 3 words, "subtitle": short descriptor (max 6 words), "benefits": [4 one-word benefits], "tagline": catchy 3 to 6 word line, "kicker": [two short lines that read as one sentence], "badge": 1 to 2 words}, "headlines": [5 distinct ad headlines, max 8 words each, mix of benefit, curiosity and social-proof angles]}` },
  ];
}

export function validateCopy(d) {
  if (!d || typeof d !== "object" || !d.ad_copy || typeof d.ad_copy !== "object") throw new Error("missing ad_copy");
  if (!clip(d.ad_copy.title, 40) || !clip(d.ad_copy.tagline, 60)) throw new Error("title and tagline required");
  if (!Array.isArray(d.headlines) || d.headlines.filter((h) => clip(h, 80)).length < 3) throw new Error("need 3+ headlines");
}

export function normalizeCopy(d) {
  const a = d.ad_copy || {};
  const arr = (x, n) => (Array.isArray(x) ? x : []).slice(0, n);
  return {
    ad_copy: {
      masthead: clip(a.masthead, 24), title: clip(a.title, 40), subtitle: clip(a.subtitle, 50), tagline: clip(a.tagline, 48), badge: clip(a.badge, 14),
      benefits: arr(a.benefits, 4).map((t) => clip(t, 14)).filter(Boolean), kicker: arr(a.kicker, 2).map((t) => clip(t, 24)).filter(Boolean),
    },
    headlines: arr(d.headlines, 5).map((h) => clip(h, 70)).filter(Boolean),
  };
}
