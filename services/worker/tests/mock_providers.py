"""Local stand-ins for hosted providers, used to test adapters, fallback and usage tracking
offline. They do NOT prove the real services work; they prove our integration code does.

/a/...  always 429 (simulates an exhausted free quota)
/b/...  OpenAI-compatible chat completions returning a valid plan (first reply deliberately long
        so the script-fit rewrite path is exercised)
/cf/... Cloudflare Workers AI image endpoint returning a generated PNG as base64 JSON
"""
import base64
import io
import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import numpy as np
from PIL import Image

LINES = {
    "en": ["Wait, my skin has never looked this awake.", "This is {n}, and I use it every single morning now.",
           "It sinks in fast with zero sticky feeling, so makeup goes on smooth right after.", "Tap the link and grab yours today."],
    "ur": ["رکیں، یہ میری صبح کا راز ہے۔", "یہ ہے {n}۔", "جلدی جذب ہوتا ہے اور چپچپاہٹ بالکل نہیں۔", "ابھی آرڈر کریں۔"],
    "hi": ["रुकिए, ये मेरी सुबह का राज़ है।", "ये है {n}।", "जल्दी सोखता है और बिल्कुल चिपचिपा नहीं।", "अभी ऑर्डर करें।"],
}
SHORT = {"en": ["Wait for it.", "This is {n}.", "Fast, light, no sticky feel.", "Grab yours today."]}
CALLS = []


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])) or b"{}")
        CALLS.append(self.path)
        sys.stdout.write(f"{self.path}\n")
        sys.stdout.flush()
        if self.path.startswith("/a/"):
            return self._json(429, {"error": "rate limited"})
        if self.path.startswith("/b/"):
            prompt = body["messages"][-1]["content"]
            if prompt.startswith("Shorten"):
                purposes = re.findall(r"'purpose': '(\w+)'", prompt)
                scenes = [{"purpose": p, "voice": SHORT["en"][["hook", "intro", "benefit", "cta"].index(p)].format(n="LUMA Glow Serum"),
                           "on_screen": ""} for p in purposes]
                content = json.dumps({"scenes": scenes})
            else:
                lang = "ur" if "Urdu" in prompt else "hi" if "Hindi" in prompt else "en"
                name = re.search(r"Product name: (.+)", prompt).group(1).strip()
                order = re.search(r"exactly these scenes in this order: (.+?)\.\n", prompt).group(1)
                purposes = re.findall(r"(\w+) \(max", order)
                idx = {"hook": 0, "intro": 1, "benefit": 2, "cta": 3}
                mk = lambda angle: {"angle": angle, "title": angle.replace("_", " ").title(), "scenes": [
                    {"purpose": p, "voice": LINES[lang][idx[p]].format(n=name),
                     "on_screen": {"hook": "WAIT", "intro": name, "benefit": "NO STICKY FEEL", "cta": "SHOP NOW"}[p]}
                    for p in purposes]}
                content = "```json\n" + json.dumps({"insight": {"category": "skincare", "audience": "women 20-35",
                                                                "problem": "dull skin", "benefit": "fast absorbing"},
                                                    "directions": [mk("first_impression"), mk("demo")]}) + "\n```"
            return self._json(200, {"choices": [{"message": {"content": content}}]})
        if self.path.startswith("/cf/"):
            h, w = 1024, 1024
            yy, xx = np.mgrid[0:h, 0:w]
            img = np.dstack([(xx / w * 200 + 30), (yy / h * 120 + 80), np.full((h, w), 150)]).astype(np.uint8)
            buf = io.BytesIO()
            Image.fromarray(img).save(buf, "PNG")
            return self._json(200, {"result": {"image": base64.b64encode(buf.getvalue()).decode()}, "success": True})
        self._json(404, {"error": "unknown"})


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8787), H).serve_forever()
