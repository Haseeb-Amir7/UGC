// Builds every prompt the app can make (every category x shot group x style x template x cast x take)
// and fails on any crash, empty prompt, leftover "undefined"/"null", or hex colour codes.
import { buildPrompt, scenePrompt, normalizeProfile, CATEGORIES, STUDIO, ANGLES, UGC, getCategory } from "../lib/shared/shoot.js";
import { TEMPLATES, templatesFor, templateStyle } from "../lib/shared/templates.js";

let n = 0, bad = 0;
const check = (label, p) => {
  n++;
  if (!p || p.length < 80 || p.length > 2900 || /undefined|null|\[object|NaN/.test(p) || /#[0-9a-f]{6}\b/i.test(p)) { bad++; console.log("BAD", label, "\n  ", String(p).slice(0, 300)); }
};
const casts = ["woman", "man", "girl", "couple", "kid", "hands"];
for (const c of CATEGORIES) {
  const profile = normalizeProfile({ category: c.id, product_type: c.noun, visible_text: ["BRAND"], colors: [{ name: "red", hex: "#cc2222" }], environments: ["on a table", "in a garden"], features: ["soft"], lighting: "soft" });
  const cat = getCategory(c.id);
  const styles = [null, ...(TEMPLATES[c.id] || TEMPLATES.other).map((t) => templateStyle(t, ["#cc2222", "#111111", "#f4f4f4"])),
    { background: "coral paper", lighting: "soft", palette: ["#e8664f"], props: ["roses"], camera: "close-up", pose: "holds it", has_person: true, mood: "fresh", layout: "serif" }];
  for (const style of styles) {
    const shots = [
      ...STUDIO.map((s) => ({ group: "studio", style: s.id })), ...ANGLES.map((a) => ({ group: "angle", style: a.id })),
      ...cat.lifestyle.map((l) => ({ group: "lifestyle", style: l[0] })), { group: "lifestyle", style: "ai0" }, { group: "lifestyle", style: "ai5" },
      ...cat.poses.flatMap((p) => [0, 1, 2, 3, 7].map((take) => ({ group: "model", style: p[0], take }))),
      ...UGC.map((u) => ({ group: "ugc", style: u.id })), { group: "custom", style: "custom", text: "on a beach" }, { group: "set", style: "wide", text: "in a cafe" },
    ];
    for (const sh of shots) for (const cast of casts) {
      const label = `${c.id}/${style?.template || (style ? "ref" : "none")}/${sh.group}:${sh.style}:${sh.take ?? ""}/${cast}`;
      try {
        check(label, buildPrompt({ seed: 1, variation: 1, ...sh }, profile, { modelOpts: { cast, look: "minimal" }, style, refRoles: ["product", "model"] }));
        if (["studio", "lifestyle", "custom"].includes(sh.group) && cast === "woman") check(label + "/scene", scenePrompt({ ...sh }, profile, { style }));
      } catch (e) { bad++; console.log("CRASH", label, e.message); }
    }
  }
}
console.log(`${n} prompts, ${bad} bad`);
process.exit(bad ? 1 : 0);
