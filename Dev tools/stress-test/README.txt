Stress test: build characters 1 -> 20 through the app's own creation and level-up guides, then check every level
against 5e (2014) rules tables written independently of the app's data (oracle_check.py).

1. Start an isolated tracker with an empty data folder (never your real characters):
     python -I "..\server-tests\run_server.py" "..\..\App files\server.py" C:\path\to\empty-folder 8767
2. Open http://127.0.0.1:8767/ , close the creation guide that opens on a fresh install, open the browser console,
   paste stress_driver.js, then run one character at a time, waiting for each to finish:
     await ST.full('ST Barbarian', 'Barbarian')      (Bard, Cleric, Druid, Fighter, Monk, Wizard the same way)
     await ST.full('ST Paladin-Warlock', 'Paladin', {seq: [['Paladin', 1], ['Warlock', 3], ['Paladin', 4], ['Warlock', 11]]})
     await ST.full('ST Ranger-Rogue', 'Ranger', {seq: [['Ranger', 1], ['Rogue', 3], ['Ranger', 3], ['Rogue', 12]]})
     await ST.full('ST Artificer-Sorcerer', 'Artificer', {cha: true, seq: [['Artificer', 2], ['Sorcerer', 4], ['Artificer', 6], ['Sorcerer', 7]]})
3. python -I oracle_check.py C:\path\to\empty-folder\Characters
   It checks, at every level: HP, hit dice, proficiency bonus, saving throws, subclass timing, ability score increases
   (and Primal Champion), spell slots (single and multiclass), pact slots, cantrips, spells known (incl. Additional
   Magical Secrets), wizard spellbook size, prepared limits, class choices (fighting styles, invocations, pact boon,
   metamagic, maneuvers, infusions), expertise, class resources and signature class / subclass features.
Delete the __pycache__ folder Python leaves in App files afterwards.
