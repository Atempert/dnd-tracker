/* Class, multiclass and spellcasting rules (2014 Player's Handbook).
   Uses RULES from rules-data.js and globals from index.html (mod, num, clamp). */
const ClassRules = (() => {
const HD = {Artificer: 8, Barbarian: 12, Bard: 8, Cleric: 8, Druid: 8, Fighter: 10, Monk: 8, Paladin: 10, Ranger: 10, Rogue: 8, Sorcerer: 6, Warlock: 8, Wizard: 6};

// How each class casts. mode: known = learns a fixed number of spells; prepared = prepares from the whole
// class list each day; book = wizard (learns into a spellbook, prepares from it).
const CASTING = {
  Bard: {type: 'full', ability: 'cha', mode: 'known'},
  Cleric: {type: 'full', ability: 'wis', mode: 'prepared', prep: lv => lv},
  Druid: {type: 'full', ability: 'wis', mode: 'prepared', prep: lv => lv},
  Sorcerer: {type: 'full', ability: 'cha', mode: 'known'},
  Wizard: {type: 'full', ability: 'int', mode: 'book', prep: lv => lv},
  Paladin: {type: 'half', ability: 'cha', mode: 'prepared', prep: lv => Math.floor(lv / 2), from: 2},
  Ranger: {type: 'half', ability: 'wis', mode: 'known', from: 2},
  Artificer: {type: 'artificer', ability: 'int', mode: 'prepared', prep: lv => Math.floor(lv / 2)},
  Warlock: {type: 'pact', ability: 'cha', mode: 'known'},
};
// Subclasses that add spellcasting to a non-casting class (one-third casters, wizard spell list)
const THIRD = {'Eldritch Knight': {cls: 'Fighter', cantrips: [2, 3]}, 'Arcane Trickster': {cls: 'Rogue', cantrips: [3, 4]}};
const THIRD_KNOWN = [0, 0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];
const THIRD_SLOTS = [[], [], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1]];
// Multiclass spellcaster table: spell slots by combined caster level
const MC_SLOTS = [[], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];

// Multiclassing prerequisites and the proficiencies you gain (PHB ch. 6)
const MC_REQ = {Artificer: {int: 13}, Barbarian: {str: 13}, Bard: {cha: 13}, Cleric: {wis: 13}, Druid: {wis: 13},
  Fighter: {any: ['str', 'dex']}, Monk: {dex: 13, wis: 13}, Paladin: {str: 13, cha: 13}, Ranger: {dex: 13, wis: 13},
  Rogue: {dex: 13}, Sorcerer: {cha: 13}, Warlock: {cha: 13}, Wizard: {int: 13}};
const MC_PROF = {
  Artificer: "Light armor, medium armor, shields, thieves' tools, tinker's tools",
  Barbarian: 'Shields, simple weapons, martial weapons',
  Bard: 'Light armor, one skill of your choice, one musical instrument of your choice',
  Cleric: 'Light armor, medium armor, shields', Druid: 'Light armor, medium armor, shields (nonmetal)',
  Fighter: 'Light armor, medium armor, shields, simple weapons, martial weapons', Monk: 'Simple weapons, shortswords',
  Paladin: 'Light armor, medium armor, shields, simple weapons, martial weapons',
  Ranger: "Light armor, medium armor, shields, simple weapons, martial weapons, one skill from the ranger's skill list",
  Rogue: "Light armor, one skill from the rogue's skill list, thieves' tools", Sorcerer: 'None', Warlock: 'Light armor, simple weapons', Wizard: 'None',
};
const MC_SKILL = {Bard: 'any', Ranger: 'class', Rogue: 'class'};
const ASI_LEVELS = {Fighter: [4, 6, 8, 12, 14, 16, 19], Rogue: [4, 8, 10, 12, 16, 19]};
const asiLevels = cls => ASI_LEVELS[cls] || [4, 8, 12, 16, 19];

const classes = c => (c.classes || []).filter(k => k.name && num(k.level) > 0);
const totalLevel = c => classes(c).reduce((s, k) => s + num(k.level), 0) || num(c.level) || 1;
const ordinalNum = s => parseInt(s, 10) || 0;

// Value of a class-table column at a class level (numbers only; '-' = 0)
function col(cls, lv, name) {
  const t = RULES.classes[cls]?.table; if (!t || lv < 1) return 0;
  const i = t.headers.indexOf(name); if (i < 0) return 0;
  return parseInt(t.rows[Math.min(lv, 20) - 1]?.[i], 10) || 0;
}
function features(cls, lv) {
  const t = RULES.classes[cls]?.table; if (!t) return [];
  const i = t.headers.indexOf('Features');
  return (t.rows[lv - 1]?.[i] || '').split(/,\s*(?![^(]*\))/).map(s => s.trim()).filter(Boolean);
}
const subclassFeatures = (cls, sub, lv) =>
  (RULES.classes[cls]?.subclasses.find(s => s.name === sub)?.features || []).filter(f => f.level === lv).map(f => f.name);

/* ---------- spellcasting per class entry ---------- */
// Returns one entry per spellcasting class the character has
function casters(c) {
  return classes(c).map(k => {
    const lv = num(k.level), base = CASTING[k.name];
    if (base) return {cls: k.name, level: lv, ...base, list: base.list || k.name, subclass: k.subclass, active: lv >= (base.from || 1)};
    const third = THIRD[k.subclass];
    if (third && third.cls === k.name) return {cls: k.name, level: lv, type: 'third', ability: 'int', mode: 'known', list: 'Wizard', sub: k.subclass, subclass: k.subclass, active: lv >= 3};
    return null;
  }).filter(Boolean);
}
// Highest spell level this class can learn at its level (as if single-classed)
function maxSpellLevel(e) {
  if (!e.active) return 0;
  if (e.type === 'pact') { const t = RULES.classes[e.cls].table; return ordinalNum(t.rows[e.level - 1][t.headers.indexOf('Slot Level')]); }
  if (e.type === 'third') return THIRD_SLOTS[e.level].length;
  let max = 0;
  for (let s = 1; s <= 9; s++) if (col(e.cls, e.level, ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'][s - 1])) max = s;
  return max;
}
function cantripsKnown(e) {
  if (e.type === 'third' && e.sub) return e.level < 3 ? 0 : THIRD[e.sub].cantrips[e.level >= 10 ? 1 : 0];
  return col(e.cls, e.level, 'Cantrips Known');
}
// Spells known (known casters), minimum spellbook size (wizard), or null (prepared casters)
function spellsKnown(e) {
  if (e.type === 'third' && e.sub) return THIRD_KNOWN[e.level];
  if (e.mode === 'known') return col(e.cls, e.level, 'Spells Known') + (e.cls === 'Bard' && /^Lore$/i.test(e.subclass || '') && e.level >= 6 ? 2 : 0); // Additional Magical Secrets
  if (e.mode === 'book') return 6 + 2 * (e.level - 1);
  return null;
}
// How many spells a prepared caster (or wizard) can have prepared
function prepLimit(c, e) {
  if (!e.prep || !e.active) return null;
  return Math.max(1, mod(c, e.ability) + e.prep(e.level));
}
// Spell slots for levels 1-9 (pact magic separate)
function slots(c) {
  const cs = casters(c).filter(e => e.type !== 'pact' && e.active);
  if (!cs.length) return [];
  if (cs.length === 1) {
    const e = cs[0];
    if (e.type === 'third') return THIRD_SLOTS[e.level];
    return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'].map(h => col(e.cls, e.level, h));
  }
  const lv = cs.reduce((s, e) => s + (e.type === 'full' ? e.level : e.type === 'half' ? Math.floor(e.level / 2)
    : e.type === 'artificer' ? Math.ceil(e.level / 2) : Math.floor(e.level / 3)), 0);
  return MC_SLOTS[Math.min(lv, 20)];
}
function pact(c) {
  const e = casters(c).find(x => x.type === 'pact'); if (!e) return null;
  return {count: col(e.cls, e.level, 'Spell Slots'), level: maxSpellLevel(e)};
}
const subclassRec = (cls, sub) => RULES.classes[cls]?.subclasses.find(s => s.name === sub);
// A class's spell list, plus a Warlock patron's expanded spells (spell level <= what the warlock can cast)
function spellList(e) {
  const extra = new Set((subclassRec(e.cls, e.subclass)?.spells || []).filter(t => t.kind === 'expanded')
    .flatMap(t => t.rows.filter(r => r.level <= maxSpellLevel(e)).flatMap(r => r.spells)));
  return RULES.spells.filter(s => s.classes.includes(e.list) || s.classes.includes(e.cls) || extra.has(s.name));
}
// Subclasses with a choice of spell table (Circle of the Land terrains)
function subclassOptions(cls, sub) {
  const t = (subclassRec(cls, sub)?.spells || []).filter(x => x.kind === 'always');
  return t.length > 1 ? t.map(x => x.title) : [];
}
// Domain / Oath / Circle / Psionic / Ranger-magic ... spells: always prepared (or always known) and
// they don't count against the class's limits. Returns [{name, level, cls, from}]
function alwaysSpells(c) {
  const out = [];
  classes(c).forEach(k => {
    const tables = (subclassRec(k.name, k.subclass)?.spells || []).filter(t => t.kind === 'always');
    const t = tables.length > 1 ? tables.find(x => x.title === k.option) : tables[0];
    if (!t) return;
    t.rows.filter(r => r.level <= num(k.level)).forEach(r => r.spells.forEach(n => {
      const sp = RULES.spells.find(s => s.name === n);
      if (sp && !out.some(o => o.name === n)) out.push({name: n, level: sp.level, cls: k.name, from: k.subclass + (tables.length > 1 ? ` · ${t.title}` : '')});
    }));
  });
  return out;
}

/* ---------- multiclassing ---------- */
function meetsReq(c, cls) {
  const r = MC_REQ[cls] || {};
  if (r.any) return r.any.some(a => num(c.abilities[a]) >= 13);
  return Object.entries(r).every(([a, v]) => num(c.abilities[a]) >= v);
}
const reqText = cls => { const r = MC_REQ[cls] || {}; return r.any ? 'STR 13 or DEX 13' : Object.entries(r).map(([a, v]) => `${a.toUpperCase()} ${v}`).join(' and '); };
// Can this character take a level in cls? Checks both the new class and every class they already have.
function canMulticlass(c, cls) {
  const missing = [...new Set([cls, ...classes(c).map(k => k.name)])].filter(k => !meetsReq(c, k)).map(k => `${k} needs ${reqText(k)}`);
  return {ok: !missing.length, missing};
}

return {HD, CASTING, THIRD, MC_PROF, MC_SKILL, asiLevels, classes, totalLevel, col, features, subclassFeatures,
  casters, maxSpellLevel, cantripsKnown, spellsKnown, prepLimit, slots, pact, spellList, canMulticlass, reqText,
  alwaysSpells, subclassOptions, MC_SLOTS, THIRD_SLOTS, THIRD_KNOWN};
})();
