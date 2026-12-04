/* Spell menus for a character: "Choose spells" (learn cantrips / spells known / spellbook) and
   "Prepare spells" (daily preparation), one tab per spellcasting class. Only spells on that class's
   list, up to the highest level the class can cast, are offered.
   Uses ClassRules, Rules, RULES and globals from index.html. */
const SpellsUI = (() => {
let el = null, st = null; // st: {c, mode: 'learn'|'prep', cls, q, level, show, sel}

const owner = (c, s) => s.cls || c.cls;
const mine = (c, e) => c.spellbook.filter(s => owner(c, s) === e.cls);
const has = (c, e, name) => mine(c, e).some(s => s.name === name);
const MODE_TEXT = {
  known: cls => `${cls}s know a fixed number of spells, and they're always ready to cast. When you level up you can swap one known spell for another.`,
  prepared: cls => `${cls}s can prepare any spell on the ${cls.toLowerCase()} list. Choose today's spells on the Prepare tab; pick cantrips here.`,
  book: () => 'Wizards copy spells into a spellbook (2 free each level, plus any you find), then prepare some of them each day.',
};
const THIRD_NOTE = {
  'Eldritch Knight': 'Most of your spells must be abjuration or evocation (a few levels let you pick from any school).',
  'Arcane Trickster': 'Most of your spells must be enchantment or illusion (a few levels let you pick from any school). Mage Hand is a free extra cantrip.',
};

function open(c, mode = 'learn') {
  const cs = ClassRules.casters(c).filter(e => e.active);
  if (!cs.length) { toast(classLabel(c) ? `${classLabel(c)} can't cast spells yet.` : 'Pick a class for this character first.'); return; }
  if (!el) build();
  const first = mode === 'prep' ? cs.find(e => e.prep) || cs[0] : cs[0];
  st = {c, mode, cls: first.cls, q: '', level: '', show: 'all', sel: null, hb: false};
  el.classList.add('open');
  render();
}
function close() { el?.classList.remove('open'); st = null; }

function changed() {
  save(st.c);
  if (st.c === cur()) { renderSpellbook(); refreshDerived(); }
}

function counts(c, e) {
  const list = mine(c, e);
  return {cantrips: list.filter(s => !s.level).length, spells: list.filter(s => s.level).length, prepared: list.filter(s => s.level && s.prepared).length};
}

// Pool of spells shown in the list for this class and mode
function pool(c, e) {
  const max = ClassRules.maxSpellLevel(e), q = st.q.toLowerCase();
  let list;
  if (st.mode === 'prep') {
    list = e.mode === 'book'
      ? mine(c, e).filter(s => s.level).map(s => Rules.spellByName(s.name)).filter(Boolean)
      : ClassRules.spellList(e).filter(s => s.level >= 1 && s.level <= max && Rules.allowed(s.source));
  } else {
    const levels = e.mode === 'prepared' ? [0] : [...Array(max + 1).keys()];
    list = ClassRules.spellList(e).filter(s => levels.includes(s.level) && Rules.allowed(s.source));
  }
  return list.filter(s => !!s.homebrew === st.hb && (!q || s.name.toLowerCase().includes(q)) && (st.level === '' || s.level === +st.level)
      && (st.show === 'all' || has(c, e, s.name) === (st.show === 'mine')))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

function alwaysNote(c, e) {
  const a = ClassRules.alwaysSpells(c).filter(x => x.cls === e.cls);
  if (ClassRules.subclassOptions(e.cls, e.subclass).length && !c.classes.find(k => k.name === e.cls)?.option)
    return ` <b>Pick your ${esc(e.subclass)} spell list on the sheet (next to your class) to get its spells.</b>`;
  return a.length ? ` ★ ${a.length} spell${a.length > 1 ? 's' : ''} from ${esc(e.subclass)} ${a.length > 1 ? 'are' : 'is'} always ${e.mode === 'known' ? 'known' : 'prepared'} and don't count against your limit.` : '';
}
function summary(c, e) {
  const n = counts(c, e), max = ClassRules.maxSpellLevel(e), ck = ClassRules.cantripsKnown(e), sk = ClassRules.spellsKnown(e);
  const pill = (label, have, cap) => `<span class="sm-pill ${cap != null && have > cap ? 'over' : cap != null && have === cap ? 'full' : ''}">${label}: <b>${have}${cap != null ? ' / ' + cap : ''}</b></span>`;
  const abil = `${e.ability.toUpperCase()} · DC ${8 + pb(c) + mod(c, e.ability)} · attack ${fmt(pb(c) + mod(c, e.ability))}`;
  if (st.mode === 'prep') {
    if (!e.prep) return `<div class="sm-summary">${MODE_TEXT.known(e.cls)} There's nothing to prepare.</div>`;
    const lim = ClassRules.prepLimit(c, e);
    return `<div class="sm-summary">${pill('Prepared', n.prepared, lim)} <span class="hint">${ABIL_NAME[e.ability]} modifier ${fmt(mod(c, e.ability))} + ${e.cls === 'Paladin' || e.cls === 'Artificer' ? 'half' : ''} ${e.cls} level ${e.cls === 'Paladin' || e.cls === 'Artificer' ? `(${e.prep(e.level)})` : e.level}, minimum 1 · spells up to ${Rules.ordinal(max)} level · ${abil}</span>
      <div class="hint">${e.mode === 'book' ? 'Pick from the spells in your spellbook.' : `Any ${e.cls.toLowerCase()} spell you have slots for.`} You can change prepared spells after a long rest.${alwaysNote(c, e)}</div></div>`;
  }
  return `<div class="sm-summary">${ck ? pill('Cantrips', n.cantrips, ck) : ''}
    ${e.mode === 'known' ? pill('Spells known', n.spells, sk) : e.mode === 'book' ? pill('Spellbook', n.spells, null) + `<span class="hint"> (at least ${sk} by level ${e.level})</span>` : ''}
    <span class="hint">· up to ${max ? Rules.ordinal(max) + '-level spells' : 'cantrips only'} · ${abil}</span>
    <div class="hint">${MODE_TEXT[e.mode](e.cls)}${e.sub ? ' ' + THIRD_NOTE[e.sub] : ''}${alwaysNote(c, e)}</div></div>`;
}

function render() {
  const c = st.c, cs = ClassRules.casters(c).filter(x => x.active);
  const e = cs.find(x => x.cls === st.cls) || cs[0];
  const list = pool(c, e), max = ClassRules.maxSpellLevel(e);
  el.querySelector('.sm-top').innerHTML = `
    <h3>Spells · ${esc(c.name)}</h3>
    <div class="sm-modes"><button class="${st.mode === 'learn' ? 'on' : ''}" data-sm="mode" data-v="learn">📖 Choose spells</button>
      <button class="${st.mode === 'prep' ? 'on' : ''}" data-sm="mode" data-v="prep">✔ Prepare spells</button></div>
    <button class="small" data-sm="close">✕</button>`;
  el.querySelector('.sm-tabs').innerHTML = cs.map(x => `<button class="${x.cls === e.cls ? 'on' : ''}" data-sm="cls" data-v="${esc(x.cls)}">${esc(x.cls)} ${x.level}${x.sub ? ` (${esc(x.sub)})` : ''}</button>`).join('');
  el.querySelector('.sm-summarywrap').innerHTML = summary(c, e);
  const noList = st.mode === 'prep' && !e.prep;
  el.querySelector('.sb-filters').innerHTML = noList ? '' : `
    <div class="sm-tabs hb-switch"><button class="${st.hb ? '' : 'on'}" data-sm="hb" data-v="">Official spells</button>
      <button class="${st.hb ? 'on' : ''}" data-sm="hb" data-v="1">🧪 Homebrew spells</button>
      ${st.hb ? `<button class="small" data-sm="newhb">+ New homebrew ${esc(e.cls)} spell</button>` : ''}</div>
    <input data-smq placeholder="Search…" value="${esc(st.q)}">
    <select data-sm-level><option value="">All levels</option>${[...Array(max + 1).keys()].filter(l => st.mode !== 'prep' || l > 0)
      .filter(l => st.mode === 'prep' || e.mode !== 'prepared' || l === 0)
      .map(l => `<option value="${l}" ${st.level === String(l) ? 'selected' : ''}>${l ? Rules.ordinal(l) + ' level' : 'Cantrips'}</option>`).join('')}</select>
    <select data-sm-show><option value="all">All spells</option><option value="mine" ${st.show === 'mine' ? 'selected' : ''}>${st.mode === 'prep' && e.mode !== 'book' ? 'Prepared' : 'Mine'} only</option>
      <option value="other" ${st.show === 'other' ? 'selected' : ''}>Not ${st.mode === 'prep' && e.mode !== 'book' ? 'prepared' : 'chosen'}</option></select>
    ${Rules.sourceFilterHtml()}`;
  const on = s => {
    const entry = mine(c, e).find(x => x.name === s.name);
    return st.mode === 'prep' ? !!entry && (entry.prepared || e.mode !== 'book' && !!entry) : !!entry;
  };
  const always = new Set(ClassRules.alwaysSpells(c).filter(a => a.cls === e.cls).map(a => a.name));
  const btn = s => always.has(s.name)
    ? `<button class="small" disabled title="From your subclass: doesn't count against your limit">★ Always ${e.mode === 'known' ? 'known' : 'prepared'}</button>`
    : `<button class="small ${on(s) ? 'bad' : 'primary'}" data-sm-toggle="${esc(s.name)}">${st.mode === 'prep' ? (on(s) ? 'Unprepare' : 'Prepare') : (on(s) ? 'Remove' : 'Add')}</button>`;
  el.querySelector('.sb-list').innerHTML = noList ? '<p class="hint">Nothing to prepare for this class.</p>'
    : `<div class="hint">${list.length} spells${e.mode === 'book' && st.mode === 'prep' && !list.length ? ' in your spellbook. Add some on the Choose spells tab first.' : ''}</div>` +
    list.map(s => `<div class="sb-row ${on(s) || always.has(s.name) ? 'picked' : ''} ${st.sel === s ? 'sel' : ''}" data-sm-pick="${esc(s.name)}">
      <span class="lv">${s.level || 'C'}</span>
      <span class="nm">${esc(s.name)}${s.conc ? ' <i title="Concentration">C</i>' : ''}${s.ritual ? ' <i title="Ritual">R</i>' : ''} <small class="hint">${s.school}</small>${cs.length > 1 ? mcFlag(c, s.name, e.cls) : ''}</span>
      <span class="src" title="${esc(s.source)}">${Rules.abbr(s.source)}</span>
      ${btn(s)}
    </div>`).join('');
  el.querySelector('.sb-detail').innerHTML = Rules.spellDetailHtml(st.sel);
}

function toggle(name) {
  const c = st.c, e = ClassRules.casters(c).find(x => x.cls === st.cls), sp = Rules.spellByName(name);
  const entry = mine(c, e).find(s => s.name === name), n = counts(c, e);
  if (st.mode === 'prep') {
    const lim = ClassRules.prepLimit(c, e);
    if (e.mode === 'book') {
      if (!entry.prepared && n.prepared >= lim) return toast(`You can prepare ${lim} spells. Unprepare one first.`);
      entry.prepared = !entry.prepared;
    } else if (entry) {
      c.spellbook.splice(c.spellbook.indexOf(entry), 1); // prepared casters: the list holds only what's prepared
    } else {
      if (n.prepared >= lim) return toast(`You can prepare ${lim} spells. Unprepare one first.`);
      c.spellbook.push({name, level: sp.level, cls: e.cls, prepared: true});
    }
  } else if (entry) {
    c.spellbook.splice(c.spellbook.indexOf(entry), 1);
  } else {
    if (!sp.level && n.cantrips >= ClassRules.cantripsKnown(e)) return toast(`${e.cls} ${e.level} knows ${ClassRules.cantripsKnown(e)} cantrips. Remove one to swap.`);
    if (sp.level && e.mode === 'known' && n.spells >= ClassRules.spellsKnown(e)) return toast(`${e.cls} ${e.level} knows ${ClassRules.spellsKnown(e)} spells. Remove one to swap.`);
    c.spellbook.push({name, level: sp.level, cls: e.cls, prepared: false});
  }
  changed(); render();
}

function build() {
  document.body.insertAdjacentHTML('beforeend', `<div id="spellMgr"><div class="sb-box">
    <div class="sm-top sb-head"></div><div class="sm-tabs"></div><div class="sm-summarywrap"></div>
    <div class="sb-filters"></div>
    <div class="sb-main"><div class="sb-list"></div><div class="sb-detail"></div></div></div></div>`);
  el = document.getElementById('spellMgr');
  el.addEventListener('click', e => {
    if (e.target === el) return close();
    if (Rules.sourceEvent(e)) return render();
    const t = e.target.closest('[data-sm],[data-sm-toggle],[data-sm-pick]'); if (!t) return;
    if (t.dataset.smToggle) return toggle(t.dataset.smToggle);
    if (t.dataset.smPick) { st.sel = Rules.spellByName(t.dataset.smPick); return render(); }
    const k = t.dataset.sm, v = t.dataset.v;
    if (k === 'close') return close();
    if (k === 'mode') { st.mode = v; st.level = ''; st.show = 'all'; }
    if (k === 'cls') { st.cls = v; st.level = ''; }
    if (k === 'hb') { st.hb = !!v; st.sel = null; }
    if (k === 'newhb') return Homebrew.open('spells', {create: true, preset: {classes: [st.cls]}, onSave: () => st && render()});
    render();
  });
  el.addEventListener('input', e => {
    if (e.target.dataset.smq === undefined) return;
    st.q = e.target.value; const pos = e.target.selectionStart;
    render(); const q = el.querySelector('[data-smq]'); q.focus(); q.setSelectionRange(pos, pos);
  });
  el.addEventListener('change', e => {
    if (Rules.sourceEvent(e)) return render();
    if (e.target.dataset.smLevel !== undefined) st.level = e.target.value;
    else if (e.target.dataset.smShow !== undefined) st.show = e.target.value;
    else return;
    render();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && st && !document.getElementById('spellModal')?.classList.contains('open')) close(); });
}

return {open, close};
})();
