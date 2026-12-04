"""Test harness: runs App files/server.py with every data file in a scratch folder, always bound to 127.0.0.1
(so turning phone access on never opens the PC to the network), and with a switch that makes requests
look like they come from a phone at 192.168.1.50.  Usage: python -I run_server.py <server.py> <data dir> <port>"""
import importlib.util, ipaddress, os, sys, threading

server_py, data, port = sys.argv[1], sys.argv[2], sys.argv[3]
os.environ["DND_TRACKER_PORT"] = port
spec = importlib.util.spec_from_file_location("trackerserver", server_py)
srv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(srv)

srv.CHAR_DIR = os.path.join(data, "Characters")
srv.DELETED_DIR = os.path.join(data, "Deleted characters")
srv.SETTINGS_FILE = os.path.join(data, "settings.json")
srv.HOMEBREW_DIR = os.path.join(data, "Homebrew")
srv.HOMEBREW_FILE = os.path.join(srv.HOMEBREW_DIR, "homebrew.js")
srv.NETWORK_FILE = os.path.join(data, "network.json")
srv.DEVICE_DIR = os.path.join(data, "Device settings")
srv.BACKUP_DIR = os.path.join(data, "Backups")

REMOTE = {"on": False}
real_server = srv.ThreadingHTTPServer
srv.ThreadingHTTPServer = lambda addr, handler: real_server(("127.0.0.1", addr[1]), handler)
real_ip = srv.Handler.ip
srv.Handler.ip = lambda self: ipaddress.ip_address("192.168.1.50") if REMOTE["on"] or self.headers.get("X-Test-Remote") else real_ip(self)

# /__test/remote/on and /__test/remote/off switch every request to "from a phone"
real_get = srv.Handler.do_GET
def do_get(self):
    if self.path.startswith("/__test/remote/"):
        REMOTE["on"] = self.path.endswith("/on")
        return self.send(200, {"remote": REMOTE["on"]})
    return real_get(self)
srv.Handler.do_GET = do_get

sys.argv = [sys.argv[0], "--no-browser"]
srv.main()
