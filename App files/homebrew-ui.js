/* Homebrew: player-made classes, spells, magic items, races, backgrounds and feats, shared by every character.
   Saved to DND/Homebrew/homebrew.js through server.py. Homebrew entries are added to RULES with
   `homebrew: true` (source "Homebrew") so the rest of the app can use them, and every search keeps
   them on a separate Homebrew tab. Homebrew classes get a generated class table so ClassRules works unchanged.
   Uses RULES, ClassRules, Rules and globals from index.html. */
const Homebrew = (() => {
const SRC = 'Homebrew';
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const lvName = lv => lv + (lv === 1 ? 'st' : lv === 2 ? 'nd' : lv === 3 ? 'rd' : 'th');
const SCHOOLS = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation'];
const ITEM_TYPES = ['Wondrous Item', 'Weapon', 'Armor', 'Ring', 'Rod', 'Staff', 'Wand', 'Potion', 'Scroll', 'Other'];
const RARITIES = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact'];
const CASTERS = {none: 'Not a spellcaster', full: 'Full caster (like Wizard)', half: 'Half caster (like Paladin)', third: 'One-third caster (like Eldritch Knight)', pact: 'Pact magic (like Warlock)'};
const ALL_SKILLS = () => SKILLS.map(s => s[0]);
const TYPES = ['items', 'classes', 'spells', 'races', 'backgrounds', 'feats'];
const TAB_NAMES = {items: 'Magic items', classes: 'Classes', spells: 'Spells', races: 'Races', backgrounds: 'Backgrounds', feats: 'Feats'};
const SINGULAR = {items: 'item', classes: 'class', spells: 'spell', races: 'race', backgrounds: 'background', feats: 'feat'};

let data = typeof HOMEBREW !== 'undefined' && HOMEBREW ? HOMEBREW : {};
TYPES.forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });

/* ---------- generated class table (so cantrips, spells known and slots work like official classes) ---------- */
const officialCol = (cls, lv, h) => ClassRules.col(cls, lv, h);
function slotsAt(caster, lv) {
  if (caster === 'full') return ClassRules.MC_SLOTS[lv];
  if (caster === 'half') return lv < 2 ? [] : ClassRules.MC_SLOTS[Math.ceil(lv / 2)];
  if (caster === 'third') return ClassRules.THIRD_SLOTS[lv];
  return [];
}
function knownAt(caster, lv) {
  if (caster === 'full') return officialCol('Sorcerer', lv, 'Spells Known');
  if (caster === 'half') return officialCol('Ranger', lv, 'Spells Known');
  if (caster === 'third') return ClassRules.THIRD_KNOWN[lv];
  return officialCol('Warlock', lv, 'Spells Known');
}
function classTable(k) {
  const caster = k.caster || 'none', headers = ['Level', 'Proficiency Bonus', 'Features'];
  if (caster !== 'none') {
    headers.push('Cantrips Known');
    if (k.mode === 'known') headers.push('Spells Known');
    headers.push(...(caster === 'pact' ? ['Spell Slots', 'Slot Level'] : ORD));
  }
  const rows = [];
  for (let lv = 1; lv <= 20; lv++) {
    const feats = (k.features || []).filter(f => +f.level === lv).map(f => f.name);
    if (lv === +k.subclassLevel && k.subclasses?.length) feats.push(`${k.name} subclass`);
    const row = [lvName(lv), '+' + (Math.ceil(lv / 4) + 1), feats.join(', ')];
    if (caster !== 'none') {
      const c0 = num(k.cantrips), from = caster === 'half' ? 2 : caster === 'third' ? 3 : 1, on = lv >= from;
      row.push(c0 && on ? String(c0 + (lv >= 4) + (lv >= 10)) : '-');
      if (k.mode === 'known') row.push(on ? String(knownAt(caster, lv)) : '-');
      if (caster === 'pact') row.push(String(officialCol('Warlock', lv, 'Spell Slots')), RULES.classes.Warlock.table.rows[lv - 1][RULES.classes.Warlock.table.headers.indexOf('Slot Level')]);
      else { const s = slotsAt(caster, lv); ORD.forEach((_, i) => row.push(s[i] ? String(s[i]) : '-')); }
    }
    rows.push(row);
  }
  return {headers, rows};
}

/* ---------- registering homebrew into the rules ---------- */
function register() {
  RULES.spells = RULES.spells.filter(s => !s.homebrew);
  RULES.magicItems = RULES.magicItems.filter(x => !x.homebrew);
  Object.keys(RULES.classes).forEach(n => { if (RULES.classes[n].homebrew) { delete RULES.classes[n]; delete ClassRules.CASTING[n]; delete ClassRules.HD[n]; delete CLASSES[n]; } });
  data.classes.forEach(k => {
    if (!k.name || RULES.classes[k.name]) return; // never shadow an official class
    const hd = num(k.hd) || 8;
    RULES.classes[k.name] = {name: k.name, homebrew: true, hitDie: hd, armor: k.armor || 'None', weapons: k.weapons || 'None', tools: k.tools || 'None',
      savesText: (k.saves || []).map(a => ABIL_NAME[a]).join(', ') || 'None', skillsText: `Choose ${num(k.skillCount)} from ${(k.skills || []).map(s => SKILL_NAME[s]).join(', ') || 'any skill'}`,
      equipment: [], table: classTable(k), subclassLevel: num(k.subclassLevel) || 3, desc: k.desc || '',
      subclasses: (k.subclasses || []).map(s => ({name: s.name, slug: '', source: SRC, features: s.features || [], spells: []}))};
    ClassRules.HD[k.name] = hd; CLASSES[k.name] = hd;
    if (k.caster && k.caster !== 'none') ClassRules.CASTING[k.name] = {
      type: k.caster, ability: k.ability || 'int', mode: k.mode || 'prepared', list: k.spellList || undefined,
      prep: k.mode === 'prepared' ? (k.caster === 'half' ? lv => Math.floor(lv / 2) : k.caster === 'third' ? lv => Math.floor(lv / 3) : lv => lv) : undefined,
      from: k.caster === 'half' ? 2 : k.caster === 'third' ? 3 : 1};
  });
  data.spells.forEach(s => { if (s.name && !RULES.spells.some(x => x.name.toLowerCase() === s.name.toLowerCase()))
    RULES.spells.push({...s, level: num(s.level), classes: s.classes || [], slug: '', source: SRC, homebrew: true}); });
  data.items.forEach(x => { if (x.name) RULES.magicItems.push({...x, source: SRC, homebrew: true, spells: x.spells || []}); });
  RULES.races = RULES.races.filter(x => !x.homebrew);
  RULES.backgrounds = RULES.backgrounds.filter(x => !x.homebrew);
  RULES.feats = RULES.feats.filter(x => !x.homebrew);
  data.races.forEach(r => { if (r.name) RULES.races.push({...r, base: r.name, source: SRC, homebrew: true, slug: '', speed: num(r.speed) || 30,
    asi: Object.fromEntries(Object.entries(r.asi || {}).filter(([, v]) => num(v)).map(([k, v]) => [k, num(v)])),
    skills: r.skills || [], pickSkills: num(r.pickSkills), traits: r.traits || [], langs: r.langs || 'Common'}); });
  data.backgrounds.forEach(b => { if (b.name) RULES.backgrounds.push({...b, source: SRC, homebrew: true, slug: '', skills: b.skills || [], pickSkills: num(b.pickSkills), pickFrom: b.pickFrom || [],
    skillText: [(b.skills || []).map(s => SKILL_NAME[s]).join(', '), num(b.pickSkills) ? `${num(b.pickSkills)} of your choice` : ''].filter(Boolean).join(', plus ') || 'None'}); });
  data.feats.forEach(f => { if (f.name) RULES.feats.push({...f, source: SRC, homebrew: true, slug: '', asi: f.asi || [], prereq: f.prereq || ''}); });
}

async function persist() {
  register();
  try { await api('/api/homebrew', data); }
  catch { toast('Could not save homebrew — is the tracker window still open?'); }
}

// A custom item tracked by name becomes a homebrew item automatically
function ensureItem(it) {
  if (RULES.magicItems.some(x => x.name.toLowerCase() === it.name.toLowerCase())) return;
  data.items.push({name: it.name, type: 'Wondrous Item', rarity: 'Uncommon', attune: false, charges: it.max || 0, recharge: it.recharge || '', spells: it.spells || [], desc: ''});
  persist(); toast(`${it.name} saved to your homebrew items`);
}
// Keep a homebrew item's template in step with edits made on a character (charges, spells)
function syncItem(it) {
  const h = data.items.find(x => x.name.toLowerCase() === it.name.toLowerCase()); if (!h) return;
  h.charges = it.max; h.recharge = it.recharge; h.spells = it.spells.map(s => ({...s}));
  persist();
}

// Creation-guide record for a homebrew class (same shape as the built-in class data)
function wizardClass(name) {
  const k = data.classes.find(x => x.name === name); if (!k) return null;
  const prio = [k.primary || 'str', ...ABIL.filter(a => a !== (k.primary || 'str'))];
  return {hd: num(k.hd) || 8, saves: k.saves || [], n: num(k.skillCount) || 2, skills: k.skills?.length ? k.skills : ALL_SKILLS(),
    spell: k.caster && k.caster !== 'none' ? k.ability : undefined, slots: k.caster === 'full' || k.caster === 'pact' ? (k.caster === 'pact' ? 0 : 2) : 0,
    prio, gold: [4, 10], armor: [k.armor, k.weapons].filter(Boolean).join('; ') || 'None', tools: k.tools,
    features: (k.features || []).filter(f => +f.level === 1).map(f => f.name), blurb: k.desc || 'Homebrew class', homebrew: true};
}

/* ---------- manager UI ---------- */
let el = null, ui = null; // ui: {tab, sel (index or -1 for new), draft, onSave}
const blankRec = {
  items: () => ({name: '', type: 'Wondrous Item', rarity: 'Uncommon', attune: false, charges: 0, recharge: '', spells: [], desc: ''}),
  spells: () => ({name: '', level: 1, school: 'Evocation', time: '1 action', range: '60 feet', components: 'V, S', material: '', duration: 'Instantaneous', conc: false, ritual: false, classes: [], desc: '', higher: ''}),
  races: () => ({name: '', size: 'Medium', speed: 30, asi: {}, asiFlex: '', skills: [], pickSkills: 0, langs: 'Common', traits: [], desc: ''}),
  backgrounds: () => ({name: '', skills: [], pickSkills: 0, pickFrom: [], tools: '', langs: '', equipment: '', feature: '', desc: ''}),
  feats: () => ({name: '', prereq: '', asi: [], desc: ''}),
  classes: () => ({name: '', hd: 8, primary: 'str', saves: [], skillCount: 2, skills: [], armor: '', weapons: '', tools: '', caster: 'none', ability: 'int', mode: 'prepared', cantrips: 0, spellList: '', subclassLevel: 3, subclasses: [], features: [], desc: ''}),
};

function open(tab = 'items', opts = {}) {
  if (!el) build();
  ui = {tab, sel: opts.create ? -1 : null, draft: opts.create ? {...blankRec[tab](), ...(opts.preset || {})} : null, onSave: opts.onSave || null};
  el.classList.add('open'); render();
}
function close() { el?.classList.remove('open'); ui = null; }

const field = (key, label, input) => `<label class="f"><span>${label}</span>${input}</label>`;
const text = (key, ph = '') => `<input data-hf="${key}" value="${esc(ui.draft[key] ?? '')}" placeholder="${esc(ph)}">`;
const numIn = (key, min = 0, max = 99) => `<input type="number" min="${min}" max="${max}" data-hf="${key}" data-num value="${num(ui.draft[key])}">`;
const select = (key, opts) => `<select data-hf="${key}">${Object.entries(opts).map(([v, l]) => `<option value="${esc(v)}" ${String(ui.draft[key]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const check = (key, label) => `<label class="hb-check"><input type="checkbox" data-hf="${key}" ${ui.draft[key] ? 'checked' : ''}> ${label}</label>`;
const multi = (key, opts) => `<div class="hb-multi">${Object.entries(opts).map(([v, l]) => `<label class="hb-check"><input type="checkbox" data-hm="${key}" value="${esc(v)}" ${(ui.draft[key] || []).includes(v) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>`;
const objOf = list => Object.fromEntries(list.map(x => [x, x]));

function form() {
  const d = ui.draft, t = ui.tab;
  if (t === 'items') return `
    ${field('name', 'Item name', text('name', 'e.g. Wand of Sparkles'))}
    <div class="hb-grid">${field('type', 'Type', select('type', objOf(ITEM_TYPES)))}${field('rarity', 'Rarity', select('rarity', objOf(RARITIES)))}
      ${field('charges', 'Charges (0 = none)', numIn('charges', 0, 99))}${field('recharge', 'Recharge at dawn', text('recharge', 'e.g. 1d6 + 1'))}</div>
    ${check('attune', 'Requires attunement')}
    <h4>Spells it can cast</h4>
    ${(d.spells || []).map((s, i) => `<div class="hb-row"><span>${esc(s.name)}</span><label class="hint">charges <input type="number" min="0" max="50" data-hspellcost="${i}" value="${num(s.cost)}"></label>
      <button class="small bad" data-hb="rmspell" data-i="${i}">✕</button></div>`).join('') || '<div class="hint">None yet.</div>'}
    <div class="hb-row"><input list="hb-allspells" data-hnewspell placeholder="Add a spell (official or homebrew)…"><button class="small" data-hb="addspell">+ Add</button></div>
    ${field('desc', 'Description', `<textarea data-hf="desc" rows="5">${esc(d.desc)}</textarea>`)}`;
  if (t === 'races') return `
    ${field('name', 'Race name', text('name', 'e.g. Moonkin'))}
    <div class="hb-grid">${field('size', 'Size', select('size', objOf(['Tiny', 'Small', 'Medium', 'Large'])))}${field('speed', 'Walking speed (ft)', numIn('speed', 0, 120))}</div>
    <h4>Ability score increases</h4>
    <div class="hb-asi">${ABIL.map(a => `<label class="f"><span>${a.toUpperCase()}</span><input type="number" min="-2" max="3" data-hasi="${a}" value="${num(d.asi?.[a])}"></label>`).join('')}</div>
    ${field('asiFlex', 'Or a flexible increase (optional)', text('asiFlex', 'e.g. +2 and +1 to abilities of your choice'))}
    <h4>Skill proficiencies it always gives</h4>${multi('skills', SKILL_NAME)}
    <div class="hb-grid">${field('pickSkills', 'Extra skills of the player’s choice', numIn('pickSkills', 0, 4))}${field('langs', 'Languages', text('langs', 'e.g. Common and Sylvan'))}</div>
    <h4>Traits</h4><div class="hint">One per line, e.g. <code>Darkvision 60 ft</code> or <code>Moonlit Step: teleport 10 ft once per short rest</code></div>
    <textarea data-hlines="traits" rows="5">${esc((d.traits || []).join('\n'))}</textarea>
    ${field('desc', 'Description', `<textarea data-hf="desc" rows="3">${esc(d.desc)}</textarea>`)}`;
  if (t === 'backgrounds') return `
    ${field('name', 'Background name', text('name', 'e.g. Dockside Courier'))}
    <h4>Skill proficiencies it always gives</h4>${multi('skills', SKILL_NAME)}
    <div class="hb-grid">${field('pickSkills', 'Extra skills of the player’s choice', numIn('pickSkills', 0, 4))}</div>
    ${num(d.pickSkills) ? `<h4>Choose the extra skills from (none ticked = any skill)</h4>${multi('pickFrom', SKILL_NAME)}` : ''}
    <div class="hb-grid">${field('tools', 'Tool proficiencies', text('tools', 'e.g. Navigator’s tools'))}${field('langs', 'Languages', text('langs', 'e.g. One of your choice'))}</div>
    ${field('equipment', 'Equipment', text('equipment', 'e.g. A satchel, a city map, common clothes, 10 gp'))}
    ${field('feature', 'Feature name', text('feature', 'e.g. Every Shortcut'))}
    ${field('desc', 'Description / feature text', `<textarea data-hf="desc" rows="4">${esc(d.desc)}</textarea>`)}`;
  if (t === 'feats') return `
    ${field('name', 'Feat name', text('name', 'e.g. Quick Draw'))}
    ${field('prereq', 'Prerequisite (optional)', text('prereq', 'e.g. Dexterity 13 or higher'))}
    <h4>Gives +1 to one of these abilities (optional, a “half-feat”)</h4>${multi('asi', ABIL_NAME)}
    ${field('desc', 'What it does', `<textarea data-hf="desc" rows="6">${esc(d.desc)}</textarea>`)}`;
  if (t === 'spells') return `
    ${field('name', 'Spell name', text('name', 'e.g. Glitterbolt'))}
    <div class="hb-grid">${field('level', 'Level', select('level', Object.fromEntries([...Array(10).keys()].map(l => [String(l), l ? lvName(l) + ' level' : 'Cantrip']))))}
      ${field('school', 'School', select('school', objOf(SCHOOLS)))}
      ${field('time', 'Casting time', text('time'))}${field('range', 'Range', text('range'))}
      ${field('components', 'Components', text('components', 'V, S, M'))}${field('material', 'Material (optional)', text('material'))}
      ${field('duration', 'Duration', text('duration'))}</div>
    ${check('conc', 'Concentration')} ${check('ritual', 'Ritual')}
    <h4>Which classes can learn it</h4>
    ${multi('classes', objOf(Object.keys(RULES.classes)))}
    ${field('desc', 'Description', `<textarea data-hf="desc" rows="5">${esc(d.desc)}</textarea>`)}
    ${field('higher', 'At higher levels (optional)', `<textarea data-hf="higher" rows="2">${esc(d.higher)}</textarea>`)}`;
  return `
    ${field('name', 'Class name', text('name', 'e.g. Spellblade'))}
    <div class="hb-grid">${field('hd', 'Hit die', select('hd', {6: 'd6', 8: 'd8', 10: 'd10', 12: 'd12'}))}
      ${field('primary', 'Main ability', select('primary', ABIL_NAME))}
      ${field('subclassLevel', 'Subclass at level', numIn('subclassLevel', 1, 20))}
      ${field('skillCount', 'Skills to choose', numIn('skillCount', 0, 6))}</div>
    <h4>Saving throw proficiencies</h4>${multi('saves', ABIL_NAME)}
    <h4>Skills to choose from (none ticked = any skill)</h4>${multi('skills', SKILL_NAME)}
    <div class="hb-grid">${field('armor', 'Armor', text('armor', 'e.g. Light armor, shields'))}${field('weapons', 'Weapons', text('weapons', 'e.g. Simple weapons'))}
      ${field('tools', 'Tools', text('tools'))}</div>
    <h4>Spellcasting</h4>
    <div class="hb-grid">${field('caster', 'Type', select('caster', CASTERS))}
      ${d.caster !== 'none' ? `${field('ability', 'Ability', select('ability', {int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma'}))}
        ${field('mode', 'Spells', select('mode', {prepared: 'Prepared from the whole list (like Cleric)', known: 'Known (like Sorcerer)'}))}
        ${field('cantrips', 'Cantrips at first casting level', numIn('cantrips', 0, 6))}
        ${field('spellList', 'Spell list', select('spellList', {'': `Its own list (spells tagged ${d.name || 'this class'})`, ...objOf(Object.keys(RULES.classes).filter(n => !RULES.classes[n].homebrew))}))}` : ''}</div>
    <h4>Class features</h4>
    <div class="hint">One per line: <code>level: Feature name</code>, e.g. <code>2: Arcane Strike</code></div>
    <textarea data-hfeat rows="6">${esc((d.features || []).map(f => `${f.level}: ${f.name}`).join('\n'))}</textarea>
    <h4>Subclasses</h4>
    <div class="hint">One per line. Add features after a colon, e.g. <code>Path of Ash: 3 Cinder Skin, 6 Ember Step</code></div>
    <textarea data-hsubs rows="3">${esc((d.subclasses || []).map(s => s.name + (s.features?.length ? ': ' + s.features.map(f => `${f.level} ${f.name}`).join(', ') : '')).join('\n'))}</textarea>
    ${field('desc', 'Description', `<textarea data-hf="desc" rows="3">${esc(d.desc)}</textarea>`)}`;
}

function render() {
  const list = data[ui.tab];
  el.querySelector('.hb-tabs').innerHTML = Object.entries(TAB_NAMES).map(([k, l]) =>
    `<button class="${ui.tab === k ? 'on' : ''}" data-hb="tab" data-v="${k}">${l} (${data[k].length})</button>`).join('');
  const sub = x => ({items: () => `${esc(x.rarity)} ${esc(x.type)}`, spells: () => (num(x.level) ? lvName(num(x.level)) + ' level' : 'Cantrip') + ' ' + esc(x.school),
    classes: () => `d${x.hd} · ${CASTERS[x.caster || 'none']}`, races: () => `${esc(x.size)} · ${num(x.speed)} ft`,
    backgrounds: () => esc(x.feature || 'Background'), feats: () => esc(x.prereq || 'No prerequisite')})[ui.tab]();
  el.querySelector('.hb-list').innerHTML = `<button class="primary hb-new" data-hb="new">+ New ${SINGULAR[ui.tab]}</button>` +
    (list.length ? list.map((x, i) => `<button class="hb-item ${ui.sel === i ? 'on' : ''}" data-hb="sel" data-i="${i}"><b>${esc(x.name || 'Unnamed')}</b>
      <span class="hint">${sub(x)}</span></button>`).join('')
      : '<p class="hint">Nothing here yet.</p>');
  el.querySelector('.hb-form').innerHTML = ui.draft ? `${form()}
    <div class="hb-actions">${ui.sel >= 0 ? '<button class="bad" data-hb="delete">Delete</button>' : ''}<span class="spacer"></span>
      <button data-hb="cancel">Cancel</button><button class="primary" data-hb="save">Save</button></div>`
    : `<p class="hint">Pick something on the left to edit it, or click <b>+ New</b>.<br><br>Homebrew is saved in <b>DND\\Homebrew\\homebrew.js</b> and every character in this tracker can use it. It always appears on its own <b>Homebrew</b> tab, separate from official content. Copy that file to share your homebrew with friends.</p>`;
  el.querySelector('#hb-allspells').innerHTML = RULES.spells.map(s => `<option value="${esc(s.name)}">`).join('');
}

function readFeatures(txt) {
  return txt.split('\n').map(l => l.match(/^\s*(\d+)\s*[:.)-]?\s*(.+?)\s*$/)).filter(Boolean).map(m => ({level: +m[1], name: m[2]}));
}
function readSubs(txt) {
  return txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [name, rest] = l.split(/:(.*)/);
    return {name: name.trim(), features: (rest || '').split(',').map(x => x.trim().match(/^(\d+)\s+(.+)$/)).filter(Boolean).map(m => ({level: +m[1], name: m[2]}))};
  });
}

function saveDraft() {
  const d = ui.draft, t = ui.tab, name = (d.name || '').trim();
  if (!name) return toast('Give it a name first');
  const pool = {classes: Object.values(RULES.classes), spells: RULES.spells, items: RULES.magicItems, races: RULES.races, backgrounds: RULES.backgrounds, feats: RULES.feats}[t];
  if (pool.some(x => !x.homebrew && x.name.toLowerCase() === name.toLowerCase())) return toast(`There's already an official ${SINGULAR[t]} called ${name}. Pick a different name.`);
  if (data[t].some((x, i) => i !== ui.sel && x.name.toLowerCase() === name.toLowerCase())) return toast(`You already have a homebrew ${SINGULAR[t]} called ${name}.`);
  d.name = name;
  if (ui.sel >= 0) data[t][ui.sel] = d; else { data[t].push(d); ui.sel = data[t].length - 1; }
  ui.draft = JSON.parse(JSON.stringify(d));
  persist().then(() => { renderAll(); toast(`${name} saved to homebrew`); ui?.onSave?.(d); });
  render();
}

function build() {
  document.body.insertAdjacentHTML('beforeend', `<div id="hbModal"><div class="sb-box">
    <div class="sb-head"><h3>🧪 Homebrew</h3><button class="small" data-hb="close">✕</button></div>
    <div class="hb-tabs sm-tabs"></div>
    <div class="hb-main"><div class="hb-list"></div><div class="hb-form"></div></div></div>
    <datalist id="hb-allspells"></datalist></div>`);
  el = document.getElementById('hbModal');
  el.addEventListener('click', e => {
    if (e.target === el) return close();
    const b = e.target.closest('[data-hb]'); if (!b) return;
    const v = b.dataset.v, i = +b.dataset.i;
    switch (b.dataset.hb) {
      case 'close': return close();
      case 'tab': ui.tab = v; ui.sel = null; ui.draft = null; break;
      case 'new': ui.sel = -1; ui.draft = blankRec[ui.tab](); break;
      case 'sel': ui.sel = i; ui.draft = JSON.parse(JSON.stringify(data[ui.tab][i])); break;
      case 'cancel': ui.sel = null; ui.draft = null; break;
      case 'save': return saveDraft();
      case 'delete':
        if (!confirm(`Delete ${data[ui.tab][ui.sel].name} from your homebrew? Characters that already use it keep their copy on the sheet.`)) return;
        data[ui.tab].splice(ui.sel, 1); ui.sel = null; ui.draft = null; persist().then(renderAll); break;
      case 'addspell': {
        const inp = el.querySelector('[data-hnewspell]'), sp = RULES.spells.find(s => s.name.toLowerCase() === inp.value.trim().toLowerCase());
        if (!sp) return toast('Pick a spell from the list');
        ui.draft.spells = [...(ui.draft.spells || []), {name: sp.name, cost: ui.draft.charges ? 1 : 0}]; break;
      }
      case 'rmspell': ui.draft.spells.splice(i, 1); break;
      default: return;
    }
    render();
  });
  el.addEventListener('input', e => {
    const t = e.target; if (!ui?.draft) return;
    if (t.dataset.hf) ui.draft[t.dataset.hf] = t.type === 'checkbox' ? t.checked : t.dataset.num !== undefined || t.dataset.hf === 'hd' || t.dataset.hf === 'level' ? num(t.value) : t.value;
    else if (t.dataset.hm) ui.draft[t.dataset.hm] = [...el.querySelectorAll(`[data-hm="${t.dataset.hm}"]:checked`)].map(x => x.value);
    else if (t.dataset.hspellcost) ui.draft.spells[+t.dataset.hspellcost].cost = num(t.value);
    else if (t.dataset.hfeat !== undefined) ui.draft.features = readFeatures(t.value);
    else if (t.dataset.hsubs !== undefined) ui.draft.subclasses = readSubs(t.value);
    else if (t.dataset.hasi) ui.draft.asi = {...(ui.draft.asi || {}), [t.dataset.hasi]: num(t.value)};
    else if (t.dataset.hlines) ui.draft[t.dataset.hlines] = t.value.split('\n').map(x => x.trim()).filter(Boolean);
  });
  // Selects that change which fields show (spellcasting type) re-render the form
  el.addEventListener('change', e => { if (e.target.dataset.hf === 'caster' || e.target.dataset.hf === 'pickSkills') render(); });
}

register();
return {open, close, register, ensureItem, syncItem, wizardClass, get data() { return data; }, SRC};
})();
