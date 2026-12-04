"""Polite cached fetcher for dnd5e.wikidot.com pages.
Usage: python fetch.py <cache_dir> page [page ...]   (or - to read page names from stdin)
"""
import os, sys, time, urllib.request

cache = sys.argv[1]
os.makedirs(cache, exist_ok=True)
pages = sys.argv[2:]
if pages == ["-"]:
    pages = [l.strip() for l in sys.stdin if l.strip()]
for p in pages:
    path = os.path.join(cache, p.replace(":", "__").replace("/", "_") + ".html")
    if os.path.exists(path):
        continue
    req = urllib.request.Request("https://dnd5e.wikidot.com/" + p,
                                 headers={"User-Agent": "Mozilla/5.0 (personal offline character tracker)"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            break
        except Exception as e:
            print("retry", p, e, file=sys.stderr)
            time.sleep(3)
    else:
        print("FAILED", p, file=sys.stderr)
        continue
    with open(path, "wb") as f:
        f.write(data)
    time.sleep(0.7)
print("done", len(pages))
