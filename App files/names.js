/* Random fantasy name generator. Names are built from syllable parts written for this app,
   flavoured per race. Uses rand() from index.html. */
const Names = (() => {
const pick = a => a[rand(a.length) - 1];
const STYLES = {
  Human: {
    first: [['Al', 'Bran', 'Cor', 'Ed', 'Gar', 'Hal', 'Is', 'Jor', 'Mar', 'Ren', 'Tam', 'Wil', 'El', 'Ro', 'Ser', 'Ly', 'Ka', 'Ma'],
            ['', 'a', 'en', 'ic', 'wyn', 'ric', 'da', 'eth', 'or', 'ian', 'ne', 'ra', 'lin', 'rel']],
    last: [['Ash', 'Black', 'Bright', 'Cold', 'Fair', 'Green', 'Hawk', 'Iron', 'Long', 'Oak', 'Red', 'Stone', 'Swift', 'Thorn', 'White', 'Wolf'],
           ['ford', 'wood', 'well', 'field', 'ridge', 'brook', 'hall', 'more', 'vale', 'by', 'cliff', 'shire']]},
  Dwarf: {
    first: [['Bar', 'Dor', 'Thor', 'Bal', 'Dur', 'Grun', 'Kor', 'Mor', 'Rur', 'Thra', 'Hel', 'Bryn', 'Vis', 'Ila', 'Brom', 'Kat'],
            ['in', 'ak', 'im', 'ur', 'dek', 'grim', 'rak', 'ga', 'na', 'dis', 'li', 'ra', 'gar', 'hild']],
    last: [['Battle', 'Coal', 'Deep', 'Fire', 'Gold', 'Granite', 'Hammer', 'Iron', 'Rock', 'Stone', 'Anvil', 'Bronze', 'Ember', 'Flint'],
           ['beard', 'forge', 'fist', 'hammer', 'helm', 'delve', 'shield', 'brow', 'axe', 'mantle', 'vein', 'hold']]},
  Elf: {
    first: [['Ael', 'Cael', 'Eli', 'Fae', 'Ith', 'Lia', 'Mel', 'Nae', 'Quel', 'Syl', 'Thal', 'Ara', 'Ery', 'Lor', 'Vae', 'Ilo'],
            ['ar', 'wyn', 'driel', 'anis', 'ion', 'thas', 'ria', 'sel', 'vir', 'iel', 'nor', 'lis', 'thea', 'ren']],
    last: [['Amber', 'Dawn', 'Moon', 'Silver', 'Star', 'Wind', 'Leaf', 'Mist', 'Sun', 'Night', 'Gold', 'Willow', 'Frost', 'River'],
           ['whisper', 'song', 'bloom', 'shade', 'gleam', 'fall', 'petal', 'brook', 'glade', 'light', 'veil', 'dancer']]},
  Halfling: {
    first: [['Ali', 'Bil', 'Cora', 'Fin', 'Lav', 'Mer', 'Per', 'Ros', 'Tob', 'Wel', 'Kel', 'Mil', 'Pip', 'Dar'],
            ['lo', 'by', 'die', 'ric', 'ie', 'ra', 'ton', 'ly', 'na', 'do', 'kin', 'wise']],
    last: [['Brush', 'Good', 'Green', 'High', 'Tea', 'Under', 'Thistle', 'Apple', 'Honey', 'Tall', 'Butter', 'Bramble'],
           ['gather', 'barrel', 'bottle', 'hill', 'leaf', 'foot', 'whistle', 'bough', 'dale', 'kettle', 'cup', 'meadow']]},
  Gnome: {
    first: [['Al', 'Bim', 'Dim', 'Fon', 'Nim', 'Orl', 'Ros', 'Sin', 'Zook', 'Bel', 'Tink', 'Fiz', 'Wob', 'Quib'],
            ['ble', 'wick', 'dle', 'kin', 'pip', 'zle', 'bo', 'nella', 'ny', 'ti', 'nock', 'bit']],
    last: [['Cog', 'Fizz', 'Gear', 'Tinker', 'Spark', 'Bolt', 'Wobble', 'Quill', 'Pebble', 'Button', 'Copper', 'Gizmo'],
           ['wick', 'whistle', 'spinner', 'sprocket', 'bottom', 'nozzle', 'fiddle', 'pocket', 'gadget', 'twist']]},
  Orc: {
    first: [['Gra', 'Kru', 'Mog', 'Ruk', 'Thok', 'Ur', 'Dor', 'Hruk', 'Vor', 'Zag', 'Bra', 'Sha', 'Gul', 'Yar'],
            ['nak', 'gash', 'dar', 'th', 'mag', 'rok', 'ga', 'ka', 'ug', 'ra', 'gul', 'zha']],
    last: [['Blood', 'Bone', 'Skull', 'Iron', 'Storm', 'Ash', 'Grim', 'Red', 'Black', 'War'],
           ['tusk', 'fang', 'maw', 'splitter', 'crusher', 'hide', 'howl', 'jaw', 'brand', 'scar']]},
  Dragonborn: {
    first: [['Ar', 'Bala', 'Dona', 'Ghe', 'Kriv', 'Med', 'Nad', 'Pan', 'Shed', 'Tor', 'Vex', 'Zor', 'Sor', 'Ulx'],
            ['jhan', 'sar', 'aar', 'esh', 'inn', 'rash', 'dar', 'ith', 'ax', 'ra', 'vyre', 'thos']],
    last: [['Vor', 'Thar', 'Kres', 'Ilv', 'Dro', 'Mash', 'Zan', 'Ghar', 'Yev', 'Sor'],
           ['nax', 'thar', 'vosh', 'rinn', 'kesh', 'vyr', 'darr', 'ixar', 'ulth', 'emar']]},
  Tiefling: {
    first: [['Ak', 'Bar', 'Dam', 'Kal', 'Lev', 'Mor', 'Ner', 'Ska', 'Zar', 'Cri', 'Ori', 'Vel', 'Xan', 'Lil'],
            ['menth', 'akor', 'aia', 'lith', 'is', 'ana', 'eth', 'vos', 'ria', 'ash', 'zeth', 'oth']],
    virtue: ['Hope', 'Ember', 'Sorrow', 'Vigil', 'Quiet', 'Reverie', 'Glory', 'Wander', 'Solace', 'Mercy', 'Ruin', 'Whisper', 'Dirge', 'Promise'],
    last: [['Ash', 'Cinder', 'Night', 'Brim', 'Hollow', 'Shadow', 'Ember', 'Grave'],
           ['heart', 'thorn', 'veil', 'flame', 'mark', 'brand', 'song', 'horn']]},
};
const STYLE_OF = {Elf: 'Elf', 'Half-Elf': 'Elf', Dwarf: 'Dwarf', Halfling: 'Halfling', Gnome: 'Gnome', 'Half-Orc': 'Orc', Orc: 'Orc',
  Human: 'Human', Dragonborn: 'Dragonborn', Tiefling: 'Tiefling'};

// Guess a style from a race name like "Wood Elf" or "Half Orc (Mark of Finding)"
function styleFor(race) {
  const r = String(race || '').toLowerCase().replace(/ /g, '-');
  const k = Object.keys(STYLE_OF).find(x => r.includes(x.toLowerCase()));
  return k ? STYLE_OF[k] : '';
}
function generate(style) {
  const s = STYLES[style] || STYLES[pick(Object.keys(STYLES))];
  const first = s.virtue && rand(3) === 1 ? pick(s.virtue) : pick(s.first[0]) + pick(s.first[1]);
  const last = pick(s.last[0]) + pick(s.last[1]);
  return `${first} ${last}`;
}
return {styles: Object.keys(STYLES), styleFor, generate};
})();
