// Copies the onnxruntime-web WASM runtime into public/ort so the browser loads it from our own domain.
import fs from "node:fs";
import path from "node:path";
const src = path.join("node_modules", "onnxruntime-web", "dist");
const dst = path.join("public", "ort");
fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) {
  if (/^ort\.wasm\.min\.mjs$|^ort-wasm-simd-threaded\.(wasm|mjs)$/.test(f)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
}
console.log("onnxruntime-web copied to public/ort");
