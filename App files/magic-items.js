/* Magic items a character carries: attunement, charges, recharge at dawn, and the spells the item can cast.
   Item names / rarity / source come from the wiki list; charges and spells from SRD 5.1 text where available.
   Items named in the inventory list or notes are offered for tracking automatically; tracked items join the list.
   Uses RULES, Rules and globals from index.html. */
const MagicItems = (() => {
const rec = name => RULES.magicItems.find(x => x.name.toLowerCase() === String(name).trim().toLowerCase());
let addMode = 'official'; // which list the "add item" box searches: official or homebrew
const isHb = it => !!rec(it.name)?.homebrew;

function make(name) {
  const r = rec(name);
  return {name: r?.name || name.trim(), attuned: false, charges: r?.charges || 0, max: r?.charges || 0, recharge: r?.recharge || '',
    spells: (r?.spells || []).map(s => ({...s}))};
}
// Start tracking an item (once) and make sure it's on the inventory list
function track(c, name) {
  const items = c.items ||= [];
  if (!items.some(i => i.name.toLowerCase() === (rec(name)?.name || name.trim()).toLowerCase())) items.push(make(name));
  Inventory.ensure(c, rec(name)?.name || name.trim());
}
// Magic items named in the inventory list or notes that aren't tracked yet (longest names first, so
// "Ring of Fire Elemental Command" wins over "Ring of Elemental Command")
function found(c) {
  const text = ' ' + [c.inventory, ...(c.gear || []).map(g => g.name)].join('\n').toLowerCase().replace(/[^a-z0-9'+ ]+/g, ' ') + ' ';
  const have = new Set((c.items || []).map(i => i.name.toLowerCase()));
  const hits = [];
  [...RULES.magicItems].sort((a, b) => b.name.length - a.name.length).forEach(x => {
    const n = x.name.toLowerCase().replace(/[^a-z0-9'+ ]+/g, ' ');
    if (n.length > 5 && text.includes(' ' + n + ' ') && !have.has(x.name.toLowerCase()) && !hits.some(h => h.toLowerCase().includes(n))) hits.push(x.name);
  });
  return hits;
}

function html(c) {
  const items = c.items || [], attuned = items.filter(i => i.attuned).length, hits = found(c);
  const hbItems = RULES.magicItems.filter(x => x.homebrew);
  return `<div class="sm-tabs"><button class="${addMode === 'official' ? 'on' : ''}" data-action="mimode" data-k="official">Official items</button>
      <button class="${addMode === 'hb' ? 'on' : ''}" data-action="mimode" data-k="hb">🧪 Homebrew items (${hbItems.length})</button></div>
    <div class="mi-add"><input list="${addMode === 'hb' ? 'mi-hb-names' : 'mi-names'}" data-mi-new placeholder="${addMode === 'hb' ? 'Add a homebrew item, or type a new name to create one…' : 'Add a magic item (type to search)…'}">
      <button class="small" data-action="miadd">+ Track</button></div>
    <datalist id="mi-hb-names">${hbItems.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
    ${addMode === 'hb' ? `<div class="hint" style="margin:-4px 0 8px">Track a name that isn't in any list and it's saved as a new homebrew item for every character. <button class="small" data-action="homebrew">Open Homebrew</button></div>` : ''}
    ${hits.length ? `<div class="mi-found"><span class="hint">Found in your inventory:</span> ${hits.map(n => `<button class="chip" data-action="mitrack" data-k="${esc(n)}" title="Track this item">${esc(n)} +</button>`).join('')}</div>` : ''}
    ${attuned > 3 ? '<div class="wwarn">⚠ You can only be attuned to 3 magic items at once.</div>' : ''}
    ${items.length ? items.map((it, i) => {
      const r = rec(it.name), pct = it.max ? it.charges : 0;
      return `<div class="mi-item">
        <div class="mi-top"><b>${esc(it.name)}</b>${r?.homebrew ? '<span class="hb-tag">🧪 Homebrew</span>' : ''}${r ? `<span class="hint">${esc(r.rarity)} ${esc(r.type)}</span>` : '<span class="hint">custom item</span>'}
          <span class="spacer"></span>
          ${r?.attune || it.attuned ? `<label class="hint" title="Attuned"><input type="checkbox" data-mi="${i}" data-f="attuned" ${it.attuned ? 'checked' : ''}> Attuned</label>` : ''}
          <button class="small bad" data-action="mirm" data-k="${i}" title="Stop tracking">✕</button></div>
        <div class="mi-charges"><span class="hint">Charges</span>
          <input type="number" min="0" data-mi="${i}" data-f="charges" value="${it.charges}"> / <input type="number" min="0" data-mi="${i}" data-f="max" value="${it.max}">
          ${it.max ? `<span class="pips">${it.max <= 12 ? Array.from({length: it.max}, (_, j) => `<span class="pip ${j < pct ? 'on' : 'used'}"></span>`).join('') : ''}</span>` : ''}
          ${it.recharge ? `<button class="small" data-action="mirecharge" data-k="${i}" title="Roll the daily recharge">↻ Dawn: ${esc(it.recharge)}</button>` : ''}</div>
        ${it.spells.length ? `<div class="mi-spells">${it.spells.map((s, j) => `<div class="mi-spell">
          <button class="sbk-name" data-action="spellinfo" data-k="${esc(s.name)}">${esc(s.name)}</button>
          <span class="hint">${s.cost ? `${s.cost} charge${s.cost > 1 ? 's' : ''}` : it.max ? 'free' : 'see item'}</span>
          <button class="small" data-action="micast" data-k="${i}" data-i="${j}" ${s.cost > it.charges ? 'disabled' : ''}>Cast</button>
          ${r?.spells?.length && !r.homebrew ? '' : `<button class="small bad" data-action="mispellrm" data-k="${i}" data-i="${j}" title="Remove spell">✕</button>`}</div>`).join('')}</div>` : ''}
        ${r?.spells?.length && !r.homebrew ? '' : `<button class="small" data-action="mispell" data-k="${i}" title="Add a spell this item can cast">+ Spell</button>`}
        ${r?.homebrew ? (r.desc ? `<div class="ca-note">${esc(r.desc)}</div>` : '') : r ? `<a class="wlink" href="${Rules.WIKI}wondrous-items" target="_blank" rel="noopener">${r.srd ? 'SRD item' : esc(r.source)} ↗</a>` : ''}
      </div>`;
    }).join('') : '<div class="hint">No magic items tracked yet.</div>'}`;
}

// Item spells for the spellbook list
const spells = c => (c.items || []).flatMap(it => it.spells.map(s => ({...s, item: it.name})));

function act(c, name, el) {
  const items = c.items ||= [], it = items[+el.dataset.k];
  switch (name) {
    case 'miadd': {
      const inp = document.querySelector('[data-mi-new]'), v = inp?.value.trim();
      if (!v) return toast('Type an item name first');
      const added = make(v);
      items.push(added);
      Inventory.ensure(c, added.name);
      if (!rec(v)) Homebrew.ensureItem(added); // a new name becomes a shared homebrew item
      break;
    }
    case 'mitrack': track(c, el.dataset.k); break;
    case 'mirm': if (!confirm(`Stop tracking ${it.name}?`)) return; items.splice(+el.dataset.k, 1); break;
    case 'micast': {
      const s = it.spells[+el.dataset.i];
      if (s.cost > it.charges) return toast('Not enough charges');
      it.charges -= s.cost || 0;
      state.log.unshift({label: `Cast ${s.name} from ${it.name}${s.cost ? ` (${s.cost} charge${s.cost > 1 ? 's' : ''})` : ''}`, expr: '', total: '✦', parts: [], nat: null, adv: 0, t: Date.now()});
      saveSettings(); renderLog();
      toast(`${s.name} cast. ${it.max ? `${it.charges} charge${it.charges === 1 ? '' : 's'} left.` : ''}`);
      save(c); renderSheet(); CastUI.open(c, s.name, {item: it.name, done: true});
      return;
    }
    case 'mirecharge': {
      const e = doRoll(it.recharge.replace(/\s+/g, '').replace(/^all$/i, String(it.max)), `${it.name} recharge`);
      if (!e) return;
      it.charges = Math.min(it.max, it.charges + e.total);
      if (/^all$/i.test(it.recharge)) it.charges = it.max;
      break;
    }
    case 'mispell':
      Rules.openSpells({have: new Set(it.spells.map(s => s.name)), onAdd: sp => {
        it.spells.push({name: sp.name, cost: it.max ? 1 : 0}); if (isHb(it)) Homebrew.syncItem(it); save(c); renderSheet(); }});
      return;
    case 'mispellrm': it.spells.splice(+el.dataset.i, 1); if (isHb(it)) Homebrew.syncItem(it); break;
    default: return;
  }
  save(c); renderSheet();
}
// Field edits (charges, max, attuned)
function input(c, el) {
  const it = c.items[+el.dataset.mi]; if (!it) return;
  const f = el.dataset.f;
  if (f === 'attuned') it.attuned = el.checked;
  else it[f] = Math.max(0, num(el.value));
  if (f === 'max' && it.charges > it.max) it.charges = it.max;
  if (f === 'max' && isHb(it)) Homebrew.syncItem(it);
  save(c);
}
const datalist = () => `<datalist id="mi-names">${RULES.magicItems.filter(x => !x.homebrew).map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>`;

return {html, act, input, spells, found, track, datalist, mode: m => { addMode = m; }};
})();
