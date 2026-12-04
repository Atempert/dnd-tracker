/* Structured inventory: items with quantity, weight, value, equipped / attuned and stored flags;
   carrying capacity and encumbrance (standard or variant rule); ammunition that ticks down when you
   roll a ranged attack; coins (pay with change, receive, tidy up). The free-text box stays as notes.
   Weights and costs come from the weapon / armor lists and the SRD equipment list (RULES.gear).
   Item fields: {name, qty, wt (lb each), cost (gp each), equipped, stored, notes, spent (ammo since last recovery)}.
   Uses RULES, MagicItems and globals from index.html. */
const Inventory = (() => {
const COIN = {cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000}; // value in copper
const COINS = ['cp', 'sp', 'ep', 'gp', 'pp'];
const key = s => String(s ?? '').toLowerCase().replace(/\(worn\)/g, '').replace(/[^a-z0-9]+/g, '');
// "Crossbow, light" is also written "light crossbow"; "Clothes, common" as "common clothes"
const keys = s => { const p = String(s).split(/,\s*/); return [key(s), ...(p.length === 2 ? [key(p[1] + ' ' + p[0])] : [])]; };
const lb = s => { const m = String(s ?? '').match(/(\d+)(?:\/(\d+))?/); return m ? +m[1] / (+m[2] || 1) : 0; };
const gpOf = s => { const m = String(s ?? '').replace(/,/g, '').match(/([\d.]+)\s*(cp|sp|ep|gp|pp)/i); return m ? +m[1] * COIN[m[2].toLowerCase()] / 100 : 0; };
const round = n => Math.round(n * 100) / 100;
const AMMO = [[/laser|antimatter/i, 'Energy cell'], [/automatic|revolver|rifle|shotgun/i, 'Modern bullet'], [/pistol|musket/i, 'Firearm bullet'],
  [/crossbow/i, 'Crossbow bolt'], [/blowgun/i, 'Blowgun needle'], [/sling/i, 'Sling bullet'], [/bow/i, 'Arrow']];

/* ---------- catalog of known items ---------- */
let cache = null, cacheKey = '';
function catalog() {
  const ck = RULES.magicItems.length + '|' + (RULES.gear || []).length;
  if (cache && cacheKey === ck) return cache;
  const list = [], idx = new Map();
  const add = r => { list.push(r); keys(r.name).forEach(k => { if (!idx.has(k)) idx.set(k, r); }); };
  RULES.weapons.forEach(w => add({name: w.name, kind: 'weapon', cat: w.cat, wt: lb(w.weight), cost: gpOf(w.cost), props: w.props}));
  RULES.armor.forEach(a => {
    const r = {name: a.name, kind: /shield/i.test(a.name) ? 'shield' : 'armor', cat: a.cat, wt: lb(a.weight), cost: gpOf(a.cost)};
    add(r); if (r.kind === 'armor' && !idx.has(key(a.name + ' armor'))) idx.set(key(a.name + ' armor'), r);
  });
  (RULES.gear || []).forEach(g => add({name: g.name, kind: g.contents ? 'pack' : g.cat === 'Ammunition' ? 'ammo' : 'gear', cat: g.cat,
    wt: (g.wt || 0) / (g.qty || 1), cost: gpOf(g.cost) / (g.qty || 1), bundle: g.qty || 1, contents: g.contents}));
  // short names used in starting equipment ("20 bolts")
  [['bolt', 'Crossbow bolt'], ['bullet', 'Sling bullet'], ['needle', 'Blowgun needle']].forEach(([a, n]) => { const r = idx.get(key(n)); if (r && !idx.has(a)) idx.set(a, r); });
  RULES.magicItems.forEach(m => { if (!idx.has(key(m.name))) add({name: m.name, kind: 'magic', cat: `${m.rarity} ${m.type}`.trim(), wt: 0, cost: 0, homebrew: m.homebrew}); });
  cache = {list, idx}; cacheKey = ck;
  return cache;
}
// Look up a name, also trying simple plurals ("arrows", "torches")
function find(name) {
  const {idx} = catalog(), k = key(name);
  return idx.get(k) || (k.endsWith('es') && idx.get(k.slice(0, -2))) || (k.endsWith('s') && idx.get(k.slice(0, -1))) || null;
}
const datalist = () => `<datalist id="inv-names">${catalog().list.filter(r => !r.homebrew).sort((a, b) => a.name.localeCompare(b.name)).map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>`;

function make(name, qty = 1) {
  const r = find(name);
  return {name: r?.name || name.trim(), qty, wt: round(r?.wt || 0), cost: round(r?.cost || 0), equipped: false, stored: false, notes: '', spent: 0};
}
const sameItem = (g, name) => keys(g.name).some(k => keys(name).includes(k)) || (find(g.name) && find(g.name) === find(name));
// Add an item (merging with one already listed); packs are unpacked into their contents.
// Magic items are tracked on the Magic Items card too. Returns the names added.
function add(c, name, qty = 1) {
  const r = find(name), gear = c.gear ||= [];
  if (r?.kind === 'pack') return r.contents.flatMap(([n, q]) => add(c, n, q * qty));
  const have = gear.find(g => sameItem(g, name));
  if (have) have.qty = num(have.qty) + qty;
  else gear.push(make(name, qty));
  if (r?.kind === 'magic') MagicItems.track(c, r.name);
  return [r?.name || name.trim()];
}
// Make sure an item is on the list (used when a magic item is tracked)
function ensure(c, name) { if (!(c.gear ||= []).some(g => sameItem(g, name))) c.gear.push(make(name)); }

const kindOf = g => find(g.name)?.kind || '';
const tracked = (c, g) => (c.items || []).find(i => sameItem(i, g.name));
function isEquipped(c, g) {
  const k = kindOf(g);
  if (k === 'armor') return c.equip?.armor === find(g.name).name;
  if (k === 'shield') return !!c.equip?.shield;
  return !!g.equipped;
}

/* ---------- weight, capacity, encumbrance ---------- */
const coinCount = c => COINS.reduce((s, k) => s + num(c.currency[k]), 0);
const itemsWeight = c => (c.gear || []).filter(g => !g.stored).reduce((s, g) => s + num(g.qty) * num(g.wt), 0);
const weight = c => round(itemsWeight(c) + coinCount(c) / 50); // 50 coins weigh a pound
// Powerful Build and similar traits count as one size larger: capacity doubles
const BIG = /^(Powerful Build|Little Giant|Hippo Build|Equine Build)$/i;
function sizeMult(c) {
  const r = RULES.races.find(x => x.name.toLowerCase() === String(c.race || '').trim().toLowerCase());
  if (r?.traits?.some(t => BIG.test(t))) return 2;
  return /^tiny$/i.test(r?.size || '') ? 0.5 : 1;
}
function status(c) {
  const str = num(c.abilities.str), m = sizeMult(c), w = weight(c), cap = 15 * str * m, mode = c.encumbrance || 'standard';
  const s = {w, cap, mode, level: 0, label: '', speed: null, heavy: false};
  if (mode === 'off') return s;
  if (w > 2 * cap) Object.assign(s, {level: 3, label: "Over twice your carrying capacity: you can't move", speed: {set: 0}});
  else if (w > cap) Object.assign(s, {level: 3, label: 'Over your carrying capacity: speed drops to 5 ft', speed: {set: 5}});
  if (mode === 'variant' && w > 10 * str * m) Object.assign(s, {heavy: true, level: Math.max(s.level, 2), label: s.label || 'Heavily encumbered: speed −20 ft; disadvantage on attacks and STR/DEX/CON checks and saves', speed: s.speed || {minus: 20}});
  else if (mode === 'variant' && w > 5 * str * m) Object.assign(s, {level: Math.max(s.level, 1), label: s.label || 'Encumbered: speed −10 ft', speed: s.speed || {minus: 10}});
  return s;
}
// Speed after encumbrance, or null when it doesn't apply
function speedAdjust(c, base) {
  const s = status(c); if (!s.speed) return null;
  const v = s.speed.set !== undefined ? Math.min(base, s.speed.set) : Math.max(0, base - s.speed.minus);
  return {v, why: s.level >= 3 ? 'over carrying capacity' : s.heavy ? 'heavily encumbered' : 'encumbered'};
}
// Variant rule: heavily encumbered characters have disadvantage on attacks and STR / DEX / CON checks and saves
function advMods(c, kind) {
  const none = {adv: [], dis: []}, [k, ab] = String(kind || '').split(':');
  if (!status(c).heavy) return none;
  const abil = k === 'check' ? (ab === 'init' ? 'dex' : SKILLS.find(s => s[0] === ab)?.[2] || ab) : ab;
  if (k === 'attack' || ((k === 'save' || k === 'check') && ['str', 'dex', 'con'].includes(abil))) return {adv: [], dis: ['Heavily encumbered']};
  return none;
}

/* ---------- ammunition ---------- */
function weaponOf(a) {
  const ks = keys(a.name), k = key(a.name);
  return RULES.weapons.find(w => keys(w.name).some(x => ks.includes(x)))
    || [...RULES.weapons].sort((x, y) => y.name.length - x.name.length).find(w => keys(w.name).some(x => x.length > 3 && k.includes(x)));
}
function ammoName(a) {
  if (a.ammo === 'none') return '';
  if (a.ammo) return a.ammo;
  const w = weaponOf(a);
  return w && /ammunition/i.test(w.props) ? AMMO.find(([re]) => re.test(w.name))?.[1] || '' : '';
}
const ammoItem = (c, a) => { const n = ammoName(a); return n ? (c.gear || []).find(g => sameItem(g, n)) : null; };
// Called before an attack roll. Spends one piece of ammunition; false when you're out.
function useAmmo(c, a) {
  const g = ammoItem(c, a); if (!g) return true;
  if (num(g.qty) <= 0) { toast(`Out of ${g.name}! Add more in Inventory, or set the attack's ammo to "Don't track".`); return false; }
  g.qty = num(g.qty) - 1; g.spent = num(g.spent) + 1;
  return true;
}
// Ammo line under an attack (only for weapons that use ammunition, or when ammo was picked by hand)
function ammoLine(c, i) {
  const a = c.attacks[i], auto = (() => { const w = weaponOf(a); return w && /ammunition/i.test(w.props) ? AMMO.find(([re]) => re.test(w.name))?.[1] : ''; })();
  if (!auto && !a.ammo) return '';
  const names = [...new Set((c.gear || []).filter(g => kindOf(g) === 'ammo' || /arrow|bolt|bullet|needle|dart|shot|ammo|cell/i.test(g.name)).map(g => g.name))];
  return `<div class="r inv-ammo"><span class="hint">Ammo</span>
    <select data-bind="attacks.${i}.ammo" title="Which item this attack uses up">
      <option value="">${auto ? `Auto (${esc(auto)})` : 'Choose…'}</option><option value="none">Don't track</option>
      ${names.filter(n => n !== auto).map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}
      ${a.ammo && a.ammo !== 'none' && !names.includes(a.ammo) ? `<option value="${esc(a.ammo)}">${esc(a.ammo)}</option>` : ''}</select>
    <span data-d="ammo" data-k="${i}"></span></div>`;
}
function ammoHtml(c, i) {
  const a = c.attacks[i], n = ammoName(a); if (!n) return '';
  const g = ammoItem(c, a), gi = (c.gear || []).indexOf(g);
  if (!g) return `<span class="hint">None in inventory</span> <button class="small" data-action="invaddammo" data-k="${esc(n)}" title="Add 20 to your inventory">+ 20</button>`;
  return `<b class="${num(g.qty) ? '' : 'inv-out'}">${num(g.qty)} left</b>${num(g.spent) ? ` <button class="small" data-action="invrecover" data-k="${gi}" title="After the fight you can recover half your spent ammunition">↺ Recover ${Math.floor(num(g.spent) / 2)}</button>` : ''}`;
}

/* ---------- coins ---------- */
const totalCp = c => COINS.reduce((s, k) => s + num(c.currency[k]) * COIN[k], 0);
// Pay an amount in copper, breaking a bigger coin for change when needed
function pay(c, cost) {
  if (cost > totalCp(c)) return false;
  const have = Object.fromEntries(COINS.map(k => [k, num(c.currency[k])]));
  let rem = cost;
  for (const k of [...COINS].reverse()) { const n = Math.min(have[k], Math.floor(rem / COIN[k])); have[k] -= n; rem -= n * COIN[k]; }
  if (rem > 0) {
    const k = COINS.find(x => have[x] > 0 && COIN[x] > rem); // every coin left is worth more than what's owed
    have[k]--; let change = COIN[k] - rem;
    for (const d of ['gp', 'sp', 'cp'].filter(d => COIN[d] < COIN[k])) { const n = Math.floor(change / COIN[d]); have[d] += n; change -= n * COIN[d]; }
  }
  COINS.forEach(k => c.currency[k] = have[k]);
  return true;
}
// Swap copper, silver and electrum into as few gp / sp / cp as possible (platinum is left alone)
function tidy(c) {
  let cp = ['cp', 'sp', 'ep', 'gp'].reduce((s, k) => s + num(c.currency[k]) * COIN[k], 0);
  c.currency.gp = Math.floor(cp / 100); cp %= 100;
  c.currency.sp = Math.floor(cp / 10); c.currency.cp = cp % 10; c.currency.ep = 0;
}
const gpText = n => `${round(n).toLocaleString()} gp`;
function coinHtml(c) {
  const n = coinCount(c);
  return `Worth ${gpText(totalCp(c) / 100)} · ${n} coin${n === 1 ? '' : 's'} (${round(n / 50)} lb)`;
}

/* ---------- notes → list ---------- */
const WORDS = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, fifty: 50};
function parseNotes(text) {
  const out = [];
  for (let line of String(text || '').split('\n')) {
    line = line.replace(/^[\s•*–-]+/, '').trim();
    if (!line || /:$/.test(line) || /\(a\)/i.test(line)) continue; // headings and unresolved "(a) … or (b) …" choices
    line = line.replace(/^[^:,]{3,40}:\s*/, ''); // "Background equipment: …"
    for (let part of line.split(/,\s*(?:and\s+)?|\s+and\s+(?=(?:an?|\d+|one|two|three|four|five|ten|twenty)\s)/i)) {
      part = part.replace(/\s+containing\b.*$/i, '').replace(/\.$/, '').trim();
      if (/^any\s/i.test(part)) continue; // "any two simple weapons" is a choice, not an item
      let qty = 1, m;
      if ((m = part.match(/^(\d+)\s*[x×]?\s+(.+)$/i)) || (m = part.match(/^(an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|fifty)\s+(.+)$/i))) {
        qty = /^\d/.test(m[1]) ? +m[1] : WORDS[m[1].toLowerCase()]; part = m[2];
      }
      if ((m = part.match(/^(.+?)\s*(?:[x×]\s*(\d+)|\((\d+)\))$/i))) { part = m[1]; qty = +(m[2] || m[3]); }
      if (!find(part)) part = part.replace(/^(?:set|pair|bag|bundle|sticks?|flasks?|vials?|days?) of\s+/i, '').trim(); // but keep "Bag of Holding"
      const name = find(part) ? part : find(part.replace(/\s*\(.*?\)\s*/g, ' ').trim()) ? part.replace(/\s*\(.*?\)\s*/g, ' ').trim() : part;
      if (name && /[a-z]/i.test(name) && name.length < 60) out.push({name: find(name)?.name || name[0].toUpperCase() + name.slice(1), qty: qty || 1});
    }
  }
  return out;
}

/* ---------- sheet HTML ---------- */
function html(c) {
  const gear = c.gear || [], open = c.ui?.invOpen;
  const rows = gear.map((g, i) => ({g, i, eq: isEquipped(c, g)}));
  const groups = [['Equipped', rows.filter(r => r.eq && !r.g.stored)], ['Carried', rows.filter(r => !r.eq && !r.g.stored)], ['Stored (not carried)', rows.filter(r => r.g.stored)]];
  const row = ({g, i, eq}) => {
    const r = find(g.name), t = tracked(c, g), k = r?.kind || '';
    return `<div class="inv-row ${g.stored ? 'stored' : ''}">
      <button class="pipbtn" data-action="invequip" data-k="${i}" title="${eq ? 'Equipped / worn: click to take off' : 'Click to equip or wear'}${k === 'armor' || k === 'shield' ? ' (sets your AC)' : ''}">${eq ? '●' : '○'}</button>
      <button class="inv-name" data-action="invopen" data-k="${i}" title="Details">${esc(g.name)}${k === 'magic' || t ? ` <span title="${t ? 'Tracked on the Magic Items card' : 'Magic item'}">✨</span>` : ''}${t?.attuned ? ' <span class="hint">attuned</span>' : ''}</button>
      <span class="inv-qty"><button class="small" data-action="invqty" data-k="${i}" data-i="-1" title="One less">−</button>
        <input type="number" min="0" data-inv="${i}" data-f="qty" value="${num(g.qty)}" title="Quantity">
        <button class="small" data-action="invqty" data-k="${i}" data-i="1" title="One more">+</button></span>
      <span class="hint inv-wt" title="Total weight">${round(num(g.qty) * num(g.wt))} lb</span>
    </div>
    ${open === i ? `<div class="inv-detail">
      <div class="inv-fields">
        <label class="f"><span>Weight each (lb)</span><input type="number" min="0" step="any" data-inv="${i}" data-f="wt" value="${num(g.wt)}"></label>
        <label class="f"><span>Value each (gp)</span><input type="number" min="0" step="any" data-inv="${i}" data-f="cost" value="${num(g.cost)}"></label>
      </div>
      ${r ? `<div class="hint">${esc(r.cat)}${r.props ? ` · ${esc(r.props)}` : ''}</div>` : '<div class="hint">Not in the equipment lists: set the weight and value yourself.</div>'}
      <textarea data-inv="${i}" data-f="notes" rows="2" placeholder="Notes (where it came from, who it's for…)">${esc(g.notes)}</textarea>
      <div class="inv-btns">
        <label class="hint"><input type="checkbox" data-inv="${i}" data-f="stored" ${g.stored ? 'checked' : ''}> Stored (not carried)</label>
        ${t ? `<label class="hint"><input type="checkbox" data-inv="${i}" data-f="attuned" ${t.attuned ? 'checked' : ''}> Attuned</label>`
          : k === 'magic' ? `<button class="small" data-action="invtrack" data-k="${i}" title="Track charges and attunement on the Magic Items card">✨ Track</button>` : ''}
        ${k === 'weapon' && !c.attacks.some(a => key(a.name) === key(g.name)) ? `<button class="small" data-action="invattack" data-k="${i}" title="Add this weapon to Attacks">⚔ Add attack</button>` : ''}
        ${num(g.cost) ? `<button class="small" data-action="invsell" data-k="${i}" title="Sell one for half its value">Sell 1 (${gpText(num(g.cost) / 2)})</button>` : ''}
        <span class="spacer"></span>
        <button class="small bad" data-action="invrm" data-k="${i}" title="Remove from the list">✕ Remove</button>
      </div></div>` : ''}`;
  };
  return `<div class="inv-add"><input list="inv-names" data-inv-new placeholder="Add an item (type to search)…">
      <input type="number" min="1" value="1" data-inv-qty title="How many">
      <button class="small" data-action="invadd" title="Add to your inventory">+ Add</button>
      <button class="small" data-action="invbuy" title="Add it and pay the list price from your coins">Buy</button></div>
    ${!gear.length && String(c.inventory || '').trim() ? `<div class="mi-found"><span class="hint">Your gear is written in the notes box below.</span>
      <button class="small" data-action="invimport">⇩ Turn notes into list items</button></div>` : ''}
    ${gear.length ? groups.filter(([, l]) => l.length).map(([t, l]) => `<div class="sbk-lv">${t}</div>${l.map(row).join('')}`).join('') : '<div class="hint">No items yet.</div>'}
    <div class="inv-sum" data-d="invsum"></div>`;
}
function summaryHtml(c) {
  const s = status(c), value = (c.gear || []).reduce((t, g) => t + num(g.qty) * num(g.cost), 0);
  const pct = s.cap ? clamp(s.w / s.cap * 100, 0, 100) : 100, str = num(c.abilities.str), m = sizeMult(c);
  const marks = s.mode === 'variant' ? [5, 10].map(x => `<i style="left:${x / 15 * 100}%" title="${x}× STR"></i>`).join('') : '';
  return `<div class="inv-bar lvl${s.level}" title="Carrying capacity is STR × 15${m !== 1 ? ` × ${m} (size)` : ''}"><div style="width:${pct}%"></div>${marks}</div>
    <div class="inv-sumrow"><span>Carrying <b>${s.w}</b> / ${s.cap} lb</span>
      <select data-bind="encumbrance" title="Encumbrance rule"><option value="standard">Standard rule</option><option value="variant">Variant encumbrance</option><option value="off">Don't track weight</option></select></div>
    ${s.label ? `<div class="wwarn">⚠ ${esc(s.label)}.</div>` : s.mode === 'variant' ? `<div class="hint">Encumbered over ${5 * str * m} lb, heavily over ${10 * str * m} lb.</div>` : ''}
    <div class="hint">Items worth ${gpText(value)}. Coins count toward weight (50 per lb).</div>`;
}
function currencyHtml(c) {
  return `<div class="g5">${COINS.map(k => F(k.toUpperCase(), numIn('currency.' + k, 'min="0"'))).join('')}</div>
    <div class="hint" data-d="coinsum" style="margin-top:4px"></div>
    <div class="inv-pay"><input type="number" min="0" data-coin-amt placeholder="Amount">
      <select data-coin-unit>${COINS.map(k => `<option ${k === 'gp' ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <button class="small bad" data-action="coinpay" title="Pay this amount; change is made from bigger coins">Pay</button>
      <button class="small good" data-action="coinget" title="Add these coins">Receive</button>
      <button class="small" data-action="cointidy" title="Swap copper, silver and electrum for as few coins as possible">Tidy</button></div>`;
}

/* ---------- events ---------- */
function weaponAttack(c, name) {
  const wp = RULES.weapons.find(w => w.name === name), m = (wp.damage || '').match(/^(\d+d\d+|\d+)\s*(\w+)?/);
  const ranged = /ranged/i.test(wp.cat), finesse = /finesse/i.test(wp.props);
  const prof = String(c.proficiencies || '').toLowerCase(), firearm = /firearm/i.test(wp.cat);
  const cat = firearm ? 'firearm' : /martial/i.test(wp.cat) ? 'martial weapons' : 'simple weapons';
  // Tasha's: artificers are proficient with firearms when a campaign uses them
  const artificer = firearm && ClassRules.classes(c).some(k => k.name === 'Artificer');
  return {...blankAttack(), name: wp.name, ability: ranged ? 'dex' : finesse && mod(c, 'dex') > mod(c, 'str') ? 'dex' : 'str',
    prof: artificer || prof.includes(cat) || keys(wp.name).some(k => key(prof).includes(k)), damage: m ? m[1] : '', type: m?.[2] || ''};
}
function act(c, name, el) {
  const gear = c.gear ||= [], i = +el.dataset.k, g = gear[i];
  const amount = () => { const a = num(sheet.querySelector('[data-coin-amt]')?.value); return Number.isInteger(a) && a > 0 ? a * COIN[sheet.querySelector('[data-coin-unit]').value] : 0; };
  switch (name) {
    case 'invadd': case 'invbuy': {
      const inp = sheet.querySelector('[data-inv-new]'), v = inp?.value.trim(), qty = Math.max(1, num(sheet.querySelector('[data-inv-qty]')?.value) || 1);
      if (!v) return toast('Type an item name first');
      const r = find(v);
      if (name === 'invbuy') {
        const price = Math.round((r?.cost || 0) * qty * 100);
        if (!price) return toast(r ? `${r.name} has no list price. Use + Add, then Pay below.` : 'No list price for that item. Use + Add, then Pay below.');
        if (!pay(c, price)) return toast(`Not enough money: that costs ${gpText(price / 100)}`);
        toast(`Paid ${gpText(price / 100)}`);
      }
      const added = add(c, v, qty);
      if (added.length > 1) toast(`Unpacked ${r.name}: ${added.length} items`);
      else if (r?.kind === 'magic') toast(`${r.name} is also tracked on the Magic Items card`);
      break;
    }
    case 'invaddammo': add(c, el.dataset.k, 20); break;
    case 'invimport': {
      const have = new Set(gear.map(x => find(x.name)?.name || x.name));
      const list = parseNotes(c.inventory).filter(x => !have.has(x.name));
      if (!list.length) return toast('Nothing new found in the notes');
      if (!confirm(`Add these to your inventory list?\n\n${list.map(x => `${x.qty > 1 ? x.qty + ' × ' : ''}${x.name}`).join('\n')}\n\nPacks are unpacked into their contents. Your notes stay as they are; anything not recognised gets weight 0, which you can fix in its details.`)) return;
      list.forEach(x => add(c, x.name, x.qty));
      break;
    }
    case 'invopen': (c.ui ||= {}).invOpen = c.ui.invOpen === i ? null : i; break;
    case 'invqty': g.qty = Math.max(0, num(g.qty) + +el.dataset.i); break;
    case 'invequip': {
      const k = kindOf(g), r = find(g.name);
      if (k === 'armor') c.equip.armor = c.equip.armor === r.name ? '' : r.name;
      else if (k === 'shield') c.equip.shield = !c.equip.shield;
      else g.equipped = !g.equipped;
      if ((k === 'armor' || k === 'shield') && c.acMode === 'manual') toast('Your AC is set by hand. Untick "set AC by hand" under ⚙ armor to work it out from this.');
      break;
    }
    case 'invrm': {
      const k = kindOf(g);
      if (!confirm(`Remove ${g.name} from your inventory?`)) return;
      if (k === 'armor' && isEquipped(c, g)) c.equip.armor = '';
      if (k === 'shield' && isEquipped(c, g) && !gear.some((x, j) => j !== i && kindOf(x) === 'shield')) c.equip.shield = false;
      gear.splice(i, 1); c.ui.invOpen = null;
      break;
    }
    case 'invtrack': MagicItems.track(c, g.name); break;
    case 'invattack': c.attacks.push(weaponAttack(c, find(g.name).name)); toast(`${g.name} added to Attacks`); break;
    case 'invsell': {
      const cp = Math.floor(num(g.cost) * 100 / 2);
      g.qty = Math.max(0, num(g.qty) - 1);
      c.currency.gp = num(c.currency.gp) + Math.floor(cp / 100); c.currency.sp = num(c.currency.sp) + Math.floor(cp % 100 / 10); c.currency.cp = num(c.currency.cp) + cp % 10;
      toast(`Sold 1 ${g.name} for ${gpText(cp / 100)}`);
      break;
    }
    case 'invrecover': { const n = Math.floor(num(g.spent) / 2); g.qty = num(g.qty) + n; g.spent = 0; toast(`Recovered ${n} ${g.name}`); break; }
    case 'coinpay': { const a = amount(); if (!a) return toast('Enter a whole number of coins'); if (!pay(c, a)) return toast("You don't have enough money"); break; }
    case 'coinget': { const a = amount(); if (!a) return toast('Enter a whole number of coins'); const u = sheet.querySelector('[data-coin-unit]').value; c.currency[u] = num(c.currency[u]) + a / COIN[u]; break; }
    case 'cointidy': tidy(c); break;
    default: return;
  }
  save(c); renderSheet();
}
// Field edits in an item's row or details
function input(c, el) {
  const g = c.gear[+el.dataset.inv]; if (!g) return;
  const f = el.dataset.f;
  if (f === 'attuned') { const t = tracked(c, g); if (t) t.attuned = el.checked; }
  else if (f === 'stored') g.stored = el.checked;
  else if (f === 'notes') g.notes = el.value;
  else g[f] = Math.max(0, num(el.value));
  save(c);
}

return {find, add, ensure, make, datalist, html, summaryHtml, currencyHtml, coinHtml, status, speedAdjust, advMods,
  ammoLine, ammoHtml, useAmmo, pay, tidy, parseNotes, act, input, weight};
})();
