// The journal: the menu, the section filter and search, the post covers and the opening. Once the page has opened, nothing moves unless it is clicked.
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)'), SOFT = 'cubic-bezier(.22,.8,.24,1)', wait = ms => new Promise(r => setTimeout(r, ms));
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;

// ---------- menu, same behaviour as the landing page
const bar = $('.bar'), tog = $('.toggle'), open = v => { bar.classList.toggle('open', v); tog.setAttribute('aria-expanded', v); };
tog.addEventListener('click', () => open(!bar.classList.contains('open')));
const groups = $$('.group'), phone = matchMedia('(max-width:900px)');
const drop = g => groups.forEach(x => { x.classList.toggle('show', x === g); x.firstElementChild.setAttribute('aria-expanded', phone.matches || x === g); });
const lists = () => { groups.forEach(g => g.firstElementChild.disabled = phone.matches); drop(); }; lists(); phone.addEventListener('change', lists);
groups.forEach(g => {
  g.addEventListener('pointerenter', e => e.pointerType === 'mouse' && drop(g));
  g.addEventListener('pointerleave', e => e.pointerType === 'mouse' && drop());
  g.addEventListener('focusout', e => g.contains(e.relatedTarget) || drop());
  g.firstElementChild.addEventListener('click', e => drop(e.pointerType !== 'mouse' && g.classList.contains('show') ? null : g));
});
addEventListener('pointerdown', e => e.target.closest('.group') || drop());
addEventListener('keydown', e => { if (e.key !== 'Escape') return; const g = groups.find(x => x.classList.contains('show')); if (g?.contains(document.activeElement)) g.firstElementChild.focus(); drop(); open(false); });
$('nav').addEventListener('click', e => { if (e.target.closest('a')) { drop(); open(false); } });

// ---------- sections and search. blog.html#in-silico and blog.html#in-practice open a section directly
const SECTIONS = { all: ['All posts', 'Technical notes and plain-language stories.', ''], silico: ['In Silico', 'Methods, models and experiments, run on a computer.', '#in-silico'], practice: ['In Practice', 'Scans, surgery and the people involved, in plain language.', '#in-practice'] };
const posts = $$('.post'), field = $('.search input'), none = $('.none'), head = $('.sec-title'), tally = $('.tally-line');
let section = 'all';
function list() {
  const words = field.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
  posts.forEach(p => { const text = p.textContent.toLowerCase(), on = (section === 'all' || p.dataset.section === section) && words.every(w => text.includes(w)); p.hidden = !on; n += on; });
  none.hidden = n > 0; const first = posts.find(p => !p.hidden); posts.forEach(p => p.classList.toggle('first', p === first && !words.length)); // the newest post is shown large, unless someone is searching
  tally.textContent = words.length ? n + (n === 1 ? ' post matches' : ' posts match') + ' your search.' : SECTIONS[section][1]; covers();
}
const box = $('.posts'), menu = $('.sections'), mark = $('.mark');
function underline() { const b = $('.sections [aria-pressed=true] b'); mark.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop + b.offsetHeight}px) scaleX(${b.offsetWidth / 100})`; }
// clicking a section: the underline slides over, the old posts fade away, the new ones rise in one after another
let turn = 0;
async function go(name) {
  if (name === section && !turn) return; const me = ++turn, soft = !still.matches;
  $$('.sections button').forEach(b => b.setAttribute('aria-pressed', b.dataset.show === name)); underline(); document.body.dataset.section = name;
  if (soft) {
    breathe(); // the stent graft in the header lets go a little and inflates again
    [box, head.parentNode].forEach(n => n.animate([{ opacity: getComputedStyle(n).opacity }, { opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' }));
    await wait(240); if (me !== turn) return;
  }
  const from = box.offsetHeight; pick(name, true);
  if (soft) {
    const to = box.offsetHeight; box.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 620, easing: SOFT }); // the page below glides to its new length
    [box, head.parentNode].forEach(n => { n.getAnimations().forEach(a => a.effect.getKeyframes().some(k => 'opacity' in k) && a.cancel()); });
    head.parentNode.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 560, easing: SOFT });
    posts.filter(p => !p.hidden).forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 760, delay: Math.min(i, 5) * 65, easing: SOFT, fill: 'backwards' }));
  }
  turn = me === turn ? 0 : turn;
}
function pick(name, save) {
  section = name; const [title, , hash] = SECTIONS[name]; document.body.dataset.section = name; head.textContent = title;
  $$('.sections button').forEach(b => b.setAttribute('aria-pressed', b.dataset.show === name)); underline();
  if (save) history.replaceState(null, '', hash || location.pathname + location.search); list();
}
const fromHash = () => pick(Object.keys(SECTIONS).find(k => SECTIONS[k][2] && SECTIONS[k][2] === location.hash) || 'all');
$$('.sections button').forEach(b => b.addEventListener('click', () => go(b.dataset.show)));
addEventListener('resize', underline); document.fonts.ready.then(underline); field.addEventListener('input', list); addEventListener('hashchange', fromHash);

// ---------- the stent graft in the header: a short fabric tube with rings of zigzag wire sewn on, and one bare ring at the top. inflate(0) is tight on its wire, inflate(1) fully open
const art = $('.figure-art'), TIPS = 8, RINGS = 3, TOP = 84, BOTTOM = 210, SVG = 'http://www.w3.org/2000/svg', clamp = v => Math.min(1, Math.max(0, v));
const part = (name, tag = 'path') => { const n = document.createElementNS(SVG, tag); n.setAttribute('class', name); return art.appendChild(n); };
const sewn = [...Array(RINGS).keys()], P = { guide: part('guide'), cloth: part('cloth'), near: sewn.map(() => part('wire')), rim: part('rim'), bare: part('bare'), ends: [part('', 'circle'), part('', 'circle')] }; P.ends.forEach(n => n.setAttribute('r', 2.4));
function inflate(open, spin = .2, reach = 1) {
  const MID = (TOP + BOTTOM) / 2, HALF = (BOTTOM - TOP) / 2, text = p => p.map(q => (q[2] ? 'M' : 'L') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const full = y => { const far = Math.min(1.4, Math.pow((y - MID) / HALF, 2)), t = Math.pow(clamp(open * 1.45 - far * .32), 1.5), u = t - 1; return 1 + 2.1 * u * u * u + 1.1 * u * u; }; // the middle fills first, and each part swells a touch past its size before it settles
  const radius = y => mix(8, 68, full(y)), at = (y, a) => { const r = radius(y), long = mix(1.13, 1, clamp(full(y))); return [120 + Math.cos(a) * r, MID + (y - MID) * long + Math.sin(a) * r * .25]; }; // looking slightly down on it, so sin(a) > 0 is the near side
  const zigzag = (middle, height, flip) => { const front = []; let was = false; for (let i = 0; i <= TIPS * 20; i++) { const a = i / (TIPS * 20) * TAU, b = a + spin, tip = Math.asin(.95 * Math.cos(a * TIPS + flip)) / 1.2532, q = at(middle + tip * height, b), side = Math.sin(b) > 0; if (side || was) front.push([...q, side && !was]); was = side; } return text(front); };
  const gap = (BOTTOM - TOP) / RINGS; sewn.forEach(k => { P.near[k].setAttribute('d', zigzag(TOP + gap * (k + .5), 13.5, 0)); });
  P.bare.setAttribute('d', zigzag(TOP - 17, 20, 0));
  const arc = (y, from, to) => Array.from({ length: 41 }, (_, i) => at(y, mix(from, to, i / 40))), wall = a => Array.from({ length: 31 }, (_, i) => at(mix(TOP, BOTTOM, i / 30), a)), start = p => p.map((q, i) => [...q, i === 0]);
  P.cloth.setAttribute('d', text(start([...arc(TOP, Math.PI, 0), ...wall(0), ...arc(BOTTOM, 0, Math.PI), ...wall(Math.PI).reverse()])) + 'Z'); P.rim.setAttribute('d', text(start(arc(TOP, Math.PI, TAU))));
  P.guide.setAttribute('d', `M120 246V${mix(246, 6, reach).toFixed(1)}`); P.ends.forEach((n, i) => { n.setAttribute('cx', 120); n.setAttribute('cy', i ? mix(246, 6, reach) : 246); });
}
let breath = 0; inflate(1);
function breathe() {
  const t0 = performance.now(), me = ++breath;
  requestAnimationFrame(function step(now) { if (me !== breath) return; const t = clamp((now - t0) / 1300); inflate(1 - .42 * Math.pow(Math.sin(Math.PI * Math.pow(t, .6)), 2)); if (t < 1) requestAnimationFrame(step); else inflate(1); });
}

// ---------- drawing. The outlines are the ones traced on the scan in the landing page: the blood channel and the aneurysm wall
const INNER = [43.3,43.8,44.3,44.9,45.4,45.9,46.3,46.7,46.9,47,47,47,47,47,47.2,47.4,47.8,48.3,48.8,48.9,48.8,48.3,47.6,46.9,46.3,46.2,46.8,48.1,49.4,50.8,52.6,54.5,55.8,56.3,56.5,56.5,56.3,55.9,55.1,53.6,51.8,49.7,47.7,45.9,44.6,43.7,43.2,43.1], OUTER = [76.1,75.6,75.2,75.2,75.1,74.8,74.6,74.5,74.5,74.7,75.2,75.7,75.9,76,76.2,76.3,76.5,76.5,76.5,76.5,76.5,76.5,76.5,76.5,76.5,76.7,76.9,77.4,78,78.4,78.3,77.1,74.8,72.5,71.4,71.2,71.5,72.4,73.8,74.8,75.5,75.8,76.1,76.3,76.5,76.5,76.5,76.4];
const ring = (o, a) => { const f = (a / TAU % 1 + 1) % 1 * o.length, i = f | 0; return mix(o[i], o[(i + 1) % o.length], f - i); };
const inner = a => ring(INNER, a) / 50, outer = a => ring(OUTER, a) / 75; // both close to 1
function fit(cv) { const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }

// post covers, by the name in data-art. Technical ones are drawn in dots, plain-language ones in lines
const RED = '#c8323a', BLUE = '#3f6f9f', ORANGE = '#d9772b', GREY = '#8b979f', INK = '#0b0d0d', DEEP = '#1f6fe0';
const COVERS = {
  stack(g, w, h, dot) { // slices of the aneurysm piled up, one of them picked out
    const n = 17; for (let i = 0; i < n; i++) { const s = i / (n - 1), b = .30 + .70 * Math.pow(Math.sin(Math.PI * s), 1.3), y = h * mix(.90, .10, s), pick = i === 9, r = h * .33 * b;
      for (let j = 0, m = Math.round(110 * b) + 20; j < m; j++) { const a = j / m * TAU, q = r * outer(a), z = Math.sin(a); dot(w / 2 + Math.cos(a) * q, y + z * q * .30, pick ? 1.7 : 1.25, pick ? INK : RED, pick ? 1 : mix(.28, .95, (z + 1) / 2)); }
      if (pick) for (let j = 0; j < 60; j++) { const a = j / 60 * TAU, q = r * .62 * inner(a); dot(w / 2 + Math.cos(a) * q, y + Math.sin(a) * q * .30, 1.4, BLUE, 1); } }
  },
  crowd(g, w, h, dot) { const n = 900, R = h * .43; for (let i = 0; i < n; i++) { const f = Math.sqrt(i / n), a = i * 2.39996, e = f + Math.sin(i * 7.2) * .018; dot(w / 2 + Math.cos(a) * f * R, h / 2 + Math.sin(a) * f * R, h * .0054, e < .72 ? BLUE : e < .82 ? ORANGE : GREY, 1); } },
  seal(g, w, h, dot) { // a vessel on its side, with the sealing length marked
    const n = 46; for (let i = 0; i <= n; i++) { const s = i / n, x = w * mix(-.02, 1.02, s), b = .34 + .66 * Math.exp(-Math.pow((s - .68) / .17, 2)), neck = s > .22 && s < .40, r = h * .34 * b, y = h * (.5 + .07 * Math.sin(s * 5 + .6));
      for (let j = 0, m = Math.round(20 + 34 * b); j < m; j++) { const a = j / m * TAU, z = Math.cos(a); dot(x + z * r * .22, y + Math.sin(a) * r, neck ? 1.75 : 1.2, neck ? ORANGE : BLUE, neck ? mix(.6, 1, (z + 1) / 2) : mix(.22, .8, (z + 1) / 2)); } }
  },
  valve(g, w, h, dot) { // a valve from above: the ring, and three leaflets meeting in the middle
    const x = w / 2, y = h / 2, R = h * .30;
    for (let k = 0; k < 7; k++) { const r = R * (1.16 + k * .16), m = Math.round(r * .75); for (let j = 0; j < m; j++) { const a = (j + k * .5) / m * TAU; dot(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.2, BLUE, .62 - k * .075); } }
    for (let j = 0; j < 110; j++) { const a = j / 110 * TAU; dot(x + Math.cos(a) * R, y + Math.sin(a) * R, 2, RED, 1); }
    for (let l = 0; l < 3; l++) for (let k = 1; k < 7; k++) { // each leaflet hangs between two points on the ring; its free edge is white
      const a0 = -Math.PI / 2 + .35 + l * TAU / 3, edge = k === 6, m = edge ? 44 : 36;
      for (let j = 1; j < m; j++) { const u = j / m, a = a0 + u * TAU / 3, r = R * (1 - k / 6 * Math.pow(Math.sin(u * Math.PI), .8) * .66); dot(x + Math.cos(a) * r, y + Math.sin(a) * r, edge ? 1.8 : 1.2, edge ? INK : RED, edge ? 1 : .75); }
    }
  },
  vessel(g, w, h, dot, line) { // the aorta widening, then dividing in two
    for (let i = -7; i <= 7; i++) { if (!i) continue; const u = i / 7, p = []; for (let j = 0; j <= 90; j++) { const s = j / 90, b = .30 + .70 * Math.exp(-Math.pow((s - .47) / .17, 2)), leg = Math.max(0, s - .72) / .28; p.push([w / 2 + u * h * .34 * mix(b, .24, Math.min(1, leg * 1.4)) + Math.sign(u) * leg * leg * h * .30 * (1 + leg * .2) , h * mix(-.03, 1.03, s)]); } line(p, Math.abs(i) === 7 ? RED : INK, Math.abs(i) === 7 ? 2.2 : 1.1); }
  },
  pair(g, w, h, dot, line) { // two people, two shapes
    [[.31, 0, DEEP, 1], [.69, 2.1, INK, -1]].forEach(([x, turn, c, d]) => { for (let k = 1; k <= 8; k++) { const p = []; for (let j = 0; j <= 120; j++) { const a = j / 120 * TAU, t = k / 8, r = h * .36 * t * (1 + (d > 0 ? .10 * Math.cos(2 * a + turn) : .17 * Math.cos(3 * a + turn) + .05 * Math.sin(2 * a)) * (1.25 - t * .55)); p.push([w * x + Math.cos(a) * r, h / 2 + Math.sin(a) * r]); } line(p, c, k === 8 ? 1.9 : 1.1); } });
  },
  five(g, w, h, dot, line) { for (let i = 0; i < 5; i++) for (let k = 0; k <= i; k++) { const p = [], r = h * .19 * (1 - k * .19), x = w / 2 + (i - 2) * h * .255; for (let j = 0; j <= 90; j++) { const a = j / 90 * TAU; p.push([x + Math.cos(a) * r, h / 2 + Math.sin(a) * r]); } line(p, k === i ? DEEP : INK, k === i ? 1.9 : 1.1); } },
};
function covers() {
  $$('canvas[data-art]').forEach(cv => { if (!cv.clientWidth) return; const [g, w, h] = fit(cv), z = Math.max(.8, h / 260); g.lineJoin = 'round';
    COVERS[cv.dataset.art](g, w, h, (x, y, r, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r * (cv.dataset.art === 'crowd' ? 1 : z), 0, TAU); g.fill(); }, (p, c, lw) => { g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = lw * z; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); }); });
}
fromHash(); addEventListener('resize', covers);

// ---------- the opening: in the middle of a dark screen a wire is drawn, the stent graft tight around it inflates, then the drawing moves to its place beside the title, and the screen lifts to become the header
(async () => {
  const root = document.documentElement, shelf = $('.shelf'); if (!root.classList.contains('opening')) return;
  let done = false; const body = [...art.querySelectorAll('path:not(.guide)')], all = [], run = (n, frames, o) => { const a = n.animate(frames, { fill: 'both', easing: SOFT, ...o }); all.push(a); return a; }, hurry = () => all.forEach(a => a.updatePlaybackRate(4)), end = () => { all.forEach(a => a.cancel()); root.classList.remove('opening'); done = true; body.forEach(n => n.style.strokeOpacity = n.style.fillOpacity = ''); if (!breath) inflate(1); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => removeEventListener(e, hurry)); };
  if (scrollY > 10) return end();
  await Promise.race([document.fonts.ready, wait(700)]); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, hurry, { passive: true })); // any input hurries it along
  const r = art.getBoundingClientRect(), size = Math.min(2, innerWidth * .62 / r.width, innerHeight * .5 / r.height), centre = `translate(${innerWidth / 2 - r.left - r.width / 2}px,${innerHeight / 2 - r.top - r.height / 2}px)`;
  const lead = run(art, [{ opacity: 1, transform: `${centre} scale(${size})` }, { opacity: 1, transform: `${centre} scale(${size})`, offset: .66, easing: 'cubic-bezier(.65,0,.2,1)' }, { opacity: 1, transform: 'none' }], { duration: 3000, easing: 'linear' });
  const ease = v => v * v * (3 - 2 * v); // the drawing follows the clock of the animation above, so hurrying speeds both up
  (function step() { if (done || breath) return; const ms = +lead.currentTime || 0, show = clamp((ms - 420) / 260); body.forEach(n => n.style.strokeOpacity = n.style.fillOpacity = show); inflate(ease(clamp((ms - 760) / 1350)), .2, ease(clamp(ms / 620))); requestAnimationFrame(step); })();
  ['::before', '::after'].forEach((pseudoElement, i) => run($('.ruled'), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { pseudoElement, delay: 2600 + i * 120, duration: 1100 })); // the lines draw across
  run($('.title h1'), [{ opacity: 0, transform: 'translateY(34px)' }, { opacity: 1, transform: 'none' }], { delay: 2700, duration: 900 });
  run($('.lead-in'), [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { delay: 2820, duration: 900 });
  run(bar, [{ opacity: 0 }, { opacity: 1 }], { delay: 2750, duration: 700 });
  const lift = Math.max(0, innerHeight - $('.title').getBoundingClientRect().bottom);
  run($('.veil'), [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: `inset(0 0 ${lift}px 0)` }], { delay: 2650, duration: 1000, easing: 'cubic-bezier(.7,0,.16,1)' });
  run(shelf, [{ transform: 'translateY(90px)' }, { transform: 'none' }], { delay: 2700, duration: 1100 }).finished.then(end, () => {});
})();
})();
