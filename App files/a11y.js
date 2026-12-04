/* Accessibility helpers that keep working however the sheet is redrawn:
   - names for icon-only buttons and unlabelled fields (screen readers, voice control), worked out from the element's
     title, roll label or the text around it, after every change to the page;
   - dialogs marked as dialogs, focus moved into a dialog when it opens, and Escape closes the topmost one;
   - a visible focus outline for keyboard users (wizard.css). Uses globals from index.html. */
const A11y = (() => {
const meaningful = s => /[a-z]{2,}/i.test(s || '');
const FIELD_NAMES = {effPreset: 'Add an effect', compTpl: 'Companion type', compBeast: 'Beast', coinUnit: 'Coin type', coinAmt: 'Coin amount',
  smLevel: 'Spell level', smShow: 'Which spells to show', smq: 'Search spells', encPass: 'Time passes', encName: 'Combatant name', encInit: 'Combatant initiative',
  invNew: 'Item to add', invQty: 'How many', wsForm: 'Beast form', toolNew: 'Tool to add', langNew: 'Language to add', featNew: 'Feat to add'};
const BIND_NAMES = {speed: 'Speed in feet', xp: 'Experience points', initMisc: 'Extra initiative bonus', inspiration: 'Inspiration points', ac: 'Armor class',
  'hp.current': 'Current hit points', 'hp.max': 'Maximum hit points', 'hp.temp': 'Temporary hit points', encumbrance: 'Encumbrance rule', alignment: 'Alignment'};
const PIP = {ds: el => `Death save ${el.dataset.k === 's' ? 'success' : 'failure'} ${+el.dataset.i + 1}`,
  slot: el => `Level ${+el.dataset.k + 1} spell slot ${+el.dataset.i + 1}`, pactslot: el => `Pact slot ${+el.dataset.i + 1}`,
  resuse: el => `${el.dataset.k.split(':').pop()} use ${+el.dataset.i + 1}`, featluck: el => `Luck point ${+el.dataset.i + 1}`};

function nameButton(b) {
  if (b.hasAttribute('aria-label') && !b.dataset.a11y) return;
  const text = b.textContent.trim();
  let label = '';
  if (PIP[b.dataset.action]) label = PIP[b.dataset.action](b);
  else if (b.dataset.roll && b.dataset.label) label = `Roll ${b.dataset.label}${text ? ` (${text})` : ''}`;
  else if (meaningful(text)) return;
  else if (b.title) label = b.title;
  else if (/^✕$/.test(text)) label = 'Remove';
  if (label && b.getAttribute('aria-label') !== label) { b.setAttribute('aria-label', label); b.dataset.a11y = '1'; }
}
function nameField(f) {
  if (f.getAttribute('aria-label') || f.closest('label') || (f.id && document.querySelector(`label[for="${CSS.escape(f.id)}"]`))) return;
  const ds = f.dataset, bind = ds.bind || '';
  let label = f.title || f.placeholder || BIND_NAMES[bind] || Object.keys(ds).map(k => FIELD_NAMES[k]).find(Boolean) || '';
  if (!label && /^abilities\.(\w+)$/.test(bind)) label = `${ABIL_NAME[bind.split('.')[1]]} score`;
  if (!label && /^spell\.slots\.(\d)\.max$/.test(bind)) label = `Level ${+bind.split('.')[2] + 1} spell slots`;
  if (!label && ds.res) label = `${ds.res.split(':').pop()} uses left`;
  if (!label && ds.f) label = {hp: 'Hit points', charges: 'Charges', max: 'Maximum charges', qty: 'Quantity', init: 'Initiative', notes: 'Notes'}[ds.f] || ds.f;
  if (!label) label = f.closest('.stat, .abil, .row, .f, .slot')?.querySelector('.lbl, .nm, span')?.textContent.trim() || '';
  if (label) f.setAttribute('aria-label', label);
}

/* ---------- dialogs ---------- */
const OWN_ESCAPE = ['castModal', 'spellModal', 'spellMgr']; // these close themselves on Escape
function openDialogs() {
  const out = [...document.querySelectorAll('[id$="Modal"].open, #spellMgr.open')];
  if (document.body.classList.contains('wiz-open')) out.push(document.getElementById('wiz'));
  if (document.body.classList.contains('lvl-open')) out.push(document.getElementById('lvl'));
  return out.filter(Boolean).sort((a, b) => (+getComputedStyle(b).zIndex || 0) - (+getComputedStyle(a).zIndex || 0));
}
const seenOpen = new Set();
function dialogs() {
  const open = openDialogs();
  for (const d of open) {
    if (!d.getAttribute('role')) {
      d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    }
    const h = d.querySelector('h2, h3'); if (h) d.setAttribute('aria-label', h.textContent.trim());
    if (!seenOpen.has(d)) { // just opened: move focus inside unless the user is already there
      seenOpen.add(d);
      if (!d.contains(document.activeElement)) setTimeout(() => d.querySelector('input:not([type=hidden]), select, textarea, button:not([disabled])')?.focus({preventScroll: true}), 0);
    }
  }
  for (const d of [...seenOpen]) if (!open.includes(d)) seenOpen.delete(d);
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const top = openDialogs()[0];
  if (!top || OWN_ESCAPE.includes(top.id)) return;
  const close = [...top.querySelectorAll('button')].find(b => Object.values(b.dataset).includes('close'));
  if (close) close.click(); else top.classList.remove('open');
});

// Re-run after the page changes (batched; a timer rather than requestAnimationFrame so it also runs in background tabs)
let queued = false;
function pass() {
  queued = false;
  document.querySelectorAll('button').forEach(nameButton);
  document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach(nameField);
  dialogs();
}
new MutationObserver(() => { if (!queued) { queued = true; setTimeout(pass, 30); } })
  .observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-roll']});

return {pass};
})();
