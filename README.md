# D&D 5e Tracker

An offline character sheet, rules helper and dice roller for **Dungeons & Dragons 5th edition (2014 rules)**. It runs in your browser on a Windows PC, served by a small Python helper. You need no account, no internet connection and no installation beyond Python 3.

## Goals

- **Play from one screen.** Create a character, level it up, track it through combat and rests, and roll every check, attack and spell from the sheet.
- **Let the app handle the rules math.** It works out AC, spell slots (including multiclass and pact magic), conditions, advantage and disadvantage, concentration, 0 HP and death saves, encumbrance, ammunition and level-up choices, so you don't have to.
- **Keep your data yours.** Characters are plain JSON files on your own computer. They're saved automatically and backed up regularly, and nothing is sent anywhere.
- **Stay simple to run and to change.** The app is plain HTML, CSS and JavaScript with no framework and no build step. The server is one Python file that uses only the standard library.
- **Respect copyright.** Full rules text is included only for SRD 5.1 content (CC-BY-4.0). For everything else the app stores facts only (names, numbers, prerequisites), and the descriptions are written in our own words.

## Features

- **Creation guide:** race, class (with level-1 subclasses and fighting styles), ability scores (4d6, standard array or point buy), background, skills, spells, starting gear and details. Each step has three tabs: Player's Handbook, every official 2014 book, and Homebrew.
- **Level-up guide:** multiclass requirements, HP, subclass, ability score increase or feat, new features, class choices (invocations, maneuvers, metamagic, infusions…), expertise and spells. All 13 classes have been taken from level 1 to level 20 with it and checked against the rules at every level.
- **Live sheet:** abilities, saves and skills you click to roll; AC worked out from your equipment; conditions, exhaustion and active effects (Bless, Haste, Rage…) applied to every roll.
- **Combat helper:** initiative order, rounds and turns, action / bonus action / reaction and movement tracking, quick actions, and effect durations that count down on their own.
- **Hit points and 0 HP rules:** damage types with resistances, rests, hit dice, death saves, stabilizing, instant death and reviving.
- **Spellcasting:** DC and attack for each class, spell slots and pact slots, a cast window (upcasting, rituals, concentration), and damage dice filled in for every damage spell.
- **Inventory:** a searchable item list (weapons, armor, gear, packs, firearms, magic items) with weight, encumbrance rules, ammunition use and coins.
- **Companions and Wild Shape:** SRD beasts, level-scaling companions (Beast Master, Steel Defender, Wildfire Spirit…), and forms with their own HP.
- **Tools, languages, senses and feats:** passive scores, tool rolls with expertise, and automatic effects for common feats.
- **Homebrew:** create your own magic items, classes, spells, races, backgrounds and feats. They're shared by every character and kept apart from official content.
- **Printing:** a filled-in classic three-page 5e character sheet, or a compact two-page version. Use your browser's print dialog to save either one as a PDF.
- **Phones and tablets:** optional access over your home Wi-Fi, protected by a PIN.
- **Safety net:** undo and redo, automatic dated backups, restoring characters from a backup, and recovering deleted characters.
- **Dice panel:** build a dice pool or type an expression like `2d6+1d4+3`, roll with advantage or disadvantage, and keep a roll log.

## Getting started

1. Install **Python 3** from python.org or the Microsoft Store.
2. Clone or download this repository.
3. Double-click **`Start D&D Tracker.bat`**. It starts the helper in a minimized window and opens `http://127.0.0.1:8765/` in your browser.
4. Keep the helper window open while you play, and close it to stop the app. Opening `index.html` directly won't work, because the page needs the helper to read and save files.

The app creates these folders next to `App files` as it needs them:

| Folder | Contents |
|---|---|
| `Characters\` | One JSON file per character |
| `Homebrew\` | Your shared homebrew |
| `Backups\` | Automatic dated copies of your characters and homebrew |

All of these, plus your settings and phone-access PIN, are listed in `.gitignore`, so they never end up in the repository.

To give the app to a friend, double-click **`Make share copy.bat`**. It makes a zip without your private files.

## Project layout

```
├── Start D&D Tracker.bat   launcher
├── Make share copy.bat     builds a shareable zip
├── PROGRESS.md             build log: one row per feature, with status
├── App files\              everything the app needs to run
│   ├── server.py           local HTTP helper and JSON API (characters, settings, homebrew, backups, phone access)
│   ├── index.html          main page: data model, sheet, rules math, dice engine
│   ├── rules-data.js       GENERATED rules data: don't edit by hand
│   └── *.js / wizard.css   one module per feature (wizard, levelup, combat, inventory, print, ...)
└── Dev tools\              not needed to run the app
    ├── build_rules.py      regenerates rules-data.js from the SRD JSON and a local wiki-page cache
    ├── srd\                SRD 5.1 JSON data and its licence
    ├── server-tests\       isolated server tests (scratch data, 127.0.0.1 only)
    └── stress-test\        levels every class from 1 to 20 and checks each level against 5e rules tables
```

## Working on the code

- **Structure:** each script is a self-contained module that exposes one global object (`LevelUp`, `Combat`, `Inventory`…). The scripts load in order from the bottom of `index.html`, and that order matters. Inputs use `data-bind`, computed values use `data-d`, and buttons use `data-action`, which is handled in `act()`.
- **Character data:** add new character fields to `blank()` in `index.html`, and migrate older saves in `normalize()`.
- **Testing:** run a separate copy of the server on another port, for example `DND_TRACKER_PORT=8766 python server.py --no-browser`, and use throwaway characters. For server and phone-access changes, use `Dev tools\server-tests` instead, which never touches real data.
- **Level-up and class rules:** after changing them, rerun `Dev tools\stress-test`; its README explains how.
- **Rules data:** `Dev tools\rebuild-rules.bat` regenerates `rules-data.js`. The wiki-page cache it reads isn't in the repository; `Dev tools\fetch.py` downloads it again.

## Status

All the planned features are built and tested: inventory, combat helper, 0 HP rules, companions and Wild Shape, tool checks, feats, printing, phone access, the safety net, polish and QA, plus a full stress test of every class from level 1 to 20. See `PROGRESS.md` for the detailed log.

**Known limitations**

- Rules text exists only for SRD content. Other spells, features, feats and race traits show their name plus a wiki link.
- Eldritch Knight and Arcane Trickster school restrictions are shown but not enforced.
- Only common feats are applied automatically. Use Active Effects for the rest.
- Class Actions covers the core class resources and some subclasses. Other subclass abilities are listed only under Features.

**Ideas for later**

- More beasts and Pact of the Chain familiars
- A QR code and HTTPS for phone access
- Xanathar's tool-and-skill rules
- Second damage rolls for more spells
- An Extra Attack counter

## License

The app's code is released under the [MIT License](LICENSE): you're free to use, copy, change and share it, as long as you keep the copyright and license notice.

The rules content keeps its own licences. SRD 5.1 material is under CC-BY-4.0, and the 5e-bits SRD JSON data is under the MIT licence in `Dev tools/srd/LICENSE.md`. Both are credited below.

## Credits

This work includes material from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License (https://creativecommons.org/licenses/by/4.0/legalcode). The SRD JSON data comes from the 5e-bits project (see `Dev tools/srd/LICENSE.md`).

Dungeons & Dragons is a trademark of Wizards of the Coast. This is an unofficial fan project and is not affiliated with or endorsed by Wizards of the Coast.
