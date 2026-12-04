"""Make a zip of the D&D 5e Tracker to give to someone else.

Includes Start D&D Tracker.bat and App files, but never your settings, phone-access PIN (network.json), per-device
settings or deleted characters. Asks whether to add your characters and homebrew.
Usage: python -I make_share_copy.py [DND folder] [--chars y|n] [--homebrew y|n] [--no-open]
The zip goes into <DND folder>\\Share\\.
"""
import os
import sys
import time
import zipfile

SKIP_FILES = {"settings.json", "network.json"}
SKIP_DIRS = {"Deleted characters", "Device settings", "__pycache__"}
README = """D&D 5e Tracker
==============

1. Install Python 3 if you don't have it (Microsoft Store, or python.org).
2. Unzip this folder anywhere, then double-click "Start D&D Tracker.bat".
   If Windows says "Windows protected your PC", click "More info" and then "Run anyway".
3. The tracker opens in your browser. Keep its small window open while you play.

Your characters are saved in the Characters folder. Backups go into the Backups folder each time you start it.
"""


def ask(question, default, given):
    if given is not None:
        return given
    try:
        a = input(f"{question} [{'Y/n' if default else 'y/N'}] ").strip().lower()
    except EOFError:
        return default
    return default if not a else a.startswith("y")


def flag(name):
    if name in sys.argv:
        i = sys.argv.index(name)
        return sys.argv[i + 1].lower().startswith("y")
    return None


def main():
    args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith("--") and not sys.argv[i - 1].startswith("--chars") and not sys.argv[i - 1].startswith("--homebrew")]
    root = os.path.abspath(args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    app = os.path.join(root, "App files")
    if not os.path.isfile(os.path.join(app, "server.py")):
        sys.exit(f"Can't find the tracker in {root}")
    chars_dir, hb_file = os.path.join(root, "Characters"), os.path.join(root, "Homebrew", "homebrew.js")
    chars = sorted(f for f in os.listdir(chars_dir) if f.lower().endswith(".json")) if os.path.isdir(chars_dir) else []
    with_chars = bool(chars) and ask(f"Include your {len(chars)} character file{'s' if len(chars) != 1 else ''}?", False, flag("--chars"))
    with_hb = os.path.isfile(hb_file) and ask("Include your homebrew (homebrew.js)?", True, flag("--homebrew"))

    out_dir = os.path.join(root, "Share")
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f"D&D Tracker {time.strftime('%Y-%m-%d %H%M')}.zip")
    top = "D&D Tracker"
    n = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(f"{top}/README.txt", README)
        z.write(os.path.join(root, "Start D&D Tracker.bat"), f"{top}/Start D&D Tracker.bat")
        for folder, dirs, files in os.walk(app):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            for f in files:
                if f in SKIP_FILES or f.endswith(".tmp"):
                    continue
                path = os.path.join(folder, f)
                z.write(path, f"{top}/App files/" + os.path.relpath(path, app).replace(os.sep, "/"))
                n += 1
        z.writestr(f"{top}/Characters/", "")  # the folder, even when empty
        if with_chars:
            for f in chars:
                z.write(os.path.join(chars_dir, f), f"{top}/Characters/{f}")
        if with_hb:
            z.write(hb_file, f"{top}/Homebrew/homebrew.js")
    size = os.path.getsize(out) / 1024 / 1024
    print(f"\nMade {out}")
    print(f"  {n} app files{f', {len(chars)} characters' if with_chars else ', no characters'}{', homebrew' if with_hb else ''}, {size:.1f} MB")
    print("  Not included: your settings, phone-access PIN, device settings, deleted characters.")
    if "--no-open" not in sys.argv:
        try:
            os.startfile(out_dir)
        except OSError:
            pass


if __name__ == "__main__":
    main()
