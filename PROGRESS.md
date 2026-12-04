# D&D 5e Tracker — build progress

This file tracks the current batch of work so it can be picked back up if a session ends mid-build.
If you're Claude resuming: read this file, check the "Status" column, and continue with the first item not marked Done.

## Batch requested 2026-10-26 — all done

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 1 | Multiclassing | Done, tested | `c.classes = [{name, subclass, level, hd}]`; total level = sum; hit dice per die size (`c.hdUsed`); multiclass spell slots; per-class spellcasting table; pact magic row |
| 2 | Level-up guide | Done, tested | `levelup.js`: class / multiclass (prereq check + DM override), HP roll or average, subclass, ASI or feat, features, expertise, multiclass skill, spells (cantrips, known, swap, spellbook); live preview, ✕ undoes |
| 3 | Random name generator | Done, tested | `names.js`; Name step: style picker, 🎲 button, 6 suggestions |
| 4 | Spell selection menu | Done, tested | `spells-ui.js` "Choose spells": only the character's class lists, up to the highest castable level, cantrip/known limits enforced |
| 5 | Spell prep menu | Done, tested | `spells-ui.js` "Prepare spells": limits per class (mod + level, half level for Paladin/Artificer), wizard prepares from spellbook; long rest offers it |
| 6 | Conditions & exhaustion effects | Done, tested | `effects()` / `rollMods()` in index.html: adv/dis on rolls, auto-fail STR/DEX saves, speed, max HP halved, passive −5, banner + markers |

## Batch requested 2026-10-26 (2)

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 7 | Always-prepared subclass spells | Done, tested | Parse subclass spell tables (Domain/Oath/Circle/Artificer/Ranger magic/Aberrant/Clockwork) into `RULES.classes[x].subclasses[].spells = [{level, names}]`; show on sheet as "always prepared", don't count toward limits |
| 8 | Class actions & resources | Done, tested | `class-actions.js`: per-class resources (Rage, Ki, Channel Divinity…) with uses per level and rest type; sheet card with pips |
| 9 | Magic item spells | Done, tested (`magic-items.js`) | SRD magic items → `RULES.magicItems` with spells + charges; sheet card: track items, charges, cast; detect items named in inventory text |

## Batch requested 2026-10-26 (3) — Homebrew

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 10 | Shared homebrew file | Done, tested | `DND/Homebrew/homebrew.js` (`const HOMEBREW = {items, classes, spells}`), served by server.py, saved via POST /api/homebrew |
| 11 | Homebrew registry | Done, tested | `homebrew-ui.js`: registers homebrew into RULES (flag `homebrew: true`), synthetic class tables so ClassRules works unchanged |
| 12 | Homebrew manager | Done, tested | Header button 🧪 Homebrew: tabs Items / Classes / Spells, create/edit/delete forms |
| 13 | Separate tabs in searches | Done, tested | Spell browser, spell menus, magic items, class pickers, creation guide (class + spells), level-up |
| 14 | Auto-save manual additions | Done, tested | Custom magic item tracked by name → homebrew item; custom class/spell created from pickers |

## Batch requested 2026-10-26 (4) — Homebrew races, backgrounds, feats

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 15 | Homebrew races/backgrounds/feats | Done, tested | Same pattern as #10–14: stored in homebrew.js (`races`, `backgrounds`, `feats`), registered into RULES with `homebrew: true`, manager forms, Homebrew tabs in creation guide (Race, Background, Scores→Feat) and level-up feat list |

## Batch requested 2026-10-26 (5) — table-ready gaps

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 16 | Spell casting flow | Done, tested | `cast-ui.js`: Cast button → slot level (upcast/pact/ritual), spends slot, attack/save DC, damage/heal rolls from SRD data (`spell.dmg`, `spell.heal`, `spell.save`, `spell.atk`) |
| 17 | Concentration | Done, tested | `c.concentration = {spell}`; banner with End; casting another replaces; damage auto-rolls CON save DC max(10, dmg/2); incapacitating conditions end it |
| 18 | Live AC / equipment | Done, tested | `c.equip = {armor, shield, magic}`, `c.acMode auto|manual`; Unarmored Defense; armor STR/stealth/proficiency penalties into rollMods |
| 19 | Active effects / misc bonuses | Done, tested | `c.effects = [...]` presets (Bless, Shield, Haste, Rage, Ring of Protection…) + custom; dice/number bonuses and adv/dis applied to rolls, AC, speed, initiative |
| 20 | Feature descriptions | Done, tested | SRD Features/Traits text → `RULES.featureText`; Features card shows expandable list + personal notes (`c.featNotes`) |

## Batch requested 2026-10-26 (6) — next tier

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 21 | Class choices | Done, tested | `RULES.options` (fighting styles, invocations, metamagic, maneuvers, infusions, pact boons) with prereqs; `c.choices`; counts per level; picker on sheet + level-up; Defense style adds AC |
| 22 | Racial / feat spells | Done, tested | Race trait spells parsed into `race.spells`; `c.extraSpells` [{name, from, minLevel, uses, used}]; spellbook group + cast without slot; long rest resets |
| 23 | Extra HP per level | Done, tested | Tough (+2/lvl), Hill Dwarf (+1/lvl), Draconic Resilience (+1/sorcerer lvl) in creation + level-up |
| 24 | Resistances | Done, tested | `c.defenses {resist, immune, vuln}`; damage type picker applies halving/doubling; effects (Rage) and Petrified add resistances |

## Batch requested 2026-10-26 (7) — backlog item 1

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 25 | Structured inventory | Done, tested | `inventory.js`: `c.gear = [{name, qty, wt, cost, equipped, stored, notes, spent}]`; catalog from `RULES.weapons/armor/gear/magicItems`; packs unpack; Buy pays list price; Sell 1 at half; free text kept as notes with "⇧ Add to list" parser |
| 26 | Encumbrance | Done, tested | `c.encumbrance` standard / variant / off; STR × 15 (× 2 for Powerful Build / Little Giant…); coins 50 per lb; variant penalties feed `effSpeed()` and `rollMods()` |
| 27 | Ammunition | Done, tested | `attacks[].ammo` ('' auto from weapon, 'none', or item name); hit roll spends one, blocks when out; ↺ Recover half |
| 28 | Coins | Done, tested | Pay (makes change from bigger coins), Receive, Tidy (into gp/sp/cp, pp untouched), total worth and coin weight |
| 29 | Links | Done, tested | Armor/shield equip ↔ `c.equip` (AC); magic items in the list are tracked on the Magic Items card and vice versa (`MagicItems.track`, `Inventory.ensure`); creation guide puts chosen armor/shield/weapons on the list |

## Batch requested 2026-10-26 (8) — backlog item 2

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 30 | Initiative order | Done, tested | `encounter.js`: `c.combat = {on, begun, round, cur, order[{id, name, init, hp, me}], used}`; "Goblin x3" adds three; 🎲 Initiative rolls through `rollFromSheet` (bonuses/advantage apply); Begin → Next / ◀ turns, round counter, click a name to jump |
| 31 | Turn economy | Done, tested | Action / bonus action / reaction checkboxes, movement vs speed (Dash doubles); quick actions (Dash, Dodge and Disengage add effects, Hide/Search roll); casting marks the spell's action type (`Encounter.spend`); all reset at the start of your turn |
| 32 | Durations | Done, tested | Timers `{left, ends: 'start'|'end', skip}` on `effect.dur`, `c.condDur[cond]`, `c.concentration.dur`; presets have `lasts` (Rage 10, Shield/Dodge/Reckless 'sn', Bardic Inspiration 100), spells use their duration; picker on each effect, condition and concentration; added on someone else's turn counts +1 |
| 33 | Auto-expiry | Done, tested | Count down at start/end of your turns; "Time passes" (1 round → 8 hours), short rest (600) and long rest (4800) run them down; expired items logged ⏳ |

## Batch requested 2026-10-26 (9) — backlog item 3

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 34 | Dropping to 0 HP | Done, tested | `takeDamage()` in index.html: temp HP first; at 0 → `knockOut()` adds Unconscious (flag `c.down.ko`) and Prone, resets death saves, ends concentration; overflow ≥ max HP → `die()` (massive damage) |
| 35 | Damage at 0 HP | Done, tested | One failed death save, two with the new Crit checkbox; damage ≥ max HP is instant death; ends stable |
| 36 | Death saves | Done, tested | Rolled through `rollFromSheet` (kind `save:death`, so Bless etc. apply); 3 successes → stable, 3 failures → dead; clicking pips applies the same outcome; disabled above 0 HP / stable / dead; button in the combat card on your turn |
| 37 | Healing from 0 | Done, tested | `healHp()` (Heal, hit dice, healing spells in cast-ui): resets saves and stable, removes the Unconscious we added, Prone stays; dead can't be healed (✓ Revived brings back with 1 HP); typing HP by hand runs the same rules (`hpEdited`); long rest refused at 0 HP |

## Batch requested 2026-10-26 (10) — backlog item 4

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 38 | Beast stat blocks | Done, tested | `companions.js` `BEASTS`: 49 SRD beasts CR 0–4 (AC, HP, speed, scores, attacks, senses; traits in our own words) |
| 39 | Companions | Done, tested | `c.companions = [{id, tpl, beast, name, hp, notes, open, custom?}]`; templates scale live with level: beast (familiar/mount), Ranger's Companion (PHB: +PB to AC/attacks/damage, HP max(own, 4 × ranger level)), Primal Companion land/sea/sky, Steel Defender, Wildfire Spirit, Homunculus; HP damage/heal, attack/damage/crit and ability rolls, ✎ Customize copies stats into an editable block; full HP on long rest |
| 40 | Wild Shape | Done, tested | `c.wildShape = {on, wild, form, hp, dur}`; CR / swim / fly limits by druid level (Moon: CR 1, then level ÷ 3); spends a Wild Shape use; form STR/DEX/CON via `abilScore()`, AC in `Combat.acInfo`, speed in `effSpeed`; armor penalties off; damage hits form HP first and carries over (`formDamage` in `takeDamage`); healing goes to the form; reverts at 0 form HP, when Unconscious, on Revert, or when the timer (half druid level in hours) runs out; also usable for Polymorph without a use |

## Batch requested 2026-10-26 (11) — backlog item 5

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 41 | Tool checks | Done, tested | `profs.js`: `c.tools = [{name, prof 1/2, ability, bonus}]`; tool list from `RULES.gear` (artisan's tools, kits, instruments, gaming sets) + vehicles; usual ability per tool, changeable; ●/◆ expertise; roll via `D.tool` with kind `check:<ability>` so conditions apply |
| 42 | Passive scores | Done, tested | Passive Perception / Investigation / Insight (`D.passive`, ±5 for advantage / disadvantage) |
| 43 | Senses & languages | Done, tested | `c.senses {darkvision, blindsight, tremorsense, truesight, notes}`, `c.languages []` as chips; darkvision from race traits (60, Superior 120); Rogue Thieves' Cant, Druid Druidic |
| 44 | Reading old text | Done, tested | `Profs.fromText()` reads the "Tools & other:" / "Languages:" lines: in `normalize()` for older saves (in memory until the character is next saved) and at the end of the creation guide; unresolved choices ("one gaming set", "two languages") shown as a reminder until enough extras are added |

## Batch requested 2026-10-26 (12) — backlog item 6

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 45 | Automatic feats | Done, tested | `feats.js`: Alert (+5 `initBonus`), Mobile (+10) / Squat Nimbleness (+5) in `effSpeed`, Observant (+5 in `Profs.passive`), Resilient (save proficiency via `saveBonus`; ability from `c.featOpts.resilient` or "Feat: Resilient (+1 CON)" text), War Caster (adv. in `Combat.damageCheck`), Medium Armor Master (DEX cap 3, no stealth dis), Heavy Armor Master (−3 B/P/S in heavy armor when taking damage) |
| 46 | Feat toggles | Done, tested | Sharpshooter / Great Weapon Master −5 / +10 checkbox (ranged weapons / heavy melee, via `Feats.power` in `atkHit` / `atkDmg`, shown in the roll label); Lucky 3 pips + 🍀 d20, reset on long rest |
| 47 | Feats card | Done, tested | Lists `c.feats` + "Feat:" lines in features; "auto" tag, short summaries, notes for other common feats; + Add / ✕; level-up and creation guide record Resilient's ability |

## Batch requested 2026-10-26 (13) — backlog item 7

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 48 | Printable sheet | Done, tested | `print.js` builds `#printSheet` (light, letter size): page 1 identity, abilities, saves, skills, passives, AC / init / speed, HP, hit dice, death saves, attacks, class resources with ☐ boxes, senses, proficiencies, feats, features; page 2 (two columns) spells with time / range / duration / components and slot boxes, inventory + coins + magic item charges, companions, notes |
| 49 | Print / PDF | Done, tested | 🖨 Print in the header: options (spells, inventory, companions, notes, SRD feature text, blank boxes for pencil; remembered in localStorage), 👁 Preview on screen, Print / PDF via the browser dialog; `@media print` in wizard.css hides everything else, so Ctrl+P prints the sheet too (`beforeprint` rebuilds it) |

## Batch requested 2026-10-26 (14) — backlog item 8

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 50 | Home-network mode | Done, tested (isolated) | `server.py`: `App files/network.json` {lan, salt, hash}; binds 0.0.0.0 when on, 127.0.0.1 otherwise; turning it on/off from the app restarts the listener in place (`restart` event + `SERVER.shutdown`); prints the phone address in the helper window |
| 51 | PIN & safety | Done, tested (isolated) | PIN 4–12 digits stored as PBKDF2 hash; phones get a PIN page, then an HttpOnly SameSite=Strict cookie (memory only); 5 wrong PINs → 30 s lockout, doubling; only private-network addresses; Host header check (DNS rebinding) and Origin check on POST for every client; `/api/network` and `/api/open-folder` only from the PC; new PIN / "Sign out devices" clears sessions |
| 52 | Several devices | Done, tested (isolated) | Characters carry `rev`; server refuses a stale save with 409 + the newer copy, the app swaps it in; saves run one after another (`flushChain`); `/api/revs` polled every 10 s and on focus while phone access is on (`Remote.sync`); settings per device (`App files/Device settings/<address>.json`) |
| 53 | Phone dialog & mobile layout | Done, tested | `remote.js` 📱 Phone dialog (status, address, PIN, on/off, sign out, warnings); PC-only buttons hidden on phones; ≤900 px: dice panel as a bottom sheet behind a 🎲 button and a popup with each roll; ≤600 px: compact header and grids; touch sizes on coarse pointers |

## Batch requested 2026-10-26 (15) — backlog item 9

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 54 | Automatic backups | Done, tested (isolated) | `server.py` `make_backup()`: copies `Characters\*.json` + `Homebrew\homebrew.js` into `DND\Backups\<date time>\` (with `.backup.json` info) at start and every 6 hours of saving; skipped when the fingerprint matches the newest backup; newest 10 kept |
| 55 | Restore | Done, tested (isolated) | `GET /api/backups` (backups + recently deleted), `POST /api/backups` (now), `/api/backups/restore` (one character; current files backed up first; restored copy takes the current `rev` so it becomes the newest), `/api/deleted/restore`; names checked against the listings (no paths) |
| 56 | Undo / redo | Done, tested | `safety.js`: snapshot at each save (`Safety.checkpoint` in `doFlush`), up to 30 steps per character per session; ↶ ↷ in the header, Ctrl+Z / Ctrl+Y outside text boxes; toast names what changed; reset when a newer copy comes from another device |
| 57 | Backups dialog | Done, tested | 🗂 Backups: list with dates and reasons, restore per character, recently deleted, back up now, open folder (PC only) |
| 58 | BOM-tolerant reading | Done, tested | server reads JSON as `utf-8-sig`, so character files saved by Notepad / PowerShell with a byte-order mark still load (they were skipped before) |

## Batch requested 2026-10-26 (16) — changes before polish

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 59 | Level-up: prepared spells | Done, tested | Prepared casters (Cleric, Druid, Paladin, Artificer) get a "Prepared spells" list on the Spells step: every class spell up to the new max level, current picks ticked, limit shown, always-prepared subclass spells left out (`d.prep`, applied in `apply()`) |
| 60 | Damage dice for spells | Done, tested | Builder `text_rolls()` reads dice / type / save / attack / upcast and cantrip scaling from the wiki spell pages (numbers only) for non-SRD spells and fills gaps in SRD ones; `dmg2` for a second damage type (Ice Knife, Ice Storm…), shown as a second button in the cast window; `SPELL_ROLL_FIXES` for Green-Flame Blade, Magic Stone, Symbol. 76 → 196 spells with damage; every spell whose page has damage dice is covered (Enhance Ability and Summon Draconic Spirit aren't damage spells) |
| 61 | Multiclass spell flag | Done, tested | `otherClassSpell()` / `mcFlag()` in index.html: "⚠ also Cleric" on the sheet's spell list, the Choose / Prepare spells menu and the level-up lists when another class already has the spell (prepared, known, cantrip or always prepared) |
| 62 | Inventory list | Done, tested | Item suggestions sorted A–Z; DMG firearms (Renaissance, Modern, Futuristic: 10 weapons) with "Ranged Firearms" categories, Firearm / Modern bullets and energy cells as ammunition (tick down on attacks), DMG explosives, Dragonchess / Three-Dragon Ante sets, Dragonlance fargab and narycrash. Artificers count as proficient with firearms (Tasha's) in the creation guide and ⚔ Add attack |
| 63 | Inspiration points | Done, tested | `c.inspiration` is a number with − / + (older true / false saves become 1 / 0); shown on the printed sheet |
| 64 | Level-up save fix | Done, tested | The level-up guide's live preview reset the character to its opening snapshot including the old save revision, so its saves were refused as stale (409) and the prepared picks were lost; `restore()` now keeps the current `rev` (also on cancel) |

## Batch requested 2026-10-26 (17) — backlog item 10, polish / QA

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 65 | Play-test | Done | Fresh install on the isolated server: first run (blank character + guide), full creation (Dragonborn Artificer with gear, firearms, spells), level 1 → 3 (infusions, Alchemist), casting, combat round, Dodge, pistol + bullets, 0 HP and death saves, heal, rests, undo, delete, empty state. No console errors |
| 66 | Fixes from the play-test | Done, tested | `[hidden]{display:none !important}`: the ⚙ armor panel (and other panels with their own display rule) never hid; Artificer class actions (Magical Tinkering, Infuse Item) and Alchemist / Artillerist / Battle Smith / Armorer entries; friendlier empty state (create, import, restore from backups) |
| 67 | Performance | Checked | Very large character (3 classes, 80 spells, 90 item types, 6 companions, 15 attacks): full redraw ~45 ms, keystroke ~5 ms, page load ~60 ms (rules data 960 KB in ~19 ms). Nothing needed changing |
| 68 | Accessibility | Done, tested | `a11y.js`: after every page change names icon-only buttons (rolls, pips, ✕, dice) and unlabelled fields from titles / roll labels / nearby text; dialogs get role="dialog", a label and focus when opened; Escape closes the topmost dialog; visible focus outline for keyboard users |
| 69 | Make share copy | Done, tested | `Make share copy.bat` → `Dev tools/make_share_copy.py`: zip in `DND\Share\` with the launcher, App files and a README; never settings.json, network.json, Device settings, Deleted characters or __pycache__; asks about characters and homebrew. Tested: unzipped copy starts, serves the app and makes its own backup |

## Batch requested 2026-10-27 (18) — classic printed sheet

| # | Feature | Status | Notes |
|---|---------|--------|-------|
| 70 | Classic sheet layout | Done, tested | `print-classic.js` + `.cs` styles in wizard.css: the familiar 5e sheet drawn in HTML / CSS (no official artwork). Page 1: header, ability boxes with score ovals, inspiration, proficiency, saves / skills with bubbles (expertise ringed), passive Perception, other proficiencies & languages, AC shield / initiative / speed, HP max / current / temp, hit dice, death saves, attacks & spellcasting, coins + equipment, personality / ideals / bonds / flaws (read from the notes the creation guide writes), features & traits (senses, defenses, class resources with use boxes, feats, features). Page 2: details (blank for writing), appearance, backstory, allies, additional features (+ companions), treasure (magic items with charge boxes, stored items, inventory notes). Page 3: spellcasting header, cantrips and levels 1–9 with slots total / expended and prepared bubbles |
| 71 | Overflow | Done, tested | `fit()` measures a copy attached to `<html>` (print and preview styles hide everything inside `<body>`), moves items that don't fit the Features, Equipment and Attacks boxes to page 2 with "(continued on page 2)"; compares the last item's bottom with the box (scrollHeight can't be used on clipped boxes) and keeps 8 px slack |
| 72 | Layout choice | Done, tested | Print dialog: Classic character sheet (default) or Compact (the earlier two-page layout); other options (spells, inventory, companions, notes, SRD text, blank for pencil) apply to both |

## Batch requested 2026-10-27 (19) — stress test: every class to level 20

Ten characters built with the app's own guides and levelled 1 → 20 (190 level-ups), then every level checked by
`Dev tools/stress-test/oracle_check.py` against 5e rules tables written independently of the app's data:
Barbarian (Berserker), Bard (Lore), Cleric (Life), Druid (Moon), Fighter (Battle Master), Monk (Open Hand), Wizard (Evocation),
Paladin 6 (Devotion) / Warlock 14 (Fiend), Ranger 5 (Hunter) / Rogue 15 (Arcane Trickster), Artificer 9 (Artillerist) / Sorcerer 11 (Draconic).

| # | Finding | Status | Notes |
|---|---------|--------|-------|
| 73 | Multiclassing into a new class crashed the level-up preview | Fixed, retested | Regression from item 64: `apply()` lost the `b` (snapshot) variable used for multiclass proficiencies, so every first level in a new class threw and picks didn't stick |
| 74 | Level-1 subclass not asked in the creation guide | Fixed, retested | Cleric / Sorcerer / Warlock pick their subclass on the Standard tab (required); before, it was only on the Advanced tab and easy to miss |
| 75 | Subclass picked late lost earlier features | Fixed, retested | When a subclass is chosen after its usual level, its features from earlier levels are added (e.g. Disciple of Life) |
| 76 | Fighter's level-1 Fighting Style missing at creation | Fixed, retested | Creation guide asks for it (required) and saves it to `c.choices` |
| 77 | No Expertise when multiclassing into Rogue | Fixed, retested | `needsExpertise()` also at rogue level 1 when the class is new |
| 78 | Bard (Lore) Additional Magical Secrets | Fixed, retested | +2 spells known from bard 6 (`ClassRules.spellsKnown`) |
| 79 | Magical Secrets limited to the bard list | Fixed, tested | At bard 10 / 14 / 18 (and Lore 6) the spell list shows every class's spells, marked "other class", up to two picks |
| 80 | Barbarian 20 Primal Champion | Fixed, retested | +4 STR and CON (max 24); HP rises with the new CON |
| 81 | Switching / new / delete while a guide is open | Fixed | Refused with a message (the level-up guide would otherwise keep editing a character that's no longer on screen) |

Retest: all 10 characters rebuilt from scratch plus two more with the saved driver — 240 levels, 0 problems.

## Status
The backlog in HANDOFF.md section 6 is complete. New requests go in a new batch table above.

## Next up
See **HANDOFF.md → section 6 "Work still to do"** for the prioritized backlog (structured inventory, combat helper, 0 HP rules, companions, tool checks, feat mechanics, print/PDF, phone access, backups, QA).

Data tools now live in `DND\Dev tools\` (builder, wiki cache, SRD JSON, `rebuild-rules.bat`). The old `%TEMP%` copies are no longer needed.

## File layout
- `App files/homebrew-ui.js` — homebrew registry + manager (data in `DND/Homebrew/homebrew.js`, created on first save)
- `App files/class-actions.js` — class actions & resources
- `App files/magic-items.js` — magic item tracking
- `App files/inventory.js` — inventory list, encumbrance, ammo, coins
- `App files/encounter.js` — initiative order, turn economy, durations
- `App files/companions.js` — beasts, companions, Wild Shape
- `App files/profs.js` — tools, languages, senses, passives
- `App files/feats.js` — feat mechanics and the Feats card
- `App files/print.js` — print options, preview and the Compact layout
- `App files/print-classic.js` — the classic 5e sheet layout
- `Dev tools/stress-test/` — level-20 stress test: driver (paste into the page) and rules checker
- `App files/remote.js` — phone access dialog and multi-device sync
- `App files/safety.js` — undo / redo and the Backups dialog
- `Dev tools/server-tests/` — isolated tests for the server's phone-access rules
- `App files/class-rules.js` — class/multiclass/spellcasting rules helpers
- `App files/spells-ui.js` — spell selection + prep menu
- `App files/levelup.js` — level-up guide
- `App files/names.js` — name generator
- `App files/index.html` — data model, sheet UI, condition effects
- `App files/wizard.js` — creation guide

## Known limits / ideas for later
- Class Actions covers core class resources plus a handful of subclass ones (Battle Master, Arcane Archer, Rune Knight, Echo Knight, Psi Warrior, Soulknife); other subclass features are listed only in Features.
- Magic item spells are auto-filled for SRD items; other books' items can have spells added by hand (+ Spell).
- Eldritch Knight / Arcane Trickster school restrictions are shown as a note, not enforced.
- Thrown weapons (daggers, javelins) don't count down; only ammunition does.
- Not covered by the stress test: Warlock Mystic Arcanum spell picks, feats instead of ability increases, rolled HP, homebrew classes, Eldritch Knight (Arcane Trickster was tested), and how well the first-option picks suit a character (only whether the app offers and records them correctly).
- Classic printed sheet: page 2's boxes have fixed sizes, so a very large inventory or many companions can be cut off at the bottom of Treasure / Additional features (the Compact layout lists everything). Age, height and similar details aren't stored, so page 2 leaves them blank to write in.
- Spell damage from the wiki is read by pattern, so unusual wordings may give only the base dice (no upcast); the cast window's "Set dice for this spell" overrides it. Spells offering a choice of damage type show the choices as the type.
- Undo history lasts for the session only (not after a reload); restoring homebrew from a backup is by hand (copy `homebrew.js` back).
- Phone access is plain HTTP on the home network (no encryption); phones sign in again after the helper restarts. This PC was on a public (campus) address during testing, so no real phone was connected: LAN behaviour was tested with `Dev tools/server-tests` (server bound to 127.0.0.1, requests marked as coming from a phone).
- Feats not in the automatic list (Dual Wielder AC, Elven Accuracy, Savage Attacker…) are shown as notes; Heavy Armor Master assumes the damage is nonmagical. Adding a feat from the Feats card doesn't raise ability scores.
- Tool + skill combinations (Xanathar's advantage rules) aren't applied; the reminder for choices counts extras, it doesn't check their type.
- Wild Shape keeps your saves/skills proficiencies with the beast's scores but doesn't use the beast's own skill bonuses where they're higher. Beasts above CR 4, Pact of the Chain special familiars and Moon druid elementals aren't in the list (add them as custom creatures).
- Stable characters don't regain 1 HP after 1d4 hours automatically; heal or type it in.
- Durations are counted on your own turns, so an effect ending on another creature's turn ends at your nearest turn instead. Effects that end early on a condition (Rage without attacking, Hex on a kill) are removed by hand.

## Log
- 2026-10-26: Plan written; all six features built and tested with temporary characters (removed afterwards).
- 2026-10-26: Structured inventory (items 25–29) built; `RULES.gear` added to the builder from SRD `Equipment.json`; tested on port 8766 with Zz characters (removed, user files unchanged).
- 2026-10-27: Stress test (items 73–81): 13 classes to level 20 through the guides, checked level by level; 8 issues fixed (one a regression from item 64); 240 levels pass. Run on the isolated server; real files untouched.
- 2026-10-27: Classic printed sheet (items 70–72) in `print-classic.js`; tested in preview on the isolated server with a copy of Isra Brightridge and an oversized test character (no clipping on page 1, overflow continues on page 2). Real files untouched.
- 2026-10-26: Polish / QA (items 65–69): play-test on a fresh install, hidden-panel fix, Artificer actions, empty state, accessibility (`a11y.js`), performance check, share-copy script. Real files untouched.
- 2026-10-26: Changes before polish (items 59–64): level-up prepared spells, spell damage dice for all damage spells, multiclass flags, sorted inventory with DMG firearms and other missing items, inspiration points, and a level-up save fix. Tested against the isolated server (copies of the user's characters load fine). Real files untouched.
- 2026-10-26: Safety net (items 54–58): backups and restore in `server.py`, `safety.js`. `test_backups.py` 16/16 and `test_server.py` 28/28 pass; undo / redo and a restore tested in the app against the isolated server. Real files untouched.
- 2026-10-26: Phone / tablet access (items 50–53): server PIN gate, revisions, `remote.js`, mobile layout. 28 server checks pass in `Dev tools/server-tests`; app tested against the isolated server (PC and phone views, 375 px). Real files untouched.
- 2026-10-26: Print / PDF (items 48–49) built in `print.js`; layout checked in the on-screen preview on port 8766 with a Zz character (removed, user files unchanged). The real print dialog wasn't opened in testing.
- 2026-10-26: Feat mechanics (items 45–47) built in `feats.js`; tested on port 8766 with a Zz character (removed, user files unchanged).
- 2026-10-26: Tools, languages and senses (items 41–44) built in `profs.js`; tested on port 8766 with Zz characters (removed, user files unchanged).
- 2026-10-26: Companions and Wild Shape (items 38–40) built in `companions.js`; tested on port 8766 with a Zz character (removed, user files unchanged).
- 2026-10-26: 0 HP rules (items 34–37) built in index.html; tested on port 8766 with a Zz character (removed, user files unchanged).
- 2026-10-26: Combat helper (items 30–33) built in `encounter.js`; tested on port 8766 with a Zz character (removed, user files unchanged).
