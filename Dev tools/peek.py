"""Print the page-content HTML of a cached wiki page (tags lightly simplified)."""
import re, sys
html = open(sys.argv[1], encoding="utf-8").read()
m = re.search(r'<div id="page-content">(.*?)<div class="page-tags"', html, re.S) or re.search(r'<div id="page-content">(.*)', html, re.S)
body = m.group(1)
if "--text" in sys.argv:
    body = re.sub(r"<(script|style).*?</\1>", "", body, flags=re.S)
    body = re.sub(r"</(p|tr|h\d|li|div)>", "\n", body)
    body = re.sub(r"<[^>]+>", " ", body)
    body = re.sub(r"[ \t]+", " ", body)
    body = re.sub(r"\n\s*\n+", "\n", body)
limit = int(next((a[2:] for a in sys.argv if a.startswith("-n")), 3000))
print(body[:limit])
