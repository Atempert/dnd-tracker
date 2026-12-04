Tests for server.py's phone access (PIN, lockout, Host/Origin checks, PC-only endpoints, per-device settings,
save revisions). They never touch the real Characters folder and never listen on the network.

1. Start the test server (uses an empty data folder of your choice, always bound to 127.0.0.1):
     python -I run_server.py "..\..\App files\server.py" C:\path\to\empty-folder 8767
2. In another window:
     python -I test_server.py C:\path\to\empty-folder 8767
   Every line should say PASS (it waits 30 s once, for the PIN lockout). Use a fresh empty folder each run.
3. Optional: open http://127.0.0.1:8767/ in a browser. http://127.0.0.1:8767/__test/remote/on makes every
   request look like it comes from a phone (PIN page, phone layout); /__test/remote/off switches back.
4. Backups: seed the data folder's Characters\ with one file, Zz Backup Test.json, containing
     {"id":"zzback1","name":"Zz Backup Test","hp":{"max":20,"current":20,"temp":0},"rev":1}
   then start run_server.py on it and run:  python -I test_backups.py C:\path\to\that-folder 8767
Python will leave a __pycache__ folder in App files after step 1; delete it.
