/* Character extras: class option choices (fighting styles, invocations, metamagic, maneuvers, infusions,
   pact boons), spells from race traits and feats, extra hit points per level, and damage defenses
   (resistance / immunity / vulnerability). Uses RULES, ClassRules, CastUI and globals from index.html. */
const Extras = (() => {
const O = () => RULES.options || {};
const lvOf = (c, cls) => num(ClassRules.classes(c).find(k => k.name === cls)?.level);
const subOf = (c, cls) => ClassRules.classes(c).find(k => k.name === cls)?.subclass || '';
// Race record by name; plain names from the standard guide ("Dwarf") fall back to the PHB version
const raceRec = race => RULES.races.find(r => r.name === race) || RULES.races.find(r => r.base === race && r.source === "Player's Handbook");

/* ---------- class choices ---------- */
const TYPES = [
  {key: 'Fighting Style', text: n => `fighting style: ${n}`,
    count: c => (lvOf(c, 'Fighter') >= 1) + (subOf(c, 'Fighter') === 'Champion' && lvOf(c, 'Fighter') >= 10) + (lvOf(c, 'Paladin') >= 2) + (lvOf(c, 'Ranger') >= 2),
    list: c => {
      const seen = new Set(), out = [];
      ['Fighter', 'Paladin', 'Ranger'].filter(k => lvOf(c, k)).forEach(k => (O().styles?.[k] || []).forEach(s => { if (!seen.has(s.name)) { seen.add(s.name); out.push(s); } }));
      return out;
    }},
  {key: 'Pact Boon', cls: 'Warlock', text: n => n.toLowerCase(), count: c => lvOf(c, 'Warlock') >= 3 ? 1 : 0, list: () => O().pactBoons || []},
  {key: 'Eldritch Invocations', cls: 'Warlock', text: n => `eldritch invocation: ${n}`, count: c => ClassRules.col('Warlock', lvOf(c, 'Warlock'), 'Invocations Known'), list: () => O().invocations || []},
  {key: 'Metamagic', cls: 'Sorcerer', text: n => `metamagic: ${n}`, count: c => { const l = lvOf(c, 'Sorcerer'); return l >= 17 ? 4 : l >= 10 ? 3 : l >= 3 ? 2 : 0; }, list: () => O().metamagic || []},
  {key: 'Maneuvers', cls: 'Fighter', text: n => `maneuver: ${n}`, count: c => { const l = lvOf(c, 'Fighter'); return subOf(c, 'Fighter') !== 'Battle Master' ? 0 : l >= 15 ? 9 : l >= 10 ? 7 : l >= 7 ? 5 : l >= 3 ? 3 : 0; },
    list: () => O().maneuvers || []},
  {key: 'Infusions', cls: 'Artificer', text: n => `infusion: ${n}`, count: c => ClassRules.col('Artificer', lvOf(c, 'Artificer'), 'Infusions Known'), list: () => O().infusions || []},
];
const active = c => TYPES.map(t => ({...t, n: t.count(c)})).filter(t => t.n > 0);
const chosen = (c, key) => (c.choices || {})[key] || [];
const has = (c, key, name) => chosen(c, key).includes(name);
const optText = (t, name) => RULES.featureText?.[t.text(name).toLowerCase()] || '';
// Does the character meet an option's prerequisite? Returns '' or the reason it's locked.
function locked(c, t, o) {
  const p = String(o.prereq || ''), lv = (p.match(/(\d+)(?:st|nd|rd|th)[- ]level/) || [])[1];
  if (lv && lvOf(c, t.cls || 'Warlock') < +lv) return `Needs ${t.cls || ''} level ${lv}`.replace('  ', ' ');
  const pact = p.match(/Pact of the (\w+)/);
  if (pact && !has(c, 'Pact Boon', `Pact of the ${pact[1]}`)) return `Needs Pact of the ${pact[1]}`;
  const spell = p.match(/^(.+?) cantrip/i);
  if (spell && !c.spellbook.some(s => s.name.toLowerCase() === spell[1].toLowerCase())) return `Needs the ${spell[1]} cantrip`;
  return '';
}

function choicesHtml(c) {
  const ts = active(c);
  if (!ts.length) return '';
  return `<div class="ch-box">${ts.map(t => {
    const list = chosen(c, t.key);
    return `<div class="ch-row"><b>${esc(t.key)}</b> <span class="sm-pill ${list.length === t.n ? 'full' : list.length > t.n ? 'over' : ''}">${list.length}/${t.n}</span>
      <button class="small" data-action="choose" data-k="${esc(t.key)}">Choose</button>
      <div class="ch-chosen">${list.map(n => `<details class="feat-row"><summary>${esc(n)}</summary>${optText(t, n)
        ? `<div class="feat-text">${esc(optText(t, n)).replace(/\n\n/g, '<br><br>')}<div class="hint">SRD 5.1, CC-BY-4.0</div></div>`
        : `<div class="hint">Full text isn't in the free SRD. See your book or the wiki.</div>`}</details>`).join('') || '<span class="hint">None chosen yet.</span>'}</div></div>`;
  }).join('')}</div>`;
}

/* picker modal (on the sheet) */
let el = null, pk = null; // {c, key}
function openPicker(c, key) {
  if (!el) {
    document.body.insertAdjacentHTML('beforeend', '<div id="chModal"><div class="sb-box ch-pick"></div></div>');
    el = document.getElementById('chModal');
    el.addEventListener('click', e => {
      if (e.target === el) return closePicker();
      const b = e.target.closest('[data-ch]'); if (!b || b.disabled) return;
      if (b.dataset.ch === 'close') return closePicker();
      if (b.dataset.ch === 'pick') toggle(pk.c, pk.key, b.dataset.v);
      if (b.dataset.ch === 'sel') pk.sel = b.dataset.v;
      renderPicker();
    });
  }
  pk = {c, key, sel: ''};
  el.classList.add('open'); renderPicker();
}
function closePicker() { el?.classList.remove('open'); pk = null; save(cur()); renderSheet(); }
function toggle(c, key, name) {
  const t = active(c).find(x => x.key === key), list = chosen(c, key);
  c.choices ||= {};
  if (list.includes(name)) c.choices[key] = list.filter(x => x !== name);
  else if (list.length >= t.n) return toast(`You can have ${t.n} ${key}. Remove one first.`);
  else c.choices[key] = [...list, name];
  save(c);
}
function renderPicker() {
  const {c, key} = pk, t = active(c).find(x => x.key === key), list = chosen(c, key), opts = t.list(c);
  const sel = opts.find(o => o.name === pk.sel);
  el.querySelector('.ch-pick').innerHTML = `<div class="sb-head"><h3>${esc(key)} <span class="sm-pill ${list.length === t.n ? 'full' : ''}">${list.length}/${t.n}</span></h3><button class="small" data-ch="close">✕</button></div>
    <div class="sb-main"><div class="sb-list">${opts.map(o => {
      const lock = locked(c, t, o), on = list.includes(o.name);
      return `<div class="sb-row ${on ? 'picked' : ''} ${pk.sel === o.name ? 'sel' : ''}" data-ch="sel" data-v="${esc(o.name)}">
        <span class="nm">${esc(o.name)}${o.prereq ? ` <small class="hint">${esc(o.prereq)}</small>` : ''}${o.src ? ` <small class="hint">(${esc(o.src)})</small>` : ''}</span>
        <button class="small ${on ? 'bad' : 'primary'}" data-ch="pick" data-v="${esc(o.name)}" ${lock && !on ? 'disabled' : ''} title="${esc(lock)}">${on ? 'Remove' : lock ? '🔒' : 'Choose'}</button></div>`;
    }).join('')}</div>
    <div class="sb-detail">${sel ? `<h3 class="sp-name">${esc(sel.name)}</h3>${sel.prereq ? `<div class="hint">Prerequisite: ${esc(sel.prereq)}</div>` : ''}
      ${optText(t, sel.name) ? `<div class="sp-desc">${esc(optText(t, sel.name)).replace(/\n\n/g, '<br><br>')}</div><p class="hint">SRD 5.1, CC-BY-4.0</p>`
        : `<p class="hint">The full text isn't in the free SRD. Check your book or the wiki.</p>`}
      ${locked(c, t, sel) ? `<div class="wwarn">🔒 ${esc(locked(c, t, sel))}</div>` : ''}` : '<p class="hint">Pick an option to see its details.</p>'}</div></div>`;
}

/* ---------- spells from race traits and feats ---------- */
// Suggested innate spells from the character's race traits (data parsed from the wiki)
function raceSpellSuggestions(c) {
  const rec = raceRec(c.race);
  // Trait names from the race record plus the bullet lines on the character's Features list
  const fromSheet = String(c.features || '').split('\n').map(l => (l.match(/^\s*[•*-]\s*([^(:—]+)/) || [])[1]?.trim()).filter(Boolean);
  const traits = [...new Set([...(rec ? rec.traits : []), ...fromSheet])];
  const have = new Set((c.extraSpells || []).map(s => s.name));
  const out = [];
  traits.forEach(t => (RULES.traitSpells?.[t] || []).forEach(([name, lv]) => {
    if (!have.has(name) && !out.some(o => o.name === name)) out.push({name, from: t, minLevel: lv});
  }));
  return out;
}
function addInnate(c, s) {
  const sp = Rules.spellByName(s.name); if (!sp) return;
  (c.extraSpells ||= []).push({name: sp.name, from: s.from || 'Other', minLevel: s.minLevel || 1, uses: sp.level ? 'long' : 'atwill', used: 0, ability: s.ability || 'cha'});
}
function innateHtml(c) {
  const list = c.extraSpells || [], sugg = raceSpellSuggestions(c);
  return `<div class="sbk-lv">From race &amp; feats <button class="small" data-action="innateadd" title="Add a spell you get from a feat, trait or other source">+ Add</button></div>
    ${sugg.length ? `<div class="mi-found"><span class="hint">From your ${esc(c.race)} traits:</span> ${sugg.map(s => `<button class="chip" data-action="innatesugg" data-k="${esc(s.name)}" data-v="${esc(s.from)}" data-i="${s.minLevel}">${esc(s.name)}${s.minLevel > 1 ? ` (lv ${s.minLevel})` : ''} +</button>`).join('')}
      <button class="small" data-action="innateall">Add all</button></div>` : ''}
    ${list.map((s, i) => {
      const lockedLv = num(c.level) < num(s.minLevel);
      return `<div class="sbk-row ${lockedLv ? 'unprepared' : ''}">
        ${s.uses === 'long' ? `<button class="pip ${s.used ? 'used' : ''}" data-action="innateuse" data-k="${i}" title="Once per long rest: click to mark used / restore"></button>` : '<span class="pipbtn" title="At will">∞</span>'}
        <button class="sbk-name" data-action="spellinfo" data-k="${esc(s.name)}">${esc(s.name)}</button>
        <span class="sbk-cls" title="${esc(s.from)}">${esc(s.from)}${lockedLv ? ` · from lv ${s.minLevel}` : ''}</span>
        <select data-innate="${i}" data-f="uses" title="How often"><option value="atwill" ${s.uses === 'atwill' ? 'selected' : ''}>at will</option><option value="long" ${s.uses === 'long' ? 'selected' : ''}>1/long rest</option></select>
        <select data-innate="${i}" data-f="ability" title="Spellcasting ability">${['int', 'wis', 'cha'].map(a => `<option value="${a}" ${s.ability === a ? 'selected' : ''}>${a.toUpperCase()}</option>`).join('')}</select>
        <button class="small cast-btn" data-action="cast" data-k="${esc(s.name)}" data-innate="${i}" ${lockedLv || (s.uses === 'long' && s.used) ? 'disabled' : ''} title="Cast">▶</button>
        <button class="small bad" data-action="innaterm" data-k="${i}" title="Remove">✕</button></div>`;
    }).join('') || '<div class="hint">None.</div>'}`;
}

/* ---------- extra hit points per level ---------- */
const hasFeat = (c, name) => (c.feats || []).includes(name) || new RegExp(`Feat: ${name}\\b`).test(c.features || '');
// HP added for every character level (Hill Dwarf, Tough) — Draconic Resilience counts sorcerer levels only
function hpPerLevel(c, opts = {}) {
  let n = 0;
  if (/hill dwarf/i.test(c.race || '') || raceRec(c.race)?.traits.includes('Dwarven Toughness')) n += 1;
  if (hasFeat(c, 'Tough') || opts.tough) n += 2;
  return n;
}

/* ---------- damage defenses ---------- */
const DAMAGE = ['Acid', 'Bludgeoning', 'Cold', 'Fire', 'Force', 'Lightning', 'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Radiant', 'Slashing', 'Thunder'];
const TRAIT_RESIST = {'Hellish Resistance': ['Fire'], 'Dwarven Resilience': ['Poison'], 'Duergar Resilience': ['Poison'], 'Celestial Resistance': ['Necrotic', 'Radiant'],
  'Fire Resistance': ['Fire'], 'Acid Resistance': ['Acid'], 'Cold Resistance': ['Cold'], 'Lightning Resistance': ['Lightning'], 'Necrotic Resistance': ['Necrotic'],
  'Stout Resilience': ['Poison'], 'Gnomish Resilience': [], 'Undead Nature': [], 'Constructed Resilience': ['Poison'], 'Resilience': ['Poison']};
function raceResist(race) {
  const rec = raceRec(race);
  return [...new Set((rec?.traits || []).flatMap(t => TRAIT_RESIST[t] || []))];
}
// Current defenses: chosen on the sheet, plus active effects (Rage) and conditions (Petrified)
function defenses(c) {
  const d = {resist: new Set(c.defenses?.resist || []), immune: new Set(c.defenses?.immune || []), vuln: new Set(c.defenses?.vuln || [])};
  (c.effects || []).forEach(e => (e.resist || []).forEach(t => d.resist.add(t)));
  if (c.conditions?.Petrified) DAMAGE.forEach(t => d.resist.add(t));
  return d;
}
function applyDamage(c, amt, type) {
  if (!type) return {amt, note: ''};
  const d = defenses(c);
  if (d.immune.has(type)) return {amt: 0, note: `Immune to ${type.toLowerCase()}`};
  const r = d.resist.has(type), v = d.vuln.has(type);
  if (r && !v) return {amt: Math.floor(amt / 2), note: `Resistant to ${type.toLowerCase()}: ${amt} → ${Math.floor(amt / 2)}`};
  if (v && !r) return {amt: amt * 2, note: `Vulnerable to ${type.toLowerCase()}: ${amt} → ${amt * 2}`};
  return {amt, note: ''};
}
function defensesHtml(c) {
  const d = defenses(c), state = t => (c.defenses?.immune || []).includes(t) ? 'immune' : (c.defenses?.resist || []).includes(t) ? 'resist' : (c.defenses?.vuln || []).includes(t) ? 'vuln' : '';
  const extra = t => !state(t) && d.resist.has(t) ? 'resist auto' : '';
  const sum = ['immune', 'resist', 'vuln'].map(k => [...d[k]].length ? `${{immune: 'Immune', resist: 'Resist', vuln: 'Vulnerable'}[k]}: ${[...d[k]].join(', ')}` : '').filter(Boolean).join(' · ');
  return `<details class="def-box" ${c.ui?.defOpen ? 'open' : ''}><summary>🛡 Damage defenses${sum ? `: <span class="def-sum">${esc(sum)}</span>` : ' <span class="hint">(none)</span>'}</summary>
    <div class="hint" style="margin:4px 0">Click to cycle: normal → resistant (½) → immune (0) → vulnerable (×2).</div>
    <div class="chips">${DAMAGE.map(t => `<button class="chip def-${state(t) || extra(t)}" data-action="defcycle" data-k="${t}">${t}${state(t) === 'resist' || extra(t) ? ' ½' : state(t) === 'immune' ? ' 0' : state(t) === 'vuln' ? ' ×2' : ''}</button>`).join('')}</div>
    ${raceResist(c.race).filter(t => !state(t)).length ? `<button class="small" data-action="defrace">Add ${esc(c.race)} resistance${raceResist(c.race).length > 1 ? 's' : ''} (${raceResist(c.race).join(', ')})</button>` : ''}</details>`;
}
function cycleDefense(c, t) {
  const d = c.defenses ||= {resist: [], immune: [], vuln: []};
  const cur = d.immune.includes(t) ? 'immune' : d.resist.includes(t) ? 'resist' : d.vuln.includes(t) ? 'vuln' : '';
  ['resist', 'immune', 'vuln'].forEach(k => d[k] = d[k].filter(x => x !== t));
  const next = {'': 'resist', resist: 'immune', immune: 'vuln', vuln: ''}[cur];
  if (next) d[next].push(t);
}

return {TYPES, active, chosen, has, locked, choicesHtml, openPicker, toggle, optText,
  raceSpellSuggestions, addInnate, innateHtml, hpPerLevel, hasFeat, DAMAGE, defenses, applyDamage, defensesHtml, cycleDefense, raceResist};
})();
