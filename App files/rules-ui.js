/* Shared rules helpers: the sourcebook filter, spell details and the spell browser.
   Uses RULES from rules-data.js and globals from index.html. */
const Rules = (() => {
const WIKI = 'https://dnd5e.wikidot.com/';
const ABBR = {
  "Player's Handbook": 'PHB', "Xanathar's Guide to Everything": 'XGtE', "Tasha's Cauldron of Everything": 'TCoE',
  'Mordenkainen Presents: Monsters of the Multiverse': 'MotM', "Volo's Guide to Monsters": 'VGtM', "Mordenkainen's Tome of Foes": 'MToF',
  "Sword Coast Adventurer's Guide": 'SCAG', "Explorer's Guide to Wildemount": 'EGtW', 'Eberron: Rising from the Last War': 'ERLW',
  "Guildmasters' Guide to Ravnica": 'GGtR', 'Mythic Odysseys of Theros': 'MOoT', "Van Richten's Guide to Ravenloft": 'VRGtR',
  "Fizban's Treasury of Dragons": 'FTD', 'Strixhaven: A Curriculum of Chaos': 'SCC', 'The Wild Beyond the Witchlight': 'WBtW',
  'Elemental Evil Player\'s Companion': 'EEPC', "Dungeon Master's Guide": 'DMG', 'Acquisitions Incorporated': 'AI',
  'Bigby Presents: Glory of the Giants': 'BGG', 'The Book of Many Things': 'BMT', 'Spelljammer: Adventures in Space': 'SAiS',
  'Dragonlance: Shadow of the Dragon Queen': 'DSotDQ', 'Planescape: Adventures in the Multiverse': 'PAitM', Homebrew: '🧪 HB',
};
const CORE = ["Player's Handbook"];
const abbr = s => ABBR[s] || s.replace(/[^A-Z0-9]/g, '') || s;
const allowed = src => src === 'Homebrew' || !state.sources || state.sources.includes(src);
const ordinal = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const levelText = (lv, school) => lv === 0 ? `${school} cantrip` : `${ordinal(lv)}-level ${school.toLowerCase()}`;
const spellByName = name => RULES.spells.find(s => s.name.toLowerCase() === String(name).toLowerCase());

/* ---------- sourcebook filter (shared by every Advanced tab) ---------- */
function sourceFilterHtml() {
  const all = RULES.sources, on = state.sources || all;
  return `<details class="wsrc"><summary>📚 Books allowed: ${on.length === all.length ? 'all official books' : `${on.length} of ${all.length}`}</summary>
    <div class="wsrc-btns"><button class="small" data-src-set="all">All books</button><button class="small" data-src-set="core">Player's Handbook only</button></div>
    <div class="wsrc-list">${all.map(s => `<label><input type="checkbox" data-src="${esc(s)}" ${on.includes(s) ? 'checked' : ''}> ${esc(s)}</label>`).join('')}</div></details>`;
}
// Returns true when the event was a book-filter change (caller then re-renders)
function sourceEvent(e) {
  const t = e.target;
  if (t.dataset.srcSet) {
    state.sources = t.dataset.srcSet === 'all' ? null : [...CORE];
  } else if (t.dataset.src !== undefined && e.type === 'change') {
    const on = new Set(state.sources || RULES.sources);
    t.checked ? on.add(t.dataset.src) : on.delete(t.dataset.src);
    state.sources = on.size === RULES.sources.length ? null : [...on];
  } else return false;
  saveSettings();
  return true;
}

/* ---------- spell details ---------- */
function mdToHtml(s) {
  return esc(s).split(/\n{2,}/).map(p => p.startsWith('|')
    ? `<pre>${p}</pre>`
    : `<p>${p.replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`).join('');
}
function spellDetailHtml(sp) {
  if (!sp) return '<p class="hint">Pick a spell to see its details.</p>';
  return `<div class="sp-detail">
    <h3 class="sp-name">${esc(sp.name)}</h3>
    <div class="hint">${levelText(sp.level, sp.school)}${sp.ritual ? ' (ritual)' : ''} · ${esc(sp.source)}</div>
    <dl class="sp-stats">
      <dt>Casting time</dt><dd>${esc(sp.time)}</dd><dt>Range</dt><dd>${esc(sp.range)}</dd>
      <dt>Components</dt><dd>${esc(sp.components)}${sp.material ? ` (${esc(sp.material)})` : ''}</dd><dt>Duration</dt><dd>${esc(sp.duration)}</dd>
      <dt>Classes</dt><dd>${sp.classes.join(', ') || '—'}</dd></dl>
    ${sp.desc
      ? `<div class="sp-desc">${mdToHtml(sp.desc)}${sp.higher ? `<p><b><i>At Higher Levels.</i></b> ${esc(sp.higher)}</p>` : ''}</div>
         <p class="hint">${sp.homebrew ? '🧪 Homebrew spell' : 'Text from the SRD 5.1 by Wizards of the Coast, CC-BY-4.0.'}</p>`
      : sp.homebrew ? '<p class="hint">🧪 Homebrew spell (no description written yet).</p>'
      : `<p class="hint">The full description of this spell isn't in the free SRD, so it isn't stored in the app. See your ${esc(sp.source)} or the wiki page below.</p>`}
    ${sp.homebrew ? '' : `<a href="${WIKI}spell:${sp.slug}" target="_blank" rel="noopener">Open on dnd5e.wikidot.com ↗</a>`}</div>`;
}

/* ---------- spell browser (modal) ---------- */
let modal = null, browse = null;

function openSpells(opts = {}) {
  // opts: {cls, onAdd(spell), have: Set of names, show: spell name (detail only)}
  if (!modal) buildModal();
  browse = {q: '', cls: opts.cls || '', level: '', hb: false, sel: opts.show ? spellByName(opts.show) : null, ...opts};
  modal.classList.toggle('detail-only', !!opts.show && !opts.onAdd);
  modal.classList.add('open');
  renderBrowser();
  if (!opts.show) modal.querySelector('[data-sb=q]').focus();
}
function closeSpells() { modal?.classList.remove('open'); browse = null; }

function filtered() {
  const q = browse.q.toLowerCase();
  return RULES.spells.filter(s => !!s.homebrew === browse.hb && allowed(s.source)
    && (!browse.cls || s.classes.includes(browse.cls))
    && (browse.level === '' || s.level === +browse.level)
    && (!q || s.name.toLowerCase().includes(q)))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

function renderBrowser() {
  const list = filtered(), have = browse.have || new Set();
  modal.querySelector('.sb-filters').innerHTML = `
    <div class="sm-tabs hb-switch"><button class="${browse.hb ? '' : 'on'}" data-sb-hb="">Official spells</button>
      <button class="${browse.hb ? 'on' : ''}" data-sb-hb="1">🧪 Homebrew spells</button>
      ${browse.hb ? '<button class="small" data-sb-newhb>+ New homebrew spell</button>' : ''}</div>
    <input data-sb="q" placeholder="Search spells…" value="${esc(browse.q)}">
    <select data-sb="cls"><option value="">All classes</option>${Object.keys(RULES.classes).map(c => `<option ${browse.cls === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <select data-sb="level"><option value="">All levels</option>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => `<option value="${l}" ${browse.level === String(l) ? 'selected' : ''}>${l ? ordinal(l) + ' level' : 'Cantrips'}</option>`).join('')}</select>
    ${sourceFilterHtml()}`;
  modal.querySelector('.sb-list').innerHTML = `<div class="hint">${list.length} spells</div>` + list.map(s => `
    <div class="sb-row ${browse.sel === s ? 'sel' : ''}" data-sb-pick="${esc(s.name)}">
      <span class="lv">${s.level || 'C'}</span><span class="nm">${esc(s.name)}${s.conc ? ' <i title="Concentration">C</i>' : ''}${s.ritual ? ' <i title="Ritual">R</i>' : ''}</span>
      <span class="src" title="${esc(s.source)}">${abbr(s.source)}</span>
      ${browse.onAdd ? (have.has(s.name) ? '<span class="hint">added</span>' : `<button class="small" data-sb-add="${esc(s.name)}">+ Add</button>`) : ''}
    </div>`).join('');
  renderDetail();
}
function renderDetail() {
  const sp = browse.sel;
  const have = browse.have || new Set();
  modal.querySelector('.sb-detail').innerHTML = spellDetailHtml(sp) +
    (sp && browse.onAdd && !have.has(sp.name) ? `<button class="primary" data-sb-add="${esc(sp.name)}" style="margin-top:10px">+ Add ${esc(sp.name)}</button>` : '');
}

function buildModal() {
  document.body.insertAdjacentHTML('beforeend', `<div id="spellModal"><div class="sb-box">
    <div class="sb-head"><h3>Spells</h3><button class="small" data-sb-close>✕</button></div>
    <div class="sb-filters"></div>
    <div class="sb-main"><div class="sb-list"></div><div class="sb-detail"></div></div></div></div>`);
  modal = document.getElementById('spellModal');
  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-sb-close]')) return closeSpells();
    if (sourceEvent(e)) return renderBrowser();
    const hbt = e.target.closest('[data-sb-hb]');
    if (hbt) { browse.hb = !!hbt.dataset.sbHb; browse.sel = null; return renderBrowser(); }
    if (e.target.closest('[data-sb-newhb]')) return Homebrew.open('spells', {create: true, onSave: () => browse && renderBrowser()});
    const add = e.target.closest('[data-sb-add]');
    if (add) {
      const sp = spellByName(add.dataset.sbAdd);
      browse.onAdd(sp); (browse.have ||= new Set()).add(sp.name);
      return renderBrowser();
    }
    const pick = e.target.closest('[data-sb-pick]');
    if (pick) { browse.sel = spellByName(pick.dataset.sbPick); modal.querySelectorAll('.sb-row').forEach(r => r.classList.toggle('sel', r === pick)); renderDetail(); }
  });
  modal.addEventListener('input', e => {
    const k = e.target.dataset.sb; if (!k) return;
    browse[k] = e.target.value;
    if (k === 'q') { const pos = e.target.selectionStart; renderBrowser(); const q = modal.querySelector('[data-sb=q]'); q.focus(); q.setSelectionRange(pos, pos); }
    else renderBrowser();
  });
  modal.addEventListener('change', e => { if (sourceEvent(e)) renderBrowser(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && browse) closeSpells(); });
}

return {WIKI, abbr, allowed, ordinal, levelText, spellByName, sourceFilterHtml, sourceEvent, spellDetailHtml, openSpells, closeSpells};
})();
