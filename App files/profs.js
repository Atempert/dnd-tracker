/* Tools, languages and senses as structured data, plus passive scores.
   c.tools = [{name, prof (1 proficient, 2 expertise), ability, bonus}], c.languages = [names],
   c.senses = {darkvision, blindsight, tremorsense, truesight (ft), notes}.
   They're read from the "Tools & other:" / "Languages:" lines of the proficiencies text (creation guide, older saves),
   and anything still to choose ("one gaming set of your choice") is shown as a reminder.
   Uses RULES, Rules and globals from index.html. */
const Profs = (() => {
const key = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const TOOL_CATS = ["Artisan's Tools", 'Gaming Sets', 'Musical Instrument', 'Other Tools', 'Kits'];
// Usual ability for each tool (players can change it per tool)
const ABIL_FOR = [[/thieves|forgery|tinker|calligrapher|jeweler|woodcarver|weaver|cobbler|glassblower|painter|potter|vehicles/i, 'dex'],
  [/smith|mason|carpenter/i, 'str'], [/herbalism|navigator|cartographer|cook|gaming|dice|card|chess|healer/i, 'wis'],
  [/disguise|bagpipes|drum|dulcimer|flute|lute|lyre|horn|shawm|viol|instrument/i, 'cha'], [/./, 'int']];
const toolList = () => [...(RULES.gear || []).filter(g => TOOL_CATS.includes(g.cat) && !/healer|mess|climber/i.test(g.name)).map(g => g.name),
  'Dragonchess Set', 'Three-Dragon Ante Set', 'Vehicles (land)', 'Vehicles (water)'];
const LANGS = ['Common', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc', 'Abyssal', 'Celestial', 'Deep Speech',
  'Draconic', 'Infernal', 'Primordial', 'Sylvan', 'Undercommon', 'Aquan', 'Auran', 'Ignan', 'Terran', 'Gith', 'Druidic', "Thieves' Cant"];
const LANG_ALIAS = {elven: 'Elvish', dwarven: 'Dwarvish', gnomic: 'Gnomish', orcish: 'Orc', giantish: 'Giant', thievescant: "Thieves' Cant"};
const CHOICE = /\b(one|two|three|four|choice|choose|any|other|extra|your|agree|appropriate|type of|recommended)\b/i;

function findTool(s) {
  let k = key(s).replace(/^(a|an|set of)/, '');
  if (/^(land|water)vehicles?$/.test(k)) k = `vehicles${k.startsWith('land') ? 'land' : 'water'}`;
  return toolList().find(n => { const t = key(n); return t === k || t === k.replace(/s$/, '') || t.replace(/s$/, '') === k || t === k + 's'; }) || '';
}
const findLang = s => { const k = key(s); return LANGS.find(l => key(l) === k) || LANG_ALIAS[k] || ''; };
const parts = s => String(s).split(/[;,]|\band\b/i).map(x => x.replace(/^\s*(and|or)\s+/i, '').trim()).filter(Boolean);
// Read the proficiencies text: {tools, langs, choices}
function parse(c) {
  const out = {tools: [], langs: [], choices: []}, text = String(c.proficiencies || '');
  const seg = re => [...text.matchAll(re)].map(m => m[1]).join(';');
  const tools = seg(/Tools(?: & other)?:\s*([^\n]*?)(?=;?\s*Languages:|\n|$)/gi);
  const langs = seg(/Languages:\s*([^\n]*)/gi).replace(/\([^)]*\)/g, '').replace(/\s+that you and your DM[^;,\n]*/gi, '');
  for (const p of parts(tools)) {
    const t = findTool(p);
    if (t) out.tools.push(t);
    else if (CHOICE.test(p) && !/^none$/i.test(p)) out.choices.push(p);
  }
  for (const p of parts(langs)) {
    // "write Common" still names a language
    const l = findLang(p) || LANGS.find(x => new RegExp(`\\b${x}\\b`, 'i').test(p));
    if (l) out.langs.push(l);
    else if (CHOICE.test(p)) out.choices.push(/language/i.test(p) ? p : `${p} (language${/\b(two|three|four)\b/i.test(p) ? 's' : ''})`);
  }
  // Class languages
  if (ClassRules.classes(c).some(k => k.name === 'Rogue')) out.langs.push("Thieves' Cant");
  if (ClassRules.classes(c).some(k => k.name === 'Druid')) out.langs.push('Druidic');
  out.tools = [...new Set(out.tools)]; out.langs = [...new Set(out.langs)];
  return out;
}
const abilityFor = name => ABIL_FOR.find(([re]) => re.test(name))[1];
const raceRec = c => RULES.races.find(r => r.name.toLowerCase() === String(c.race || '').trim().toLowerCase());
function raceDarkvision(c) {
  const t = raceRec(c)?.traits || [];
  return t.includes('Superior Darkvision') ? 120 : t.includes('Darkvision') ? 60 : 0;
}
// Fill tools, languages and darkvision from the text and race. reset: replace (creation guide), else add missing ones.
function fromText(c, reset = false) {
  const p = parse(c);
  if (reset) { c.tools = []; c.languages = []; }
  c.tools ||= []; c.languages ||= [];
  p.tools.forEach(n => { if (!c.tools.some(t => t.name === n)) c.tools.push({name: n, prof: 1, ability: abilityFor(n), bonus: 0}); });
  p.langs.forEach(l => { if (!c.languages.includes(l)) c.languages.push(l); });
  c.senses ||= {darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0, notes: ''};
  if (reset || !num(c.senses.darkvision)) c.senses.darkvision = raceDarkvision(c);
}
// Choices from the class / race / background text that the lists don't cover yet
// Shown until you've added as many extra tools / languages as the choices ask for
function pending(c) {
  const p = parse(c), count = s => ({two: 2, three: 3, four: 4})[(s.match(/\b(two|three|four)\b/i) || [])[1]?.toLowerCase()] || 1;
  const lang = p.choices.filter(x => /language/i.test(x)), tool = p.choices.filter(x => !/language/i.test(x));
  const extraL = c.languages.filter(l => !p.langs.includes(l)).length, extraT = c.tools.filter(t => !p.tools.includes(t.name)).length;
  return [...(extraT < tool.reduce((s, x) => s + count(x), 0) ? tool : []), ...(extraL < lang.reduce((s, x) => s + count(x), 0) ? lang : [])];
}

/* ---------- rolls and passives ---------- */
const toolBonus = (c, t) => mod(c, t.ability) + (t.prof === 2 ? 2 * pb(c) : t.prof ? pb(c) : 0) + num(t.bonus);
// Passive score: 10 + skill bonus, ±5 for advantage / disadvantage
function passive(c, skill) {
  const m = rollMods(c, 'check:' + skill), adj = combineAdv(0, m) * 5, f = Feats.passive(c, skill);
  const why = [adj && `${fmt(adj)} from ${[...m.adv, ...m.dis].join(', ')}`, f && `+${f} Observant`].filter(Boolean).join('; ');
  return {v: 10 + skillBonus(c, skill) + adj + f, why};
}

/* ---------- sheet HTML ---------- */
function html(c) {
  const s = c.senses, todo = pending(c);
  const sense = (k, l) => `<label class="f"><span>${l} (ft)</span><input type="number" min="0" step="5" data-bind="senses.${k}"></label>`;
  return `<div class="pf-pass">${[['perception', 'Perception'], ['investigation', 'Investigation'], ['insight', 'Insight']].map(([k, l]) =>
      `<div class="stat"><span class="lbl">Passive ${l}</span><span class="big" data-d="passive" data-k="${k}"></span></div>`).join('')}</div>
    <h4 class="comp-h">Senses</h4>
    <div class="pf-senses">${sense('darkvision', 'Darkvision')}${sense('blindsight', 'Blindsight')}${sense('tremorsense', 'Tremorsense')}${sense('truesight', 'Truesight')}</div>
    <input data-bind="senses.notes" placeholder="Other senses (Devil's Sight, keen smell…)" style="margin-top:4px">
    <h4 class="comp-h">Tools</h4>
    ${c.tools.length ? c.tools.map((t, i) => `<div class="row pf-tool">
      <button class="pipbtn" data-action="toolprof" data-k="${i}" title="Proficient → Expertise">${t.prof === 2 ? '◆' : '●'}</button>
      <span class="nm">${esc(t.name)}</span>
      <select data-tool="${i}" data-f="ability" title="Ability for this check">${ABIL.map(a => `<option value="${a}" ${t.ability === a ? 'selected' : ''}>${a.toUpperCase()}</option>`).join('')}</select>
      <button class="bonus" data-d="tool" data-k="${i}"></button>
      <button class="small bad" data-action="toolrm" data-k="${i}" title="Remove">✕</button></div>`).join('') : '<div class="hint">No tool proficiencies.</div>'}
    <div class="comp-add"><input list="tool-names" data-tool-new placeholder="Add a tool, kit, instrument or vehicle…"><button class="small" data-action="tooladd">+ Add</button></div>
    <h4 class="comp-h">Languages</h4>
    <div class="chips">${c.languages.map((l, i) => `<span class="chip on pf-lang">${esc(l)} <button class="small" data-action="langrm" data-k="${i}" title="Remove">✕</button></span>`).join('') || '<span class="hint">None yet.</span>'}</div>
    <div class="comp-add"><input list="lang-names" data-lang-new placeholder="Add a language…"><button class="small" data-action="langadd">+ Add</button></div>
    ${todo.length ? `<div class="hint pf-todo">Still to choose (from your class, race or background): ${todo.map(esc).join('; ')}</div>` : ''}
    <label class="f" style="margin-top:8px"><span>Armor, weapons &amp; other proficiencies</span><textarea data-bind="proficiencies" rows="3"></textarea></label>
    <datalist id="tool-names">${toolList().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <datalist id="lang-names">${LANGS.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
}

/* ---------- events ---------- */
function act(c, name, el) {
  const i = +el.dataset.k;
  switch (name) {
    case 'tooladd': {
      const v = sheet.querySelector('[data-tool-new]').value.trim(); if (!v) return toast('Type a tool name first');
      const n = findTool(v) || v;
      if (c.tools.some(t => key(t.name) === key(n))) return toast(`Already proficient with ${n}`);
      c.tools.push({name: n, prof: 1, ability: abilityFor(n), bonus: 0});
      break;
    }
    case 'toolprof': c.tools[i].prof = c.tools[i].prof === 2 ? 1 : 2; break;
    case 'toolrm': c.tools.splice(i, 1); break;
    case 'langadd': {
      const v = sheet.querySelector('[data-lang-new]').value.trim(); if (!v) return toast('Type a language first');
      const l = findLang(v) || v;
      if (!c.languages.includes(l)) c.languages.push(l);
      break;
    }
    case 'langrm': c.languages.splice(i, 1); break;
    default: return;
  }
  save(c); renderSheet();
}
function input(c, el) { const t = c.tools[+el.dataset.tool]; if (t) { t[el.dataset.f] = el.value; save(c); } }

return {parse, fromText, pending, toolBonus, passive, html, act, input, findTool, findLang, LANGS};
})();
