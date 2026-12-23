import { build, around, search, complete, artOf, norm } from './search.js';
import { sprite, dish } from './art.js';

const $ = s => document.querySelector(s), root = document.documentElement;
const VERSIONS = [['Verde', '#edf0e3'], ['Tomate', '#c8321b'], ['Mesa', '#17479e'], ['Noite', '#0c1613'], ['Lata', '#f4b6a4']];
// A ordem é a dos pratos na mesa giratória.
const EXAMPLES = [['Francesinha no Porto', 'Francesinha', 'francesinha'], ['Bacalhau num tasco', 'Bacalhau', 'bacalhau'], ['O melhor prego', 'Prego', 'prego'], ['Polvo à lagareiro', 'Polvo', 'polvo'],
  ['Posta mirandesa', 'Posta', 'posta'], ['Arroz de cabidela', 'Cabidela', 'cabidela'], ['Marisco fresco', 'Marisco', 'marisco'], ['Uma pizza em Braga', 'Pizza', 'pizza']];
const TOWNS = ['Porto', 'Lisboa', 'Braga', 'Guimarães', 'Coimbra', 'Aveiro', 'Viseu', 'Leiria', 'Setúbal', 'Évora', 'Faro', 'Funchal'];
const PAGE = 6, calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } } };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const casas = n => n === 1 ? '1 casa' : n + ' casas';

let ix, here = null, town = 'Porto', shown = PAGE, view = { items: [], wanted: [] }, query = '';
const input = $('#q'), sug = $('#sug'), select = $('#town');
document.body.insertAdjacentHTML('afterbegin', sprite());

/* ---------- versões ---------- */
const nav = $('.switch');
VERSIONS.forEach(([name], i) => { const b = el('button', 's' + (i + 1)); b.type = 'button'; b.append(el('i'), el('span', '', name)); b.onclick = () => setVersion(i + 1, true); nav.append(b); });
function setVersion(v, push) {
  root.dataset.v = v;
  $('meta[name=theme-color]').content = VERSIONS[v - 1][1];
  [...nav.children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === v));
  if (push) { store.set('ondecomo-v', v); history.replaceState(null, '', '#v' + v); }
}
setVersion(+root.dataset.v);
addEventListener('hashchange', () => { const m = location.hash.match(/^#v([1-5])$/); if (m) setVersion(+m[1]); });

/* ---------- exemplos a serem escritos no campo ---------- */
const ghost = $('#ghost'), typed = $('#typed');
let ex = 0, timer;
const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
function ghostState() { ghost.hidden = !!input.value; if (input.value) clearTimeout(timer); }
function example() {
  if (input.value) return;
  ghost.hidden = false;
  if (!wheelUsed) turnTo(ex);
  const text = EXAMPLES[ex][0];
  if (calm.matches) { ghost.className = 'ghost'; typed.textContent = text; return; }
  typed.textContent = ''; ghost.className = 'ghost thinking';
  const write = n => {
    ghost.className = 'ghost'; typed.textContent = text.slice(0, n);
    if (n < text.length) later(() => write(n + 1), 45 + Math.random() * 75);
    else later(() => wipe(n), 1900);
  };
  const wipe = n => { typed.textContent = text.slice(0, n); if (n) later(() => wipe(n - 1), 22); else { ex = (ex + 1) % EXAMPLES.length; later(example, 250); } };
  later(() => write(1), 900);
}

/* ---------- mesa giratória ---------- */
const wheel = $('#wheel'), STEP = 360 / EXAMPLES.length;
let angle = 0, wheelUsed = false, active = 0, spinning;
EXAMPLES.forEach(([, name, art], i) => { const b = el('button', 'plate'); b.type = 'button'; b.setAttribute('aria-label', name); b.style.setProperty('--i', i); b.innerHTML = dish(art); b.onclick = () => { if (moved) return; wheelUsed = true; if (i === active) go(EXAMPLES[i][1]); else turnTo(i); }; wheel.append(b); });
function face(i) {
  active = i; const [, name] = EXAMPLES[i];
  $('#pick strong').textContent = name;
  $('#pick span').textContent = ix ? 'Ver ' + casas(search(ix, name, centre()).items.length) : '';
  [...wheel.children].forEach((b, k) => b.classList.toggle('on', k === i));
}
function turn(a, ms) { angle = a; wheel.style.transitionDuration = (calm.matches ? 0 : ms) + 'ms'; wheel.style.setProperty('--a', a + 'deg'); }
function turnTo(i, extra = 0, ms = 700) {
  let d = (-i * STEP - angle) % 360; if (d > 180) d -= 360; if (d < -180) d += 360;
  turn(angle + d + extra, ms); face(i);
}
let drag = null, moved = false;
wheel.addEventListener('pointerdown', e => { clearTimeout(spinning); drag = { x: e.clientX, a: angle }; moved = false; });
addEventListener('pointermove', e => { if (!drag) return; const d = e.clientX - drag.x; if (Math.abs(d) > 6) { moved = true; wheelUsed = true; } if (moved) turn(drag.a + d / (wheel.offsetWidth / 2) * 57.3, 0); });
const drop = () => { if (!drag) return; drag = null; if (moved) { const n = EXAMPLES.length; turnTo(((Math.round(-angle / STEP) % n) + n) % n, 0, 350); setTimeout(() => { moved = false; }); } };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
$('#pick').onclick = () => { wheelUsed = true; go(EXAMPLES[active][1]); };
$('#spin').onclick = () => {
  wheelUsed = true; clearTimeout(spinning);
  const i = (active + 1 + Math.floor(Math.random() * (EXAMPLES.length - 1))) % EXAMPLES.length, ms = calm.matches ? 0 : 3000;
  turnTo(i, -1080, ms); spinning = setTimeout(() => go(EXAMPLES[i][1]), ms + 250);
};

/* ---------- lista ---------- */
const centre = () => here || ix.towns.get(norm(town));
const hash = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8Z"/></svg>';
function link(href, text, name) { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', `${text}: ${name}`); return a; }
function card(i) {
  const n = el('article', 'card'), h = hash(i.name + i.city), pic = el('div', 'pic c' + h % 4);
  n.style.setProperty('--tilt', (h % 7 - 3) / 4 + 'deg'); pic.style.setProperty('--turn', h % 50 - 25 + 'deg');
  // Quando o guia tiver fotografia e nota próprias, bastam os campos «photo» e «rating».
  if (i.photo) { const im = el('img'); im.src = i.photo; im.alt = ''; im.loading = 'lazy'; pic.append(im); } else pic.innerHTML = dish(artOf(i, view.wanted));
  const nota = i.rating ? String(i.rating).replace('.', ',') : i.top ? '4,4+' : '';
  if (nota) { const s = el('span', 'score'); s.innerHTML = STAR; s.append(el('b', '', nota)); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Nota ' + (i.rating ? nota : '4,4 ou mais')); pic.append(s); }
  const b = el('div', 'body'), dist = i.km != null && !i.approx ? (i.km < 1 ? Math.max(50, Math.round(i.km * 20) * 50) + ' m' : i.km.toFixed(i.km < 10 ? 1 : 0).replace('.', ',') + ' km') : '';
  const place = el('p', 'place', i.city); if (dist) place.append(el('span', '', dist)); 
  b.append(place, el('h3', '', i.name));
  if (i.dishes.length) { const t = i.dishes.slice(0, 3).join(', '); b.append(el('p', 'dishes', t[0].toUpperCase() + t.slice(1))); }
  if (i.tip) b.append(el('p', 'tip', i.tip));
  if (i.guide) b.append(el('p', 'ref', `Referido em ${i.guide}${i.year ? ` (${i.year})` : ''}.`));
  const f = el('p', 'links'); if (i.map) f.append(link(i.map, 'Abrir no Maps', i.name)); if (i.source) f.append(link(i.source, 'Fonte', i.name));
  b.append(f); n.append(pic, b); return n;
}
function paint() {
  $('#cards').replaceChildren(...view.items.slice(0, shown).map(card));
  const rest = view.items.length - shown; $('#more').hidden = rest <= 0; $('#more').textContent = `Ver mais (${rest})`;
}
$('#more').onclick = () => { const at = shown; shown += 12; paint(); $('#cards').children[at]?.querySelector('a')?.focus({ preventScroll: true }); };
function nearby() {
  let r = 15, items = around(ix, centre(), r);
  if (items.length < PAGE) items = around(ix, centre(), r = 40);
  return { items, r };
}
function home(before = '') {
  const { items, r } = nearby(); query = ''; view = { items, wanted: [] }; shown = PAGE;
  $('#h').textContent = 'Perto de mim'; $('#where').hidden = false; $('#clear').hidden = true;
  $('#note').textContent = before + (here ? `${casas(items.length)} a menos de ${r} km de ti.` : `${casas(items.length)} a menos de ${r} km do centro.`);
  paint();
}
function go(text, scroll = true) {
  text = text.trim(); if (!text || !ix) return;
  input.value = text; ghostState(); closeSug();
  const r = search(ix, text, centre());
  if (r.mode === 'near' || !r.items.length) {
    home(r.mode === 'near' ? '' : `Não encontrámos «${text}». Fica com o que há perto: `);
  } else {
    query = text; view = { items: r.items, wanted: r.dishes }; shown = PAGE;
    $('#h').textContent = 'Onde podes comer'; $('#where').hidden = true; $('#clear').hidden = false;
    const used = [r.dishes.map(d => d.name).join(' ou '), r.names.join(' '), r.town?.name || r.region].filter(Boolean).join(', ');
    let note = `${casas(r.items.length)} para «${text}».`;
    if (r.fixed.length) note += ` Procurámos por ${used}.`;
    if (r.unknown.length) note += ` Não reconhecemos «${r.unknown.join(' ')}».`;
    if (r.town && r.exact === 0) note += ` Nenhuma em ${r.town.name}: estas são as mais próximas.`;
    $('#note').textContent = note; paint();
  }
  if (scroll) { input.blur(); $('#results').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); $('#h').focus({ preventScroll: true }); }
}
$('#clear').onclick = () => { input.value = ''; home(); example(); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); input.focus({ preventScroll: true }); };
$('#form').onsubmit = e => { e.preventDefault(); go(input.value || EXAMPLES[ex][0]); };

/* ---------- sugestões ---------- */
let pickAt = -1;
function closeSug() { sug.hidden = true; pickAt = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
input.oninput = () => {
  ghostState(); if (!input.value) { closeSug(); example(); return; }
  const list = ix ? complete(ix, input.value) : []; closeSug(); if (!list.length) return;
  sug.replaceChildren(...list.map(([a, b, q], i) => { const li = el('li'); li.id = 'o' + i; li.setAttribute('role', 'option'); li.append(el('span', '', a), el('small', '', b)); li.onpointerdown = e => e.preventDefault(); li.onclick = () => go(q); li.dataset.q = q; return li; }));
  sug.hidden = false; input.setAttribute('aria-expanded', 'true');
};
input.onkeydown = e => {
  if (e.key === 'Escape') return closeSug();
  if (sug.hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); const n = sug.children.length; pickAt = (pickAt + (e.key === 'ArrowDown' ? 1 : pickAt < 0 ? 0 : -1) + n) % n;
    [...sug.children].forEach((li, i) => li.setAttribute('aria-selected', i === pickAt)); input.setAttribute('aria-activedescendant', 'o' + pickAt);
  } else if (e.key === 'Enter' && pickAt >= 0) { e.preventDefault(); go(sug.children[pickAt].dataset.q); }
};
input.onblur = closeSug;

/* ---------- voz ---------- */
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $('#mic');
if (Speech) {
  mic.hidden = false; let rec = null;
  mic.onclick = () => {
    if (rec) return rec.stop();
    rec = new Speech(); rec.lang = 'pt-PT';
    rec.onresult = e => go(e.results[0][0].transcript);
    rec.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') $('#note').textContent = 'Não consegui ouvir. Vê se o microfone está autorizado, ou escreve o prato.'; };
    rec.onend = () => { rec = null; mic.classList.remove('on'); mic.setAttribute('aria-label', 'Falar'); };
    try { rec.start(); mic.classList.add('on'); mic.setAttribute('aria-label', 'Parar de ouvir'); } catch { rec = null; }
  };
}

/* ---------- localização ---------- */
for (const [v, t] of [['me', 'A minha localização'], ...TOWNS.map(t => [t, t])]) { const o = el('option', '', t); o.value = v; select.append(o); }
select.value = town;
function locate() {
  $('#note').textContent = 'A procurar a tua localização…';
  const fail = () => { here = null; select.value = town; if (!query) { home(); $('#note').textContent = `Não consegui saber onde estás. ${$('#note').textContent}`; } };
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(p => { here = { lat: p.coords.latitude, lng: p.coords.longitude }; select.value = 'me'; face(active); if (!query) home(); }, fail, { timeout: 10000, maximumAge: 300000 });
}
select.onchange = () => { if (select.value === 'me') return locate(); here = null; town = select.value; store.set('ondecomo-terra', town); face(active); home(); };

/* ---------- arranque ---------- */
example();
try {
  const [rows, places] = await Promise.all(['restaurants', 'places'].map(f => fetch(`data/${f}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
  ix = build(rows, places);
  const saved = store.get('ondecomo-terra'); if (TOWNS.includes(saved)) { town = saved; select.value = town; }
  face(active);
  if (input.value) go(input.value, false); else home();
  const perm = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (perm?.state === 'granted') locate();
} catch (err) { console.error(err); $('#note').textContent = 'O guia não carregou. Vê a ligação e atualiza a página.'; }
