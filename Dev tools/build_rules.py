"""Turn cached dnd5e.wikidot.com pages + SRD 5.1 JSON into App files/rules-data.js.

Only factual game data (names, numbers, proficiencies, sources) is taken from the wiki.
Full rules text is included only where it comes from the SRD 5.1 (CC-BY-4.0).
Usage: python build_rules.py <wiki_cache_dir> <srd_dir> <out_js>
"""
import html as H, json, os, re, sys
from collections import Counter

RAW, SRD, OUT = sys.argv[1:4]
ABIL = {"strength": "str", "dexterity": "dex", "constitution": "con", "intelligence": "int", "wisdom": "wis", "charisma": "cha"}
SKILLS = {"acrobatics": "acrobatics", "animal handling": "animal", "arcana": "arcana", "athletics": "athletics", "deception": "deception",
          "history": "history", "insight": "insight", "intimidation": "intimidation", "investigation": "investigation", "medicine": "medicine",
          "nature": "nature", "perception": "perception", "performance": "performance", "persuasion": "persuasion", "religion": "religion",
          "sleight of hand": "sleight", "stealth": "stealth", "survival": "survival"}
CLASSES = ["artificer", "barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"]
# Anything not published by Wizards of the Coast for 5e (2014), or playtest material
EXCLUDE_SRC = re.compile(r"unearthed arcana|\bUA\b|homebrew|tal'?dorei|humblewood|critical role|partnered|grim hollow|dmsguild|blood hunter", re.I)
warnings = Counter()


def read(page):
    p = os.path.join(RAW, page.replace(":", "__").replace("/", "_") + ".html")
    if not os.path.exists(p):
        warnings["missing page"] += 1
        return None
    return open(p, encoding="utf-8", errors="replace").read()


def content(doc):
    m = re.search(r'<div id="page-content">(.*?)<div class="page-tags"', doc, re.S) or re.search(r'<div id="page-content">(.*)', doc, re.S)
    body = m.group(1)
    return re.sub(r"<(script|style)\b.*?</\1>", "", body, flags=re.S)


def title(doc):
    m = re.search(r'<div class="page-title page-header"><span>(.*?)</span>', doc, re.S)
    return text(m.group(1)) if m else ""


def text(s):
    s = re.sub(r'<span class="hover">(.*?)<span>.*?</span></span>', r"\1", s, flags=re.S)  # wiki tooltip spans
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = H.unescape(s).replace("’", "'").replace("�", "'")
    return re.sub(r"[ \t\r]+", " ", s).strip()


def source_of(body):
    m = re.search(r"<p>Sources?:\s*(.*?)</p>", body, re.S)
    return norm_src(text(m.group(1))) if m else ""


SRC_FIX = {"Spelljamer: Adventures in Space: Astral Adventurer's Guide": "Spelljammer: Adventures in Space",
           "Acquisitions Inc.": "Acquisitions Incorporated", "Acquisitions Inc": "Acquisitions Incorporated", "Mythic Odyssey of Theros": "Mythic Odysseys of Theros",
           "Elemental Evil Player's Guide": "Elemental Evil Player's Companion", "Guildmaster's Guide to Ravnica": "Guildmasters' Guide to Ravnica"}


def norm_src(s):
    s = re.split(r"\s*/\s*|,\s*(?=[A-Z])", s.strip().rstrip("."))[0]
    s = s.replace(" - ", ": ")
    return SRC_FIX.get(s, s)


def official(src, page=""):
    return src and not EXCLUDE_SRC.search(src) and not re.search(r"-(ua|hb|pc)(-|$)", page)


def labelled(body, label):
    m = re.search(r"<strong>\s*%s:?\s*</strong>:?\s*(.*?)(?:<br\s*/?>|</p>)" % re.escape(label), body, re.S | re.I)
    return text(m.group(1)) if m else ""


def abilities_in(s):
    return [ABIL[w] for w in re.findall(r"strength|dexterity|constitution|intelligence|wisdom|charisma", s.lower())]


def skills_in(s):
    s = s.lower()
    return [v for k, v in SKILLS.items() if re.search(r"\b%s\b" % k, s)]


# ---------------------------------------------------------------- spells
def build_spells():
    srd = {re.sub(r"[^a-z]", "", s["name"].lower()): s for s in json.load(open(os.path.join(SRD, "spells.json"), encoding="utf-8"))}
    class_lists = {}
    for c in CLASSES:
        doc = read("spells:" + c)
        if not doc:
            continue
        tabs = re.split(r'<div id="wiki-tab-0-(\d+)">', content(doc))
        for i in range(1, len(tabs), 2):
            for slug in re.findall(r'href="(?:http://dnd5e.wikidot.com)?/spell:([^"#]+)"', tabs[i + 1]):
                class_lists.setdefault(slug, set()).add(c.capitalize())
    out = []
    pages = sorted(f[7:-5] for f in os.listdir(RAW) if f.startswith("spell__"))
    for slug in pages:
        doc = read("spell:" + slug)
        body = content(doc)
        name = title(doc)
        src = source_of(body)
        if not official(src, slug) or "(UA)" in name or "(HB)" in name:
            warnings["spell skipped (unofficial)"] += 1
            continue
        m = re.search(r"<p><em>(.*?)</em></p>", body, re.S)
        line = text(m.group(1)) if m else ""
        lv = re.match(r"(\d)\w\w-level (\w+)", line)
        if lv:
            level, school = int(lv.group(1)), lv.group(2).capitalize()
        elif "cantrip" in line.lower():
            level, school = 0, line.split()[0].capitalize()
        else:
            warnings["spell without level line"] += 1
            continue
        comp = labelled(body, "Components")
        dur = labelled(body, "Duration")
        mat = re.search(r"M \((.*)\)", comp)
        rec = {"name": name, "slug": slug, "level": level, "school": school, "time": labelled(body, "Casting Time"),
               "range": labelled(body, "Range"), "components": re.sub(r"\s*\(.*\)", "", comp), "material": mat.group(1) if mat else "",
               "duration": dur, "conc": "concentration" in dur.lower(), "ritual": "ritual" in line.lower(),
               "classes": sorted(class_lists.get(slug, [])), "source": src}
        s = srd.get(re.sub(r"[^a-z]", "", name.lower()))
        if s:  # full text only for SRD spells (CC-BY-4.0)
            rec["desc"] = "\n\n".join(s["desc"])
            if s.get("higher_level"):
                rec["higher"] = "\n\n".join(s["higher_level"])
            rec.update(spell_rolls(s))
        else:  # other books: only the numbers (dice, damage type, save, attack) are read from the wiki page
            low = text(body.split("Spell Lists.")[0]).lower()
            rec.update(text_rolls(low, level))
        rec.update(SPELL_ROLL_FIXES.get(name, {}))
        out.append(rec)
    return out


ABIL_WORDS = {"strength": "str", "dexterity": "dex", "constitution": "con", "intelligence": "int", "wisdom": "wis", "charisma": "cha"}


DMG_TYPES = "acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder"
DICE = r"\d+d\d+(?: \+ \d+d\d+)*(?: \+ \d+)?"
TYPE_LIST = rf"(?:{DMG_TYPES})(?:,? (?:or |and )?(?:{DMG_TYPES}))*"


def scale_dice(dice, add, sides):
    """Add `add` dice of `sides` to a dice expression: 2d6 + 2d6 -> 4d6, 2d8 + 1d6 + 1d6 -> 2d8 + 1d6 + 1d6."""
    if not add:
        return dice
    m = re.fullmatch(r"(\d+)d(\d+)( \+ \d+)?", dice)
    if m and int(m.group(2)) == sides:
        return f"{int(m.group(1)) + add}d{sides}{m.group(3) or ''}"
    return f"{dice} + {add}d{sides}"


def text_rolls(low, lvl):
    """Roll facts read from a spell's text (lower case): save, saveHalf, atk, dmg / dmg2 {type, slot|char}, heal {slot}.
    Only numbers and names are kept, never the text itself."""
    out = {}
    desc, _, higher = low.partition("at higher levels")
    m = re.search(r"(strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw", low)
    if m:
        out["save"] = ABIL_WORDS[m.group(1)]
        out["saveHalf"] = "half as much damage" in low
    m = re.search(r"make an? (ranged|melee) spell attack", low)
    if m:
        out["atk"] = m.group(1)
    # every "NdS [extra] [type] damage" in the description, in order
    hits = []
    for m in re.finditer(rf"({DICE}) (?:extra )?(?:({TYPE_LIST}) )?damage", desc):
        typ = m.group(2) or ""
        if not typ:  # "...1d8 extra damage ... This damage is radiant, necrotic, or cold"
            t = re.search(rf"damage is ({TYPE_LIST})", desc[m.end():m.end() + 200])
            typ = t.group(1) if t else ""
        hits.append({"dice": m.group(1), "type": typ.capitalize()})
    if hits:
        main = hits[0]
        second = next((h for h in hits[1:] if h["type"] and main["type"] and h["type"] != main["type"]), None)
        if second and second["dice"] == main["dice"]:  # same dice, another type: a choice ("radiant ... or necrotic"), not a second roll
            main["type"] = f'{main["type"]} or {second["type"].lower()}'
            second = None
        rolls = [main] + ([second] if second else [])
        if lvl == 0:
            for h in rolls:
                tiers = re.findall(r"(\d+)(?:st|nd|rd|th) level \((\d+d\d+)", higher)
                one = re.fullmatch(r"(\d+)d(\d+)", h["dice"])
                if h is main and {"5", "11", "17"} <= {lv for lv, _ in tiers}:
                    h["char"] = {"1": h["dice"], **{lv: dice for lv, dice in tiers}}
                elif one and h is main:  # usual cantrip growth: 2, 3 and 4 times the dice at 5th, 11th and 17th level
                    n, s = int(one.group(1)), one.group(2)
                    h["char"] = {"1": h["dice"], "5": f"{2 * n}d{s}", "11": f"{3 * n}d{s}", "17": f"{4 * n}d{s}"}
                else:
                    h["char"] = {"1": h["dice"]}
        else:
            sc = re.search(rf"(?:(?:the )?({TYPE_LIST}) damage[^.]{{0,40}}?)?(\d+)d(\d+)[^.]{{0,80}}?for (each|every two) (?:spell )?slot (?:levels? )?above (\d)", higher)
            target = main
            if sc and sc.group(1) and second and second["type"].lower().startswith(sc.group(1).split(",")[0]):
                target = second
            # "with a 3rd- or 4th-level spell slot, the damage increases to 3d8" style
            steps = [(int(a), dice) for a, dice in re.findall(r"(\d)(?:st|nd|rd|th)-?(?: or (?:\d)(?:st|nd|rd|th))?[- ]level(?: or higher)? spell slot[^.;]*?increases? to (\d+d\d+)", higher)]
            steps += [(int(a), dice) for a, dice in re.findall(r"spell slot of (\d)(?:st|nd|rd|th) level or higher[^.;]*?increases? to (\d+d\d+)", higher)]
            for h in rolls:
                if sc and h is target:
                    n, s, per = int(sc.group(2)), int(sc.group(3)), 2 if sc.group(4) == "every two" else 1
                    h["slot"] = {str(l): scale_dice(h["dice"], n * ((l - lvl) // per), s) for l in range(lvl, 10)}
                elif steps and not sc and h is main:
                    h["slot"] = {str(l): next((dice for at, dice in sorted(steps, reverse=True) if at <= l), h["dice"]) for l in range(lvl, 10)}
                else:
                    h["slot"] = {str(lvl): h["dice"]}
        out["dmg"] = {k: v for k, v in main.items() if k != "dice"}
        if second:
            out["dmg2"] = {k: v for k, v in second.items() if k != "dice"}
    m = (re.search(r"regains? (?:a number of )?hit points equal to (\d+d\d+) \+ your spellcasting ability modifier", low)
         or re.search(r"(?:regains?|restores?) (\d+d\d+) hit points", low))
    if m and lvl > 0:
        mod = " + MOD" if "spellcasting ability modifier" in m.group(0) else ""
        n0, sides = re.match(r"(\d+)d(\d+)", m.group(1)).groups()
        um = re.search(r"(?:increases|increase) by (\d+)d\d+ for each (?:spell )?slot level above", low)
        step = int(um.group(1)) if um else 0
        out["heal"] = {str(l): f"{int(n0) + step * (l - lvl)}d{sides}{mod}" for l in range(lvl, 10)}
    return out


# Roll facts the text parser can't read (worded around ability modifiers or one of several effects)
SPELL_ROLL_FIXES = {
    "Green-Flame Blade": {"dmg": {"type": "Fire", "char": {"1": "0 + MOD", "5": "1d8 + MOD", "11": "2d8 + MOD", "17": "3d8 + MOD"}}},
    "Magic Stone": {"atk": "ranged", "dmg": {"type": "Bludgeoning", "char": {"1": "1d6 + MOD"}}},
    "Symbol": {"save": "con", "saveHalf": True, "dmg": {"type": "Necrotic", "slot": {"7": "10d10", "8": "10d10", "9": "10d10"}}},
}


def spell_rolls(s):
    """Roll data for an SRD spell: the SRD's structured fields first, then facts read from its text."""
    out = {}
    low = (" ".join(s["desc"]) + " at higher levels " + " ".join(s.get("higher_level") or [])).lower()
    if s.get("dc"):
        out["save"] = s["dc"]["dc_type"]["index"]
        out["saveHalf"] = s["dc"].get("dc_success") == "half"
    if s.get("attack_type"):
        out["atk"] = s["attack_type"]
    dm = (s.get("damage") or [None])[0]
    if dm and (dm.get("damage_at_slot_level") or dm.get("damage_at_character_level")):
        d = {"type": (dm.get("damage_type") or {}).get("name", "")}
        if dm.get("damage_at_slot_level"):
            d["slot"] = dm["damage_at_slot_level"]
        else:
            d["char"] = dm["damage_at_character_level"]
        out["dmg"] = d
    if s.get("heal_at_slot_level"):
        out["heal"] = s["heal_at_slot_level"]
    for k, v in text_rolls(low, s["level"]).items():
        out.setdefault(k, v)
    return out


def feature_text():
    """SRD 5.1 class feature + racial trait descriptions, keyed 'class|name' and 'name' (lower case)."""
    out = {}
    for f in json.load(open(os.path.join(SRD, "Features.json"), encoding="utf-8")):
        desc = "\n\n".join(f["desc"])
        name = re.sub(r"\s*\(.*?\)\s*$", "", f["name"]).strip().lower()
        out.setdefault(f"{f['class']['name'].lower()}|{name}", desc)
        out.setdefault(name, desc)
    for t in json.load(open(os.path.join(SRD, "Traits.json"), encoding="utf-8")):
        out.setdefault(t["name"].lower(), "\n\n".join(t["desc"]))
    for f in json.load(open(os.path.join(SRD, "Feats.json"), encoding="utf-8")):
        out.setdefault(f["name"].lower(), "\n\n".join(f["desc"]))
    return out


def build_options():
    """Class option lists (names + prerequisites, no rules text): fighting styles, invocations,
    metamagic, maneuvers, infusions, pact boons."""
    def headed(page, level="h2"):
        body = content(read(page) or "")
        out = []
        for m in re.finditer(r'<%s id="toc\d+"><span>(?:<span[^>]*>)?(.*?)(?:</span>)?</span></%s>(.*?)(?=<%s|$)' % (level, level, level), body, re.S):
            name = text(m.group(1))
            if not name or re.search(r"\bUA\b|unearthed|^(?:table|prerequisites?)$", name, re.I):
                continue
            pre = re.search(r"Prerequisites?:?\s*(?:</em>)?\s*(.*?)</(?:strong|p|em)>", m.group(2), re.S)
            out.append({"name": name, "prereq": text(pre.group(1)).strip(" :") if pre else ""})
        return out

    def styles(cls):
        body = content(read(cls) or "")
        m = re.search(r'Fighting Style</span></h3>(.*?)<h3', body, re.S)
        if not m:
            return []
        out = []
        for name, src in re.findall(r"<li><strong>([^<(]+?)\s*(?:\(([^)]*)\))?\.?</strong>", m.group(1)):
            if src and re.search(r"UA", src):
                continue
            out.append({"name": name.strip().rstrip("."), "prereq": "", "src": src})
        return out

    sorc = content(read("sorcerer") or "")
    mm = re.search(r'Metamagic</span></h3>(.*?)<h3', sorc, re.S)
    metamagic = [{"name": text(n).rstrip("."), "prereq": ""} for n in re.findall(r"<li><strong>(.*?)</strong>", mm.group(1) if mm else "")]
    metamagic = [x for x in metamagic if x["name"] and "UA" not in x["name"]]
    return {
        "styles": {c: styles(c.lower()) for c in ("Fighter", "Paladin", "Ranger")},
        "invocations": headed("warlock:eldritch-invocations"),
        "maneuvers": headed("fighter:battle-master:maneuvers"),
        "infusions": headed("artificer:infusions", "h3"),
        "metamagic": metamagic,
        "pactBoons": [{"name": n, "prereq": ""} for n in ("Pact of the Chain", "Pact of the Blade", "Pact of the Tome", "Pact of the Talisman")],
    }


# ---------------------------------------------------------------- races
TRAIT_SPELLS = {}


def trait_spells(name, html):
    """[(spell slug, min level)] for spells a racial trait grants: first one at level 1, later ones at the
    levels the text mentions ("When you reach 3rd level ... 5th level")."""
    slugs = re.findall(r'/spell:([^"#]+)"', html)
    if not slugs or re.search(r"of your choice|choose", text(html), re.I) and len(slugs) <= 1:
        return []
    levels = [int(x) for x in re.findall(r"(\d+)(?:st|nd|rd|th) level", text(html))]
    out = []
    for i, sl in enumerate(slugs):
        out.append((sl, 1 if i == 0 else (levels[i - 1] if i - 1 < len(levels) else 1)))
    return out


def parse_traits(chunk):
    traits = []
    for m in re.finditer(r"<li>\s*(?:<em>)?\s*<strong>(.*?)</strong>\s*(?:</em>)?(.*?)</li>", chunk, re.S):
        traits.append((text(m.group(1)).rstrip(". :"), text(m.group(2))))
        ts = trait_spells(text(m.group(1)), m.group(2))
        if ts:
            TRAIT_SPELLS[text(m.group(1)).rstrip(". :")] = ts
    if not traits:
        for m in re.finditer(r"<p>\s*(?:<em>)?\s*<strong>(?:<em>)?(.*?)(?:</em>)?</strong>\s*(?:</em>)?(.*?)</p>", chunk, re.S):
            traits.append((text(m.group(1)).rstrip(". :"), text(m.group(2))))
    return traits


SKIP_TRAITS = {"type", "ability score increase", "ability score increases", "age", "alignment", "size", "speed", "languages", "language", "creature type", "life span"}


def race_record(name, source, traits, base=None):
    r = {"name": name, "source": source, "asi": {}, "asiFlex": "", "speed": None, "size": "", "skills": [], "pickSkills": 0, "langs": "", "traits": []}
    if base:
        r.update({k: (dict(v) if isinstance(v, dict) else list(v) if isinstance(v, list) else v) for k, v in base.items() if k not in ("name", "source")})
    for tname, desc in traits:
        low, dl = tname.lower(), desc.lower()
        if low.startswith("ability score"):
            asi, flex = {}, ""
            if re.search(r"two different ability scores of your choice", dl):
                flex = "+1 to two different abilities of your choice"
            elif re.search(r"one ability score|different one|three different", dl) and not abilities_in(dl):
                flex = "+2 and +1 (or +1/+1/+1) to abilities of your choice"
            elif re.search(r"scores? each increases? by 1", dl) and not abilities_in(dl):
                asi = {a: 1 for a in ABIL.values()}
            else:
                for ab, n in re.findall(r"(strength|dexterity|constitution|intelligence|wisdom|charisma)[^.;]*?(?:increases? by|score by) (\d)", dl):
                    asi[ABIL[ab]] = asi.get(ABIL[ab], 0) + int(n)
                for n, ab in re.findall(r"(?:increase|\+)\s?(\d) to (?:your )?(strength|dexterity|constitution|intelligence|wisdom|charisma)", dl):
                    asi[ABIL[ab]] = asi.get(ABIL[ab], 0) + int(n)
                m = re.search(r"(two|one) other ability scores?[^.]*?increases? by 1", dl)
                if m:
                    flex = "+1 to " + ("two other abilities" if m.group(1) == "two" else "one other ability") + " of your choice"
            if base is not None and (2 in asi.values() or flex):
                r["asi"], r["asiFlex"] = asi, flex   # subrace replaces the base increase (e.g. dragonmarks)
            else:
                for k2, v2 in asi.items():
                    r["asi"][k2] = r["asi"].get(k2, 0) + v2
                r["asiFlex"] = flex or r["asiFlex"]
            continue
        if low == "speed" or base is not None and re.search(r"walking speed (?:is|increases to) (\d+)", dl):
            m = re.search(r"walking speed (?:is|increases to|of) (\d+)", dl) or re.search(r"(\d+) feet", dl)
            if m:
                r["speed"] = int(m.group(1))
            if low == "speed":
                continue
        if low == "size":
            r["size"] = "Small" if "small" in dl and "medium" not in dl else "Medium or Small" if "small" in dl else "Medium"
            continue
        if low.startswith("language"):
            m = re.search(r"(?:speak, read, and write|read, speak, and write|speak, read and write)\s+(.*?)\.?$", desc)
            r["langs"] = (m.group(1) if m else desc).split(". ")[0].rstrip(".")
            continue
        if low in SKIP_TRAITS:
            continue
        if re.search(r"proficiency in (?:the )?[\w ]+ skill", dl) and not re.search(r"of your choice|choose", dl):
            r["skills"] = sorted(set(r["skills"]) | set(skills_in(desc)))
        elif "until you finish" in dl:
            pass  # temporary proficiencies (e.g. Astral Trance) aren't permanent picks
        elif re.search(r"proficiency in (?:any )?(?:combination of )?two (?:other )?skills", dl):
            r["pickSkills"] = 2
        elif re.search(r"proficiency in one skill of your choice", dl):
            r["pickSkills"] = max(r["pickSkills"], 1)
        if tname not in r["traits"]:
            r["traits"].append(tname)
    return r


def build_races():
    out = []
    pages = sorted(f[9:-5] for f in os.listdir(RAW) if f.startswith("lineage__") and not re.search(r"-ua", f))
    for slug in pages:
        doc = read("lineage:" + slug)
        body = content(doc)
        race = title(doc)
        if slug == "custom":
            out.append({"name": "Custom Lineage", "base": "Custom Lineage", "source": "Tasha's Cauldron of Everything", "asi": {}, "asiFlex": "+2 to one ability score of your choice",
                        "speed": 30, "size": "Medium or Small", "skills": [], "pickSkills": 1, "langs": "Common and one other language", "slug": slug,
                        "traits": ["Feat (one of your choice)", "Variable Trait (darkvision 60 ft or one skill proficiency)"]})
            continue
        sections = re.split(r'<h1 id="toc\d+"><span>(.*?)</span></h1>', body)
        phb_base = None
        for i in range(1, len(sections), 2):
            src = norm_src(text(sections[i]))
            if src.endswith("Features"):
                src = source_of(sections[i + 1]) or source_of(body) or src
            if not official(src):
                continue
            parts = re.split(r'<h2 id="toc\d+"><span>(.*?)</span></h2>', sections[i + 1])
            base_traits = parse_traits(parts[0])
            base = race_record(race, src, base_traits) if base_traits else None
            if base and any(t[0].lower() in ("size", "speed") for t in base_traits):
                if phb_base is None:
                    phb_base = base
            subs = [(text(parts[j]), parse_traits(parts[j + 1])) for j in range(1, len(parts), 2)]
            chunks = {text(parts[j]): parts[j + 1] for j in range(1, len(parts), 2)}
            feat_base = [x for x in subs if x[0].lower().endswith("features") and x[1]]
            if not base and feat_base:
                base = race_record(race, src, feat_base[0][1])
                if not subs[1:] or all(x in feat_base for x in subs):
                    base.update(base=race, slug=slug)
                    out.append(base)
            subs = [s for s in subs if s[1] and not re.search(r"\(UA\)|variant features|features$", s[0], re.I) or (s[1] and s[0].lower().startswith("variant"))]
            if base and not subs:
                base.update(base=race, slug=slug)
                out.append(base)
            for sname, straits in subs:
                standalone = any(t[0].lower() in ("size", "creature type") for t in straits)
                parent = None if standalone else (base or phb_base)
                if parent is None and not standalone:
                    warnings["subrace without base"] += 1
                    continue
                label = sname if race.lower() in sname.lower() else f"{sname} {race}" if standalone else f"{race} ({sname})"
                rec = race_record(label, src, straits, base=parent)
                rec.update(base=race, slug=slug)
                if re.search(r"replace[^.]*Versatility", text(chunks.get(sname, ""))):
                    rec["pickSkills"] = 0
                    rec["traits"] = [t for t in rec["traits"] if "Versatility" not in t]
                out.append(rec)
            if base and subs and race.lower() in ("human", "half-elf", "tiefling", "dragonborn", "half-orc") and src == "Player's Handbook":
                base.update(base=race, slug=slug)
                out.append(base)
    for r in out:
        if r["speed"] is None:
            r["speed"] = 30
            warnings["race speed defaulted"] += 1
    return out


# ---------------------------------------------------------------- backgrounds
def build_backgrounds():
    out = []
    for f in sorted(os.listdir(RAW)):
        if not f.startswith("background__"):
            continue
        slug = f[12:-5]
        doc = read("background:" + slug)
        body = content(doc)
        src = source_of(body)
        if not official(src, slug):
            continue
        sk = labelled(body, "Skill Proficiencies")
        feats = re.search(r"<h1[^>]*>.*?Features?.*?</h1>\s*<h2[^>]*><span>(?:<span[^>]*>)?(.*?)(?:</span>)?</span></h2>", body, re.S)
        feat_name = text(feats.group(1)) if feats else ""
        if not feat_name:
            m = re.search(r"<h\d[^>]*><span>(?:<span[^>]*>)?Feature:\s*(.*?)(?:</span>)?</span></h\d>", body, re.S)
            feat_name = text(m.group(1)) if m else ""
        low = sk.lower()
        if re.search(r"choice|choose|\bor\b|from among|plus", low):
            cut = re.search(r"plus|\b(one|two)\b|your choice|choose|\w+ or ", low).start()
            fixed, opts = skills_in(low[:cut]), skills_in(low[cut:])
            pick = 2 if re.search(r"\btwo\b", low) else 1
        else:
            fixed, opts, pick = skills_in(low), [], 0
        if not fixed and not pick:
            continue  # variant features of another background (e.g. Dissenter), not a full background
        out.append({"name": re.sub(r"^Background:\s*", "", title(doc)), "slug": slug, "source": src, "skills": fixed, "pickSkills": pick, "pickFrom": opts,
                    "skillText": sk, "tools": labelled(body, "Tool Proficiencies"),
                    "langs": labelled(body, "Languages"), "equipment": labelled(body, "Equipment"), "feature": feat_name})
    return out


# ---------------------------------------------------------------- feats
def build_feats():
    out = []
    for f in sorted(os.listdir(RAW)):
        if not f.startswith("feat__"):
            continue
        slug = f[6:-5]
        doc = read("feat:" + slug)
        body = content(doc)
        src = source_of(body)
        if not official(src, slug):
            continue
        pre = re.search(r"<p>\s*(?:<em>)?\s*Prerequisites?:?\s*(.*?)</p>", body, re.S)
        asi = []
        for sent in re.split(r"(?<=\.)\s", text(body)):
            if re.search(r"score by 1", sent, re.I) and re.search(r"increase", sent, re.I):
                asi = abilities_in(sent) or list(ABIL.values())
                break
        out.append({"name": title(doc), "slug": slug, "source": src, "prereq": text(pre.group(1)) if pre else "", "asi": asi})
    return out


# ---------------------------------------------------------------- classes
def table_rows(tbl):
    rows = []
    for tr in re.findall(r"<tr>(.*?)</tr>", tbl, re.S):
        rows.append([text(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)])
    return rows


def build_classes():
    out = {}
    for c in CLASSES:
        doc = read(c)
        if not doc:
            continue
        body = content(doc)
        tbl = re.search(r'<table class="wiki-content-table">(.*?)</table>', body, re.S).group(1)
        rows = table_rows(tbl)
        head_rows = [r for r in rows if r and not re.match(r"\d+(st|nd|rd|th)$", r[0])]
        data = [r for r in rows if r and re.match(r"\d+(st|nd|rd|th)$", r[0])]
        headers = max(head_rows, key=len)
        if len(headers) < len(data[0]):  # e.g. warlock/artificer split headers
            headers = [h for r in head_rows for h in r][-len(data[0]):]
        equip = [text(li) for li in re.findall(r"<li>(.*?)</li>", (re.search(r"Equipment</span></h5>(.*?)</ul>", body, re.S) or [None, ""])[1], re.S)]
        rec = {"name": c.capitalize(), "hitDie": int(re.search(r"1d(\d+) per", body).group(1)),
               "armor": labelled(body, "Armor"), "weapons": labelled(body, "Weapons"), "tools": labelled(body, "Tools"),
               "savesText": labelled(body, "Saving Throws"), "skillsText": labelled(body, "Skills"),
               "equipment": equip, "table": {"headers": headers, "rows": data}, "subclasses": []}
        # subclass list table: rows before the Unearthed Arcana section
        sub_tbl = re.findall(r'<table class="wiki-content-table">(.*?)</table>', body, re.S)
        seen = set()
        for t in sub_tbl[1:]:
            for tr in re.findall(r"<tr>(.*?)</tr>", t, re.S):
                if re.search(r"Unearthed Arcana", tr):
                    break
                m = re.search(r'<a href="(?:http://dnd5e.wikidot.com)?/%s:([^"#]+)">(.*?)</a>' % c, tr)
                if not m or m.group(1) in seen:
                    continue
                seen.add(m.group(1))
                sdoc = read(f"{c}:{m.group(1)}")
                if not sdoc:
                    continue
                sbody = content(sdoc)
                src = source_of(sbody)
                if not official(src, m.group(1)):
                    continue
                feats = []
                for fm in re.finditer(r'<h3 id="toc\d+"><span>(.*?)</span></h3>(.*?)(?=<h3|$)', sbody, re.S):
                    lv = re.search(r"(\d+)(?:st|nd|rd|th)[- ]level", text(fm.group(2))[:400])
                    feats.append({"name": text(fm.group(1)), "level": int(lv.group(1)) if lv else None})
                rec["subclasses"].append({"name": text(m.group(2)), "slug": m.group(1), "source": src, "features": feats,
                                          "spells": subclass_spells(sbody, c)})
        lv1 = [s for s in rec["subclasses"] if s["features"] and min((f["level"] or 99) for f in s["features"]) == 1]
        rec["subclassLevel"] = 1 if len(lv1) > len(rec["subclasses"]) / 2 else min(
            (min((f["level"] or 99) for f in s["features"]) for s in rec["subclasses"] if s["features"]), default=3)
        out[rec["name"]] = rec
    return out


# Subclass spell tables: Domain / Oath / Circle / Artificer / Ranger / Psionic spells (always prepared or known)
# and Warlock expanded spell lists. Each table: {title, kind, rows: [{level, spells}]}
SLUG_TO_SPELL = {}


def subclass_spells(body, cls):
    out = []
    for t in re.findall(r'<table class="wiki-content-table">(.*?)</table>', body, re.S):
        trs = re.findall(r"<tr>(.*?)</tr>", t, re.S)
        heads = [text(h) for tr in trs for h in re.findall(r"<th[^>]*>(.*?)</th>", tr, re.S)]
        if not any(re.match(r"(%s|Spell) Level" % cls, h, re.I) for h in heads):
            continue
        kind = "expanded" if any(h.lower() == "spell level" for h in heads) else "always"
        groups = []
        for tr in trs:
            ths = re.findall(r"<th[^>]*colspan[^>]*>(.*?)</th>", tr, re.S)
            if ths:  # a title row starts a new table (Circle of the Land has one per terrain)
                groups.append({"title": text(ths[0]), "kind": kind, "rows": []})
                continue
            tds = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
            if len(tds) < 2 or not re.match(r"\d+", text(tds[0])):
                continue
            names = [n for n in (SLUG_TO_SPELL.get(sl) for sl in re.findall(r'/spell:([^"#]+)"', tds[1])) if n]
            if names:
                if not groups:
                    groups.append({"title": "", "kind": kind, "rows": []})
                groups[-1]["rows"].append({"level": int(re.match(r"\d+", text(tds[0])).group()), "spells": names})
        out += [g for g in groups if g["rows"]]
    return out


# Magic items: names / type / rarity / attunement / source from the wiki list, and
# charges + spells parsed from SRD 5.1 text where the item is in the SRD.
def build_magic_items(spell_names):
    doc = read("wondrous-items")
    body = content(doc)
    legend = {}
    for tr in re.findall(r"<tr>(.*?)</tr>", body, re.S):
        tds = [text(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
        if len(tds) == 2 and re.match(r"^[A-Za-z:&']{1,12}$", tds[0]):
            legend[tds[0]] = norm_src(tds[1])
    rarities = [text(x) for x in re.findall(r'<li[^>]*><a href="javascript:;"><em>(.*?)</em></a></li>', body)]
    tabs = re.split(r'<div id="wiki-tab-0-(\d+)"[^>]*>', body)
    items = {}
    for i in range(1, len(tabs), 2):
        rarity = rarities[int(tabs[i])] if int(tabs[i]) < len(rarities) else ""
        for tr in re.findall(r"<tr>(.*?)</tr>", tabs[i + 1], re.S):
            tds = [text(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)]
            if len(tds) != 4:
                continue
            src = legend.get(tds[3], tds[3])
            if not official(src) or re.search(r"\b(UA|HB)\b", tds[3]):
                continue
            items.setdefault(tds[0].lower(), {"name": tds[0], "type": tds[1], "rarity": rarity, "attune": tds[2].lower().startswith("y") or "attune" in tds[2].lower(), "source": src})
    by_lower = {n.lower(): n for n in spell_names}
    for x in json.load(open(os.path.join(SRD, "Magic-Items.json"), encoding="utf-8")):
        desc = " ".join(x["desc"][1:])
        rec = items.setdefault(x["name"].lower(), {"name": x["name"], "type": x["equipment_category"]["name"], "rarity": x["rarity"]["name"],
                                                    "attune": "attunement" in x["desc"][0].lower(), "source": "Dungeon Master's Guide"})
        rec["srd"] = True
        m = re.search(r"has (\d+) charges", desc)
        if m:
            rec["charges"] = int(m.group(1))
        m = re.search(r"regains? ([^.]*?) expended charges? daily at dawn", desc)
        if m:
            rec["recharge"] = m.group(1).strip()
        spells = []
        # "cast one of the following spells from it ...: burning hands (1 charge), fireball (3 charges), or wall of fire (4 charges)"
        for lst in re.findall(r"following spells[^:]*:\s*([^.]*)\.", desc):
            for part in re.split(r",\s*(?:or\s+)?|\s+or\s+", lst):
                pm = re.match(r"\s*([a-z' /-]+?)\s*(?:\((\d+) charges?[^)]*\)|\(\s*\d*\w*[- ]level version[^)]*\))?\s*$", part.strip().lower())
                if pm and pm.group(1) in by_lower:
                    spells.append({"name": by_lower[pm.group(1)], "cost": int(pm.group(2)) if pm.group(2) else 0})
        for nm in re.findall(r"cast (?:the )?([a-z' /-]+?) spell", desc.lower()):
            if nm in by_lower and not any(sp["name"] == by_lower[nm] for sp in spells):
                spells.append({"name": by_lower[nm], "cost": 1 if rec.get("charges") else 0})
        if spells:
            rec["spells"] = spells
    return sorted(items.values(), key=lambda r: r["name"].lower())


# ---------------------------------------------------------------- equipment
def build_gear():
    weapons, armor = [], []
    body = content(read("weapons"))
    setting = ""
    for m in re.finditer(r'<h2 id="toc\d+"><span>(.*?)</span></h2>|<table class="wiki-content-table">(.*?)</table>', body, re.S):
        if m.group(1):
            setting = text(m.group(1))
            continue
        cat = ""
        for r in table_rows(m.group(2)):
            if len(r) == 1:
                cat = r[0] + (f" ({setting})" if setting else "")
            elif len(r) == 5 and r[0] != "Name" and cat:
                weapons.append({"cat": cat, "name": r[0].split(chr(10))[0].strip(), "cost": r[1], "damage": r[2].replace("'", "—"),
                                "weight": r[3].replace(chr(160), " "), "props": r[4]})
    body = content(read("armor"))
    for m in re.finditer(r'<h2 id="toc\d+"><span>(.*?)</span></h2>\s*<table class="wiki-content-table">(.*?)</table>', body, re.S):
        rows = table_rows(m.group(2))
        head = [h.lower() for h in rows[0]]
        col = lambda r, key: next((r[i] for i, h in enumerate(head) if key in h and i < len(r)), "")
        for r in rows[1:]:
            armor.append({"cat": text(m.group(1)), "name": r[0], "ac": col(r, "armor class"), "str": col(r, "strength"),
                          "stealth": col(r, "stealth"), "weight": col(r, "weight").replace(chr(160), " "), "cost": col(r, "cost")})
    weapons += [{"cat": c, "name": n, "cost": cost, "damage": dmg, "weight": wt, "props": props} for c, n, cost, dmg, wt, props in DMG_FIREARMS]
    return weapons, armor


# Dungeon Master's Guide (2014) firearms and explosives, and gear from setting books that isn't in the SRD list.
# Facts only: name, cost, damage, weight, properties. Firearms use their own "Firearms" proficiency.
DMG_FIREARMS = [
    ("Ranged Firearms (Renaissance, DMG)", "Pistol", "250 gp", "1d10 piercing", "3 lb.", "Ammunition (range 30/90), loading"),
    ("Ranged Firearms (Renaissance, DMG)", "Musket", "500 gp", "1d12 piercing", "10 lb.", "Ammunition (range 40/120), loading, two-handed"),
    ("Ranged Firearms (Modern, DMG)", "Pistol, automatic", "-", "2d6 piercing", "3 lb.", "Ammunition (range 50/150), reload (15 shots)"),
    ("Ranged Firearms (Modern, DMG)", "Revolver", "-", "2d8 piercing", "3 lb.", "Ammunition (range 40/120), reload (6 shots)"),
    ("Ranged Firearms (Modern, DMG)", "Rifle, hunting", "-", "2d10 piercing", "8 lb.", "Ammunition (range 80/240), reload (5 shots), two-handed"),
    ("Ranged Firearms (Modern, DMG)", "Rifle, automatic", "-", "2d8 piercing", "8 lb.", "Ammunition (range 80/240), burst fire, reload (30 shots), two-handed"),
    ("Ranged Firearms (Modern, DMG)", "Shotgun", "-", "2d8 piercing", "7 lb.", "Ammunition (range 30/90), reload (2 shots), two-handed"),
    ("Ranged Firearms (Futuristic, DMG)", "Laser pistol", "-", "3d6 radiant", "2 lb.", "Ammunition (range 40/120), reload (50 shots)"),
    ("Ranged Firearms (Futuristic, DMG)", "Antimatter rifle", "-", "6d8 necrotic", "10 lb.", "Ammunition (range 120/360), reload (2 shots), two-handed"),
    ("Ranged Firearms (Futuristic, DMG)", "Laser rifle", "-", "3d8 radiant", "7 lb.", "Ammunition (range 100/300), reload (30 shots), two-handed"),
]
# (name, category, cost, weight per bundle in lb, bundle size)
EXTRA_GEAR = [
    ("Firearm bullet", "Ammunition", "3 gp", 2, 10),       # Renaissance bullets, sold 10 for 3 gp
    ("Modern bullet", "Ammunition", "", 1, 10),
    ("Energy cell", "Ammunition", "", 0, 1),
    ("Bomb", "Explosives (DMG)", "150 gp", 1, 1),
    ("Gunpowder, keg", "Explosives (DMG)", "250 gp", 20, 1),
    ("Gunpowder, powder horn", "Explosives (DMG)", "35 gp", 2, 1),
    ("Dynamite (stick)", "Explosives (DMG)", "", 1, 1),
    ("Grenade, fragmentation", "Explosives (DMG)", "", 1, 1),
    ("Grenade, smoke", "Explosives (DMG)", "", 2, 1),
    ("Dragonchess Set", "Gaming Sets", "1 gp", 0.5, 1),
    ("Three-Dragon Ante Set", "Gaming Sets", "1 gp", 0, 1),
    ("Fargab", "Setting Gear (Dragonlance)", "", 0, 1),
    ("Narycrash", "Setting Gear (Dragonlance)", "", 0, 1),
]


def build_adventuring_gear():
    """Adventuring gear, tools and tack from the SRD equipment list (facts only: name, category, cost, weight, bundle size)."""
    with open(os.path.join(SRD, "Equipment.json"), encoding="utf-8") as f:
        items = json.load(f)
    out = []
    for x in items:
        top = x["equipment_category"]["name"]
        if top in ("Weapon", "Armor") or x.get("vehicle_category") in ("Mounts and Other Animals", "Waterborne Vehicles"):
            continue
        cat = (x.get("gear_category") or {}).get("name") or x.get("tool_category") or x.get("vehicle_category") or top
        rec = {"name": x["name"], "cat": cat}
        if x.get("cost"):
            rec["cost"] = f'{x["cost"]["quantity"]} {x["cost"]["unit"]}'
        if x.get("weight") is not None:
            rec["wt"] = x["weight"]
        if x.get("quantity", 1) > 1:
            rec["qty"] = x["quantity"]  # sold in bundles, e.g. 20 arrows for 1 gp
        if x.get("contents"):
            rec["contents"] = [[c["item"]["name"], c["quantity"]] for c in x["contents"]]
        out.append(rec)
    have = {r["name"].lower() for r in out}
    for name, cat, cost, wt, qty in EXTRA_GEAR:
        if name.lower() not in have:
            rec = {"name": name, "cat": cat, "wt": wt}
            if cost:
                rec["cost"] = cost
            if qty > 1:
                rec["qty"] = qty
            out.append(rec)
    return out


def main():
    spells = build_spells()
    SLUG_TO_SPELL.update({sp["slug"]: sp["name"] for sp in spells})
    data = {"spells": spells, "races": build_races(), "backgrounds": build_backgrounds(), "feats": build_feats(), "classes": build_classes()}
    data["magicItems"] = build_magic_items([sp["name"] for sp in spells])
    data["featureText"] = feature_text()
    data["options"] = build_options()
    # spells granted by racial traits: {trait name: [[spell name, min level], ...]}
    data["traitSpells"] = {t: [[SLUG_TO_SPELL[sl], lv] for sl, lv in v if sl in SLUG_TO_SPELL] for t, v in TRAIT_SPELLS.items()}
    data["traitSpells"] = {t: [x for i, x in enumerate(v) if x[0] not in [y[0] for y in v[:i]]] for t, v in data["traitSpells"].items() if v}
    data["weapons"], data["armor"] = build_gear()
    data["gear"] = build_adventuring_gear()
    srcs = Counter()
    for k in ("spells", "races", "backgrounds", "feats"):
        for x in data[k]:
            srcs[x["source"]] += 1
    for c in data["classes"].values():
        for s in c["subclasses"]:
            srcs[s["source"]] += 1
    data["sources"] = sorted(srcs)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* Rules data for the D&D 5e Tracker (2014 rules).\n"
                "   Game data (names, numbers, proficiencies, sources) compiled from dnd5e.wikidot.com.\n"
                "   Full spell text is from the System Reference Document 5.1 by Wizards of the Coast LLC,\n"
                "   licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/). Generated file - do not edit. */\n")
        f.write("const RULES = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print({k: len(v) for k, v in data.items()})
    print("sources:", srcs.most_common())
    print("warnings:", dict(warnings))


main()
