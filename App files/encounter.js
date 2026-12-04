/* Combat helper: initiative order and rounds, your action / bonus action / reaction / movement each turn,
   and durations that count down (effects, conditions, concentration) and expire on their own.
   c.combat = {on, begun, round, cur (combatant id), order: [{id, name, init, hp, me}], used: {action, bonus, reaction, move, dash}}
   Timers: effect.dur, c.condDur[condition], c.concentration.dur = {left (rounds), ends: 'start' | 'end', skip}.
   A timer counts down at the start (or end) of your turns, or when time passes (rests, "time passes").
   Uses Combat, RULES and globals from index.html. */
const Encounter = (() => {
const ACTIONS = ['Attack', 'Cast a Spell', 'Dash', 'Disengage', 'Dodge', 'Help', 'Hide', 'Ready', 'Search', 'Use an Object'];
const UNIT = {round: 1, minute: 10, hour: 600, day: 14400}; // in 6-second rounds
const freshUsed = () => ({action: false, bonus: false, reaction: false, move: 0, dash: false});

/* ---------- order and turns ---------- */
const enc = c => c.combat ||= {on: false, begun: false, round: 0, cur: '', order: [], used: freshUsed()};
const sorted = c => [...enc(c).order].sort((a, b) => (b.init ?? -99) - (a.init ?? -99));
const me = c => enc(c).order.find(x => x.me);
const myTurn = c => !!(c.combat?.on && c.combat.begun && me(c)?.id === c.combat.cur);

function start(c) {
  c.combat = {on: true, begun: false, round: 1, cur: '', order: [{id: uid(), name: c.name, init: null, me: true}], used: freshUsed()};
}
function begin(c) {
  const e = enc(c), first = sorted(c)[0];
  e.begun = true; e.cur = first.id;
  if (first.me) startTurn(c);
}
function step(c, dir) {
  const e = enc(c), list = sorted(c);
  let i = list.findIndex(x => x.id === e.cur);
  if (dir > 0 && myTurn(c)) endTurn(c);
  i += dir;
  if (i >= list.length) { i = 0; e.round++; }
  if (i < 0) { i = list.length - 1; e.round = Math.max(1, e.round - 1); }
  e.cur = list[i].id;
  if (dir > 0 && list[i].me) startTurn(c);
}
function startTurn(c) {
  c.combat.used = freshUsed();
  tick(c, 'start');
  toast(`Round ${c.combat.round}: your turn!${num(c.hp.current) <= 0 ? ' You are at 0 HP: roll a death save.' : ''}`);
}
const endTurn = c => tick(c, 'end');

/* ---------- timers ---------- */
function rounds(spellName) {
  const sp = RULES.spells.find(s => s.name.toLowerCase() === String(spellName).toLowerCase());
  const m = String(sp?.duration || '').match(/(\d+)\s*(round|minute|hour|day)/i);
  return m ? +m[1] * UNIT[m[2].toLowerCase()] : null;
}
// 'sn' = until the start of your next turn, 'en' = until the end of your next turn, or a number of rounds
function make(c, v) {
  if (v === 'sn') return {left: 1, ends: 'start'};
  if (v === 'en') return {left: 1, ends: 'end', skip: myTurn(c)}; // on your own turn, "next turn" isn't this one
  // Started on someone else's turn: your next turn comes before a full round has gone by, so count one extra
  const extra = num(v) > 1 && c.combat?.on && c.combat.begun && !myTurn(c) ? 1 : 0;
  return num(v) > 0 ? {left: num(v) + extra, ends: 'start'} : null;
}
// Default duration for a new effect: the preset's own (Rage, Shield…) or the spell's
function initDur(c, e, spell = e.name) {
  if (e.mine || e.permanent) return e;
  const p = Combat.presetFor(e.name)?.lasts ?? rounds(spell);
  const d = p != null ? make(c, p) : null;
  if (d) e.dur = d; else delete e.dur;
  return e;
}
const concDur = (c, spell) => make(c, rounds(spell));

function timers(c) {
  const out = [];
  (c.effects || []).forEach(e => { if (e.dur) out.push({label: e.name, dur: e.dur, expire: () => { c.effects = c.effects.filter(x => x !== e); }}); });
  for (const [k, d] of Object.entries(c.condDur || {})) {
    if (!c.conditions[k]) { delete c.condDur[k]; continue; }
    out.push({label: k, dur: d, expire: () => { c.conditions[k] = false; delete c.condDur[k]; }});
  }
  if (c.wildShape?.on && c.wildShape.dur) out.push({label: `${c.wildShape.form.name} form`, dur: c.wildShape.dur, expire: () => Companions.revert(c, 'Wild Shape ran out')});
  if (c.concentration?.dur) out.push({label: `Concentration on ${c.concentration.spell}`, dur: c.concentration.dur,
    expire: () => Combat.endConcentration(c, `${c.concentration.spell} ran out`)});
  return out;
}
// phase: 'start' / 'end' of your turn, or 'time' (n rounds pass)
function tick(c, phase, n = 1) {
  const ended = [];
  for (const t of timers(c)) {
    const d = t.dur;
    if (phase !== 'time' && d.ends !== phase) continue;
    if (phase === 'end' && d.skip) { d.skip = false; continue; }
    d.left -= n;
    if (d.left <= 0) { t.expire(); ended.push(t.label); }
  }
  if (ended.length) {
    state.log.unshift({label: `⏳ Ended: ${ended.join(', ')}`, expr: '', total: '⏳', parts: [], nat: null, adv: 0, t: Date.now()});
    saveSettings(); renderLog(); toast(`Ended: ${ended.join(', ')}`);
  }
  return ended;
}
// Time passes outside the turn order (or a rest): every timer counts down by n rounds
function pass(c, n) { return tick(c, 'time', n); }

function left(d) {
  if (!d) return '';
  if (d.left === 1 && d.ends === 'start') return 'until your next turn';
  if (d.left === 1 && d.ends === 'end') return 'until the end of your next turn';
  const n = d.left;
  if (n <= 10 || n % 10) return `${n} round${n === 1 ? '' : 's'}`;
  if (n < 600) return `${n / 10} min`;
  const h = Math.floor(n / 600), m = n % 600 / 10;
  return `${h} h${m ? ` ${m} min` : ''}`;
}
// Duration picker for an effect ('eff:<i>'), a condition ('cond:<name>') or concentration ('conc')
function durHtml(target, d) {
  const opts = [['', 'Until removed'], ['sn', 'Until your next turn'], ['en', 'Until end of your next turn'], ['1', '1 round'],
    ['10', '1 minute'], ['100', '10 minutes'], ['600', '1 hour'], ['4800', '8 hours'], ['custom', 'Rounds…']];
  return `<select class="dur-sel" data-dur="${esc(target)}" title="How long it lasts (counts down on your turns)">
    ${d ? `<option value="keep" selected>⏳ ${esc(left(d))}</option>` : ''}
    ${opts.map(([v, l]) => `<option value="${v}" ${!d && !v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
}
function setDur(c, target, v) {
  if (v === 'keep') return;
  if (v === 'custom') { v = prompt('How many rounds? (10 rounds = 1 minute)', '10'); if (v == null) return; }
  const d = make(c, v), [k, name] = target.split(/:(.*)/);
  if (k === 'eff') { const e = c.effects[+name]; if (!e) return; if (d) e.dur = d; else delete e.dur; }
  if (k === 'cond') { c.condDur ||= {}; if (d) c.condDur[name] = d; else delete c.condDur[name]; }
  if (k === 'conc' && c.concentration) { if (d) c.concentration.dur = d; else delete c.concentration.dur; }
}

/* ---------- turn economy ---------- */
// Mark the action a spell takes ("1 bonus action", "1 reaction, which you take…")
function spend(c, time) {
  if (!c.combat?.on) return;
  const t = String(time || '').toLowerCase(), k = /bonus/.test(t) ? 'bonus' : /reaction/.test(t) ? 'reaction' : /^1 action/.test(t) ? 'action' : '';
  if (k) c.combat.used[k] = true;
}
function budget(c) { const s = effSpeed(c).v; return c.combat?.used?.dash ? s * 2 : s; }

/* ---------- sheet HTML ---------- */
function timersHtml(c) {
  const list = timers(c);
  return list.length ? `<div class="enc-timers">${list.map(t => `<span class="chip" title="Counts down ${t.dur.ends === 'end' ? 'at the end' : 'at the start'} of your turns">⏳ ${esc(t.label)}: ${esc(left(t.dur))}</span>`).join('')}</div>` : '';
}
function html(c) {
  const e = enc(c);
  if (!e.on) return `<div class="enc-idle"><button class="small primary" data-action="encstart" title="Start an initiative order">⚔ Start combat</button>
      <span class="spacer"></span><label class="hint">Time passes <select data-enc-pass title="Count down durations outside combat">
        <option value="">…</option><option value="1">1 round</option><option value="10">1 minute</option><option value="100">10 minutes</option>
        <option value="600">1 hour</option><option value="4800">8 hours</option></select></label></div>
    ${timersHtml(c)}`;
  const list = sorted(c), cur = list.find(x => x.id === e.cur), mine = me(c), u = e.used || freshUsed();
  return `<div class="enc-head"><b>Round ${e.round}</b>
      ${!e.begun ? '<span class="hint">Roll initiative and add the other combatants, then begin.</span>'
        : myTurn(c) ? '<span class="enc-you">Your turn</span>' : `<span>${esc(cur?.name || '?')}'s turn</span>`}</div>
    <div class="enc-order">${list.map(x => `<div class="enc-row ${x.id === e.cur && e.begun ? 'on' : ''} ${x.me ? 'me' : ''}">
        <span class="enc-mark">${x.id === e.cur && e.begun ? '▶' : ''}</span>
        <button class="enc-nm" data-action="encset" data-k="${x.id}" title="Make it this combatant's turn (durations don't count down)">${esc(x.me ? c.name : x.name)}</button>
        ${x.me ? `<span class="hint enc-hp">${num(c.hp.current)} HP</span>` : `<input class="enc-hp" type="number" data-cmb="${x.id}" data-f="hp" value="${x.hp ?? ''}" placeholder="HP" title="Hit points (optional)">`}
        <input class="enc-init" type="number" data-cmb="${x.id}" data-f="init" value="${x.init ?? ''}" placeholder="Init" title="Initiative">
        ${x.me ? '<span class="enc-x"></span>' : `<button class="small bad enc-x" data-action="encrm" data-k="${x.id}" title="Remove">✕</button>`}</div>`).join('')}</div>
    <div class="enc-add"><input data-enc-name placeholder="Add an enemy or ally…"><input type="number" data-enc-init placeholder="Init" title="Their initiative">
      <button class="small" data-action="encadd">+ Add</button></div>
    <div class="enc-btns">
      <button class="small ${mine?.init == null ? 'primary' : ''}" data-action="encinit" title="Roll your initiative (bonuses and advantage applied)">🎲 Initiative</button>
      <span class="spacer"></span>
      ${e.begun ? `<button class="small" data-action="encprev" title="Back one turn (durations don't change)">◀</button>
        <button class="small primary" data-action="encnext">Next turn ▶</button>` : '<button class="small primary" data-action="encbegin">Begin round 1</button>'}
      <button class="small bad" data-action="encend">End</button></div>
    <div class="enc-econ ${myTurn(c) ? '' : 'idle'}">
      ${myTurn(c) && num(c.hp.current) <= 0 && !c.down?.dead && !c.down?.stable ? '<button class="small primary" data-action="deathsave">💀 Roll death save</button>' : ''}
      <div class="enc-chks">${[['action', 'Action'], ['bonus', 'Bonus action'], ['reaction', 'Reaction']].map(([k, l]) =>
        `<label class="enc-chk ${u[k] ? 'used' : ''}"><input type="checkbox" data-turn="${k}" ${u[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
      <div class="enc-move"><span class="hint">Movement</span>
        <input type="number" min="0" step="5" data-turn="move" value="${num(u.move)}"> / <b>${budget(c)}</b> ft${u.dash ? ' <span class="hint">(dashing)</span>' : ''}
        <button class="small" data-action="encmove" data-k="5">+5</button><button class="small" data-action="encmove" data-k="10">+10</button></div>
      <div class="enc-acts">${ACTIONS.map(a => `<button class="chip" data-action="encact" data-k="${a}">${a}</button>`).join('')}</div>
      <div class="hint">${myTurn(c) ? 'Action, bonus action, movement and reaction reset at the start of your turn.' : 'Your reaction can be used on other turns.'}</div>
    </div>
    ${timersHtml(c)}`;
}

/* ---------- events ---------- */
// Roll through the sheet's roll path so advantage, effects and conditions apply
const sheetRoll = (roll, label, kind) => rollFromSheet({dataset: {roll, label, kind}});
function action(c, a) {
  const u = c.combat.used;
  if (u.action && a !== 'Attack') toast('You already used your action this turn (marked anyway).');
  u.action = true;
  switch (a) {
    case 'Dash': u.dash = true; break;
    case 'Dodge': case 'Disengage': {
      const p = a === 'Dodge' ? Combat.presetFor('Dodge') : {name: 'Disengage', note: "Your movement doesn't provoke opportunity attacks this turn."};
      c.effects = (c.effects || []).filter(x => x.name !== p.name);
      c.effects.push({...JSON.parse(JSON.stringify(p)), dur: make(c, 'sn')});
      break;
    }
    case 'Hide': sheetRoll('1d20' + fmt(skillBonus(c, 'stealth')), 'Hide — Stealth', 'check:stealth'); break;
    case 'Search': sheetRoll('1d20' + fmt(skillBonus(c, 'perception')), 'Search — Perception', 'check:perception'); break;
  }
  if (!['Hide', 'Search'].includes(a)) {
    state.log.unshift({label: `Action: ${a}`, expr: '', total: '⚔', parts: [], nat: null, adv: 0, t: Date.now()});
    saveSettings(); renderLog();
  }
}
function act(c, name, el) {
  const e = enc(c), k = el.dataset.k;
  switch (name) {
    case 'encstart': start(c); break;
    case 'encinit': {
      const r = sheetRoll('1d20' + fmt(initBonus(c)), 'Initiative', 'check:init');
      if (!r) return;
      (me(c) || e.order[e.order.push({id: uid(), name: c.name, init: null, me: true}) - 1]).init = r.total;
      break;
    }
    case 'encadd': {
      const n = sheet.querySelector('[data-enc-name]').value.trim(), iv = sheet.querySelector('[data-enc-init]').value;
      if (!n) return toast('Type a name first');
      // "Goblin x3" adds Goblin 1, Goblin 2, Goblin 3
      const m = n.match(/^(.+?)\s*[x×]\s*(\d+)$/), count = m ? Math.min(20, +m[2]) : 1, base = m ? m[1] : n;
      for (let j = 1; j <= count; j++) e.order.push({id: uid(), name: count > 1 ? `${base} ${j}` : base, init: iv === '' ? null : num(iv), hp: null});
      break;
    }
    case 'encrm': {
      if (e.cur === k && e.begun) { const l = sorted(c), i = l.findIndex(x => x.id === k); e.cur = l[(i + 1) % l.length].id; }
      e.order = e.order.filter(x => x.id !== k);
      break;
    }
    case 'encset': if (!e.begun) return; e.cur = k; break;
    case 'encbegin': if (me(c)?.init == null && !confirm("You haven't rolled initiative. Begin anyway?")) return; begin(c); break;
    case 'encnext': step(c, 1); break;
    case 'encprev': step(c, -1); break;
    case 'encend':
      if (!confirm('End combat? Durations keep their time left; use "Time passes" or a rest to run them down.')) return;
      c.combat = {on: false, begun: false, round: 0, cur: '', order: [], used: freshUsed()};
      break;
    case 'encmove': e.used.move = num(e.used.move) + num(k); if (e.used.move > budget(c)) toast(`That's more than your ${budget(c)} ft of movement`); break;
    case 'encact': action(c, k); break;
    default: return;
  }
  save(c); renderSheet();
}
// Field edits: turn economy checkboxes / movement, combatant HP and initiative, "time passes"
function input(c, el) {
  const e = enc(c);
  if (el.dataset.turn) { e.used[el.dataset.turn] = el.type === 'checkbox' ? el.checked : Math.max(0, num(el.value)); save(c); return el.type === 'checkbox'; }
  if (el.dataset.cmb) {
    const x = e.order.find(o => o.id === el.dataset.cmb); if (!x) return false;
    x[el.dataset.f] = el.value === '' ? null : num(el.value);
    save(c); return false;
  }
  if (el.dataset.encPass !== undefined && el.value) { const what = el.selectedOptions[0].text; if (!pass(c, num(el.value)).length) toast(`${what} passed`); save(c); return true; }
  return false;
}

return {html, act, input, initDur, concDur, setDur, durHtml, tick, pass, spend, left, timers, myTurn};
})();
