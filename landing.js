(async () => {
const $ = s => document.querySelector(s);
const track = $('.track'), stage = $('.stage'), cv = $('canvas'), photos = [...document.querySelectorAll('.photo')];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const still = matchMedia('(prefers-reduced-motion: reduce)');

// Scroll timeline, 0 to 1 across the pinned section. Change timings here.
const FOCUS = [780, 999]; // the point the photo pushes in towards
const T = { heroOut: [.05, .15], dim: [.06, .22], scan: [.08, .36], white: [.40, .60], move: [.40, .64], title: [.58, .74], trace: [.25, .84] };

// h = how far the label stands clear of the body, in px
const PINS = [
  { at: [.004, 1.400, -.006], name: 'Surgical Target', h: 24, up: true },
  { at: [-.052, 1.118, -.032], name: 'Core Risk Structure', h: 62 },
  { at: [-.058, .952, .010], name: 'Ideal Surgical Access Site', h: 24 }
];
$('.pins').innerHTML = PINS.map((p, i) => `<div class="pin"><i></i><span><em>${'ABC'[i]}</em>${p.name}</span></div>`).join('');
const pins = [...document.querySelectorAll('.map .pin')];

// ---------- layout
let W, H, photo, dpr, names, room; // names = how wide each label is on one line; room = on tablets and narrow windows, the space for the body and its labels: from under the text to the top of the device card
function size() {
  W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  pins.forEach(n => n.classList.remove('wrap')); names = pins.map(n => n.lastElementChild.offsetWidth);
  const text = $('.intro'), card = $('.card'); room = W > 600 && W <= 900 ? { top: text.offsetTop + text.offsetHeight, end: card.offsetTop } : null;
  // The photo file is 2000 x 999 units: 500 of extra dark wall, then the original 1500. x and y give the original's corner on screen.
  const s = Math.max(H / 999, W / 2000) * 1.002, view = W / s;
  const left = view >= 1172 ? Math.max(-500, 1172 - view) : Math.min(1172 - view, 760 - view / 2);
  photo = { s, x: -left * s, y: H - 999 * s };
  for (const i of photos) { i.style.width = 2000 * s + 'px'; i.style.height = 999 * s + 'px'; }
}

// ---------- body pose: th = turn away from side-on, ph = camera height, S = px per metre, x/y = screen position of PIVOT
const PIVOT = [0, 1.05, 0];
const LYING = [1.458, .70, -.006, 645, 1.7, 775, 896, .17, -.14, .20, .16]; // turn, tilt, roll, scale, camera distance, x, y, then shoulder and elbow angles for each arm
function pose(m, z) {
  const narrow = W <= 900, s = photo.s * z;
  // Lying in the photo: camera at the feet, head at the top of the drape, arms spread. x and y are where PIVOT sits in the photo.
  const [th, ph, ro, S, D, u, v, a1, e1, a2, e2] = LYING;
  const a = { th, ph, ro, S: S * s, D, x: photo.x + (FOCUS[0] + (u - FOCUS[0]) * z) * photo.s, y: photo.y + (FOCUS[1] + (v - FOCUS[1]) * z) * photo.s, a1, e1, a2, e2 };
  const SS = narrow ? Math.min(W / 1.02, H * .52) : Math.min(W * .56, H * .98);
  const b = { th: -.10, ph: .20, ro: -.02, S: SS, D: 6, a1: 0, e1: 0, a2: 0, e2: 0, x: narrow ? W * .05 + SS * .72 : W * .045 + SS * .76, y: narrow ? H * .575 : H * .67 };
  if (room) { b.S = Math.min(SS, Math.max(150, (room.end - room.top - 100) / .30)); b.x = W * .05 + b.S * .72; b.y = (room.top + room.end) / 2 - b.S * .02; }
  const o = {}; for (const k in a) o[k] = mix(a[k], b[k], m);
  return o;
}
function basis(o) {
  const { th, ph, ro } = o, c = Math.cos, s = Math.sin;
  let U = [-c(th), s(th) * s(ph), -s(th) * c(ph)], F = [0, c(ph), s(ph)];
  const r = v => [v[0] * c(ro) - v[1] * s(ro), v[0] * s(ro) + v[1] * c(ro), v[2]]; U = r(U); F = r(F);
  const X = [U[1] * F[2] - U[2] * F[1], U[2] * F[0] - U[0] * F[2], U[0] * F[1] - U[1] * F[0]];
  return [...X, ...U, ...F]; // columns
}
function project(p, o, R) {
  const q = p.map((v, i) => v - PIVOT[i]), v = [0, 1, 2].map(i => R[i] * q[0] + R[3 + i] * q[1] + R[6 + i] * q[2]);
  const k = o.S * o.D / (o.D - v[2]); return [o.x + v[0] * k, o.y - v[1] * k];
}

// ---------- WebGL
const gl = cv.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true });
let draw = () => {}, shareBody; window.toralisBody = new Promise(r => shareBody = r); // twin.js uses the same body model
async function initGL() {
  const bin = Uint8Array.from(atob(window.TORALIS_BODY), c => c.charCodeAt(0));
  const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  window.TORALIS_BODY = null; shareBody(gl => bodyKit(gl, buf));
  const { skin, ves, mSkin, mAorta } = bodyKit(gl, buf);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  draw = f => {
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (f.scan < -1e3) return;
    const use = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix3fv(u.R, false, f.R); gl.uniform3fv(u.piv, PIVOT); gl.uniform4f(u.cam, f.o.x, f.o.y, f.o.S, 0); gl.uniform2f(u.res, W, H); gl.uniform1f(u.D, f.o.D); gl.uniform4f(u.arms, f.o.a1, f.o.e1, f.o.a2, f.o.e2); gl.uniform1f(u.dpr, dpr); gl.uniform4fv(u.bloom, f.bloom); gl.uniform1f(u.scan, f.scan); gl.uniform1f(u.fade, f.fade); u.time && gl.uniform1f(u.time, f.time); return u; };
    const skinPass = back => { gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(back ? gl.FRONT : gl.BACK); const u = use(skin); gl.uniform1f(u.back, back); gl.bindVertexArray(mSkin.vao); gl.drawElements(gl.TRIANGLES, mSkin.n, gl.UNSIGNED_INT, 0); };
    skinPass(1);
    skinPass(0);
    // the aortic tree goes on top, so nothing dulls it
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
    const u = use(ves); gl.uniform1f(u.grow, f.grow); gl.uniform1f(u.front, f.front); gl.bindVertexArray(mAorta.vao); gl.drawElements(gl.TRIANGLES, mAorta.n, gl.UNSIGNED_INT, 0);
  };
}

// shaders and meshes for one canvas
function bodyKit(gl, buf) {
  const dv = new DataView(buf), L = [0, 4].map(o => dv.getUint32(o, true));

  const COMMON = `#version 300 es
precision highp float;uniform mat3 R;uniform vec3 piv;uniform vec4 cam;uniform vec2 res;uniform float D;
vec4 proj(vec3 v){float w=D-v.z;vec2 c=cam.xy+vec2(v.x,-v.y)*cam.z*D/w;return vec4((c/res*2.-1.)*vec2(1,-1)*w,(w-D)/2.*w,w);}`;
  const FRAG = `#version 300 es
precision highp float;uniform vec2 res;uniform float dpr;uniform vec4 bloom;uniform float scan,fade,time;out vec4 o;
float white(){vec2 p=gl_FragCoord.xy/dpr;p.y=res.y-p.y;return 1.-smoothstep(bloom.z-bloom.w,bloom.z,distance(p,bloom.xy));}
float ytop(){return res.y-gl_FragCoord.y/dpr;}
float shown(float y){return (1.-smoothstep(scan-3.,scan+1.,ytop()))*mix(1.,smoothstep(.62,.98,y),fade);}
float edge(float y){return exp(-abs(ytop()-scan)*.06)*(1.-fade);}
void put(vec3 c,float a,float k){o=vec4(c*a,a*k);}`;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  };
  // turns each arm about its shoulder and elbow, blending into the chest
  const meshV = COMMON + `uniform vec4 arms;
void bend(inout vec2 p,inout vec2 n,vec2 c,float a){mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));p=c+m*(p-c);n=m*n;}
void pose(inout vec3 p,inout vec3 n){float g=p.x<0.?-1.:1.;vec2 q=p.x<0.?arms.xy:arms.zw,b=vec2(p.x*g,p.y),m=vec2(n.x*g,n.y);
float w=smoothstep(-.018,.022,b.x-mix(.212,.166,smoothstep(.90,1.28,b.y)))*smoothstep(.60,.70,b.y)*(1.-smoothstep(1.40,1.52,b.y));
bend(b,m,vec2(.247,1.135),q.y*w*(1.-smoothstep(1.09,1.18,b.y)));bend(b,m,vec2(.18,1.42),q.x*w);p.xy=vec2(b.x*g,b.y);n.xy=vec2(m.x*g,m.y);}
layout(location=0)in vec3 a;layout(location=1)in vec3 n;layout(location=2)in float d;out vec3 vn,vv;out float y,t;
void main(){t=d*3.2767;vec3 p=a*3.2767+vec3(0,.9,0),m=n;y=p.y;pose(p,m);vec3 v=R*(p-piv);vn=R*m;vv=normalize(vec3(0,0,D)-v);gl_Position=proj(v);}`;
  const skin = prog(meshV, FRAG + `in vec3 vn,vv;in float y;uniform float back;
void main(){float s=shown(y);if(s<.002)discard;vec3 n=normalize(vn);float f=1.-abs(dot(n,normalize(vv)));float w=white();
float rim=pow(f,2.6),soft=pow(f,1.2);float key=pow(max(dot(n,normalize(vec3(.35,.85,.45))),0.),6.);
vec3 cd=mix(vec3(.36,.70,.96),vec3(.80,.96,1.),rim);float ad=.10+.34*soft+.75*rim+.16*key;
vec3 cw=mix(vec3(.56,.81,1.),vec3(.27,.58,.95),rim);float aw=.07+.20*soft+.72*rim;
float e=edge(y);float b=mix(1.,.42,back);
put(mix(cd,cw,w)+e*vec3(.5,.7,.8)*(1.-w),clamp(mix(ad,aw,w)*b+e*.5,0.,1.)*s,mix(.62,1.,w));}`);
  const ves = prog(meshV, FRAG + `in vec3 vn,vv;in float y,t;uniform float grow,front;
void main(){float s=shown(y);if(s<.002)discard;vec3 n=normalize(vn),v=normalize(vv);if(dot(n,v)<0.)n=-n;float w=white();
float g=1.-smoothstep(grow-.012,grow,t),lead=exp(-max(grow-t,0.)*22.)*g*front,f=1.-dot(n,v);
float l=.5+.5*dot(n,normalize(vec3(.2,.85,.5))),sp=pow(max(dot(n,normalize(vec3(.15,.7,.75))),0.),26.),pulse=pow(.5+.5*sin(t*15.-time*2.4),12.);
vec3 cd=mix(vec3(.62,.05,.09),vec3(1.,.36,.30),l)+vec3(1.,.42,.34)*pow(f,2.)*.55+sp*.5;
vec3 cw=mix(vec3(.50,.02,.08),vec3(.93,.19,.21),l)*(1.-.22*f*f)+sp*.42;
vec3 hot=mix(cd,cw,w)+pulse*vec3(.22,.12,.10)+lead*mix(vec3(.5),vec3(.25,.3,.35),w),cold=mix(vec3(.26,.50,.72),vec3(.62,.74,.88),w);
put(mix(cold,hot,g),mix(.22,1.,g)*s,1.);}`);

  let o = 8;
  const mesh = () => {
    const n = dv.getUint32(o, true), m = dv.getUint32(o + 4, true), base = o + 8, N = new Int8Array(buf, base + n * 8, n * 3), v = new ArrayBuffer(n * 12), S = new Int16Array(v), B = new Int8Array(v), I = new Uint32Array(m);
    for (let a = 0; a < 3; a++) { let l = 0; for (let i = 0; i < n; i++) { l = (l + dv.getInt16(base + (a * n + i) * 2, true)) << 16 >> 16; S[i * 6 + a] = l; if (!a) S[i * 6 + 3] = dv.getInt16(base + (3 * n + i) * 2, true); B[i * 12 + 8 + a] = N[a * n + i]; } }
    let l = 0; for (let i = 0; i < m; i++) I[i] = l += dv.getInt32(base + n * 11 + i * 4, true);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.SHORT, true, 12, 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); return { vao, n: m, S, I };
  };
  const mSkin = mesh(); o = 8 + L[0]; const mAorta = mesh();
  return { prog, COMMON, skin, ves, mSkin, mAorta };
}

// ---------- frame
const el = { bar: $('.bar'), hero: $('.hero'), map: $('.map'), beam: $('.beam'), white: $('.white'), dim: $('.dim'), scan: $('.scan'), h2: [...document.querySelectorAll('.map h2 span')], intro: $('.intro'), card: $('.card'), wave: $('.wave path'), knob: $('.knob'), num: $('.figure b'), state: $('.state') };
const wanted = () => { const r = track.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight)); return still.matches ? (p < .3 ? 0 : 1) : p; };
let p = wanted(), last = '', then = 0, white = false, leaving = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const ease = 1 - Math.exp(-Math.min(now - then, 250) / 110); then = now; // same feel at any frame rate
  const w = wanted(); p = still.matches ? w : Math.abs(w - p) < .00005 ? w : mix(p, w, ease);
  if (track.getBoundingClientRect().bottom < -50 && p > .999) return; // scrolled past
  const showing = p > T.scan[0], key = p.toFixed(5) + W + H; if (key === last && (!showing || still.matches || document.hidden)) return; last = key;
  const time = still.matches ? 0 : now / 1000, r = t => ramp(t[0], t[1], p), lin = t => clamp((p - t[0]) / (t[1] - t[0]));

  // photo, with a slow push-in
  const z = 1 + .24 * ramp(0, .40, p), px = photo.x + FOCUS[0] * (1 - z) * photo.s, py = photo.y + FOCUS[1] * (1 - z) * photo.s, tr = `translate(${px - 500 * photo.s * z}px,${py}px) scale(${z})`;
  for (const i of photos) i.style.transform = tr;
  const o = pose(r(T.move), z);
  o.th += Math.sin(time * .35) * .035 * r(T.move); const R = basis(o);

  // scan from head to foot
  const sc = lin(T.scan), v = mix(650, 1012, sc), line = py + v * photo.s * z, scanning = Math.min(1, sc * 14, (1 - sc) * 10);
  el.scan.style.opacity = sc > 0 ? 1 : 0;
  const my = sc >= 1 ? 1e4 : v * photo.s, m = `linear-gradient(#000 ${my - 60}px,transparent ${my + 8}px)`; el.scan.style.webkitMaskImage = el.scan.style.maskImage = m;
  const bw = 700 * photo.s * z; el.beam.style.width = bw + 'px'; el.beam.style.transform = `translate(${px + (775 + sc * 30) * photo.s * z - bw / 2}px,${line}px)`; el.beam.style.opacity = clamp(scanning);

  // the room and surgeons fade almost to black while the body appears
  el.dim.style.opacity = .95 * r(T.dim);

  // the lamp floods the page white
  const wh = r(T.white), lx = px + 735 * photo.s * z, ly = Math.max(0, py + 150 * photo.s * z), far = Math.hypot(Math.max(lx, W - lx), H), soft = far * .34, rad = wh * (far + soft) * 1.02;
  el.white.style.background = wh <= 0 ? 'none' : wh >= 1 ? 'var(--page)' : `radial-gradient(circle at ${lx}px ${ly}px,var(--page) ${Math.max(0, rad - soft)}px,rgb(233 237 239/0) ${rad}px)`;

  // menu bar
  // The bar at the top scrolls away with the page. Once the page is white it comes back as the glass bar.
  if (white !== wh > .97) {
    white = !white; open(false); show(); clearTimeout(leaving);
    if (white) { el.bar.classList.remove('leave'); el.bar.classList.add('stuck'); }
    else { el.bar.classList.add('leave'); leaving = setTimeout(() => el.bar.classList.remove('stuck', 'leave'), still.matches ? 0 : 220); }
  }

  const ho = r(T.heroOut); el.hero.style.opacity = 1 - ho; el.hero.style.transform = `translateY(${-ho * 36}px)`; el.hero.style.visibility = ho >= 1 ? 'hidden' : 'visible';
  const ti = r(T.title), tr2 = r(T.trace), sweep = lin([T.title[0] + .04, T.trace[1] - .06]);
  el.map.style.visibility = ti > 0 ? 'visible' : 'hidden';
  el.h2.forEach((s, i) => { s.style.opacity = ti; s.style.setProperty('--k', clamp(sweep * 2 - i, 0, 1) * 124); });
  el.intro.style.opacity = ti; el.intro.style.transform = el.card.style.transform = `translateY(${(1 - ti) * 40}px)`; el.card.style.opacity = ti;
  // device card: 24 options narrow to 3. top and tall place the scale within the card, in %
  const top = W <= 900 ? 12 : 19, tall = W <= 900 ? 76 : 50, lv = top + tall * .92 * tr2, a = 1.1 * Math.sin(time * .8) * (tr2 < 1 ? 1 : .8);
  el.wave.setAttribute('d', `M0 ${lv + a}C30 ${lv - 2.4 * a} 65 ${lv + 2.6 * a} 100 ${lv - a}V100H0Z`);
  el.knob.style.top = tr2 * 92 + '%'; el.num.textContent = Math.round(mix(24, 3, tr2));
  const small = W <= 600;
  pins.forEach((n, i) => {
    const q = project(PINS[i].at, o, R), v = ramp(.80 + i * .04, .86 + i * .04, p);
    n.style.transform = `translate(${q[0]}px,${q[1]}px)`; n.style.opacity = v; const h = room ? (i ? room.end - 46 - q[1] : q[1] - room.top - 46) : .135 * o.S + PINS[i].h * (small ? [.4, .15, 2.1][i] : 1); n.style.setProperty('--h', Math.max(0, h) * v + 'px'); // in the narrow layout B and C share a row just above the card
    // on phones the third label goes above the body, and text with no room on the right sits left of its circle
    n.classList.toggle('up', !!PINS[i].up || small && i === 2); n.classList.toggle('wrap', W > 900 && q[0] + 24 + names[i] > el.card.offsetLeft - 12); n.classList.toggle('flip', !!room && i === 1 || q[0] + n.lastElementChild.offsetWidth > W - 4);
  });

  draw({ o, R, scan: sc <= 0 ? -1e4 : sc >= 1 ? 1e5 : line, bloom: [lx, ly, rad, Math.max(1, soft)], fade: r(T.move), grow: tr2 * 1.02, front: tr2 > 0 && tr2 < 1 ? 1 : 0, time });
}
size(); addEventListener('resize', size); document.fonts.ready.then(size);
const tog = $('.toggle'), open = v => { el.bar.classList.toggle('open', v); tog.setAttribute('aria-expanded', v); };
tog.addEventListener('click', () => open(!el.bar.classList.contains('open')));
// dropdowns: hover with a mouse, tap or Enter otherwise. On phones they are plain lists, so their buttons are switched off
const groups = [...document.querySelectorAll('.group')], phone = matchMedia('(max-width:900px)');
const show = g => groups.forEach(x => { x.classList.toggle('show', x === g); x.firstElementChild.setAttribute('aria-expanded', phone.matches || x === g); });
const fit = () => { groups.forEach(g => g.firstElementChild.disabled = phone.matches); show(); }; fit(); phone.addEventListener('change', fit);
groups.forEach(g => {
  g.addEventListener('pointerenter', e => e.pointerType === 'mouse' && show(g));
  g.addEventListener('pointerleave', e => e.pointerType === 'mouse' && show());
  g.addEventListener('focusout', e => g.contains(e.relatedTarget) || show());
  g.firstElementChild.addEventListener('click', e => show(e.pointerType !== 'mouse' && g.classList.contains('show') ? null : g));
});
addEventListener('pointerdown', e => e.target.closest('.group') || show());
addEventListener('keydown', e => { if (e.key !== 'Escape') return; const g = groups.find(x => x.classList.contains('show')); if (g?.contains(document.activeElement)) g.firstElementChild.focus(); show(); open(false); });
$('nav').addEventListener('click', e => { if (e.target.closest('a')) { show(); open(false); } });
requestAnimationFrame(frame);
// the 3D body is the heaviest part, so it loads after everything the landing needs
if (gl) { try {
  await new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'body-data.js', fetchPriority: 'low', onload: ok, onerror: no })));
  await initGL(); last = '';
} catch (e) { console.error('Body model could not start', e); } }
window.bodyReady?.();
window.toralisReady = true;
})();
