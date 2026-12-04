"""Stress-test checker: compares what the tracker recorded at every level against 5e (2014) rules tables written
here independently of the app's own data. Usage: python -I oracle_check.py <Characters folder>"""
import glob, json, math, os, re, sys
sys.stdout.reconfigure(encoding="utf-8")

HD = {"Barbarian": 12, "Fighter": 10, "Paladin": 10, "Ranger": 10, "Bard": 8, "Cleric": 8, "Druid": 8, "Monk": 8, "Rogue": 8,
      "Warlock": 8, "Artificer": 8, "Sorcerer": 6, "Wizard": 6}
SAVES = {"Barbarian": {"str", "con"}, "Bard": {"dex", "cha"}, "Cleric": {"wis", "cha"}, "Druid": {"int", "wis"}, "Fighter": {"str", "con"},
         "Monk": {"str", "dex"}, "Paladin": {"wis", "cha"}, "Ranger": {"str", "dex"}, "Rogue": {"dex", "int"}, "Sorcerer": {"con", "cha"},
         "Warlock": {"wis", "cha"}, "Wizard": {"int", "wis"}, "Artificer": {"con", "int"}}
ASI = {k: {4, 8, 12, 16, 19} for k in HD}
ASI["Fighter"] |= {6, 14}
ASI["Rogue"] |= {10}
SUBCLASS_AT = {"Barbarian": 3, "Bard": 3, "Cleric": 1, "Druid": 2, "Fighter": 3, "Monk": 3, "Paladin": 3, "Ranger": 3, "Rogue": 3,
               "Sorcerer": 1, "Warlock": 1, "Wizard": 2, "Artificer": 3}
FULL = {1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2], 6: [4, 3, 3], 7: [4, 3, 3, 1], 8: [4, 3, 3, 2], 9: [4, 3, 3, 3, 1],
        10: [4, 3, 3, 3, 2], 11: [4, 3, 3, 3, 2, 1], 12: [4, 3, 3, 3, 2, 1], 13: [4, 3, 3, 3, 2, 1, 1], 14: [4, 3, 3, 3, 2, 1, 1],
        15: [4, 3, 3, 3, 2, 1, 1, 1], 16: [4, 3, 3, 3, 2, 1, 1, 1], 17: [4, 3, 3, 3, 2, 1, 1, 1, 1], 18: [4, 3, 3, 3, 3, 1, 1, 1, 1],
        19: [4, 3, 3, 3, 3, 2, 1, 1, 1], 20: [4, 3, 3, 3, 3, 2, 2, 1, 1]}
PACT = {1: (1, 1), 2: (2, 1), 3: (2, 2), 4: (2, 2), 5: (2, 3), 6: (2, 3), 7: (2, 4), 8: (2, 4), 9: (2, 5), 10: (2, 5)}
for L in range(11, 17): PACT[L] = (3, 5)
for L in range(17, 21): PACT[L] = (4, 5)
def tier(L, table):  # table: [(from level, value), ...]
    v = 0
    for at, x in table:
        if L >= at: v = x
    return v
CANTRIPS = {"Bard": [(1, 2), (4, 3), (10, 4)], "Cleric": [(1, 3), (4, 4), (10, 5)], "Druid": [(1, 2), (4, 3), (10, 4)],
            "Sorcerer": [(1, 4), (4, 5), (10, 6)], "Warlock": [(1, 2), (4, 3), (10, 4)], "Wizard": [(1, 3), (4, 4), (10, 5)],
            "Artificer": [(1, 2), (10, 3), (14, 4)], "Arcane Trickster": [(3, 3), (10, 4)], "Eldritch Knight": [(3, 2), (10, 3)]}
KNOWN = {"Bard": [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
         "Sorcerer": [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
         "Warlock": [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
         "Ranger": [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
         "Arcane Trickster": [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13]}
CHOICES = {("Warlock", "Eldritch Invocations"): [(2, 2), (5, 3), (7, 4), (9, 5), (12, 6), (15, 7), (18, 8)], ("Warlock", "Pact Boon"): [(3, 1)],
           ("Sorcerer", "Metamagic"): [(3, 2), (10, 3), (17, 4)], ("Artificer", "Infusions"): [(2, 4), (6, 6), (10, 8), (14, 10), (18, 12)],
           ("Fighter", "Fighting Style"): [(1, 1)], ("Paladin", "Fighting Style"): [(2, 1)], ("Ranger", "Fighting Style"): [(2, 1)],
           ("Battle Master", "Maneuvers"): [(3, 3), (7, 5), (10, 7), (15, 9)]}
EXPERTISE = {"Rogue": [(1, 2), (6, 4)], "Bard": [(3, 2), (10, 4)]}
def res_expect(cls, L, sub, mods):
    """Expected uses of class resources: {key: uses or 'inf'}"""
    e = {}
    if cls == "Barbarian": e["Rage"] = "inf" if L >= 20 else tier(L, [(1, 2), (3, 3), (6, 4), (12, 5), (17, 6)])
    if cls == "Bard": e["Bardic Inspiration"] = max(1, mods["cha"])
    if cls == "Cleric" and L >= 2: e["Channel Divinity"] = tier(L, [(2, 1), (6, 2), (18, 3)])
    if cls == "Druid" and L >= 2: e["Wild Shape"] = "inf" if L >= 20 else 2
    if cls == "Fighter":
        e["Second Wind"] = 1
        if L >= 2: e["Action Surge"] = 2 if L >= 17 else 1
        if L >= 9: e["Indomitable"] = tier(L, [(9, 1), (13, 2), (17, 3)])
        if sub == "Battle Master" and L >= 3: e["Superiority Dice"] = tier(L, [(3, 4), (7, 5), (15, 6)])
    if cls == "Monk" and L >= 2: e["Ki"] = L
    if cls == "Paladin":
        e["Lay on Hands"] = 5 * L; e["Divine Sense"] = 1 + mods["cha"]
        if L >= 3: e["Channel Divinity"] = 1
    if cls == "Sorcerer" and L >= 2: e["Sorcery Points"] = L
    if cls == "Wizard": e["Arcane Recovery"] = 1
    if cls == "Artificer" and L >= 7: e["Flash of Genius"] = max(1, mods["int"])
    return e
FEATURES = {  # signature features: (class level, name)
    "Barbarian": [(1, "Rage"), (1, "Unarmored Defense"), (2, "Reckless Attack"), (2, "Danger Sense"), (5, "Extra Attack"), (5, "Fast Movement"),
                  (7, "Feral Instinct"), (9, "Brutal Critical"), (11, "Relentless Rage"), (15, "Persistent Rage"), (18, "Indomitable Might"), (20, "Primal Champion")],
    "Bard": [(1, "Bardic Inspiration"), (2, "Jack of All Trades"), (2, "Song of Rest"), (3, "Expertise"), (5, "Font of Inspiration"), (6, "Countercharm"),
             (10, "Magical Secrets"), (20, "Superior Inspiration")],
    "Cleric": [(1, "Spellcasting"), (2, "Channel Divinity"), (5, "Destroy Undead"), (10, "Divine Intervention")],
    "Druid": [(1, "Druidic"), (2, "Wild Shape"), (18, "Timeless Body"), (18, "Beast Spells"), (20, "Archdruid")],
    "Fighter": [(1, "Fighting Style"), (1, "Second Wind"), (2, "Action Surge"), (5, "Extra Attack"), (9, "Indomitable")],
    "Monk": [(1, "Martial Arts"), (1, "Unarmored Defense"), (2, "Ki"), (2, "Unarmored Movement"), (3, "Deflect Missiles"), (4, "Slow Fall"),
             (5, "Extra Attack"), (5, "Stunning Strike"), (6, "Ki-Empowered Strikes"), (7, "Evasion"), (7, "Stillness of Mind"), (10, "Purity of Body"),
             (13, "Tongue of the Sun and Moon"), (14, "Diamond Soul"), (15, "Timeless Body"), (18, "Empty Body"), (20, "Perfect Self")],
    "Paladin": [(1, "Divine Sense"), (1, "Lay on Hands"), (2, "Fighting Style"), (2, "Divine Smite"), (3, "Divine Health"), (5, "Extra Attack"), (6, "Aura of Protection")],
    "Ranger": [(1, "Favored Enemy"), (1, "Natural Explorer"), (2, "Fighting Style"), (3, "Primeval Awareness"), (5, "Extra Attack")],
    "Rogue": [(1, "Expertise"), (1, "Sneak Attack"), (1, "Thieves' Cant"), (2, "Cunning Action"), (5, "Uncanny Dodge"), (7, "Evasion"),
              (11, "Reliable Talent"), (14, "Blindsense"), (15, "Slippery Mind")],
    "Sorcerer": [(2, "Font of Magic"), (3, "Metamagic"), (20, "Sorcerous Restoration")],
    "Warlock": [(1, "Pact Magic"), (2, "Eldritch Invocations"), (3, "Pact Boon"), (11, "Mystic Arcanum")],
    "Wizard": [(1, "Arcane Recovery"), (18, "Spell Mastery"), (20, "Signature Spells")],
    "Artificer": [(1, "Magical Tinkering"), (2, "Infuse Item"), (3, "The Right Tool for the Job"), (6, "Tool Expertise"), (7, "Flash of Genius")],
    "Berserker": [(3, "Frenzy")], "Lore": [(3, "Cutting Words"), (6, "Additional Magical Secrets")], "Life": [(1, "Disciple of Life")],
    "Moon": [(2, "Combat Wild Shape")], "Battle Master": [(3, "Combat Superiority")], "Open Hand": [(3, "Open Hand Technique")],
    "Evocation": [(2, "Sculpt Spells")], "Devotion": [(3, "Channel Divinity"), (7, "Aura of Devotion")], "Fiend": [(1, "Dark One's Blessing")], "Hunter": [(3, "Hunter's Prey")],
    "Arcane Trickster": [(3, "Mage Hand Legerdemain")], "Artillerist": [(3, "Eldritch Cannon")], "Draconic Bloodline": [(1, "Draconic Resilience")],
}
PREPARED = {"Cleric": "full", "Druid": "full", "Wizard": "full", "Paladin": "half", "Artificer": "half"}
ABIL = ["str", "dex", "con", "int", "wis", "cha"]
md = lambda v: (v - 10) // 2

def expected_slots(classes):
    """Spell slots by the multiclass rules (only classes that already have Spellcasting count)."""
    active = []
    for k in classes:
        n, L, s = k["n"], k["l"], k.get("s") or ""
        if n in ("Bard", "Cleric", "Druid", "Sorcerer", "Wizard"): active.append(("full", L))
        elif n in ("Paladin", "Ranger") and L >= 2: active.append(("half", L))
        elif n == "Artificer": active.append(("art", L))
        elif s in ("Arcane Trickster", "Eldritch Knight") and L >= 3: active.append(("third", L))
    if not active: return []
    if len(active) == 1:
        t, L = active[0]
        lv = {"full": L, "half": math.ceil(L / 2), "art": math.ceil(L / 2), "third": math.ceil(L / 3)}[t]
    else:
        lv = sum({"full": L, "half": L // 2, "art": math.ceil(L / 2), "third": L // 3}[t] for t, L in active)
    return FULL.get(lv, [])

problems = {}
def bad(name, level, msg):
    problems.setdefault(name, []).append(f"L{level}: {msg}")

for f in sorted(glob.glob(os.path.join(sys.argv[1], "ST *.json"))):
    c = json.load(open(f, encoding="utf-8-sig"))
    name, snaps = c["name"], c["ui"]["stress"]
    first = snaps[0]["classes"][0]["n"]
    prev = None
    for s in snaps:
        L, cls = s["level"], {k["n"]: k for k in s["classes"]}
        mods = {a: md(s["abil"][a]) for a in ABIL}
        # proficiency bonus, hit dice
        if s["pb"] != math.ceil(L / 4) + 1: bad(name, L, f"proficiency bonus {s['pb']}, expected {math.ceil(L / 4) + 1}")
        exp_hd = {}
        for k in s["classes"]: exp_hd[HD[k["n"]]] = exp_hd.get(HD[k["n"]], 0) + k["l"]
        if {d: t for d, t in s["hd"]} != exp_hd: bad(name, L, f"hit dice {s['hd']}, expected {exp_hd}")
        # hit points: first level max die, then average; CON counts for every level; Draconic Resilience +1 per sorcerer level
        hp = HD[first] + sum((HD[k["n"]] // 2 + 1) * k["l"] for k in s["classes"]) - (HD[first] // 2 + 1) + L * mods["con"]
        if (cls.get("Sorcerer") or {}).get("s") == "Draconic Bloodline": hp += cls["Sorcerer"]["l"]
        if s["hp"] != hp: bad(name, L, f"max HP {s['hp']}, expected {hp} (CON {mods['con']:+d})")
        # saving throws: only the first class's
        if set(s["saves"]) != SAVES[first]: bad(name, L, f"save proficiencies {sorted(s['saves'])}, expected {sorted(SAVES[first])}")
        # subclass chosen at the right class level
        for k in s["classes"]:
            if k["l"] >= SUBCLASS_AT[k["n"]] and not k.get("s"): bad(name, L, f"{k['n']} {k['l']} has no subclass (due at {SUBCLASS_AT[k['n']]})")
            if k["l"] < SUBCLASS_AT[k["n"]] and k.get("s"): bad(name, L, f"{k['n']} {k['l']} already has subclass {k['s']} (due at {SUBCLASS_AT[k['n']]})")
        # ability score improvements: the step appears exactly at ASI class levels
        if prev:
            gained = [k for k in s["classes"] if k["l"] > (next((p["l"] for p in prev["classes"] if p["n"] == k["n"]), 0))]
            if len(gained) != 1: bad(name, L, f"expected exactly one class to gain a level, got {gained}")
            else:
                g = gained[0]; asi_step = "Ability Score Improvement" in s["steps"]
                if asi_step != (g["l"] in ASI[g["n"]]): bad(name, L, f"{g['n']} {g['l']}: ASI step {'shown' if asi_step else 'missing'}")
                d_sum = sum(s["abil"].values()) - sum(prev["abil"].values())
                want = 2 if g["l"] in ASI[g["n"]] else 0
                if g["n"] == "Barbarian" and g["l"] == 20: want += 8  # Primal Champion: +4 STR, +4 CON
                if d_sum != want: bad(name, L, f"ability scores went up by {d_sum}, expected {want}")
        # spell slots and pact magic
        exp = expected_slots(s["classes"]); got = [x for x in s["slots"] if x]
        if got != exp: bad(name, L, f"spell slots {got}, expected {exp}")
        w = cls.get("Warlock")
        if w:
            want = PACT[w["l"]]; got = (s["pact"] or {}).get("count"), (s["pact"] or {}).get("level")
            if got != want: bad(name, L, f"pact slots {got}, expected {want}")
        # per spellcasting class: cantrips, spells known / spellbook, prepared limit
        for e in s["casters"]:
            k = cls[e["cls"]]; Lc = k["l"]; key = e["sub"] if e["sub"] in KNOWN or e["sub"] in CANTRIPS else e["cls"]
            if key in CANTRIPS and e["cantrips"] != tier(Lc, CANTRIPS[key]): bad(name, L, f"{e['cls']} {Lc} cantrips {e['cantrips']}, expected {tier(Lc, CANTRIPS[key])}")
            if key in KNOWN:
                want = KNOWN[key][Lc - 1] + (2 if k.get("s") == "Lore" and Lc >= 6 else 0)
                if e["spells"] != want: bad(name, L, f"{e['cls']} {Lc} spells known {e['spells']}, expected {want}")
            if e["cls"] == "Wizard" and e["spells"] != 6 + 2 * (Lc - 1): bad(name, L, f"Wizard {Lc} spellbook {e['spells']}, expected {6 + 2 * (Lc - 1)}")
            if e["cls"] in PREPARED:
                ab = mods[e["ability"]]
                lim = max(1, ab + (Lc if PREPARED[e["cls"]] == "full" else Lc // 2))
                if e["cls"] in ("Paladin",) and Lc < 2: lim = 0
                if e["prepLimit"] != lim and not (e["cls"] == "Paladin" and Lc < 2): bad(name, L, f"{e['cls']} {Lc} prepare limit {e['prepLimit']}, expected {lim}")
                if e["prepared"] > (e["prepLimit"] or 0): bad(name, L, f"{e['cls']} has {e['prepared']} prepared, over the limit {e['prepLimit']}")
        # class choices and expertise
        for (who, ck), table in CHOICES.items():
            k = cls.get(who) or next((x for x in s["classes"] if x.get("s") == who), None)
            if not k: continue
            want = tier(k["l"], table)
            if (s["choices"].get(ck) or 0) != want: bad(name, L, f"{ck} {s['choices'].get(ck, 0)}, expected {want} at {k['n']} {k['l']}")
        exp_exp = sum(tier(cls[k]["l"], EXPERTISE[k]) for k in EXPERTISE if k in cls)
        if s["expertise"] != exp_exp: bad(name, L, f"expertise skills {s['expertise']}, expected {exp_exp}")
        # class resources
        res = {k.split(":", 1)[1]: v for k, v in s["res"]}
        for k in s["classes"]:
            for rk, want in res_expect(k["n"], k["l"], k.get("s"), mods).items():
                got = next((v for n, v in res.items() if n.startswith(rk)), "MISSING")
                if got != want: bad(name, L, f"{k['n']} {k['l']} {rk}: {got}, expected {want}")
        # signature features present from the right class level (and not before)
        text = s["features"].lower()
        for k in s["classes"]:
            for at, feat in FEATURES.get(k["n"], []) + FEATURES.get(k.get("s") or "", []):
                has = feat.lower() in text
                if k["l"] >= at and not has: bad(name, L, f"missing feature {feat} ({k['n']} {at})")
        prev = s
    print(f"{name}: {len(snaps)} levels checked, {len(problems.get(name, []))} problem(s)")
print()
for n, ps in problems.items():
    print("==", n)
    for p in ps[:40]: print("  ", p)
    if len(ps) > 40: print(f"   … {len(ps) - 40} more")
