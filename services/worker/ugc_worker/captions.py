"""ASS subtitle builder. libass (with HarfBuzz + FriBidi) shapes Urdu Nastaliq and Devanagari correctly."""
import re

FONTS = {
    "en": {"bold": "Noto Sans Black", "file": "/usr/share/fonts/truetype/noto/NotoSans-Black.ttf", "scale": 1.0},
    "ur": {"bold": "Noto Nastaliq Urdu", "file": "/usr/share/fonts/truetype/noto/NotoNastaliqUrdu-Bold.ttf", "scale": 2.1},
    "hi": {"bold": "Noto Sans Devanagari", "file": "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf", "scale": 0.95},
}


def ass_color(hex_color, alpha=0):
    h = hex_color.lstrip("#")
    r, g, b = h[0:2], h[2:4], h[4:6]
    return f"&H{alpha:02X}{b}{g}{r}".upper()


def ts(t):
    t = max(0.0, t)
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def esc(text):
    return text.replace("\\", "⧵").replace("{", "(").replace("}", ")").replace("\n", " ")


LATIN_RUN = re.compile(r" ?[A-Za-z0-9][A-Za-z0-9 .,'&!?%+\-]*[A-Za-z0-9.!?%] ?| ?[A-Za-z0-9] ?")


def fontify(text, lang, size):
    """Nastaliq has no proper Latin glyphs or spacing, so Latin runs (product names, numbers)
    inside Urdu text switch to the Latin font at Latin-equivalent size, then back.
    (libass sizes Nastaliq by its very tall line metrics, so Urdu styles use a larger size.)"""
    if lang != "ur":
        return text
    latin, ur = FONTS["en"]["bold"], FONTS["ur"]["bold"]
    lat_px = int(size / FONTS["ur"]["scale"])
    return LATIN_RUN.sub(lambda m: "{\\fn" + latin + "\\fs" + str(lat_px) + "}" + m.group(0)
                         + "{\\fn" + ur + "\\fs" + str(size) + "}", text)


def chunk_words(text, lang, max_words=3, max_chars=18):
    words = [w for w in re.split(r"[ \t\n]+", text.strip()) if w]
    chunks, cur = [], []
    for w in words:
        if cur and (len(cur) >= max_words or len(" ".join(cur + [w])) > max_chars):
            chunks.append(" ".join(cur))
            cur = []
        cur.append(w)
    if cur:
        chunks.append(" ".join(cur))
    return chunks


def timed_chunks(text, lang, start, dur, keep=()):
    """Distribute caption chunks over the measured voice duration, weighted by characters.
    Phrases in `keep` (e.g. the product name) are never split across chunks."""
    NB = "\u00a0"
    for k in keep:
        if k and " " in k:
            text = text.replace(k, k.replace(" ", NB))
    chunks = chunk_words(text, lang, max_words=3, max_chars=22)
    chunks = [c.replace(NB, " ") for c in chunks]
    weights = [max(2, len(c)) for c in chunks]
    total = sum(weights)
    out, t = [], start
    for c, w in zip(chunks, weights):
        d = dur * w / total
        out.append((t, t + d, c))
        t += d
    return out


def build_ass(path, W, H, lang, pal, events):
    """events: list of dicts {kind: caption|headline|tag|cta, start, end, text, x, y}"""
    f = FONTS[lang]
    base = min(W, H) / 1080
    cap = int(78 * base * f["scale"] * (1.0 if H >= W else 0.86))
    head = int(96 * base * f["scale"])
    tag = int(44 * base * f["scale"])
    cta = int(58 * base * f["scale"])
    accent = ass_color(pal["accent"])
    r, g, b = (int(pal["accent"].lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    on_accent = ass_color("#141414") if lum > 0.55 else ass_color("#FFFFFF")      # WCAG-minded text on pill/tag
    dark = ass_color("#111111")
    white = ass_color("#FFFFFF")
    margin = int(W * 0.07)
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,{f['bold']},{cap},{white},{white},{dark},&H64000000,-1,0,0,0,100,100,0,0,1,{max(3, int(7 * base))},{max(1, int(3 * base))},5,{margin},{margin},0,1
Style: Headline,{f['bold']},{head},{white},{white},{dark},&H50000000,-1,0,0,0,100,100,0,0,1,{max(3, int(6 * base))},{max(1, int(4 * base))},5,{margin},{margin},0,1
Style: Tag,{f['bold']},{tag},{white},{white},{ass_color(pal['dark'])},&H00000000,-1,0,0,0,100,100,{1 if lang == 'en' else 0},0,3,{max(6, int(14 * base))},0,5,{margin},{margin},0,1
Style: CTA,{f['bold']},{cta},{on_accent},{on_accent},{dark},&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,{margin},{margin},0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = []
    for e in events:
        text = esc(e["text"])
        if not text.strip():
            continue
        text = fontify(text, lang, {"caption": cap, "headline": head, "tag": tag}.get(e["kind"], cta))
        pos = f"\\pos({int(e['x'])},{int(e['y'])})"
        if e["kind"] == "caption":
            fx = "{\\an5" + pos + "\\fscx82\\fscy82\\t(0,110,\\fscx100\\fscy100)}"
            style = "Caption"
        elif e["kind"] == "headline":
            fx = "{\\an5" + pos + "\\fad(120,0)\\fscx90\\fscy90\\t(0,180,\\fscx100\\fscy100)}"
            style = "Headline"
        elif e["kind"] == "tag":
            fx = "{\\an5" + pos + "\\fad(100,0)}"
            style = "Tag"
        else:
            fx = "{\\an5" + pos + "\\fad(150,0)}"
            style = "CTA"
        lines.append(f"Dialogue: {2 if e['kind'] == 'caption' else 1},{ts(e['start'])},{ts(e['end'])},{style},,0,0,0,,{fx}{text}")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(header + "\n".join(lines) + "\n")
    return {"caption_px": cap, "cta_px": cta, "cta_box_px": int(cta / f["scale"])}
