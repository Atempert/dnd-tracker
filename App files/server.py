"""Local server for the D&D 5e Tracker.

Serves the app and stores each character as a JSON file in ../Characters.
By default it only listens on 127.0.0.1, so nothing is reachable from other computers.
At start (and every 6 hours while open) it copies the characters into ../Backups/<date> (newest 10 kept).
"Phone access" (network.json, set from the app) makes it listen on the home network too: other devices
must be on a private network address and enter a PIN; network settings can only be changed from this PC.
"""
import hashlib
import hmac
import ipaddress
import json
import os
import re
import secrets
import shutil
import socket
import sys
import threading
import time
import uuid
import webbrowser
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

PORT = int(os.environ.get("DND_TRACKER_PORT", 8765))
APP_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(APP_DIR)
CHAR_DIR = os.path.join(ROOT_DIR, "Characters")
DELETED_DIR = os.path.join(APP_DIR, "Deleted characters")
BACKUP_DIR = os.path.join(ROOT_DIR, "Backups")  # dated copies of Characters\ (+ homebrew.js); the newest KEEP_BACKUPS are kept
KEEP_BACKUPS = 10
BACKUP_EVERY = 6 * 3600  # while the tracker stays open, back up again after this many seconds
SETTINGS_FILE = os.path.join(APP_DIR, "settings.json")
HOMEBREW_DIR = os.path.join(ROOT_DIR, "Homebrew")
HOMEBREW_FILE = os.path.join(HOMEBREW_DIR, "homebrew.js")
NETWORK_FILE = os.path.join(APP_DIR, "network.json")  # phone access: {"lan": bool, "salt": hex, "hash": hex}
DEVICE_DIR = os.path.join(APP_DIR, "Device settings")  # settings for each phone / tablet, by address
HOMEBREW_HEADER = ("/* Homebrew content shared by every character in this tracker.\n"
                   "   Edit it from the app (🧪 Homebrew button). Copy this file to share your homebrew with a friend. */\n")


def homebrew_js():
    try:
        with open(HOMEBREW_FILE, "rb") as f:
            return f.read()
    except OSError:
        return (HOMEBREW_HEADER + 'const HOMEBREW = {"items": [], "classes": [], "spells": [], "races": [], "backgrounds": [], "feats": []};\n').encode()


def save_homebrew(data):
    if not isinstance(data, dict):
        raise ValueError("homebrew must be an object")
    clean = {k: data.get(k) if isinstance(data.get(k), list) else [] for k in ("items", "classes", "spells", "races", "backgrounds", "feats")}
    os.makedirs(HOMEBREW_DIR, exist_ok=True)
    tmp = HOMEBREW_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(HOMEBREW_HEADER + "const HOMEBREW = " + json.dumps(clean, indent=2, ensure_ascii=False) + ";\n")
    os.replace(tmp, HOMEBREW_FILE)
STATIC_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
}

lock = threading.Lock()
id_to_file = {}  # character id -> filename in CHAR_DIR
sessions = set()  # login tokens of phones / tablets (memory only: they sign in again after a restart)
failures = {}  # address -> [failed PIN attempts, locked until]
restart = threading.Event()
SERVER = None


class Conflict(Exception):
    """The character was saved from another device since this copy was loaded."""
    def __init__(self, current):
        super().__init__("conflict")
        self.current = current


def load_network():
    try:
        with open(NETWORK_FILE, encoding="utf-8-sig") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def pin_hash(pin, salt):
    return hashlib.pbkdf2_hmac("sha256", pin.encode(), bytes.fromhex(salt), 200_000).hex()


def lan_addresses():
    """This PC's addresses on the home network (for the phone to type in)."""
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))  # no packet is sent; this just picks the outgoing interface
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        ips.update(socket.gethostbyname_ex(socket.gethostname())[2])
    except OSError:
        pass
    return sorted(ip for ip in ips if ipaddress.ip_address(ip).is_private and not ip.startswith("127."))


LOGIN_PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>D&amp;D 5e Tracker</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#14110f;color:#ece3d6;font:16px "Segoe UI",system-ui,sans-serif}
form{background:#1f1a17;border:1px solid #d4a24c;border-radius:12px;padding:24px;width:min(320px,90vw);display:flex;flex-direction:column;gap:12px}
h1{margin:0;font:22px Georgia,serif;color:#d4a24c}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #3d332c;background:#2a231f;color:#ece3d6}
button{background:#b8342a;border-color:#b8342a;font-weight:600}#m{color:#f0b4b2;min-height:1.2em;font-size:14px}</style></head>
<body><form id="f"><h1>&#9876; D&amp;D 5e Tracker</h1><label>Enter the PIN set on the tracker's PC</label>
<input id="p" type="password" inputmode="numeric" autocomplete="current-password" autofocus><button>Open</button><div id="m"></div></form>
<script>f.onsubmit=async e=>{e.preventDefault();const r=await fetch('/api/login',{method:'POST',body:JSON.stringify({pin:p.value})});
if(r.ok)location.reload();else{m.textContent=(await r.json().catch(()=>({}))).error||'Wrong PIN';p.value='';}};</script></body></html>"""


def safe_name(name):
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", str(name or "")).strip().rstrip(".")
    return name[:80] or "Unnamed"


# Files are written as plain UTF-8; reads use "utf-8-sig" so files saved by Notepad (with a BOM) still load
def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def scan_characters():
    """Read every character file; give missing or duplicate ids a fresh one."""
    id_to_file.clear()
    chars = []
    for fn in sorted(os.listdir(CHAR_DIR), key=str.lower):
        path = os.path.join(CHAR_DIR, fn)
        if not fn.lower().endswith(".json") or not os.path.isfile(path):
            continue
        try:
            with open(path, encoding="utf-8-sig") as f:
                data = json.load(f)
        except (OSError, ValueError):
            print(f"Skipping unreadable file: {fn}")
            continue
        if not isinstance(data, dict):
            continue
        if not data.get("id") or data["id"] in id_to_file:
            data["id"] = uuid.uuid4().hex[:12]
            write_json(path, data)
        id_to_file[data["id"]] = fn
        chars.append(data)
    return chars


def save_character(data):
    cid = data.get("id")
    if not cid:
        raise ValueError("character has no id")
    old = id_to_file.get(cid)
    # Revision check: refuse to overwrite a newer save from another device
    if old and os.path.exists(os.path.join(CHAR_DIR, old)):
        try:
            with open(os.path.join(CHAR_DIR, old), encoding="utf-8-sig") as f:
                current = json.load(f)
        except (OSError, ValueError):
            current = {}
        if int(data.get("rev") or 0) != int(current.get("rev") or 0):
            raise Conflict(current)
    data["rev"] = int(data.get("rev") or 0) + 1
    base = safe_name(data.get("name"))
    target, n = base + ".json", 2
    # Avoid clobbering a different character that already uses this name
    while target.lower() != (old or "").lower() and os.path.exists(os.path.join(CHAR_DIR, target)):
        target, n = f"{base} ({n}).json", n + 1
    write_json(os.path.join(CHAR_DIR, target), data)
    if old and old != target and os.path.exists(os.path.join(CHAR_DIR, old)):
        os.remove(os.path.join(CHAR_DIR, old))
    id_to_file[cid] = target
    return {"file": target, "rev": data["rev"]}


def delete_character(cid):
    fn = id_to_file.pop(cid, None)
    if not fn:
        return
    os.makedirs(DELETED_DIR, exist_ok=True)
    stamp = time.strftime("%Y-%m-%d %H%M%S")
    shutil.move(os.path.join(CHAR_DIR, fn), os.path.join(DELETED_DIR, f"{fn[:-5]} - deleted {stamp}.json"))


# ---------------------------------------------------------------- backups
last_backup = [0.0]


def backup_sources():
    files = [(os.path.join(CHAR_DIR, fn), fn) for fn in sorted(os.listdir(CHAR_DIR)) if fn.lower().endswith(".json")]
    if os.path.isfile(HOMEBREW_FILE):
        files.append((HOMEBREW_FILE, "homebrew.js"))
    return files


def fingerprint(files):
    h = hashlib.sha256()
    for path, name in files:
        h.update(name.encode())
        with open(path, "rb") as f:
            h.update(f.read())
    return h.hexdigest()


def char_name(path):
    try:
        with open(path, encoding="utf-8-sig") as f:
            return str(json.load(f).get("name") or "Unnamed")
    except (OSError, ValueError, AttributeError):
        return "(unreadable)"


def list_backups():
    """Newest first: [{name, reason, when, fingerprint, chars: [{file, name}], homebrew}]"""
    out = []
    if not os.path.isdir(BACKUP_DIR):
        return out
    for d in os.listdir(BACKUP_DIR):
        folder = os.path.join(BACKUP_DIR, d)
        try:
            with open(os.path.join(folder, ".backup.json"), encoding="utf-8-sig") as f:
                info = json.load(f)
        except (OSError, ValueError):
            continue  # not one of ours
        files = sorted(fn for fn in os.listdir(folder) if fn.lower().endswith(".json") and not fn.startswith("."))
        out.append({"name": d, "reason": info.get("reason", ""), "when": info.get("when", 0), "fingerprint": info.get("fingerprint", ""),
                    "chars": [{"file": fn, "name": char_name(os.path.join(folder, fn))} for fn in files],
                    "homebrew": os.path.isfile(os.path.join(folder, "homebrew.js"))})
    return sorted(out, key=lambda b: b["when"], reverse=True)


def make_backup(reason, force=False):
    """Copy Characters\\ (and homebrew.js) into Backups\\<date time>. Skipped when nothing changed since the last one."""
    last_backup[0] = time.time()
    files = backup_sources()
    if not any(n.endswith(".json") for _, n in files):
        return None
    fp = fingerprint(files)
    backups = list_backups()
    if backups and backups[0]["fingerprint"] == fp and not force:
        return None
    name, n = time.strftime("%Y-%m-%d %H%M%S"), 2
    while os.path.exists(os.path.join(BACKUP_DIR, name)):
        name, n = f"{time.strftime('%Y-%m-%d %H%M%S')} ({n})", n + 1
    folder = os.path.join(BACKUP_DIR, name)
    os.makedirs(folder)
    for path, fn in files:
        shutil.copy2(path, os.path.join(folder, fn))
    write_json(os.path.join(folder, ".backup.json"), {"reason": reason, "when": time.time(), "fingerprint": fp})
    for old in list_backups()[KEEP_BACKUPS:]:
        shutil.rmtree(os.path.join(BACKUP_DIR, old["name"]), ignore_errors=True)
    return name


def list_deleted():
    if not os.path.isdir(DELETED_DIR):
        return []
    out = [{"file": fn, "name": char_name(os.path.join(DELETED_DIR, fn)), "when": os.path.getmtime(os.path.join(DELETED_DIR, fn))}
           for fn in os.listdir(DELETED_DIR) if fn.lower().endswith(".json")]
    return sorted(out, key=lambda d: d["when"], reverse=True)


def restore_from_backup(backup, fn):
    """Put a character's older copy back. It becomes the newest version; the current files are backed up first."""
    names = [b["name"] for b in list_backups()]
    folder = os.path.join(BACKUP_DIR, backup)
    if backup not in names or fn.startswith(".") or not fn.lower().endswith(".json") or fn not in os.listdir(folder):
        raise ValueError("no such backup file")
    with open(os.path.join(folder, fn), encoding="utf-8-sig") as f:
        data = json.load(f)
    make_backup("before restoring " + str(data.get("name") or fn))
    scan_characters()
    old = id_to_file.get(data.get("id"))
    if old:  # same character still here: take over its revision so the save goes through
        with open(os.path.join(CHAR_DIR, old), encoding="utf-8-sig") as f:
            data["rev"] = int(json.load(f).get("rev") or 0)
    else:
        data["rev"] = 0
    save_character(data)
    return data.get("name")


def restore_deleted(fn):
    if fn.startswith(".") or not fn.lower().endswith(".json") or fn not in os.listdir(DELETED_DIR):
        raise ValueError("no such deleted file")
    path = os.path.join(DELETED_DIR, fn)
    with open(path, encoding="utf-8-sig") as f:
        data = json.load(f)
    scan_characters()
    if not data.get("id") or data["id"] in id_to_file:
        data["id"] = uuid.uuid4().hex[:12]  # a copy of it is already back
    data["rev"] = 0
    save_character(data)
    os.remove(path)
    return data.get("name")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # keep the console quiet

    def send(self, code, body=b"", ctype="application/json", headers=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"null")

    # ---- who may ask what ----
    def ip(self):
        ip = ipaddress.ip_address(self.client_address[0])
        return ip.ipv4_mapped or ip if ip.version == 6 else ip

    def is_local(self):
        return self.ip().is_loopback

    def host_ok(self):
        """Blocks DNS-rebinding: only IP addresses, localhost, or local names (no dots, .local, .lan)."""
        host = (self.headers.get("Host") or "").strip().lower()
        host = host[1:host.find("]")] if host.startswith("[") else host.rsplit(":", 1)[0]
        if host == "localhost" or "." not in host or host.endswith((".local", ".lan", ".home")):
            return bool(host)
        try:
            ipaddress.ip_address(host)
            return True
        except ValueError:
            return False

    def origin_ok(self):
        """Blocks other websites from posting to the tracker."""
        origin = self.headers.get("Origin")
        if not origin:
            return True
        return urlparse(origin).netloc.lower() == (self.headers.get("Host") or "").lower()

    def token(self):
        c = SimpleCookie(self.headers.get("Cookie") or "")
        return c["dndpin"].value if "dndpin" in c else ""

    def gate(self, path):
        """True when the request may go ahead; otherwise the answer has been sent."""
        if not self.host_ok() or (self.command == "POST" and not self.origin_ok()):
            self.send(403, {"error": "forbidden"})
            return False
        if self.is_local():
            return True
        if not self.ip().is_private or not load_network().get("lan"):
            self.send(403, {"error": "forbidden"})
            return False
        if path == "/api/login" or self.token() in sessions:
            return True
        if path.startswith("/api/") or path.endswith(".js") or path.endswith(".css"):
            self.send(401, {"error": "PIN needed"})
        else:
            self.send(200, LOGIN_PAGE.encode(), STATIC_TYPES[".html"])
        return False

    def settings_file(self):
        if self.is_local():
            return SETTINGS_FILE
        os.makedirs(DEVICE_DIR, exist_ok=True)
        return os.path.join(DEVICE_DIR, re.sub(r"[^0-9a-fA-F.]", "_", str(self.ip())) + ".json")

    def login(self):
        ip, now = str(self.ip()), time.time()
        count, until = failures.get(ip, [0, 0])
        if now < until:
            return self.send(429, {"error": f"Too many tries. Wait {int(until - now) + 1} seconds."})
        net, pin = load_network(), str((self.body() or {}).get("pin", ""))
        if net.get("hash") and hmac.compare_digest(pin_hash(pin, net["salt"]), net["hash"]):
            failures.pop(ip, None)
            token = secrets.token_urlsafe(24)
            sessions.add(token)
            return self.send(200, {"ok": True}, headers={"Set-Cookie": f"dndpin={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000"})
        count += 1
        failures[ip] = [count, now + 30 * 2 ** (count - 5) if count >= 5 else 0]  # after 5 wrong PINs: 30 s, 60 s, 120 s…
        return self.send(401, {"error": "Wrong PIN"})

    def network_info(self):
        net = load_network()
        return {"lan": bool(net.get("lan")), "hasPin": bool(net.get("hash")), "port": PORT, "addresses": lan_addresses(), "devices": len(sessions)}

    def set_network(self, data):
        net = load_network()
        pin = str(data.get("pin") or "")
        if pin:
            if not re.fullmatch(r"\d{4,12}", pin):
                return self.send(400, {"error": "The PIN must be 4 to 12 digits"})
            net["salt"] = secrets.token_hex(16)
            net["hash"] = pin_hash(pin, net["salt"])
            sessions.clear()  # a new PIN signs every device out
        if data.get("signout"):
            sessions.clear()
        lan = bool(data.get("lan", net.get("lan")))
        if lan and not net.get("hash"):
            return self.send(400, {"error": "Set a PIN first"})
        changed = lan != bool(net.get("lan"))
        net["lan"] = lan
        write_json(NETWORK_FILE, net)
        self.send(200, {**self.network_info(), "restarting": changed})
        if changed:  # listen on the new address: stop this server; main() starts it again
            restart.set()
            threading.Timer(0.3, SERVER.shutdown).start()

    def do_GET(self):
        path = urlparse(self.path).path
        if not self.gate(path):
            return
        with lock:
            # App page and its scripts/styles - only plain files directly inside App files
            if path == "/homebrew.js":
                return self.send(200, homebrew_js(), STATIC_TYPES[".js"])
            name = path.lstrip("/") or "index.html"
            ext = os.path.splitext(name)[1].lower()
            if "/" not in name and "\\" not in name and ext in STATIC_TYPES and os.path.isfile(os.path.join(APP_DIR, name)):
                with open(os.path.join(APP_DIR, name), "rb") as f:
                    return self.send(200, f.read(), STATIC_TYPES[ext])
            if path == "/api/characters":
                return self.send(200, scan_characters())
            if path == "/api/backups":
                return self.send(200, {"backups": list_backups(), "deleted": list_deleted(), "folder": BACKUP_DIR, "keep": KEEP_BACKUPS})
            if path == "/api/revs":
                return self.send(200, {c["id"]: int(c.get("rev") or 0) for c in scan_characters()})
            if path == "/api/info":
                return self.send(200, {"local": self.is_local(), "lan": bool(load_network().get("lan"))})
            if path == "/api/network":
                return self.send(200, self.network_info()) if self.is_local() else self.send(403, {"error": "only on the tracker's PC"})
            if path == "/api/settings":
                try:
                    with open(self.settings_file(), encoding="utf-8-sig") as f:
                        return self.send(200, json.load(f))
                except (OSError, ValueError):
                    return self.send(200, {})
        self.send(404, {"error": "not found"})

    def do_POST(self):
        path = unquote(urlparse(self.path).path)
        if not self.gate(path):
            return
        try:
            if path == "/api/login":
                return self.login()
            if path in ("/api/network", "/api/open-folder") and not self.is_local():
                return self.send(403, {"error": "only on the tracker's PC"})
            with lock:
                if path == "/api/network":
                    return self.set_network(self.body() or {})
                if path == "/api/characters":
                    result = save_character(self.body())
                    if time.time() - last_backup[0] > BACKUP_EVERY:
                        make_backup("every 6 hours")
                    return self.send(200, result)
                if path == "/api/backups":
                    return self.send(200, {"made": make_backup("made by hand", force=True)})
                if path == "/api/backups/restore":
                    b = self.body() or {}
                    return self.send(200, {"name": restore_from_backup(str(b.get("backup", "")), str(b.get("file", "")))})
                if path == "/api/deleted/restore":
                    return self.send(200, {"name": restore_deleted(str((self.body() or {}).get("file", "")))})
                if path.startswith("/api/characters/delete/"):
                    delete_character(path.rsplit("/", 1)[1])
                    return self.send(200, {"ok": True})
                if path == "/api/settings":
                    write_json(self.settings_file(), self.body())
                    return self.send(200, {"ok": True})
                if path == "/api/homebrew":
                    save_homebrew(self.body())
                    return self.send(200, {"ok": True})
                if path == "/api/open-folder":
                    which = (self.body() or {}).get("which")
                    if which == "backups":
                        os.makedirs(BACKUP_DIR, exist_ok=True)
                    os.startfile(BACKUP_DIR if which == "backups" else CHAR_DIR)
                    return self.send(200, {"ok": True})
        except Conflict as e:
            return self.send(409, {"error": "conflict", "current": e.current})
        except (OSError, ValueError) as e:
            return self.send(500, {"error": str(e)})
        self.send(404, {"error": "not found"})


def main():
    global SERVER
    os.makedirs(CHAR_DIR, exist_ok=True)
    url = f"http://127.0.0.1:{PORT}/"
    first = True
    while True:
        lan = bool(load_network().get("lan"))
        try:
            SERVER = ThreadingHTTPServer(("0.0.0.0" if lan else "127.0.0.1", PORT), Handler)
        except OSError:
            if first:
                # Already running (e.g. launched twice) - just open the app.
                if "--no-browser" not in sys.argv:
                    webbrowser.open(url)
                sys.exit(0)
            time.sleep(0.5)  # the old socket is still closing
            continue
        print("D&D 5e Tracker is running at", url)
        if lan:
            print("Phone access is ON. On your home network, open:", ", ".join(f"http://{ip}:{PORT}/" for ip in lan_addresses()) or "(no network address found)")
        if first:
            print("Characters are saved in:", CHAR_DIR)
            try:
                made = make_backup("tracker started")
                print("Backed up your characters to:", os.path.join(BACKUP_DIR, made) if made else "(no changes since the last backup)")
            except OSError as e:
                print("Could not back up the characters:", e)
            print("Keep this window open while you play. Close it to stop the tracker.")
            if "--no-browser" not in sys.argv:
                threading.Timer(0.5, webbrowser.open, [url]).start()
        first = False
        try:
            SERVER.serve_forever()
        except KeyboardInterrupt:
            break
        finally:
            SERVER.server_close()
        if not restart.is_set():
            break
        restart.clear()


if __name__ == "__main__":
    main()
