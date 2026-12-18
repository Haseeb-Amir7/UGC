import { imageEnv } from "../env";
import { EngineError } from "./errors";

// Qwen-Image-Edit through a Hugging Face Gradio Space on ZeroGPU, billed to the free account's
// daily GPU minutes (HF_TOKEN). Signature of Qwen/Qwen-Image-Edit-2509 /infer:
// images, prompt, seed, randomize_seed, true_guidance_scale, num_inference_steps, height, width, rewrite_prompt
export async function hfSpaceEngine({ prompt, width, height, seed, refs }) {
  const { Client, handle_file } = await import("@gradio/client");
  let client;
  try {
    client = await Client.connect(imageEnv.HF_EDIT_SPACE, { hf_token: imageEnv.HF_TOKEN });
  } catch (e) { throw new EngineError("busy", `Space unavailable: ${e.message || e}`); }
  const snap = (v) => Math.max(256, Math.min(2048, Math.round(v / 8) * 8));
  let res;
  try {
    res = await client.predict("/infer", {
      images: refs.map((b) => ({ image: handle_file(b), caption: null })),
      prompt, seed, randomize_seed: false, true_guidance_scale: 4,
      num_inference_steps: imageEnv.HF_EDIT_STEPS, height: snap(height), width: snap(width), rewrite_prompt: false,
    });
  } catch (e) {
    const m = String(e.message || e);
    if (/quota|GPU limit|exceeded/i.test(m)) throw new EngineError("quota", "Hugging Face free GPU minutes used up for today");
    if (/queue|timeout|busy|sleep/i.test(m)) throw new EngineError("busy", m.slice(0, 160));
    throw new EngineError("error", m.slice(0, 200));
  }
  const gallery = res?.data?.[0];
  const first = Array.isArray(gallery) ? gallery[0] : gallery;
  const url = first?.image?.url || first?.url || first?.image?.path;
  if (!url) throw new EngineError("error", "Space returned no image");
  const r = await fetch(url, { headers: { Authorization: `Bearer ${imageEnv.HF_TOKEN}` } });
  if (!r.ok) throw new EngineError("error", `download HTTP ${r.status}`);
  return { bytes: Buffer.from(await r.arrayBuffer()), model: `hf:${imageEnv.HF_EDIT_SPACE}` };
}
