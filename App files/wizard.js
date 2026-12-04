/* Character creation guide.
   Walks a new character through the 5e (2014 PHB) creation steps and writes every
   choice and roll onto the sheet as it happens, flashing whatever changed.
   Uses the globals defined in index.html (state, save, renderSheet, mod, SKILLS, ...). */
const Wizard = (() => {
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ALL_SKILLS = SKILLS.map(s => s[0]);
const ab = a => a.toUpperCase();

/* ---------- rules data ---------- */
const RACES = {
  Dragonborn: {speed: 30, asi: {str: 2, cha: 1}, skills: [], langs: 'Common, Draconic',
    traits: ['Draconic Ancestry (choose a dragon type)', 'Breath Weapon', 'Damage Resistance (from your ancestry)'],
    blurb: 'Dragon-blooded warriors with a breath weapon.'},
  Dwarf: {speed: 25, asi: {con: 2}, skills: [], langs: 'Common, Dwarvish',
    traits: ['Darkvision 60 ft', 'Dwarven Resilience (advantage vs. poison, resistance to poison damage)', 'Dwarven Combat Training', 'Stonecunning', 'Tool proficiency (smith\'s, brewer\'s, or mason\'s tools)'],
    blurb: 'Tough, stubborn and steady. Speed isn\'t reduced by heavy armor.',
    note: 'Subrace: Hill Dwarf adds +1 WIS (and +1 HP per level); Mountain Dwarf adds +2 STR and light/medium armor. Add it on the scores step.'},
  Elf: {speed: 30, asi: {dex: 2}, skills: ['perception'], langs: 'Common, Elvish',
    traits: ['Darkvision 60 ft', 'Keen Senses (Perception proficiency)', 'Fey Ancestry (advantage vs. charm, can\'t be magically put to sleep)', 'Trance (4-hour long rest)'],
    blurb: 'Graceful, long-lived and perceptive.',
    note: 'Subrace: High Elf adds +1 INT and a wizard cantrip; Wood Elf adds +1 WIS and 35 ft speed. Add it on the scores step.'},
  Gnome: {speed: 25, asi: {int: 2}, skills: [], langs: 'Common, Gnomish',
    traits: ['Darkvision 60 ft', 'Gnome Cunning (advantage on INT, WIS, CHA saves vs. magic)'],
    blurb: 'Small, clever and endlessly curious.',
    note: 'Subrace: Forest Gnome adds +1 DEX; Rock Gnome adds +1 CON. Add it on the scores step.'},
  'Half-Elf': {speed: 30, asi: {cha: 2}, skills: [], pickSkills: 2, langs: 'Common, Elvish, one extra language',
    traits: ['Darkvision 60 ft', 'Fey Ancestry (advantage vs. charm, can\'t be magically put to sleep)', 'Skill Versatility (two skills of your choice)'],
    blurb: 'Versatile, charming, at home in two worlds.', asiNote: '+1 to two others',
    note: 'Half-elves also get +1 to two other abilities of your choice. Set them on the scores step.'},
  Halfling: {speed: 25, asi: {dex: 2}, skills: [], langs: 'Common, Halfling',
    traits: ['Lucky (reroll natural 1s on attacks, checks and saves)', 'Brave (advantage vs. frightened)', 'Halfling Nimbleness'],
    blurb: 'Small, lucky and surprisingly brave.',
    note: 'Subrace: Lightfoot adds +1 CHA; Stout adds +1 CON. Add it on the scores step.'},
  'Half-Orc': {speed: 30, asi: {str: 2, con: 1}, skills: ['intimidation'], langs: 'Common, Orc',
    traits: ['Darkvision 60 ft', 'Menacing (Intimidation proficiency)', 'Relentless Endurance (drop to 1 HP instead of 0, once per long rest)', 'Savage Attacks (extra weapon die on crits)'],
    blurb: 'Fierce, strong and hard to put down.'},
  Human: {speed: 30, asi: {str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1}, skills: [], langs: 'Common, one extra language',
    traits: ['+1 to every ability score'],
    blurb: 'Ambitious and adaptable. Good at everything.'},
  Tiefling: {speed: 30, asi: {cha: 2, int: 1}, skills: [], langs: 'Common, Infernal',
    traits: ['Darkvision 60 ft', 'Hellish Resistance (fire resistance)', 'Infernal Legacy (thaumaturgy cantrip; more spells at levels 3 and 5)'],
    blurb: 'Touched by the infernal; distrusted, determined.'},
  'Custom / Other': {speed: 30, asi: {}, skills: [], langs: 'Common',
    traits: [], blurb: 'Any other race or species. Set the bonuses yourself.',
    note: 'Set this race\'s ability bonuses on the scores step, and add its traits on the sheet afterwards.'},
};

// prio = abilities in the order this class usually wants its best scores
const CLASS_DATA = {
  Artificer: {hd: 8, saves: ['con', 'int'], n: 2, skills: ['arcana', 'history', 'investigation', 'medicine', 'nature', 'perception', 'sleight'],
    spell: 'int', slots: 2, prio: ['int', 'con', 'dex', 'wis', 'cha', 'str'], gold: [5, 10],
    armor: 'Light & medium armor, shields; simple weapons', tools: 'Thieves\' tools, tinker\'s tools, one artisan\'s tools',
    features: ['Magical Tinkering', 'Spellcasting (INT)'], blurb: 'Magical inventor who infuses items.'},
  Barbarian: {hd: 12, saves: ['str', 'con'], n: 2, skills: ['animal', 'athletics', 'intimidation', 'nature', 'perception', 'survival'],
    prio: ['str', 'con', 'dex', 'wis', 'cha', 'int'], gold: [2, 10], unarmored: 'con',
    armor: 'Light & medium armor, shields; simple & martial weapons',
    features: ['Rage (2 per long rest, +2 damage)', 'Unarmored Defense (AC = 10 + DEX + CON)'], blurb: 'Furious warrior fuelled by rage.'},
  Bard: {hd: 8, saves: ['dex', 'cha'], n: 3, skills: ALL_SKILLS, spell: 'cha', slots: 2,
    prio: ['cha', 'dex', 'con', 'wis', 'int', 'str'], gold: [5, 10],
    armor: 'Light armor; simple weapons, hand crossbows, longswords, rapiers, shortswords', tools: 'Three musical instruments',
    features: ['Spellcasting (CHA)', 'Bardic Inspiration (d6)'], blurb: 'Inspiring performer whose words are magic.'},
  Cleric: {hd: 8, saves: ['wis', 'cha'], n: 2, skills: ['history', 'insight', 'medicine', 'persuasion', 'religion'], spell: 'wis', slots: 2,
    prio: ['wis', 'con', 'str', 'dex', 'cha', 'int'], gold: [5, 10],
    armor: 'Light & medium armor, shields; simple weapons',
    features: ['Spellcasting (WIS)', 'Divine Domain'], blurb: 'Divine champion who heals and smites.'},
  Druid: {hd: 8, saves: ['int', 'wis'], n: 2, skills: ['arcana', 'animal', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'],
    spell: 'wis', slots: 2, prio: ['wis', 'con', 'dex', 'int', 'cha', 'str'], gold: [2, 10],
    armor: 'Light & medium armor, shields (nonmetal); clubs, daggers, darts, javelins, maces, quarterstaffs, scimitars, sickles, slings, spears', tools: 'Herbalism kit',
    features: ['Druidic', 'Spellcasting (WIS)'], blurb: 'Nature priest and shapeshifter.'},
  Fighter: {hd: 10, saves: ['str', 'con'], n: 2, skills: ['acrobatics', 'animal', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'survival'],
    prio: ['str', 'con', 'dex', 'wis', 'cha', 'int'], gold: [5, 10],
    armor: 'All armor, shields; simple & martial weapons',
    features: ['Fighting Style', 'Second Wind (1d10 + level)'], blurb: 'Master of weapons and armor.'},
  Monk: {hd: 8, saves: ['str', 'dex'], n: 2, skills: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'],
    prio: ['dex', 'wis', 'con', 'str', 'int', 'cha'], gold: [5, 1], unarmored: 'wis',
    armor: 'Simple weapons, shortswords', tools: 'One artisan\'s tools or musical instrument',
    features: ['Unarmored Defense (AC = 10 + DEX + WIS)', 'Martial Arts (d4)'], blurb: 'Disciplined martial artist.'},
  Paladin: {hd: 10, saves: ['wis', 'cha'], n: 2, skills: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'],
    spell: 'cha', slots: 0, prio: ['str', 'cha', 'con', 'wis', 'dex', 'int'], gold: [5, 10],
    armor: 'All armor, shields; simple & martial weapons',
    features: ['Divine Sense', 'Lay on Hands (5 HP pool per level)'], blurb: 'Holy knight bound by an oath.'},
  Ranger: {hd: 10, saves: ['str', 'dex'], n: 3, skills: ['animal', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'],
    spell: 'wis', slots: 0, prio: ['dex', 'wis', 'con', 'str', 'int', 'cha'], gold: [5, 10],
    armor: 'Light & medium armor, shields; simple & martial weapons',
    features: ['Favored Enemy', 'Natural Explorer'], blurb: 'Wilderness hunter and tracker.'},
  Rogue: {hd: 8, saves: ['dex', 'int'], n: 4, skills: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleight', 'stealth'],
    prio: ['dex', 'con', 'int', 'wis', 'cha', 'str'], gold: [4, 10], expertise: 2,
    armor: 'Light armor; simple weapons, hand crossbows, longswords, rapiers, shortswords', tools: 'Thieves\' tools',
    features: ['Expertise (two skills)', 'Sneak Attack (1d6)', 'Thieves\' Cant'], blurb: 'Stealthy expert in skills and sneak attacks.'},
  Sorcerer: {hd: 6, saves: ['con', 'cha'], n: 2, skills: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'],
    spell: 'cha', slots: 2, prio: ['cha', 'con', 'dex', 'wis', 'int', 'str'], gold: [3, 10],
    armor: 'Daggers, darts, slings, quarterstaffs, light crossbows',
    features: ['Spellcasting (CHA)', 'Sorcerous Origin'], blurb: 'Born with raw magic in the blood.'},
  Warlock: {hd: 8, saves: ['wis', 'cha'], n: 2, skills: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'],
    spell: 'cha', slots: 1, prio: ['cha', 'con', 'dex', 'wis', 'int', 'str'], gold: [4, 10],
    armor: 'Light armor; simple weapons',
    features: ['Otherworldly Patron', 'Pact Magic (CHA, slots return on a short rest)'], blurb: 'Wields magic granted by a patron.'},
  Wizard: {hd: 6, saves: ['int', 'wis'], n: 2, skills: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'],
    spell: 'int', slots: 2, prio: ['int', 'con', 'dex', 'wis', 'cha', 'str'], gold: [4, 10],
    armor: 'Daggers, darts, slings, quarterstaffs, light crossbows',
    features: ['Spellcasting (INT, spellbook)', 'Arcane Recovery'], blurb: 'Scholar of arcane magic.'},
};

const BACKGROUNDS = {
  Acolyte: {skills: ['insight', 'religion'], extra: 'Two languages', feature: 'Shelter of the Faithful'},
  Charlatan: {skills: ['deception', 'sleight'], extra: 'Disguise kit, forgery kit', feature: 'False Identity'},
  Criminal: {skills: ['deception', 'stealth'], extra: 'One gaming set, thieves\' tools', feature: 'Criminal Contact'},
  Entertainer: {skills: ['acrobatics', 'performance'], extra: 'Disguise kit, one musical instrument', feature: 'By Popular Demand'},
  'Folk Hero': {skills: ['animal', 'survival'], extra: 'One artisan\'s tools, land vehicles', feature: 'Rustic Hospitality'},
  'Guild Artisan': {skills: ['insight', 'persuasion'], extra: 'One artisan\'s tools, one language', feature: 'Guild Membership'},
  Hermit: {skills: ['medicine', 'religion'], extra: 'Herbalism kit, one language', feature: 'Discovery'},
  Noble: {skills: ['history', 'persuasion'], extra: 'One gaming set, one language', feature: 'Position of Privilege'},
  Outlander: {skills: ['athletics', 'survival'], extra: 'One musical instrument, one language', feature: 'Wanderer'},
  Sage: {skills: ['arcana', 'history'], extra: 'Two languages', feature: 'Researcher'},
  Sailor: {skills: ['athletics', 'perception'], extra: 'Navigator\'s tools, water vehicles', feature: 'Ship\'s Passage'},
  Soldier: {skills: ['athletics', 'intimidation'], extra: 'One gaming set, land vehicles', feature: 'Military Rank'},
  Urchin: {skills: ['sleight', 'stealth'], extra: 'Disguise kit, thieves\' tools', feature: 'City Secrets'},
  Custom: {skills: [], extra: 'Two tools or languages of your choice', feature: 'Your choice'},
};

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const ALIGN_GRID = ['Lawful Good', 'Neutral Good', 'Chaotic Good', 'Lawful Neutral', 'True Neutral', 'Chaotic Neutral', 'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'];

// Spellcasting at level 1 (2014 rules). prep = ability used to work out prepared-spell count.
const SPELLS_L1 = {
  Artificer: {cantrips: 2, prep: 'int', half: true}, Bard: {cantrips: 2, known: 4}, Cleric: {cantrips: 3, prep: 'wis'},
  Druid: {cantrips: 2, prep: 'wis'}, Sorcerer: {cantrips: 4, known: 2}, Warlock: {cantrips: 2, known: 2}, Wizard: {cantrips: 3, known: 6, book: true},
};
const PB_COST = {8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9};
const LANGUAGES = {
  Standard: ['Common', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc'],
  Exotic: ['Abyssal', 'Celestial', 'Deep Speech', 'Draconic', 'Infernal', 'Primordial', 'Sylvan', 'Undercommon'],
};
const TOOLS = {
  "Artisan's tools": ["Alchemist's supplies", "Brewer's supplies", "Calligrapher's supplies", "Carpenter's tools", "Cartographer's tools",
    "Cobbler's tools", "Cook's utensils", "Glassblower's tools", "Jeweler's tools", "Leatherworker's tools", "Mason's tools",
    "Painter's supplies", "Potter's tools", "Smith's tools", "Tinker's tools", "Weaver's tools", "Woodcarver's tools"],
  'Kits & other tools': ['Disguise kit', 'Forgery kit', 'Herbalism kit', "Navigator's tools", "Poisoner's kit", "Thieves' tools"],
  'Gaming sets': ['Dice set', 'Dragonchess set', 'Playing card set', 'Three-Dragon Ante set'],
  'Musical instruments': ['Bagpipes', 'Drum', 'Dulcimer', 'Flute', 'Horn', 'Lute', 'Lyre', 'Pan flute', 'Shawm', 'Viol'],
  Vehicles: ['Vehicles (land)', 'Vehicles (water)'],
};
const DETAILS = [['age', 'Age'], ['height', 'Height'], ['weight', 'Weight'], ['eyes', 'Eyes'], ['skin', 'Skin'], ['hair', 'Hair'],
  ['traits', 'Personality traits', 1], ['ideals', 'Ideals', 1], ['bonds', 'Bonds', 1], ['flaws', 'Flaws', 1], ['backstory', 'Backstory', 1]];

/* ---------- draft state ---------- */
let w = null, panel = null, busy = false;

function fresh(charId) {
  return {charId, step: 0, name: '', nameStyle: '', nameSugg: [], player: '', race: '', raceRec: null, cls: '', subclass: '', method: 'roll', rolls: Array(6).fill(null),
    assign: {}, bonus: {}, pb: Object.fromEntries(ABIL.map(a => [a, 8])), feat: '', featAsi: '',
    background: '', bgRec: null, bgSkills: [], raceSkills: [], classSkills: [], expertise: [], tools: [], langs: [],
    cantrips: [], spells1: [], armor: '', shield: false, weapons: [], gold: null, goldDice: null, alignment: '', details: {}, adv: {}, q: {}};
}
const target = () => state.characters.find(c => c.id === w.charId);
const C = () => CLASS_DATA[w.cls] || Homebrew.wizardClass(w.cls);
// Spell list a class learns from (a homebrew class can borrow an official list)
const listName = () => ClassRules.CASTING[w.cls]?.list || w.cls;
const onList = s => s.classes.includes(w.cls) || s.classes.includes(listName());
// Race / background records: standard (built in) or advanced (from RULES), in one shape
const R = () => {
  const x = w.raceRec;
  if (!x) return RACES[w.race];
  return {speed: x.speed, asi: x.asi, skills: x.skills, pickSkills: x.pickSkills, langs: x.langs || '—', traits: x.traits,
    asiNote: x.asiFlex, size: x.size, source: x.source, slug: x.slug,
    note: [x.asiFlex && `Ability scores: ${x.asiFlex}. Set them on the scores step.`, `Source: ${x.source}.`].filter(Boolean).join(' ')};
};
const B = () => {
  const x = w.bgRec;
  if (!x) { const b = BACKGROUNDS[w.background]; return b && {...b, pick: b.skills.length ? 0 : 2, pickFrom: []}; }
  return {skills: x.skills, pick: x.pickSkills, pickFrom: x.pickFrom, feature: x.feature || '—', equipment: x.equipment,
    extra: [x.tools && x.tools !== 'None' && `Tools: ${x.tools}`, x.langs && x.langs !== 'None' && `Languages: ${x.langs}`].filter(Boolean).join('; ') || '—', source: x.source};
};
const KR = () => RULES.classes[w.cls];       // full class data from the wiki
const SUB = () => KR()?.subclasses.find(s => s.name === w.subclass);
const scoreOf = a => { const i = w.assign[a]; return i == null || !w.rolls[i] ? null : w.rolls[i].total; };
const finalScore = a => { const s = scoreOf(a); return s == null ? null : Math.min(20, s + num(w.bonus[a]) + (w.featAsi === a ? 1 : 0)); };
const finalMod = a => Math.floor(((finalScore(a) ?? 10) - 10) / 2);
const asiText = asi => {
  const e = Object.entries(asi || {});
  if (e.length === 6) return '+1 to all';
  return e.length ? e.map(([a, v]) => `+${v} ${ab(a)}`).join(', ') : 'Your choice';
};
const feat = () => RULES.feats.find(f => f.name === w.feat);
const pbSpent = () => ABIL.reduce((s, a) => s + PB_COST[w.pb[a]], 0);

// skill -> where it comes from (race / background), before any free picks
function grantedSkills() {
  const g = {};
  (R()?.skills || []).forEach(s => g[s] = w.race);
  [...(B()?.skills || []), ...w.bgSkills].forEach(s => g[s] ??= w.background + ' background');
  return g;
}
const allSkills = () => new Set([...Object.keys(grantedSkills()), ...w.raceSkills, ...w.classSkills]);

function spellRules() {
  const s = SPELLS_L1[w.cls];
  if (!s) {
    // Homebrew casters: use the generated class table
    const base = ClassRules.CASTING[w.cls];
    if (!base || !RULES.classes[w.cls]?.homebrew || (base.from || 1) > 1) return null;
    const e = {cls: w.cls, level: 1, ...base, list: listName(), active: true};
    const known = ClassRules.spellsKnown(e);
    return {cantrips: ClassRules.cantripsKnown(e), spells: known ?? Math.max(1, finalMod(base.ability) + base.prep(1)), prepared: base.mode === 'prepared', book: false, hb: true};
  }
  const spells = s.known ?? Math.max(1, finalMod(s.prep) + (s.half ? 0 : 1));
  return {cantrips: s.cantrips, spells, prepared: !!s.prep, book: !!s.book};
}

// Drop picks that a changed race/class/background made invalid
function prune() {
  const c = C(), b = B();
  w.bgSkills = b?.pick ? w.bgSkills.filter(s => !b.pickFrom.length || b.pickFrom.includes(s)).slice(0, b.pick) : [];
  const g = grantedSkills();
  w.classSkills = c ? w.classSkills.filter(s => c.skills.includes(s) && !g[s]).slice(0, c.n) : [];
  w.raceSkills = R()?.pickSkills ? w.raceSkills.filter(s => !g[s] && !w.classSkills.includes(s)).slice(0, R().pickSkills) : [];
  const all = allSkills();
  w.expertise = c?.expertise ? w.expertise.filter(s => all.has(s)) : [];
  if (!SUB()) w.subclass = '';
  const known = n => RULES.spells.some(s => s.name === n && onList(s));
  w.cantrips = w.cantrips.filter(known); w.spells1 = w.spells1.filter(known);
  if (w.feat && !feat()) { w.feat = ''; w.featAsi = ''; }
}

function autoAssign() {
  const rolled = w.rolls.map((r, i) => r ? i : null).filter(i => i !== null).sort((x, y) => w.rolls[y].total - w.rolls[x].total);
  w.assign = {};
  (C()?.prio || ABIL).forEach((a, k) => { if (k < rolled.length) w.assign[a] = rolled[k]; });
}
// Fixed racial bonuses, plus any "of your choice" bonuses placed on the class's key abilities
function defaultBonus() {
  const r = R(), b = {...(r?.asi || {})}, flex = r?.asiNote || '';
  const open = (C()?.prio || ABIL).filter(a => !b[a]);
  if (/\+2 and \+1/.test(flex)) { b[open[0]] = 2; b[open[1]] = 1; }
  else if (/two (other|different)/.test(flex)) { b[open[0]] = 1; b[open[1]] = 1; }
  else if (/one other/.test(flex)) b[open[0]] = 1;
  else if (/\+2 to one/.test(flex)) b[open[0]] = 2;
  return b;
}
function usePointBuy() {
  w.method = 'pointbuy';
  w.rolls = ABIL.map(a => ({total: w.pb[a]}));
  w.assign = Object.fromEntries(ABIL.map((a, i) => [a, i]));
}

/* ---------- equipment ---------- */
const armorRec = () => RULES.armor.find(a => a.name === w.armor);
function computeAC(c) {
  const k = C(), a = armorRec(), dex = mod(c, 'dex');
  let ac;
  if (a) {
    const base = +(a.ac.match(/\d+/) || [10])[0], cap = (a.ac.match(/max (\d)/i) || [])[1];
    ac = base + (/dex/i.test(a.ac) ? (cap ? Math.min(dex, +cap) : dex) : 0);
  } else {
    // Monks lose Unarmored Defense when using a shield
    const ud = k?.unarmored && !(k.unarmored === 'wis' && w.shield);
    ac = 10 + dex + (ud ? mod(c, k.unarmored) : 0);
  }
  return ac + (w.shield ? 2 : 0);
}
function armorTrained(a) {
  const t = (KR()?.armor || '').toLowerCase();
  return t.includes('all armor') || t.includes(a.cat.toLowerCase().replace(' armor', ''));
}
function weaponProficient(wp) {
  const t = (KR()?.weapons || C()?.armor || '').toLowerCase();
  // Firearms (DMG) need their own proficiency; Tasha's lets artificers use them when the campaign has firearms
  if (/firearm/i.test(wp.cat)) return t.includes('firearm') || w.cls === 'Artificer';
  if (t.includes('martial weapons')) return true;
  if (t.includes('simple weapons') && /simple/i.test(wp.cat)) return true;
  // "Crossbow, hand" is written "hand crossbows" in class proficiency lists
  const n = wp.name.toLowerCase().split(', ').reverse().join(' ');
  return t.includes(n) || t.includes(n + 's');
}
function weaponAttack(c, wp) {
  const m = (wp.damage || '').match(/^(\d+d\d+|\d+)\s*(\w+)?/);
  const finesse = /finesse/i.test(wp.props), ranged = /ranged/i.test(wp.cat);
  const ability = ranged ? 'dex' : finesse ? (mod(c, 'dex') > mod(c, 'str') ? 'dex' : 'str') : 'str';
  return {name: wp.name, ability, prof: weaponProficient(wp), bonus: 0, damage: m ? m[1] : '', type: m?.[2] || ''};
}

/* ---------- writing the draft onto the sheet ---------- */
function apply(c) {
  const r = R(), k = C(), b = B(), kr = KR(), sub = SUB(), ft = feat();
  Object.assign(c, {name: w.name.trim() || 'New Adventurer', player: w.player, race: w.race,
    background: w.background, alignment: w.alignment, xp: 0, hdUsed: {}});
  c.classes = [{name: w.cls, subclass: w.subclass, level: 1, hd: k?.hd ?? 8}];
  syncClasses(c);
  c.speed = r?.speed ?? 30;
  ABIL.forEach(a => { c.abilities[a] = finalScore(a) ?? 10; c.saves[a] = !!k?.saves.includes(a); });
  c.skills = Object.fromEntries(ALL_SKILLS.map(s => [s, 0]));
  allSkills().forEach(s => c.skills[s] = 1);
  w.expertise.forEach(s => c.skills[s] = 2);
  c.hitDice = {die: k?.hd ?? 8, total: 1, used: 0};
  // Extra HP: Hill Dwarf / Tough per level, Draconic Resilience per sorcerer level
  c.feats = w.feat ? [w.feat] : [];
  c.choices = w.cls === 'Fighter' && w.style ? {'Fighting Style': [w.style]} : {}; // level-1 class choice
  c.featOpts = w.feat === 'Resilient' && w.featAsi ? {resilient: w.featAsi} : {};
  const hp = Math.max(1, (k?.hd ?? 8) + mod(c, 'con')) + Extras.hpPerLevel(c) + (w.subclass === 'Draconic Bloodline' ? 1 : 0);
  c.hp = {max: hp, current: hp, temp: 0};
  c.ac = computeAC(c);
  c.equip = {armor: w.armor, magic: 0, shield: w.shield, shieldMagic: 0}; c.acMode = 'auto';
  c.defenses = {resist: Extras.raceResist(w.race), immune: [], vuln: []};

  c.spell.ability = k?.spell || 'none';
  const sl = ClassRules.slots(c);
  c.spell.slots.forEach((s, i) => { s.max = sl[i] || 0; s.used = 0; });
  const sr = spellRules();
  c.spellbook = [...w.cantrips.map(n => ({name: n, level: 0, cls: w.cls, prepared: false})),
    ...w.spells1.map(n => ({name: n, level: 1, cls: w.cls, prepared: !!sr?.prepared}))];
  c.attacks = w.weapons.map(n => RULES.weapons.find(x => x.name === n)).filter(Boolean).map(wp => weaponAttack(c, wp));
  c.currency.gp = w.gold ?? 0;
  // Chosen armor and weapons go on the inventory list; the class / background equipment choices stay
  // in the notes (they're "(a) or (b)" text) and can be added with "⇧ Add to list" once picked
  c.gear = [];
  [w.armor, w.shield && 'Shield', ...w.weapons].filter(Boolean).forEach(n => Inventory.add(c, n));
  c.inventory = [
    w.gold == null && kr?.equipment.length && `Class starting equipment:\n${kr.equipment.map(e => '- ' + e).join('\n')}`,
    w.gold == null && b?.equipment && `Background equipment: ${b.equipment}`,
  ].filter(Boolean).join('\n');
  c.proficiencies = [
    k && `Armor: ${kr?.armor || k.armor}`, kr && `Weapons: ${kr.weapons}`,
    (k?.tools || b || w.tools.length) && `Tools & other: ${[k?.tools, b?.extra, ...w.tools].filter(x => x && x !== '—').join('; ')}`,
    r && `Languages: ${[r.langs, ...w.langs].filter(Boolean).join(', ')}`,
  ].filter(Boolean).join('\n');
  Profs.fromText(c, true); // structured tools, languages and darkvision from the lines above
  const section = (title, items) => items.length ? `— ${title} —\n${items.map(t => '• ' + t).join('\n')}` : '';
  const later = sub ? sub.features.filter(f => (f.level || 0) > 1) : [];
  c.features = [
    r && section(`${w.race} traits`, r.traits),
    k && section(`${w.cls} (level 1)`, k.features),
    sub && section(`${w.cls} subclass: ${w.subclass}${kr.subclassLevel > 1 ? ` (subclass from level ${kr.subclassLevel})` : ''}`,
      [...sub.features.filter(f => (f.level || 0) <= 1).map(f => f.name), later.length && `Later: ${later.map(f => `${f.name} (lv ${f.level})`).join(', ')}`].filter(Boolean)),
    ft && section('Feat', [ft.name + (w.featAsi ? ` (+1 ${ab(w.featAsi)})` : '')]),
    b && section(`${w.background} background`, [`Feature: ${b.feature}`]),
    w.raceRec && !w.raceRec.homebrew && `Full race rules: ${Rules.WIKI}lineage:${w.raceRec.slug}`,
    w.raceRec?.homebrew && w.raceRec.desc && `${w.race}: ${w.raceRec.desc}`,
    w.bgRec?.homebrew && w.bgRec.desc && `${w.background}: ${w.bgRec.desc}`,
    ft?.homebrew && ft.desc && `${ft.name}: ${ft.desc}`,
  ].filter(Boolean).join('\n\n');
  // Spells from race traits (needs the Features list written above)
  c.extraSpells = [];
  Extras.raceSpellSuggestions(c).forEach(s => Extras.addInnate(c, s));
  const d = w.details;
  c.notes = DETAILS.filter(([f]) => d[f]?.trim()).map(([f, label, long]) => long ? `${label}:\n${d[f].trim()}` : `${label}: ${d[f].trim()}`).join('\n\n');
}

// Apply the draft, re-render the sheet, and flash every field whose value changed
function commit() {
  const c = target(); if (!c) return;
  const key = el => el.dataset.bind ? 'b:' + el.dataset.bind : `d:${el.dataset.d}:${el.dataset.k ?? ''}`;
  const val = el => el.dataset.bind ? (el.type === 'checkbox' ? el.checked : el.value) : el.textContent + el.style.width;
  const before = new Map([...sheet.querySelectorAll('[data-bind],[data-d]')].map(el => [key(el), val(el)]));
  apply(c); save(c);
  renderCharSelect(); renderSheet();
  let first = null;
  sheet.querySelectorAll('[data-bind],[data-d]').forEach(el => {
    if (!before.has(key(el)) || before.get(key(el)) === val(el)) return;
    const box = el.closest('.abil,.stat,.row,.slot,.f') || el;
    box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
    first ??= box;
  });
  if (first && !panel.contains(document.activeElement)) first.scrollIntoView({block: 'nearest', behavior: 'smooth'});
}

/* ---------- view helpers ---------- */
const card = (action, v, title, sub, blurb, on) =>
  `<button class="wcard ${on ? 'on' : ''}" data-w="${action}" data-v="${esc(v)}"><b>${esc(title)}</b><span class="sub">${sub}</span><span class="blurb">${blurb}</span></button>`;
const chip = (group, s, on, disabled, note = '') =>
  `<button class="wchip ${on ? 'on' : ''}" data-w="skill" data-g="${group}" data-v="${s}" ${disabled ? 'disabled' : ''} ${note ? `title="${esc(note)}"` : ''}>${SKILL_NAME[s]}</button>`;
const faces = (vals, drop = -1, sides = 6) => vals.map((v, j) => `<span class="face d${sides} ${j === drop ? 'drop' : ''}">${v}</span>`).join('');
const tabs = (key, hb = false) => `<div class="wtabs ${hb ? 'three' : ''}"><button class="${w.adv[key] ? '' : 'on'}" data-w="tab" data-k="${key}" data-v="">Standard</button>
  <button class="${w.adv[key] === '1' ? 'on' : ''}" data-w="tab" data-k="${key}" data-v="1">Advanced User</button>
  ${hb ? `<button class="${w.adv[key] === 'hb' ? 'on' : ''}" data-w="tab" data-k="${key}" data-v="hb">🧪 Homebrew</button>` : ''}</div>`;
const search = (key, ph) => `<input class="wsearch" data-wq="${key}" value="${esc(w.q[key] || '')}" placeholder="${ph}">`;
const matches = (key, s) => !w.q[key] || s.toLowerCase().includes(w.q[key].toLowerCase());
const wikiLink = (path, label = 'Read the full rules on dnd5e.wikidot.com ↗') => `<a href="${Rules.WIKI}${path}" target="_blank" rel="noopener" class="wlink">${label}</a>`;
const srcTag = s => `<span class="src" title="${esc(s)}">${esc(Rules.abbr(s))}</span>`;

function raceDetail() {
  const r = R(); if (!r) return '';
  return `<div class="wdetail"><b>${esc(w.race)}</b>${r.size ? ` · ${esc(r.size)}` : ''} · ${r.speed} ft · ${asiText(r.asi)}${r.asiNote ? (Object.keys(r.asi).length ? ', ' : ' — ') + esc(r.asiNote) : ''}
    ${r.traits.length ? `<ul>${r.traits.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <div><b>Languages:</b> ${esc(r.langs)}</div>${r.skills.length ? `<div><b>Skills:</b> ${r.skills.map(s => SKILL_NAME[s]).join(', ')}</div>` : ''}
    ${r.note ? `<div class="hint" style="margin-top:6px">${esc(r.note)}</div>` : ''}${w.raceRec && !w.raceRec.homebrew ? wikiLink('lineage:' + w.raceRec.slug) : ''}</div>`;
}

/* ---------- steps ---------- */
const STEPS = [
  {title: 'Name', render: () => `
    <h2>Every hero needs a name</h2>
    <p class="lead">We'll build a level 1 character step by step. Each choice and roll goes straight onto your sheet, and the fields that change light up.</p>
    <label class="f"><span>Character name</span><input data-wf="name" value="${esc(w.name)}" placeholder="e.g. Thorin Oakenshield" autofocus></label>
    <div class="wname">
      <select data-wnamestyle title="Name style"><option value="">Any style</option>${Names.styles.map(s => `<option ${w.nameStyle === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button data-w="randname">🎲 Random name</button>
    </div>
    ${w.nameSugg.length ? `<div class="wchips">${w.nameSugg.map(n => `<button class="wchip" data-w="usename" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>
      <div class="hint">Click a name to use it, or roll again.</div>` : ''}
    <label class="f" style="margin-top:10px"><span>Player name (optional)</span><input data-wf="player" value="${esc(w.player)}"></label>
    <p class="hint" style="margin-top:18px">Most steps have an <b>Advanced User</b> tab with every official option from the 5e (2014) books: all races, subclasses, backgrounds, feats, point buy, equipment and more.</p>
    <p class="hint" style="margin-top:18px">Already know what you're doing? <button class="small" data-w="skip">Skip the guide and fill in the sheet myself</button></p>`,
    ok: () => w.name.trim().length > 0},

  {title: 'Race', key: 'race', render: () => `<h2>Choose a race</h2>
    <p class="lead">Your race (or species) gives you ability score bonuses, a walking speed, languages and special traits.</p>
    ${tabs('race', true)}
    ${w.adv.race ? (() => {
      const hb = w.adv.race === 'hb';
      const list = RULES.races.filter(r => !!r.homebrew === hb && Rules.allowed(r.source) && matches('race', r.name + ' ' + r.base));
      let last = '';
      return `${hb ? '<div class="wbtns"><button data-w="newhb" data-v="races">+ Create a homebrew race</button></div>' : Rules.sourceFilterHtml()}${search('race', 'Search races and subraces…')}
      <div class="wlist">${list.map(r => {
        const head = r.base !== last ? `<div class="grp">${esc(last = r.base)}</div>` : '';
        return head + `<button class="${w.raceRec === r ? 'on' : ''}" data-w="advrace" data-v="${RULES.races.indexOf(r)}">
          <span>${esc(r.name)} <span class="meta">${asiText(r.asi)}${r.asiFlex && !Object.keys(r.asi).length ? ' (flexible)' : ''} · ${r.speed} ft</span></span>${srcTag(r.source)}</button>`;
      }).join('') || `<div class="hint">${hb ? 'No homebrew races yet.' : 'No races match.'}</div>`}</div>`;
    })() : `<div class="wcards">${Object.entries(RACES).map(([k, x]) => card('race', k, k, `${asiText(x.asi)}${x.asiNote ? ', ' + x.asiNote : ''} · ${x.speed} ft`, x.blurb, !w.raceRec && w.race === k)).join('')}</div>`}
    ${raceDetail()}`,
    ok: () => !!w.race},

  {title: 'Class', key: 'cls', render: () => {
    const k = C(), kr = KR();
    const detail = k ? `<div class="wdetail"><b>${esc(w.cls)}</b>${k.homebrew ? ' <span class="hb-tag">🧪 Homebrew</span>' : ''}
        <div><b>Saving throws:</b> ${k.saves.map(a => ABIL_NAME[a]).join(', ')}</div>
        <div><b>Skills:</b> choose ${k.n} from ${k.skills === ALL_SKILLS ? 'any skill' : k.skills.map(s => SKILL_NAME[s]).join(', ')}</div>
        <div><b>Proficiencies:</b> ${k.armor}${k.tools ? '; ' + k.tools : ''}</div>
        <div><b>Level 1 features:</b> ${k.features.join(', ')}</div>
        ${kr?.subclassLevel === 1 ? `<h4 style="margin-top:8px">${esc(w.cls)} subclass <span class="count">chosen at level 1</span></h4>
          <div class="wlist">${kr.subclasses.filter(s => Rules.allowed(s.source)).map(s => `<button class="${w.subclass === s.name ? 'on' : ''}" data-w="subclass" data-v="${esc(s.name)}"><span>${esc(s.name)}</span>${srcTag(s.source)}</button>`).join('')}</div>` : ''}
        ${w.cls === 'Fighter' ? `<h4 style="margin-top:8px">Fighting style <span class="count">choose 1</span></h4>
          <div class="wchips">${(RULES.options.styles?.Fighter || []).filter(s => !s.src || ['PHB', 'TCE'].includes(s.src) || Rules.allowed(s.source || '')).map(s => `<button class="wchip ${w.style === s.name ? 'on' : ''}" data-w="style" data-v="${esc(s.name)}">${esc(s.name)}</button>`).join('')}</div>` : ''}</div>` : '';
    const std = `<div class="wcards">${Object.entries(CLASS_DATA).map(([n, x]) => card('cls', n, n, `d${x.hd} hit die · best stat ${ab(x.prio[0])}`, x.blurb, w.cls === n)).join('')}</div>${C()?.homebrew ? '' : detail}`;
    const hbList = Homebrew.data.classes.filter(x => RULES.classes[x.name]?.homebrew);
    const hbTab = `<div class="wcards">${hbList.map(x => card('cls', x.name, x.name, `d${x.hd} hit die · best stat ${ab(x.primary || 'str')}`, esc(x.desc || 'Homebrew class'), w.cls === x.name)).join('')
        || '<p class="hint">No homebrew classes yet.</p>'}</div>
      <div class="wbtns"><button data-w="newhbclass">+ Create a homebrew class</button></div>${C()?.homebrew ? detail : ''}`;
    const adv = () => {
      if (!kr) return '<p class="hint">Choose a class on the Standard tab first.</p>';
      const subs = kr.subclasses.filter(s => Rules.allowed(s.source));
      const sub = SUB();
      return `${Rules.sourceFilterHtml()}
        <h4>${esc(w.cls)} subclass <span class="count">chosen at level ${kr.subclassLevel}</span></h4>
        <div class="wlist">${subs.map(s => `<button class="${w.subclass === s.name ? 'on' : ''}" data-w="subclass" data-v="${esc(s.name)}"><span>${esc(s.name)}</span>${srcTag(s.source)}</button>`).join('')}</div>
        ${sub ? `<div class="wdetail"><b>${esc(sub.name)}</b> · ${esc(sub.source)}
          <table class="wtable"><tr><th>Level</th><th>Feature</th></tr>${sub.features.map(f => `<tr><td>${f.level || '—'}</td><td>${esc(f.name)}</td></tr>`).join('')}</table>
          ${wikiLink(`${w.cls.toLowerCase()}:${sub.slug}`)}
          <div style="margin-top:6px"><button class="small" data-w="subclass" data-v="">Clear subclass</button></div></div>` : ''}
        <details class="wdetail"><summary><b>${esc(w.cls)} class table (levels 1–20)</b></summary>
          <table class="wtable"><tr>${kr.table.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr>
          ${kr.table.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></details>
        <div class="wdetail"><div><b>Hit die:</b> d${kr.hitDie}</div><div><b>Armor:</b> ${esc(kr.armor)}</div><div><b>Weapons:</b> ${esc(kr.weapons)}</div>
          <div><b>Tools:</b> ${esc(kr.tools)}</div><div><b>Saving throws:</b> ${esc(kr.savesText)}</div><div><b>Skills:</b> ${esc(kr.skillsText)}</div>
          ${wikiLink(w.cls.toLowerCase())}</div>`;
    };
    return `<h2>Choose a class</h2>
    <p class="lead">Your class is what you do: it sets your hit points, saving throws, skills, armor and magic.</p>
    ${tabs('cls', true)}${w.adv.cls === 'hb' ? hbTab : w.adv.cls ? adv() : std}`;
  }, ok: () => !!w.cls && (KR()?.subclassLevel !== 1 || !!w.subclass) && (w.cls !== 'Fighter' || !!w.style)},

  {title: 'Roll', key: 'roll', render: () => {
    const next = w.rolls.findIndex(r => !r), done = next === -1;
    if (w.adv.roll) {
      const left = 27 - pbSpent();
      return `<h2>Point buy</h2>
      <p class="lead">Instead of rolling, spend 27 points on your scores. Every score starts at 8 and can go up to 15 (before racial bonuses).</p>
      ${tabs('roll')}
      <div class="wbudget">Points left: <b>${left}</b> / 27</div>
      ${ABIL.map(a => `<div class="wpb"><span>${ABIL_NAME[a]}</span>
        <button class="small" data-w="pb" data-v="${a}" data-d="-1" ${w.pb[a] <= 8 ? 'disabled' : ''}>−</button><b>${w.pb[a]}</b>
        <button class="small" data-w="pb" data-v="${a}" data-d="1" ${w.pb[a] >= 15 || PB_COST[w.pb[a] + 1] - PB_COST[w.pb[a]] > left ? 'disabled' : ''}>+</button>
        <span class="cost">costs ${PB_COST[w.pb[a]]}</span></div>`).join('')}
      <div class="wdetail">Cost per score: 8 = 0, 9 = 1, 10 = 2, 11 = 3, 12 = 4, 13 = 5, 14 = 7, 15 = 9.
        ${w.method === 'pointbuy' ? '<div style="margin-top:6px">✓ Using point buy. Your scores are on the sheet.</div>' : '<div class="wbtns"><button class="primary" data-w="usepb">Use point buy for this character</button></div>'}</div>`;
    }
    const rows = w.rolls.map((r, i) => `<div class="wroll" data-set="${i}">
      <span class="lbl">Roll ${i + 1}</span>
      <span class="faces">${r ? (r.dice ? faces(r.dice, r.drop) : `<span class="face d6 wide">${r.total}</span>`) : faces(['?', '?', '?', '?'])}</span>
      <span class="tot">${r ? r.total : ''}</span></div>`).join('');
    return `<h2>Roll your ability scores</h2>
    <p class="lead">The classic way: roll four six-sided dice, drop the lowest, and add up the other three. Do it six times.</p>
    ${tabs('roll')}
    <div class="wseg">
      <button class="${w.method === 'roll' ? 'on' : ''}" data-w="method" data-v="roll">Roll 4d6, drop lowest</button>
      <button class="${w.method === 'array' ? 'on' : ''}" data-w="method" data-v="array">Standard array</button>
    </div>
    ${w.method === 'pointbuy' ? '<div class="wdetail">You\'re using point buy (Advanced User tab). Pick a method above to switch back.</div>' : `<div class="wrolls">${rows}</div>
    ${done
      ? `<div class="wdetail">Total of all six: <b>${w.rolls.reduce((s, r) => s + r.total, 0)}</b>. Your highest scores have gone into the abilities a ${esc(w.cls)} needs most. You can move them around on the next step.
         ${w.method === 'roll' ? `<div style="margin-top:8px"><button class="small" data-w="reroll">Start over (if your table allows rerolls)</button></div>` : ''}</div>`
      : `<div class="wbtns"><button class="primary" data-w="rollnext">🎲 Roll #${next + 1}</button><button data-w="rollall">Roll all remaining</button></div>`}`}`;
  }, ok: () => w.rolls.every(Boolean) && (w.method !== 'pointbuy' || pbSpent() <= 27)},

  {title: 'Scores', key: 'scores', render: () => {
    const r = R();
    if (w.adv.scores) {
      const ft = feat(), hb = w.adv.scores === 'hb';
      const list = RULES.feats.filter(f => !!f.homebrew === hb && Rules.allowed(f.source) && matches('feat', f.name + ' ' + f.prereq));
      const gets = /variant|custom lineage/i.test(w.race);
      return `<h2>Feat</h2>
      <p class="lead">${gets ? `Your race (${esc(w.race)}) gives you a feat at level 1. Pick it here.` : 'Variant Humans and Custom Lineage start with a feat. Other characters get one at level 1 only if your DM allows it.'}</p>
      ${tabs('scores', true)}${hb ? '<div class="wbtns"><button data-w="newhb" data-v="feats">+ Create a homebrew feat</button></div>' : Rules.sourceFilterHtml()}${search('feat', 'Search feats…')}
      <div class="wlist">${list.map(f => `<button class="${w.feat === f.name ? 'on' : ''}" data-w="feat" data-v="${esc(f.name)}">
        <span>${esc(f.name)}${f.prereq ? ` <span class="meta">${esc(f.prereq)}</span>` : ''}${f.asi.length ? ' <span class="meta">+1</span>' : ''}</span>${srcTag(f.source)}</button>`).join('')
        || `<div class="hint">${hb ? 'No homebrew feats yet.' : 'No feats match.'}</div>`}</div>
      ${ft ? `<div class="wdetail"><b>${esc(ft.name)}</b> · ${esc(ft.source)}${ft.prereq ? `<div><b>Prerequisite:</b> ${esc(ft.prereq)}</div>` : ''}
        ${ft.desc ? `<div class="ca-note" style="white-space:pre-wrap">${esc(ft.desc)}</div>` : ''}
        ${ft.asi.length ? `<label class="f" style="margin-top:6px"><span>+1 ability score from this feat</span><select data-wfeatasi>
          <option value="">Choose…</option>${ft.asi.map(a => `<option value="${a}" ${w.featAsi === a ? 'selected' : ''}>${ABIL_NAME[a]}</option>`).join('')}</select></label>` : ''}
        ${ft.homebrew ? '' : wikiLink('feat:' + ft.slug)}<div style="margin-top:6px"><button class="small" data-w="feat" data-v="">Remove feat</button></div></div>` : ''}`;
    }
    return `<h2>Place your scores</h2>
    <p class="lead">Pick which roll goes to each ability. Choosing a roll that's already used swaps the two. Then add your racial bonuses.</p>
    ${tabs('scores', true)}
    <div class="wassign head"><span>Ability</span><span>Roll</span><span>Bonus</span><span>Score</span><span>Mod</span></div>
    ${ABIL.map(a => `<div class="wassign">
      <span class="nm">${ABIL_NAME[a]}${C()?.prio[0] === a ? ' ★' : ''}</span>
      <select data-wassign="${a}"><option value="">—</option>${w.rolls.map((x, i) => `<option value="${i}" ${w.assign[a] === i ? 'selected' : ''}>${x.total} (${w.method === 'pointbuy' ? 'bought' : 'roll ' + (i + 1)})</option>`).join('')}</select>
      <select data-wbonus="${a}">${[0, 1, 2, 3].map(n => `<option value="${n}" ${num(w.bonus[a]) === n ? 'selected' : ''}>+${n}</option>`).join('')}</select>
      <span class="final">${finalScore(a) ?? '—'}</span>
      <span class="mod">${finalScore(a) == null ? '' : fmt(finalMod(a))}</span></div>`).join('')}
    <div class="wbtns"><button data-w="auto">Best layout for a ${esc(w.cls)}</button><button data-w="racebonus">Reset ${esc(w.race)} bonuses</button></div>
    <div class="wdetail"><b>${esc(w.race)} bonuses:</b> ${asiText(r.asi)}${r.asiNote ? ', ' + esc(r.asiNote) : ''}. ★ marks your class's key ability.
      ${w.featAsi ? `<div>Feat: +1 ${ABIL_NAME[w.featAsi]} (already included in the score).</div>` : ''}
      ${r.note ? `<div class="hint" style="margin-top:4px">${esc(r.note)}</div>` : ''}
      <div class="hint" style="margin-top:4px">Using Tasha's “Customizing Your Origin” option? You may move these bonuses to any abilities.</div></div>`;
  }, ok: () => ABIL.every(a => w.assign[a] != null)},

  {title: 'Background', key: 'bg', render: () => {
    const b = B();
    const pickChips = b?.pick ? `<div style="margin-top:6px">Choose ${b.pick} skill${b.pick > 1 ? 's' : ''} (${w.bgSkills.length}/${b.pick}):</div>
      <div class="wchips">${(b.pickFrom.length ? b.pickFrom : ALL_SKILLS).map(s => chip('bg', s, w.bgSkills.includes(s), !w.bgSkills.includes(s) && w.bgSkills.length >= b.pick)).join('')}</div>` : '';
    const hb = w.adv.bg === 'hb';
    const list = RULES.backgrounds.filter(x => !!x.homebrew === hb && Rules.allowed(x.source) && matches('bg', x.name + ' ' + x.skillText));
    return `<h2>Choose a background</h2>
    <p class="lead">Your background is what you did before adventuring. It gives you skills plus tools or languages.</p>
    ${tabs('bg', true)}
    ${w.adv.bg
      ? `${hb ? '<div class="wbtns"><button data-w="newhb" data-v="backgrounds">+ Create a homebrew background</button></div>' : Rules.sourceFilterHtml()}${search('bg', 'Search backgrounds or skills…')}
        <div class="wlist">${list.map(x => `<button class="${w.bgRec === x ? 'on' : ''}" data-w="advbg" data-v="${RULES.backgrounds.indexOf(x)}">
          <span>${esc(x.name)} <span class="meta">${esc(x.skillText)}</span></span>${srcTag(x.source)}</button>`).join('')
          || `<div class="hint">${hb ? 'No homebrew backgrounds yet.' : 'No backgrounds match.'}</div>`}</div>`
      : `<div class="wcards">${Object.entries(BACKGROUNDS).map(([n, x]) => card('bg', n, n, x.skills.length ? x.skills.map(s => SKILL_NAME[s]).join(', ') : 'Any two skills', x.extra, !w.bgRec && w.background === n)).join('')}</div>`}
    ${b ? `<div class="wdetail"><b>${esc(w.background)}</b> · Feature: ${esc(b.feature)}
      ${b.skills.length ? `<div><b>Skills:</b> ${b.skills.map(s => SKILL_NAME[s]).join(', ')}</div>` : ''}
      <div>${esc(b.extra)}</div>${b.equipment ? `<div><b>Equipment:</b> ${esc(b.equipment)}</div>` : ''}
      ${w.bgRec?.homebrew && w.bgRec.desc ? `<div class="ca-note" style="white-space:pre-wrap">${esc(w.bgRec.desc)}</div>` : ''}
      ${pickChips}${w.bgRec && !w.bgRec.homebrew ? wikiLink('background:' + w.bgRec.slug) : ''}</div>` : ''}`;
  }, ok: () => !!w.background && (!B().pick || w.bgSkills.length === B().pick)},

  {title: 'Skills', key: 'skills', render: () => {
    if (w.adv.skills) {
      const r = R(), b = B();
      const group = (title, items, list) => `<h4>${title}</h4><div class="wchips">${items.map(x =>
        `<button class="wchip ${w[list].includes(x) ? 'on' : ''}" data-w="prof" data-g="${list}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
      return `<h2>Tools &amp; languages</h2>
      <p class="lead">Pick any extra tool proficiencies and languages your race, class or background lets you choose.</p>
      ${tabs('skills')}
      <div class="wdetail">${r ? `<div><b>${esc(w.race)}:</b> ${esc(r.langs)}</div>` : ''}${b ? `<div><b>${esc(w.background)}:</b> ${esc(b.extra)}</div>` : ''}
        ${C()?.tools ? `<div><b>${esc(w.cls)}:</b> ${esc(C().tools)}</div>` : ''}</div>
      ${Object.entries(LANGUAGES).map(([g, l]) => group(`${g} languages`, l, 'langs')).join('')}
      ${Object.entries(TOOLS).map(([g, l]) => group(g, l, 'tools')).join('')}`;
    }
    const g = grantedSkills(), k = C(), r = R();
    const classOpen = k.skills.filter(s => !g[s] && !w.raceSkills.includes(s));
    const need = Math.min(k.n, classOpen.length + w.classSkills.length);
    const all = [...allSkills()];
    return `<h2>Choose your skills</h2>
    <p class="lead">Skills you're proficient in add your proficiency bonus (+2 at level 1) to the roll.</p>
    ${tabs('skills')}
    ${Object.keys(g).length ? `<h4>Already proficient</h4><div class="wchips">${Object.entries(g).map(([s, src]) => `<span class="wchip locked" title="From ${esc(src)}">${SKILL_NAME[s]} <small>${esc(src)}</small></span>`).join('')}</div>` : ''}
    <h4>${esc(w.cls)}: choose ${need} <span class="count">${w.classSkills.length}/${need}</span></h4>
    <div class="wchips">${k.skills.map(s => chip('class', s, w.classSkills.includes(s),
      !!g[s] || w.raceSkills.includes(s) || (!w.classSkills.includes(s) && w.classSkills.length >= need), g[s] ? 'Already proficient' : '')).join('')}</div>
    ${r.pickSkills ? `<h4>${esc(w.race)}: choose any ${r.pickSkills} <span class="count">${w.raceSkills.length}/${r.pickSkills}</span></h4>
      <div class="wchips">${ALL_SKILLS.map(s => chip('race', s, w.raceSkills.includes(s),
        !!g[s] || w.classSkills.includes(s) || (!w.raceSkills.includes(s) && w.raceSkills.length >= r.pickSkills))).join('')}</div>` : ''}
    ${k.expertise ? `<h4>Rogue Expertise: double proficiency in ${k.expertise} <span class="count">${w.expertise.length}/${k.expertise}</span></h4>
      <div class="wchips">${all.map(s => chip('exp', s, w.expertise.includes(s), !w.expertise.includes(s) && w.expertise.length >= k.expertise)).join('') || '<span class="hint">Pick your skills above first.</span>'}</div>` : ''}`;
  }, ok: () => {
    const g = grantedSkills(), k = C(), r = R();
    const classOpen = k.skills.filter(s => !g[s] && !w.raceSkills.includes(s));
    return w.classSkills.length === Math.min(k.n, classOpen.length + w.classSkills.length)
      && (!r.pickSkills || w.raceSkills.length === r.pickSkills)
      && (!k.expertise || w.expertise.length === k.expertise);
  }},

  {title: 'Spells', key: 'spells', render: () => {
    const sr = spellRules();
    if (!sr) return `<h2>Spells</h2><p class="lead">${esc(w.cls)}s don't cast spells at level 1${C()?.spell ? ` (they start at level 2)` : ''}. Nothing to pick here, so click Next.</p>`;
    const std = !w.adv.spells, hb = w.adv.spells === 'hb';
    const pool = lv => RULES.spells.filter(s => s.level === lv && onList(s) && !!s.homebrew === hb
      && (hb || (std ? s.source === "Player's Handbook" || w.cls === 'Artificer' || C()?.homebrew : Rules.allowed(s.source))) && matches('spell', s.name));
    const section = (lv, list, need) => `<h4>${lv ? (sr.book ? '1st-level spells for your spellbook' : sr.prepared ? '1st-level spells prepared' : '1st-level spells known') : 'Cantrips'}
        <span class="count">${list.length}/${need}</span></h4>
      <div class="wlist">${pool(lv).map(s => `<button class="${list.includes(s.name) ? 'on' : ''}" data-w="spell" data-g="${lv}" data-v="${esc(s.name)}">
        <span>${esc(s.name)} <span class="meta">${s.school}${s.conc ? ' · conc.' : ''}${s.ritual ? ' · ritual' : ''}</span></span>
        <span><span class="src">${esc(Rules.abbr(s.source))}</span> <span class="winfo" data-w="spellinfo" data-v="${esc(s.name)}" title="Spell details">ⓘ</span></span></button>`).join('')}</div>`;
    return `<h2>Choose your spells</h2>
    <p class="lead">${sr.prepared ? `${esc(w.cls)}s can prepare any spell from their list after each long rest. Choose ${sr.spells} to start with${sr.hb ? '' : ` (${ABIL_NAME[SPELLS_L1[w.cls].prep]} modifier${SPELLS_L1[w.cls].half ? '' : ' + level'}, minimum 1)`}.` : `Pick the spells your ${esc(w.cls)} knows.`} Click ⓘ to read a spell.</p>
    ${tabs('spells', true)}
    ${hb ? `<div class="wbtns"><button data-w="newhbspell">+ Create a homebrew ${esc(w.cls)} spell</button></div>`
      : std ? '<p class="hint">Showing Player\'s Handbook spells. The Advanced User tab adds spells from every other book.</p>' : Rules.sourceFilterHtml()}
    ${search('spell', 'Search spells…')}
    ${section(0, w.cantrips, sr.cantrips)}${section(1, w.spells1, sr.spells)}`;
  }, ok: () => {
    const sr = spellRules();
    if (!sr) return true;
    const avail = lv => RULES.spells.filter(s => s.level === lv && onList(s) && Rules.allowed(s.source)).length;
    return w.cantrips.length === Math.min(sr.cantrips, avail(0)) && w.spells1.length === Math.min(sr.spells, avail(1));
  }},

  {title: 'HP & gear', key: 'gear', render: () => {
    const k = C(), c = target(), con = finalMod('con'), dex = finalMod('dex'), kr = KR(), b = B();
    if (w.adv.gear) {
      const armors = RULES.armor.filter(a => !/shield/i.test(a.cat + a.name));
      const cats = [...new Set(armors.map(a => a.cat))];
      const weapons = RULES.weapons.filter(x => matches('weapon', x.name + ' ' + x.props));
      let last = '';
      return `<h2>Armor &amp; weapons</h2>
      <p class="lead">Pick what your character carries. AC and attacks on the sheet update to match.</p>
      ${tabs('gear')}
      <div class="wcalc"><div class="big">${c.ac}</div><div><b>Armor Class</b> with this gear.<div class="hint">Your armor training: ${esc(kr?.armor || k.armor)}</div></div></div>
      <div class="wfield-grid"><label class="f"><span>Armor</span><select data-warmor><option value="">No armor</option>
        ${cats.map(cat => `<optgroup label="${esc(cat)}">${armors.filter(a => a.cat === cat).map(a => `<option ${w.armor === a.name ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="f"><span>Shield</span><label style="display:flex;gap:6px;align-items:center;padding:5px 0"><input type="checkbox" data-wshield ${w.shield ? 'checked' : ''}> Carry a shield (+2 AC)</label></label></div>
      ${armorRec() && !armorTrained(armorRec()) ? `<div class="wwarn">⚠ ${esc(w.cls)}s aren't trained in ${esc(armorRec().cat.toLowerCase())}. Wearing it gives disadvantage on STR/DEX rolls and attacks, and you can't cast spells.</div>` : ''}
      ${armorRec() ? `<div class="hint">${esc(armorRec().name)}: AC ${esc(armorRec().ac)}${armorRec().str && armorRec().str !== '-' ? ` · needs ${esc(armorRec().str)}` : ''}${/disadvantage/i.test(armorRec().stealth) ? ' · stealth disadvantage' : ''} · ${esc(armorRec().cost)}</div>` : ''}
      <h4>Weapons <span class="count">${w.weapons.length} chosen</span></h4>
      <div class="hint">Weapon training: ${esc(kr?.weapons || '')}</div>
      ${search('weapon', 'Search weapons or properties…')}
      <div class="wlist">${weapons.map(x => {
        const head = x.cat !== last ? `<div class="grp">${esc(last = x.cat)}</div>` : '';
        return head + `<button class="${w.weapons.includes(x.name) ? 'on' : ''}" data-w="weapon" data-v="${esc(x.name)}">
          <span>${esc(x.name)} <span class="meta">${esc(x.damage)}${x.props && x.props !== '-' ? ' · ' + esc(x.props) : ''}</span></span><span class="src">${esc(x.cost)}</span></button>`;
      }).join('')}</div>
      ${kr?.equipment.length ? `<div class="wdetail"><b>${esc(w.cls)} starting equipment</b><ul>${kr.equipment.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
        ${b?.equipment ? `<b>${esc(w.background)} equipment:</b> ${esc(b.equipment)}` : ''}</div>` : ''}`;
    }
    const [n, mult] = k.gold;
    return `<h2>Hit points, armor &amp; gold</h2>
    ${tabs('gear')}
    <div class="wcalc"><div class="big">${c.hp.max}</div><div><b>Hit points.</b> At level 1 you get the full value of your d${k.hd} hit die (${k.hd}) plus your Constitution modifier (${fmt(con)}).</div></div>
    <div class="wcalc"><div class="big">${c.ac}</div><div><b>Armor Class</b> ${w.armor || w.shield ? `with your chosen gear (Advanced User tab)` : `with no armor: 10 + DEX (${fmt(dex)})${k.unarmored ? ` + ${ab(k.unarmored)} (${fmt(finalMod(k.unarmored))}) from Unarmored Defense` : ''}. Pick armor on the Advanced User tab, or update it on the sheet later`}.</div></div>
    <div class="wcalc"><div class="big">${fmt(dex)}</div><div><b>Initiative</b> is your DEX modifier. <b>Speed:</b> ${c.speed} ft.</div></div>
    <h4>Starting gold (optional)</h4>
    <p class="hint">Take your class and background starting equipment (added to your inventory), or roll gold and buy your own: ${n}d4${mult > 1 ? ` × ${mult}` : ''} gp for a ${esc(w.cls)}.</p>
    <div class="wroll" data-set="gold"><span class="faces">${faces(w.goldDice || Array(n).fill('?'), -1, 4)}</span>
      <span class="tot">${w.gold != null ? w.gold + ' gp' : ''}</span></div>
    <div class="wbtns"><button class="${w.gold == null ? 'primary' : ''}" data-w="gold">🎲 ${w.gold == null ? 'Roll' : 'Reroll'} starting gold</button>
      ${w.gold != null ? '<button data-w="nogold">I\'ll take the equipment instead</button>' : ''}</div>`;
  }, ok: () => !busy},

  {title: 'Finish', key: 'finish', render: () => {
    const c = target();
    if (w.adv.finish) {
      return `<h2>Personality &amp; appearance</h2>
      <p class="lead">Optional details. They're saved in the Notes box on your sheet.</p>
      ${tabs('finish')}
      <div class="wfield-grid">${DETAILS.filter(d => !d[2]).map(([f, label]) => `<label class="f"><span>${label}</span><input data-wd="${f}" value="${esc(w.details[f] || '')}"></label>`).join('')}</div>
      ${DETAILS.filter(d => d[2]).map(([f, label]) => `<label class="f" style="margin-top:8px"><span>${label}</span><textarea data-wd="${f}" rows="${f === 'backstory' ? 5 : 2}">${esc(w.details[f] || '')}</textarea></label>`).join('')}
      ${w.bgRec && !w.bgRec.homebrew ? `<p class="hint">Your background's suggested personality tables: ${wikiLink('background:' + w.bgRec.slug, 'open on the wiki ↗')}</p>` : ''}`;
    }
    return `<h2>Last touch: alignment</h2>
    <p class="lead">Alignment is a rough guide to your character's moral and personal attitudes.</p>
    ${tabs('finish')}
    <div class="walign">${ALIGN_GRID.map(a => `<button class="${w.alignment === a ? 'on' : ''}" data-w="align" data-v="${a}">${a}</button>`).join('')}</div>
    <button class="walign-un ${w.alignment === 'Unaligned' ? 'on' : ''}" data-w="align" data-v="Unaligned">Unaligned</button>
    <div class="wdetail wsummary">
      <div class="title">${esc(c.name)}</div>
      <div>Level 1 ${esc(w.race)} ${esc(w.cls)}${w.subclass ? ` (${esc(w.subclass)})` : ''} · ${esc(w.background)}${w.alignment ? ' · ' + esc(w.alignment) : ''}</div>
      <div class="wscores">${ABIL.map(a => `<span><small>${ab(a)}</small><b>${c.abilities[a]}</b>${fmt(mod(c, a))}</span>`).join('')}</div>
      <div>HP ${c.hp.max} · AC ${c.ac} · Speed ${c.speed} ft · Proficiency +2</div>
      <div>Skills: ${[...allSkills()].map(s => SKILL_NAME[s] + (w.expertise.includes(s) ? ' (expertise)' : '')).join(', ')}</div>
      ${c.spellbook.length ? `<div>Spells: ${c.spellbook.map(s => esc(s.name)).join(', ')}</div>` : ''}
      ${w.feat ? `<div>Feat: ${esc(w.feat)}</div>` : ''}
    </div>
    <p class="hint">Click <b>Finish</b> and your sheet is ready.</p>`;
  }, ok: () => true},
];

/* ---------- panel ---------- */
function renderStep(dir = '') {
  const s = STEPS[w.step];
  panel.querySelector('.wiz-progress').innerHTML = STEPS.map((x, i) =>
    `<span class="${i < w.step ? 'done' : i === w.step ? 'cur' : ''}" title="${x.title}"></span>`).join('');
  panel.querySelector('.wiz-steplbl').textContent = `Step ${w.step + 1} of ${STEPS.length} · ${s.title}`;
  panel.querySelector('.wiz-body').innerHTML = `<div class="wiz-step ${dir}">${s.render()}</div>`;
  panel.querySelector('.wiz-body').scrollTop = 0;
  updateNav();
  if (dir) panel.querySelector('[autofocus]')?.focus();
}
function rerender() { // same step, keep scroll positions and the focused search box
  const b = panel.querySelector('.wiz-body'), top = b.scrollTop;
  const list = b.querySelector('.wlist'), listTop = list?.scrollTop;
  const focus = document.activeElement?.dataset?.wq, caret = document.activeElement?.selectionStart;
  const open = [...b.querySelectorAll('details')].map(d => d.open);
  b.innerHTML = `<div class="wiz-step">${STEPS[w.step].render()}</div>`;
  b.scrollTop = top;
  if (list && b.querySelector('.wlist')) b.querySelector('.wlist').scrollTop = listTop;
  b.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
  if (focus) { const q = b.querySelector(`[data-wq="${focus}"]`); q?.focus(); q?.setSelectionRange(caret, caret); }
  updateNav();
}
function updateNav() {
  const last = w.step === STEPS.length - 1;
  panel.querySelector('[data-w=back]').disabled = w.step === 0 || busy;
  const next = panel.querySelector('[data-w=next]');
  next.textContent = last ? 'Finish ✓' : 'Next →';
  next.disabled = busy || !STEPS[w.step].ok();
}

async function animate(sel, sides, finals, ticks) {
  const els = panel.querySelectorAll(`[data-set="${sel}"] .face`);
  for (let t = 0; t < ticks; t++) {
    els.forEach(f => { f.textContent = rand(sides); f.classList.add('spin'); });
    await sleep(55);
  }
  els.forEach((f, j) => { f.textContent = finals[j]; f.classList.remove('spin'); });
}

async function rollSet(i, ticks) {
  const dice = [rand(6), rand(6), rand(6), rand(6)];
  await animate(i, 6, dice, ticks);
  const drop = dice.indexOf(Math.min(...dice));
  const total = dice.reduce((a, b) => a + b, 0) - dice[drop];
  w.rolls[i] = {dice, drop, total};
  state.log.unshift({label: `Ability roll ${i + 1}`, expr: '4d6 drop lowest', total, nat: null, adv: 0, t: Date.now(),
    parts: [{sign: 1, n: 4, sides: 6, rolls: dice.map((v, j) => ({v, drop: j === drop}))}]});
  saveSettings(); renderLog();
  autoAssign(); commit(); rerender();
}

function toggle(list, v, max) {
  if (w[list].includes(v)) w[list] = w[list].filter(x => x !== v);
  else if (max != null && w[list].length >= max) { toast(`You can only choose ${max}. Unselect one first.`); return false; }
  else w[list] = [...w[list], v];
  return true;
}

async function act(name, el) {
  if (busy) return;
  const v = el.dataset.v;
  switch (name) {
    case 'next':
      if (!STEPS[w.step].ok()) return;
      if (w.step === STEPS.length - 1) return finish();
      w.step++; renderStep('fwd'); break;
    case 'back': w.step = Math.max(0, w.step - 1); renderStep('back'); break;
    case 'close':
      if (confirm('Stop the creation guide? Everything filled in so far stays on the sheet.')) close();
      break;
    case 'skip': close(); break;
    case 'randname':
      w.nameSugg = Array.from({length: 6}, () => Names.generate(w.nameStyle));
      w.name = w.nameSugg[0]; commit(); rerender(); break;
    case 'usename': w.name = v; commit(); rerender(); break;
    case 'tab': w.adv[el.dataset.k] = v || ''; rerender(); break;
    case 'newhbclass': Homebrew.open('classes', {create: true, onSave: rec => { if (!w) return; w.cls = rec.name; prune(); commit(); rerender(); }}); break;
    case 'newhb': Homebrew.open(v, {create: true, onSave: () => w && rerender()}); break;
    case 'newhbspell': Homebrew.open('spells', {create: true, preset: {classes: [w.cls]}, onSave: () => w && rerender()}); break;
    case 'race':
      w.race = v; w.raceRec = null; w.bonus = defaultBonus(); prune(); commit(); rerender(); break;
    case 'advrace': {
      const r = RULES.races[+v];
      w.race = r.name; w.raceRec = r; w.bonus = defaultBonus(); prune(); commit(); rerender(); break;
    }
    case 'cls':
      w.cls = v; w.bonus = defaultBonus(); prune();
      if (w.rolls.some(Boolean) && w.method !== 'pointbuy') autoAssign();
      w.gold = w.goldDice = null; commit(); rerender(); break;
    case 'subclass': w.subclass = v; commit(); rerender(); break;
    case 'style': w.style = v; commit(); rerender(); break;
    case 'bg': w.background = v; w.bgRec = null; w.bgSkills = []; prune(); commit(); rerender(); break;
    case 'advbg': {
      const b = RULES.backgrounds[+v];
      w.background = b.name; w.bgRec = b; w.bgSkills = []; prune(); commit(); rerender(); break;
    }
    case 'method':
      if (w.method === v) break;
      if (w.rolls.some(Boolean) && !confirm('Switch methods? This clears your current scores.')) break;
      w.method = v; w.assign = {};
      w.rolls = v === 'array' ? STANDARD_ARRAY.map(total => ({total})) : Array(6).fill(null);
      if (v === 'array') autoAssign();
      commit(); rerender(); break;
    case 'usepb': usePointBuy(); commit(); rerender(); break;
    case 'pb':
      w.pb[v] = clamp(w.pb[v] + +el.dataset.d, 8, 15);
      if (w.method === 'pointbuy') { w.rolls = ABIL.map(a => ({total: w.pb[a]})); commit(); }
      rerender(); break;
    case 'rollnext': {
      busy = true; updateNav();
      try { await rollSet(w.rolls.findIndex(r => !r), 14); } finally { busy = false; updateNav(); }
      break;
    }
    case 'rollall':
      busy = true; updateNav();
      try { for (let i = 0; i < 6; i++) if (!w.rolls[i]) await rollSet(i, 7); } finally { busy = false; updateNav(); }
      break;
    case 'reroll':
      if (!confirm('Throw away these six rolls and start over?')) break;
      w.rolls = Array(6).fill(null); w.assign = {}; commit(); rerender(); break;
    case 'auto': autoAssign(); commit(); rerender(); break;
    case 'racebonus': w.bonus = defaultBonus(); commit(); rerender(); break;
    case 'feat': w.feat = v; w.featAsi = feat()?.asi.length === 1 ? feat().asi[0] : ''; commit(); rerender(); break;
    case 'skill': {
      const list = {class: 'classSkills', race: 'raceSkills', bg: 'bgSkills', exp: 'expertise'}[el.dataset.g];
      w[list] = w[list].includes(v) ? w[list].filter(s => s !== v) : [...w[list], v];
      prune(); commit(); rerender(); break;
    }
    case 'prof': toggle(el.dataset.g, v); commit(); rerender(); break;
    case 'spell': {
      const sr = spellRules(), lv = +el.dataset.g;
      if (toggle(lv ? 'spells1' : 'cantrips', v, lv ? sr.spells : sr.cantrips)) { commit(); rerender(); }
      break;
    }
    case 'spellinfo': Rules.openSpells({show: v}); break;
    case 'weapon': toggle('weapons', v); commit(); rerender(); break;
    case 'gold': {
      const [n, mult] = C().gold, dice = Array.from({length: n}, () => rand(4));
      busy = true; updateNav();
      try { await animate('gold', 4, dice, 14); } finally { busy = false; }
      w.goldDice = dice; w.gold = dice.reduce((a, b) => a + b, 0) * mult;
      state.log.unshift({label: `Starting gold${mult > 1 ? ` (×${mult})` : ''}`, expr: `${n}d4`, total: w.gold, nat: null, adv: 0, t: Date.now(),
        parts: [{sign: 1, n, sides: 4, rolls: dice.map(x => ({v: x}))}]});
      saveSettings(); renderLog(); commit(); rerender(); break;
    }
    case 'nogold': w.gold = w.goldDice = null; commit(); rerender(); break;
    case 'align': w.alignment = v; commit(); rerender(); break;
  }
}

function build() {
  document.body.insertAdjacentHTML('beforeend', `<div id="wizShade"></div>
    <div id="wiz">
      <div class="wiz-head"><div><div class="wiz-title">Create a character</div><div class="wiz-steplbl hint"></div></div>
        <button class="small" data-w="close" title="Close the guide">✕</button></div>
      <div class="wiz-progress"></div>
      <div class="wiz-body"></div>
      <div class="wiz-foot"><button data-w="back">← Back</button><button class="primary" data-w="next">Next →</button></div>
    </div>`);
  panel = document.getElementById('wiz');
  panel.addEventListener('click', e => {
    if (Rules.sourceEvent(e)) { prune(); commit(); return rerender(); }
    const b = e.target.closest('[data-w]');
    if (b && !b.disabled) { e.preventDefault(); act(b.dataset.w, b); }
  });
  panel.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.wf) { w[t.dataset.wf] = t.value; commit(); updateNav(); }
    else if (t.dataset.wd) { w.details[t.dataset.wd] = t.value; commit(); }
    else if (t.dataset.wq !== undefined) { w.q[t.dataset.wq] = t.value; rerender(); }
  });
  panel.addEventListener('change', e => {
    const t = e.target;
    if (Rules.sourceEvent(e)) { prune(); commit(); return rerender(); }
    if (t.dataset.wassign) {
      const a = t.dataset.wassign, i = t.value === '' ? null : +t.value;
      const other = ABIL.find(x => x !== a && w.assign[x] === i && i !== null);
      if (other) w.assign[other] = w.assign[a] ?? null; // swap
      w.assign[a] = i;
    } else if (t.dataset.wbonus) w.bonus[t.dataset.wbonus] = +t.value;
    else if (t.dataset.wfeatasi !== undefined) w.featAsi = t.value;
    else if (t.dataset.warmor !== undefined) w.armor = t.value;
    else if (t.dataset.wshield !== undefined) w.shield = t.checked;
    else if (t.dataset.wnamestyle !== undefined) { w.nameStyle = t.value; w.nameSugg = []; return rerender(); }
    else return;
    commit(); rerender();
  });
  panel.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input[data-wf]')) act('next', e.target);
  });
}

function open(c) {
  if (!panel) build();
  w = fresh(c.id); busy = false;
  document.body.classList.add('wiz-open');
  renderStep('fwd');
}
function close() {
  document.body.classList.remove('wiz-open');
  w = null;
}
function finish() {
  const c = target();
  close();
  toast(`${c.name} is ready for adventure!`);
}

return {open};
})();
