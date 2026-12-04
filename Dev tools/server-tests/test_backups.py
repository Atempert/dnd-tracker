"""Checks server.py's backups and restores against run_server.py (see README.txt).
Start run_server.py on a data folder whose Characters\\ holds one character "Zz Backup Test" (id zzback1), then:
python -I test_backups.py <data dir> [port]"""
import json, os, sys, time, urllib.request, urllib.error
sys.stdout.reconfigure(encoding="utf-8")
DATA = sys.argv[1]
BASE = f"http://127.0.0.1:{sys.argv[2] if len(sys.argv) > 2 else 8767}"

def req(path, body=None):
    data = None if body is None else json.dumps(body).encode()
    r = urllib.request.Request(BASE + path, data=data, method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(r, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "null")

def check(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))

s, chars = req("/api/characters"); check("character file with a BOM loads", s == 200 and any(c["id"] == "zzback1" for c in chars), chars)
s, d = req("/api/backups"); check("backup made at start", s == 200 and len(d["backups"]) == 1 and d["backups"][0]["reason"] == "tracker started", d)
first = d["backups"][0]
check("backup lists the character by name", first["chars"][0]["name"] == "Zz Backup Test", first)
c = next(c for c in chars if c["id"] == "zzback1")
c["hp"]["current"] = 5; s, r = req("/api/characters", c); c["rev"] = r["rev"]
s, r = req("/api/backups", {}); check("back up now", s == 200 and r["made"], r)
time.sleep(1.1)
s, r = req("/api/backups", {}); check("a forced backup is made even without changes", s == 200 and r["made"], r)
s, d = req("/api/backups"); check("three backups, newest first", len(d["backups"]) == 3 and d["backups"][0]["when"] >= d["backups"][-1]["when"], [b["name"] for b in d["backups"]])
# restore the start-up copy (hp 20) over the current one (hp 5)
s, r = req("/api/backups/restore", {"backup": first["name"], "file": "Zz Backup Test.json"}); check("restore from backup", s == 200 and r["name"] == "Zz Backup Test", r)
s, chars = req("/api/characters"); now = next(x for x in chars if x["id"] == "zzback1")
check("restored copy is back and newest", now["hp"]["current"] == 20 and now["rev"] > c["rev"], now)
def hp_in(b):
    with open(os.path.join(DATA, "Backups", b, "Zz Backup Test.json"), encoding="utf-8-sig") as f:
        return json.load(f)["hp"]["current"]
s, d = req("/api/backups"); check("the replaced copy (HP 5) is still in a backup", any(hp_in(b["name"]) == 5 for b in d["backups"]), [b["reason"] for b in d["backups"]])
s, r = req("/api/backups/restore", {"backup": "..", "file": "x.json"}); check("unknown backup refused", s == 500, r)
s, r = req("/api/backups/restore", {"backup": first["name"], "file": "../../App files/settings.json"}); check("path outside the backup refused", s == 500, r)
# delete and bring back
s, r = req("/api/characters/delete/zzback1", {}); s, d = req("/api/backups")
check("deleted character listed", any(x["name"] == "Zz Backup Test" for x in d["deleted"]), d["deleted"])
f = next(x["file"] for x in d["deleted"] if x["name"] == "Zz Backup Test")
s, r = req("/api/deleted/restore", {"file": f}); s, chars = req("/api/characters")
check("deleted character restored", s == 200 and any(x["id"] == "zzback1" for x in chars), chars)
s, r = req("/api/deleted/restore", {"file": "../settings.json"}); check("path outside Deleted refused", s == 500, r)
# keep only the newest 10
for i in range(12):
    req("/api/backups", {}); time.sleep(1.05)
s, d = req("/api/backups"); check("only the newest 10 kept", len(d["backups"]) == 10, len(d["backups"]))
check("backups folder holds just those", len([x for x in os.listdir(os.path.join(DATA, "Backups"))]) == 10)
