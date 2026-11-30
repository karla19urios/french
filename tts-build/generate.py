"""Generate one MP3 per phrase with Azure neural voices (Quebec French), for every text the site speaks.

Input : tts-build/phrases_static.json + tts-build/phrases_runtime.json  ({page: [texts]})
Output: assets/tts/<key>.mp3 and assets/tts/manifest.json  ({key: voice})
Key   : cyrb53 hash of the whitespace-normalized text (same function as assets/tts.js)
Secret: ~/.config/azure-tts.env with AZURE_TTS_KEY and AZURE_TTS_REGION (never printed)

Resumable: phrases whose MP3 already exists are skipped. Run:  python3 tts-build/generate.py [--limit N | --sample N] [--pages A2/]
"""
import glob, json, os, re, sys, time, html, urllib.request, urllib.error

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "assets", "tts")
FORMAT = "audio-24khz-48kbitrate-mono-mp3"
DELAY = 3.2          # seconds between requests (free F0 tier is rate limited)

CIRCLED = re.compile("[\u2460-\u24ff]")   # ① ② … are visual numbering, not spoken
TAG = re.compile(r"</?[a-zA-Z][^>]*>")
def norm(t):
    # same steps as norm() in assets/tts.js: decode HTML entities (some lessons double-escape them),
    # drop leftover tags and circled numbers, collapse whitespace
    for _ in range(2):
        if "&" not in t: break
        t = html.unescape(t)
    return re.sub(r"\s+", " ", CIRCLED.sub("", TAG.sub("", t))).strip()

def is_code(t):
    # fragments of page JavaScript picked up by the extractor, e.g. "' + esc(v.fr) + '"
    return bool(re.search(r"(^|\s)['\"]\s*\+|\+\s*['\"](\s|$)|\besc\(", t))

def cyrb53(s, seed=0):
    M = 0xFFFFFFFF
    imul = lambda a, b: (a * b) & M
    h1, h2 = (0xdeadbeef ^ seed) & M, (0x41c6ce57 ^ seed) & M
    units = s.encode("utf-16-le")
    for i in range(0, len(units), 2):
        ch = units[i] | (units[i + 1] << 8)
        h1 = imul(h1 ^ ch, 2654435761)
        h2 = imul(h2 ^ ch, 1597334677)
    h1 = imul(h1 ^ (h1 >> 16), 2246822507)
    h1 ^= imul(h2 ^ (h2 >> 13), 3266489909)
    h2 = imul(h2 ^ (h2 >> 16), 2246822507)
    h2 ^= imul(h1 ^ (h1 >> 13), 3266489909)
    return format(4294967296 * (2097151 & h2) + (h1 & M), "x")

def load_secret():
    env = {}
    p = os.path.expanduser("~/.config/azure-tts.env")
    for line in open(p, encoding="utf-8"):
        if "=" in line:
            k, v = line.strip().split("=", 1); env[k] = v
    return env["AZURE_TTS_KEY"], env["AZURE_TTS_REGION"]

def request(url, key, data=None, headers=None):
    h = {"Ocp-Apim-Subscription-Key": key, "User-Agent": "course-site-tts"}
    h.update(headers or {})
    req = urllib.request.Request(url, data=data, headers=h, method="POST" if data else "GET")
    return urllib.request.urlopen(req, timeout=120)

def main():
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    sample = int(sys.argv[sys.argv.index("--sample") + 1]) if "--sample" in sys.argv else None
    section = sys.argv[sys.argv.index("--pages") + 1] if "--pages" in sys.argv else ""   # e.g. "A2/" = only that section
    key, region = load_secret()
    base = f"https://{region}.tts.speech.microsoft.com/cognitiveservices"
    voices = json.load(request(base + "/voices/list", key))
    ca = sorted(v["ShortName"] for v in voices if v.get("Locale") == "fr-CA" and v["ShortName"].endswith("Neural") and ":" not in v["ShortName"])  # standard neural voices (HD variants are billed separately)
    fem = [v["ShortName"] for v in voices if v["ShortName"] in ca and v.get("Gender") == "Female"]
    mal = [v["ShortName"] for v in voices if v["ShortName"] in ca and v.get("Gender") == "Male"]
    # the four Quebec characters in equal shares: the voice is picked by the hash of the
    # text, so a plain list of the four gives each of them a quarter of the phrases.
    # The old rotation repeated the single woman between the men and left her reading half
    # the site. Phrases already generated keep the voice they were made with.
    rota = fem + mal
    print("voices:", ", ".join(ca), flush=True)

    texts = set()
    # every tts-build/phrases_*.json: the two extracted ones, plus hand-written lists
    # for pages whose spoken text lives in JavaScript (e.g. phrases_quiz.json)
    for p in sorted(glob.glob(os.path.join(ROOT, "tts-build", "phrases_*.json"))):
        if os.path.exists(p):
            for page, v in json.load(open(p, encoding="utf-8")).items():
                if not page.startswith(section): continue
                texts.update(n for n in map(norm, v) if n and not is_code(n))
    os.makedirs(OUT, exist_ok=True)
    mpath = os.path.join(OUT, "manifest.json")
    manifest = json.load(open(mpath, encoding="utf-8")) if os.path.exists(mpath) else {}
    todo = sorted(t for t in texts if cyrb53(t) not in manifest or not os.path.exists(os.path.join(OUT, cyrb53(t) + ".mp3")))
    print(f"phrases: {len(texts)}, already done: {len(texts) - len(todo)}, to generate: {len(todo)}", flush=True)
    if sample:   # N phrases spread over the whole list, to listen before the full run
        todo = todo[::max(1, len(todo) // sample)][:sample]
    done = 0
    for t in todo[:limit]:
        k = cyrb53(t)
        voice = rota[int(k, 16) % len(rota)]
        ssml = (f'<speak version="1.0" xml:lang="fr-CA"><voice name="{voice}">'
                f'<prosody rate="-6%">{html.escape(t, quote=False)}</prosody></voice></speak>')
        for attempt in range(6):
            try:
                r = request(base + "/v1", key, ssml.encode("utf-8"),
                            {"Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": FORMAT})
                open(os.path.join(OUT, k + ".mp3"), "wb").write(r.read())
                manifest[k] = voice
                break
            except urllib.error.HTTPError as e:
                wait = int(e.headers.get("Retry-After") or 0) or (15 * (attempt + 1))
                if e.code in (429, 500, 502, 503, 504):
                    print(f"  HTTP {e.code}, waiting {wait}s", flush=True); time.sleep(wait); continue
                print(f"  HTTP {e.code} for a {len(t)}-char phrase, skipped", flush=True); break
            except Exception as e:
                print("  network error, retrying:", type(e).__name__, flush=True); time.sleep(15)
        done += 1
        if done % 25 == 0:
            json.dump(manifest, open(mpath, "w", encoding="utf-8"), separators=(",", ":"))
            print(f"  {done}/{len(todo)}", flush=True)
        time.sleep(DELAY)
    json.dump(manifest, open(mpath, "w", encoding="utf-8"), separators=(",", ":"))
    print(f"finished: {len(manifest)} MP3 in total", flush=True)

if __name__ == "__main__":
    main()
