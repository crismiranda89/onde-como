// Pesquisa do guia: prato + terra + nome, com tolerância a gralhas.
export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Cada família: nome a mostrar, radicais que a apanham, desenho.
export const FAMILIES = [
  ['Francesinha', ['francesinha'], 'francesinha'], ['Bacalhau', ['bacalhau', 'pataniscas'], 'bacalhau'],
  ['Prego', ['prego'], 'prego'], ['Polvo', ['polvo'], 'polvo'], ['Posta', ['posta'], 'posta'],
  ['Arroz de cabidela', ['cabidela'], 'cabidela'],
  ['Marisco', ['marisco', 'camarao', 'ameijoa', 'gamba', 'lagosta', 'sapateira'], 'marisco'],
  ['Pizza', ['pizza'], 'pizza'], ['Hambúrguer', ['hamburguer', 'burger'], 'burger'],
  ['Sushi', ['sushi', 'sashimi', 'nigiri', 'omakase'], 'sushi'], ['Bifana', ['bifana'], 'prego'],
  ['Cachorro', ['cachorr'], 'prego'], ['Sandes', ['sandes'], 'prego'], ['Leitão', ['leitao'], 'posta'],
  ['Anho e cabrito', ['anho', 'cabrit', 'borrego'], 'posta'], ['Vitela', ['vitela'], 'posta'], ['Bife', ['bife'], 'posta'],
  ['Picanha', ['picanha'], 'posta'], ['Rojões', ['rojoes'], 'posta'], ['Costela', ['costel'], 'posta'],
  ['Cozido', ['cozido'], 'cabidela'], ['Arroz de pato', ['arroz de pato'], 'cabidela'], ['Tripas', ['tripas'], 'cabidela'],
  ['Alheira', ['alheira'], 'posta'], ['Lampreia', ['lampreia'], 'cabidela'], ['Moelas', ['moelas'], 'cabidela'],
  ['Peixe grelhado', ['peixe'], 'bacalhau'], ['Tamboril', ['tamboril'], 'cabidela'], ['Massa', ['massa', 'carbonara'], 'mesa'],
  ['Petiscos', ['petisco'], 'mesa'], ['Pastel de nata', ['nata', 'pastel de nata'], 'mesa'],
].map(([name, stems, art]) => ({ name, stems, art }));

const SOFT = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas num numa e ou com para pra por ao aos quero queria comer apetece me melhor melhores bom boa bons boas ' +
  'restaurante restaurantes casa casas sitio onde como perto mim aqui tasco tasca tascas tascos barato tradicional que arroz fresco fresca').split(' '));
const hit = (text, stem) => (' ' + text).includes(' ' + stem);

function near(a, b, max) {           // distância de edição, com corte
  if (Math.abs(a.length - b.length) > max || a[0] !== b[0]) return false;
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length] <= max;
}
export function km(a, b) {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2);
  return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y));
}

export function build(rows, places) {
  const items = rows.map(r => ({ ...r, n: norm(r.name), c: norm(r.city), d: r.dishes.map(norm) }));
  const towns = new Map();
  for (const i of items) if (i.c && !/zonas|outras/.test(i.c)) towns.set(i.c, { key: i.c, name: i.city, lat: i.lat, lng: i.lng });
  for (const [name, lat, lng] of places) towns.set(norm(name), { key: norm(name), name, lat, lng });
  const regions = new Map([...new Set(rows.map(r => r.region))].filter(r => r !== 'Lisboa').map(r => [norm(r), r]));
  regions.set('minho', 'Norte');
  // Sem coordenadas próprias: usa o centro da terra e marca como aproximado.
  for (const i of items) if (!i.lat) { const t = towns.get(i.c); if (t?.lat) { i.lat = t.lat; i.lng = t.lng; i.approx = 1; } }
  return { items, towns, regions };
}
const quality = i => (i.top ? 8 : 0) + (i.dishes.length ? 3 : 0) + (i.local ? 2 : 0) + Math.min(i.count, 4) / 2;
const place = (i, from) => ({ ...i, km: from && i.lat ? km(from, i) : undefined });
const dist = i => (i.km ?? 60) + (i.approx ? 1 : 0);
const byBoth = (a, b) => dist(a) - quality(a) - dist(b) + quality(b);

export const around = (ix, from, radius = 15) => ix.items.filter(i => i.lat).map(i => place(i, from)).filter(i => i.km <= radius).sort(byBoth);

export function artOf(i, wanted = []) {
  const all = [...wanted, ...FAMILIES];
  for (const f of wanted) if (f.stems.some(s => hit(i.n, s) || i.d.some(d => hit(d, s)))) return f.art;
  for (const f of all) if (f.stems.some(s => hit(i.n, s))) return f.art;
  for (const d of i.d) for (const f of all) if (f.stems.some(s => hit(d, s))) return f.art;
  return 'mesa';
}

export function search(ix, text, from) {
  let q = norm(text);
  const out = { dishes: [], town: null, region: null, names: [], fixed: [], unknown: [], items: [], mode: '' };
  const take = s => { q = (' ' + q + ' ').replace(' ' + s + ' ', ' ').trim(); };
  for (const f of FAMILIES) if (f.stems.some(s => hit(q, s))) {
    out.dishes.push(f);
    for (const s of f.stems) q = s.includes(' ') ? q.replace(s, '') : q.split(' ').filter(w => !w.startsWith(s)).join(' ');
  }
  const longest = [...ix.towns.values()].sort((a, b) => b.key.length - a.key.length);
  out.town = longest.find(t => t.key.length > 2 && (' ' + q + ' ').includes(' ' + t.key + ' ')) || null;
  if (out.town) take(out.town.key);
  else for (const [k, r] of ix.regions) if ((' ' + q + ' ').includes(' ' + k + ' ')) { out.region = r; take(k); break; }
  const left = q.split(' ').filter(w => w && !SOFT.has(w));
  let names = [];
  for (const w of left) {
    if (ix.items.some(i => hit(i.n, w)) || ix.items.some(i => i.d.some(d => hit(d, w)))) { names.push(w); continue; }
    const max = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;
    const f = max && FAMILIES.find(f => f.stems.some(s => near(w, s, max)));
    if (f) { if (!out.dishes.includes(f)) out.dishes.push(f); out.fixed.push([w, f.name]); continue; }
    const t = max && !out.town && longest.find(t => near(w, t.key, max));
    if (t) { out.town = t; out.fixed.push([w, t.name]); continue; }
    out.unknown.push(w);
  }
  const wantsNear = /perto|aqui/.test(norm(text));
  if (!out.dishes.length && !out.town && !out.region && !names.length) {
    if (wantsNear && from) { out.items = around(ix, from); out.mode = 'near'; }
    return out;
  }
  const dishOk = i => !out.dishes.length || out.dishes.some(f => f.stems.some(s => i.d.some(d => hit(d, s)) || hit(i.n, s)));
  // Palavras como «lagareiro» afinam o prato, mas não o eliminam.
  const words = i => names.filter(w => hit(i.n, w) || i.d.some(d => hit(d, w))).length;
  let list = ix.items.filter(dishOk);
  if (names.length) {
    const strict = list.filter(i => words(i) === names.length);
    if (out.dishes.length) list.sort((a, b) => words(b) - words(a)); else list = strict;
  }
  const centre = out.town?.lat ? out.town : from;
  list = list.map(i => place(i, centre));
  if (out.region) list = list.filter(i => i.region === out.region);
  if (out.town) {
    const inTown = list.filter(i => i.c === out.town.key || (' ' + i.c + ' ').includes(' ' + out.town.key + ' '));
    out.exact = inTown.length;
    list = inTown.length ? inTown : list.filter(i => i.km <= 40);
  }
  out.names = names;
  out.items = list.sort((a, b) => (out.dishes.length ? words(b) - words(a) : 0) || byBoth(a, b));
  out.mode = 'search';
  return out;
}

export function complete(ix, text) {
  const q = norm(text), last = q.split(' ').at(-1), out = [];
  if (last.length < 2) return out;
  const count = f => ix.items.filter(i => i.d.some(d => f.stems.some(s => hit(d, s)))).length;
  for (const f of FAMILIES) if (norm(f.name).startsWith(q) || f.stems.some(s => s.startsWith(last))) out.push([f.name, count(f) + ' casas', f.name]);
  for (const t of ix.towns.values()) if (t.key.startsWith(last) && last.length > 2 && ix.items.some(i => i.c === t.key)) {
    const before = text.trim().split(/\s+/).slice(0, -1).join(' ');
    out.push([(before ? before + ' ' : '') + t.name, 'Localidade', (before ? before + ' ' : '') + t.name]);
  }
  if (q.length > 2) for (const i of ix.items) if (i.n.startsWith(q)) out.push([i.name, i.city, i.name]);
  return out.slice(0, 5);
}
