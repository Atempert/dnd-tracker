"""Checks server.py's phone-access rules against run_server.py (see README.txt).
Usage: python -I test_server.py <data dir used by run_server.py> [port]"""
import json, os, sys, time, urllib.request, urllib.error
sys.stdout.reconfigure(encoding="utf-8")
DATA = sys.argv[1]
BASE = f"http://127.0.0.1:{sys.argv[2] if len(sys.argv) > 2 else 8767}"

def req(path, body=None, remote=False, headers=None, cookie=None):
    h = dict(headers or {})
    if remote: h["X-Test-Remote"] = "1"
    if cookie: h["Cookie"] = cookie
    data = None if body is None else json.dumps(body).encode()
    r = urllib.request.Request(BASE + path, data=data, headers=h, method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(r, timeout=5) as resp:
            return resp.status, resp.read().decode(), resp.headers.get("Set-Cookie")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), None

def check(name, cond, extra=""):
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))

s, b, _ = req("/api/info"); check("local info", s == 200 and '"local": true' in b, b)
s, b, _ = req("/api/info", remote=True); check("remote blocked while access is off", s == 403, s)
s, b, _ = req("/api/network", {"lan": True}); check("can't turn on without a PIN", s == 400 and "PIN" in b, b)
s, b, _ = req("/api/network", {"pin": "12ab"}); check("PIN must be digits", s == 400, b)
s, b, _ = req("/api/network", {"pin": "4321", "lan": True}); check("turn on with PIN", s == 200 and '"restarting": true' in b, b)
time.sleep(1.5)
s, b, _ = req("/api/network"); check("network info after restart", s == 200 and '"lan": true' in b and '"hasPin": true' in b, b)
check("PIN not stored in plain text", "4321" not in open(os.path.join(DATA, "network.json")).read())
s, b, _ = req("/", remote=True); check("phone gets the PIN page", s == 200 and "Enter the PIN" in b, s)
s, b, _ = req("/api/characters", remote=True); check("phone API needs PIN", s == 401, s)
s, b, _ = req("/index.html", remote=True); check("app page needs PIN", s == 200 and "Enter the PIN" in b, s)
s, b, _ = req("/api/login", {"pin": "0000"}, remote=True); check("wrong PIN refused", s == 401, s)
for _ in range(4): req("/api/login", {"pin": "0000"}, remote=True)
s, b, _ = req("/api/login", {"pin": "4321"}, remote=True); check("locked out after 5 wrong PINs (even with the right one)", s == 429 and "Wait" in b, f"{s} {b}")
print("  waiting out the 30 s lockout…"); time.sleep(31)
s, b, ck = req("/api/login", {"pin": "4321"}, remote=True); check("right PIN after lockout", s == 200 and ck and "HttpOnly" in ck and "SameSite=Strict" in ck, f"{s} {ck}")
cookie = ck.split(";")[0]
s, b, _ = req("/api/characters", remote=True, cookie=cookie); check("phone API with cookie", s == 200, s)
s, b, _ = req("/api/characters", remote=True, cookie="dndpin=forged"); check("forged cookie refused", s == 401, s)
s, b, _ = req("/api/network", remote=True, cookie=cookie); check("phone can't read network settings", s == 403, s)
s, b, _ = req("/api/network", {"lan": False}, remote=True, cookie=cookie); check("phone can't change network settings", s == 403, s)
s, b, _ = req("/api/open-folder", {}, remote=True, cookie=cookie); check("phone can't open folders", s == 403, s)
s, b, _ = req("/api/info", headers={"Host": "evil.example.com:8767"}); check("DNS-rebinding host refused", s == 403, s)
s, b, _ = req("/api/settings", {"x": 1}, headers={"Origin": "http://evil.example.com"}); check("cross-site POST refused", s == 403, s)
s, b, _ = req("/api/settings", {"x": 1}, headers={"Origin": "http://127.0.0.1:8767"}); check("same-origin POST allowed", s == 200, s)
# per-device settings
req("/api/settings", {"currentId": "pc"}); req("/api/settings", {"currentId": "phone"}, remote=True, cookie=cookie)
s1 = json.loads(req("/api/settings")[1]); s2 = json.loads(req("/api/settings", remote=True, cookie=cookie)[1])
check("settings kept per device", s1.get("currentId") == "pc" and s2.get("currentId") == "phone", f"{s1} {s2}")
# revisions and conflicts
c = {"id": "zzrev1", "name": "Zz Rev Test", "hp": {"current": 10}}
s, b, _ = req("/api/characters", c); r1 = json.loads(b); check("first save gets rev 1", s == 200 and r1["rev"] == 1, b)
c2 = dict(c, rev=1, hp={"current": 7}); s, b, _ = req("/api/characters", c2, remote=True, cookie=cookie); check("phone saves rev 1 → 2", s == 200 and json.loads(b)["rev"] == 2, b)
c3 = dict(c, rev=1, hp={"current": 3}); s, b, _ = req("/api/characters", c3)
check("stale save from the PC refused with the newer copy", s == 409 and json.loads(b)["current"]["hp"]["current"] == 7, f"{s} {b[:120]}")
s, b, _ = req("/api/revs"); check("revs list", s == 200 and json.loads(b).get("zzrev1") == 2, b)
s, b, _ = req("/api/network", {"signout": True}); s, b, _ = req("/api/characters", remote=True, cookie=cookie); check("sign out devices", s == 401, s)
s, b, _ = req("/api/network", {"lan": False}); time.sleep(1.5)
s, b, _ = req("/", remote=True); check("off again: phone blocked", s == 403, s)
