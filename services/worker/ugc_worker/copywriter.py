"""Creative planning: directions, scene structure, script lines.

Two writers:
  * LLM writer (product-specific) via providers.llm chain
  * Template writer (deterministic, always available) when no LLM is reachable
Script length is never trusted from the writer; pipeline.fit_script measures real TTS audio.
"""
import re
from .providers import llm

LANG_NAMES = {"en": "English", "ur": "Urdu (Nastaliq/Arabic script)", "hi": "Hindi (Devanagari script)"}

# Natural UGC delivery rate used only for the *planning* budget (measurement decides later).
WORDS_PER_SEC = {"en": 2.4, "ur": 2.6, "hi": 2.6}

STRUCTURES = {
    5: ["hook", "intro", "cta"],
    8: ["hook", "intro", "benefit", "cta"],
    10: ["hook", "intro", "benefit", "cta"],
}

# Share of the spoken budget per scene purpose.
SHARE = {"hook": 0.3, "intro": 0.2, "benefit": 0.32, "cta": 0.18}

ANGLES = ["first_impression", "problem_solution", "benefit_focus", "demo", "lifestyle", "unboxing", "premium"]

DEFAULT_CTA = {"en": "Order yours today.", "ur": "آج ہی آرڈر کریں۔", "hi": "आज ही ऑर्डर करें।"}

TEMPLATES = {
    "en": {
        "first_impression": {
            "hook": "Okay, I was not expecting this.",
            "hook_s": "Okay, look at this.",
            "cta_s": "Get yours today.",
            "intro": "This is {name}.",
            "benefit": "{benefit}",
            "benefit_generic": "It actually does what it promises.",
            "cta": "Grab yours today."},
        "problem_solution": {
            "hook": "Still settling for less? Stop.",
            "hook_s": "Stop scrolling.",
            "cta_s": "Tap to try it.",
            "intro": "{name} changed that for me.",
            "benefit": "{benefit}",
            "benefit_generic": "Better quality, zero hassle.",
            "cta": "Tap the link and try it."},
        "benefit_focus": {
            "hook": "Give me three seconds.",
            "hook_s": "Three seconds.",
            "cta_s": "Order now.",
            "intro": "Meet {name}.",
            "benefit": "{benefit}",
            "benefit_generic": "Made for everyday use, built to last.",
            "cta": "Order now while it lasts."},
    },
    "ur": {
        "first_impression": {
            "hook": "سچ بتاؤں؟ مجھے اتنی امید نہیں تھی۔",
            "hook_s": "ذرا یہ دیکھیں!",
            "cta_s": "ابھی منگوائیں۔",
            "intro": "یہ ہے {name}۔",
            "benefit_generic": "پہلی بار میں ہی پسند آ گیا۔",
            "cta": "اپنا آج ہی آرڈر کریں۔"},
        "problem_solution": {
            "hook": "کچھ بہتر ڈھونڈ رہے ہیں؟",
            "hook_s": "رکیں!",
            "cta_s": "آج ہی آزمائیں۔",
            "intro": "{name} آزمائیں۔",
            "benefit_generic": "معیار ایسا کہ فرق خود محسوس ہوگا۔",
            "cta": "لنک پر کلک کریں اور آج ہی منگوائیں۔"},
        "benefit_focus": {
            "hook": "رکیں! یہ آپ کو دیکھنا چاہیے۔",
            "hook_s": "یہ دیکھیں!",
            "cta_s": "ابھی آرڈر کریں۔",
            "intro": "یہ ہے {name}۔",
            "benefit_generic": "روزانہ استعمال کے لیے بہترین۔",
            "cta": "ابھی آرڈر کریں۔"},
    },
    "hi": {
        "first_impression": {
            "hook": "सच बताऊं? मुझे इतनी उम्मीद नहीं थी।",
            "hook_s": "ज़रा ये देखिए!",
            "cta_s": "अभी मंगवाइए।",
            "intro": "ये है {name}।",
            "benefit_generic": "पहली बार में ही पसंद आ गया।",
            "cta": "अपना आज ही ऑर्डर करें।"},
        "problem_solution": {
            "hook": "कुछ बेहतर ढूंढ रहे हैं?",
            "hook_s": "रुकिए!",
            "cta_s": "आज ही आज़माइए।",
            "intro": "{name} आज़माइए।",
            "benefit_generic": "क्वालिटी ऐसी कि फ़र्क़ खुद महसूस होगा।",
            "cta": "लिंक पर क्लिक करें और आज ही मंगवाइए।"},
        "benefit_focus": {
            "hook": "रुकिए! ये आपको देखना चाहिए।",
            "hook_s": "ये देखिए!",
            "cta_s": "अभी ऑर्डर करें।",
            "intro": "ये है {name}।",
            "benefit_generic": "रोज़ के इस्तेमाल के लिए बेहतरीन।",
            "cta": "अभी ऑर्डर करें।"},
    },
}

ON_SCREEN = {
    "en": {"hook": "WAIT FOR IT", "benefit": "WHY IT WORKS"},
    "ur": {"hook": "ذرا رکیں", "benefit": "کیوں خاص ہے"},
    "hi": {"hook": "ज़रा रुकिए", "benefit": "क्यों ख़ास है"},
}


def word_count(text):
    return len([w for w in re.split(r"\s+", text.strip()) if w])


def budget(duration, lang):
    """Planning budget in words per scene purpose."""
    speak_time = duration - 0.7            # lead-in + CTA tail
    total = speak_time * WORDS_PER_SEC[lang]
    purposes = STRUCTURES[duration]
    norm = sum(SHARE[p] for p in purposes)
    return {p: max(2, int(round(total * SHARE[p] / norm))) for p in purposes}, int(total)


def _first_clause(description, max_words=10):
    """First complete sentence or clause of the description, only if it is short enough to say."""
    text = re.split(r"[.!?\n]", description.strip())[0] if description.strip() else ""
    for part in [text] + re.split(r"[,;:]| - ", text):
        words = part.split()
        if 3 <= len(words) <= max_words:
            clause = " ".join(words)
            return clause[0].upper() + clause[1:] + "."
    return ""


# ---------------------------------------------------------------- template writer

def template_directions(product, lang, duration, cta=None):
    purposes = STRUCTURES[duration]
    directions = []
    for angle, lines in TEMPLATES[lang].items():
        benefit = ""
        if lang == "en" and "{benefit}" in lines.get("benefit", ""):
            benefit = _first_clause(product.get("description", ""))
        short = duration <= 8
        scenes = []
        for p in purposes:
            if p == "benefit":
                voice = benefit or lines["benefit_generic"]
            elif p == "cta":
                voice = cta or (lines["cta_s"] if short else lines["cta"])
            elif p == "hook" and short:
                voice = lines["hook_s"]
            else:
                voice = lines[p]
            voice = voice.replace("{name}", product["name"])
            label = voice.rstrip(".!۔।") if p == "cta" else on_screen_for(p, lang, product, cta)
            scenes.append({"purpose": p, "voice": voice, "on_screen": label})
        directions.append({"angle": angle, "title": angle.replace("_", " ").title(), "scenes": scenes})
    return {"insight": None, "directions": directions}


def on_screen_for(purpose, lang, product, cta=None):
    if purpose == "intro":
        return product["name"]
    if purpose == "cta":
        return (cta or DEFAULT_CTA[lang]).rstrip(".۔।")
    return ON_SCREEN[lang].get(purpose, "")


# ---------------------------------------------------------------- LLM writer

SYSTEM = (
    "You are a senior direct-response copywriter who writes short-form UGC video ads for "
    "TikTok, Reels and Shorts. You write natural spoken lines a real creator would say, never "
    "corporate slogans. You only claim what the product description supports: no invented "
    "statistics, medical, financial or guaranteed-result claims. Reply with JSON only."
)


def llm_prompt(product, lang, duration, n_directions, requested_angle=None, cta=None):
    per, total = budget(duration, lang)
    purposes = STRUCTURES[duration]
    angle_rule = (f'Use the angle "{requested_angle}" for the first direction.' if requested_angle
                  else "Choose the strongest distinct angles for this product.")
    scene_spec = ", ".join(f'{p} (max {per[p]} words)' for p in purposes)
    return f"""Product name: {product['name']}
Product description: {product.get('description') or '(none provided)'}
Product URL: {product.get('url') or '(none)'}

Write {n_directions} creative directions for a {duration}-second vertical ad.
Spoken language: {LANG_NAMES[lang]}. Write every "voice" and "on_screen" value in that language and script.
Keep the product name exactly as given, in its original spelling.
{angle_rule} Allowed angles: {', '.join(ANGLES)}.
Each direction has exactly these scenes in this order: {scene_spec}.
The spoken total must not exceed {total} words, so the voiceover fits {duration} seconds.
Scene purposes: hook = stop the scroll in under 2 seconds; intro = name the product and what it is;
benefit = the single most convincing benefit from the description; cta = a clear call to action{f' (use: "{cta}")' if cta else ''}.
"on_screen" is a 1 to 4 word overlay (intro must be the product name).

Also return "insight": {{"category", "audience", "problem", "benefit"}} in English.

JSON shape:
{{"insight": {{"category": "", "audience": "", "problem": "", "benefit": ""}},
  "directions": [{{"angle": "", "title": "", "scenes": [{{"purpose": "", "voice": "", "on_screen": ""}}]}}]}}"""


SCRIPT_RE = {"ur": re.compile(r"[؀-ۿ]"), "hi": re.compile(r"[ऀ-ॿ]")}


def check_script(text, lang):
    """Rejects LLM output written in the wrong script (e.g. English lines for an Urdu ad)."""
    if lang in SCRIPT_RE and not SCRIPT_RE[lang].search(text):
        raise ValueError(f"line not in {lang} script")


def make_validator(duration, lang):
    purposes = STRUCTURES[duration]

    def validate(data):
        dirs = data.get("directions")
        if not isinstance(dirs, list) or not dirs:
            raise ValueError("no directions")
        for d in dirs:
            got = [s.get("purpose") for s in d.get("scenes", [])]
            if got != purposes:
                raise ValueError(f"scene order {got} != {purposes}")
            for s in d["scenes"]:
                if not isinstance(s.get("voice"), str) or not s["voice"].strip():
                    raise ValueError("empty voice line")
                s.setdefault("on_screen", "")
                check_script(s["voice"], lang)
            d.setdefault("angle", "custom")
            d.setdefault("title", d["angle"].replace("_", " ").title())
    return validate


def write_directions(product, lang, duration, requested_angle=None, cta=None, n=3, on_attempt=None):
    """Returns (plan_dict, source) where source is 'llm:<provider>/<model>' or 'template'."""
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": llm_prompt(product, lang, duration, n, requested_angle, cta)}]
    data, spec = llm.complete_json(messages, make_validator(duration, lang), task="creative",
                                   on_attempt=on_attempt)
    if data:
        for d in data["directions"]:
            for s in d["scenes"]:
                if s["purpose"] != "intro" and s.get("on_screen") and lang in SCRIPT_RE \
                        and not SCRIPT_RE[lang].search(s["on_screen"]):
                    s["on_screen"] = on_screen_for(s["purpose"], lang, product, cta)   # wrong-language label
                if s["purpose"] == "intro":
                    s["on_screen"] = product["name"]
                if s["purpose"] == "cta" and not s["on_screen"]:
                    s["on_screen"] = on_screen_for("cta", lang, product, cta)
        return data, f"llm:{spec['name']}/{spec['model']}"
    plan = template_directions(product, lang, duration, cta)
    if requested_angle:
        plan["directions"].sort(key=lambda d: d["angle"] != requested_angle)
    return plan, "template"


def rewrite_shorter(scenes, lang, max_words, on_attempt=None):
    """Ask the LLM to shorten lines to an exact word budget. Returns new scenes or None."""
    purposes = [s["purpose"] for s in scenes]
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content":
                    f"Shorten this {LANG_NAMES[lang]} ad script to at most {max_words} spoken words total. "
                    f"Keep the same scenes in the same order, same language and script, keep the product name. "
                    f'Return {{"scenes": [{{"purpose": "", "voice": "", "on_screen": ""}}]}}.\n'
                    f"{[{'purpose': s['purpose'], 'voice': s['voice'], 'on_screen': s['on_screen']} for s in scenes]}"}]

    def validate(data):
        sc = data.get("scenes")
        if [s.get("purpose") for s in sc or []] != purposes:
            raise ValueError("bad scenes")
        if sum(word_count(s["voice"]) for s in sc) > max_words + 1:
            raise ValueError("still too long")
        for s in sc:
            check_script(s["voice"], lang)

    data, spec = llm.complete_json(messages, validate, task="fast", temperature=0.4, max_tokens=700,
                                   on_attempt=on_attempt)
    if not data:
        return None
    for old, new in zip(scenes, data["scenes"]):
        new["on_screen"] = old["on_screen"] if old["purpose"] in ("intro", "cta") else new.get("on_screen", "")
    return data["scenes"]
