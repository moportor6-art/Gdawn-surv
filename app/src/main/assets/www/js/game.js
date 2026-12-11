// Grim Dawn Survivor — v0.2 engine (Canvas 2D)
(async function () {
'use strict';
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const BASE = 'assets/';
const PITCH = 50 * Math.PI / 180, SQ = Math.sin(PITCH);
const SPR = 0.6;                       // sprite px -> screen px at zoom 1
const O = OPC.datos;
let DPR = Math.min(window.devicePixelRatio || 1, OPC.dprMax());
let W = 0, H = 0;
function resize() { DPR = Math.min(window.devicePixelRatio || 1, OPC.dprMax()); W = cv.width = Math.round(innerWidth * DPR); H = cv.height = Math.round(innerHeight * DPR); }
addEventListener('resize', () => { resize(); if (typeof joyEstilo === 'function' && state) joyEstilo(); }); resize();
OPC.alCambiar(k => { if (k === 'calidad') resize(); if (k === 'joy' || k === 'joyModo') joyEstilo(); });

const store = { get(k, d) { try { const v = localStorage.getItem('gds_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
                set(k, v) { try { localStorage.setItem('gds_' + k, JSON.stringify(v)); } catch (e) {} } };

// ---------------------------------------------------------------- assets
const man = await (await fetch(BASE + 'manifest.json')).json();
const IM = {}; let loaded = 0, total = 0;
function load(key, src) { total++; return new Promise(r => { const i = new Image(); i.onload = () => { IM[key] = i; loaded++; $('loadFill').style.width = (loaded / total * 100) + '%'; r(); }; i.onerror = () => { loaded++; r(); }; i.src = src; }); }
const jobs = [];
for (const [c, m] of Object.entries(man.chars)) for (const [a, d] of Object.entries(m.anims)) jobs.push(load(c + ':' + a, BASE + 'chars/' + d.file));
for (const f of man.floors) jobs.push(load('floor:' + f, BASE + 'floors/' + f));
for (const [p, d] of Object.entries(man.props || {})) jobs.push(load('prop:' + p, BASE + 'props/' + d.file));
for (const [p, d] of Object.entries(man.scenery || {})) jobs.push(load('scen:' + p, BASE + 'scenery/' + d.file));
for (const [p, f] of Object.entries(man.fx || {})) jobs.push(load('fx:' + p, BASE + 'fx/' + f));
await Promise.all(jobs);
// 0.4.2: los sprites se hornean a más resolución (ppu) que las unidades del juego (gamePpu): se dibujan reducidos = más nítidos
const SK = (man.gamePpu || 40) / (man.ppu || 40);
for (const m of Object.values(man.chars)) {
  for (const ad of Object.values(m.anims)) { const c = ad.cell || m.cell, a = ad.anchor || m.anchor; ad.src = c; ad.cell = [c[0] * SK, c[1] * SK]; ad.anchor = [a[0] * SK, a[1] * SK]; }
  m.cell = [m.cell[0] * SK, m.cell[1] * SK]; m.anchor = [m.anchor[0] * SK, m.anchor[1] * SK];
}
for (const d of [...Object.values(man.props || {}), ...Object.values(man.scenery || {})]) { d.cell = [d.cell[0] * SK, d.cell[1] * SK]; d.anchor = [d.anchor[0] * SK, d.anchor[1] * SK]; }
ESCENARIO.iniciar(man, IM, SQ);

// tinted copies of a sprite sheet (elites, boss)
const tintCache = {};
function tinted(key, rgb, amt) {
  const k = key + rgb.join(',') + amt; if (tintCache[k]) return tintCache[k];
  const src = IM[key]; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  // multiply keeps the texture detail; destination-in restores the sprite's alpha
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = amt; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0);
  return (tintCache[k] = c);
}
// white silhouette for hit flash
const flashCache = {};
function flashSheet(key) {
  if (flashCache[key]) return flashCache[key];
  const src = IM[key]; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fff8e8'; g.fillRect(0, 0, c.width, c.height);
  return (flashCache[key] = c);
}

// tinte por cuadro (élites, jefe, congelado, golpe): copias pequeñas en caché en vez de hojas enteras
const frameCache = new Map();
function frameTint(key, ad, fr, dir, rgb, blanco) {
  const k = key + '|' + fr + '|' + dir + '|' + rgb; let c = frameCache.get(k); if (c) return c;
  if (frameCache.size > 900) frameCache.clear();
  const [sw, sh] = ad.src; c = document.createElement('canvas'); c.width = sw; c.height = sh; const g = c.getContext('2d');
  g.drawImage(IM[key], fr * sw, dir * sh, sw, sh, 0, 0, sw, sh);
  if (blanco) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgb; g.fillRect(0, 0, sw, sh); }
  else { g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, sw, sh); g.globalCompositeOperation = 'destination-in'; g.drawImage(IM[key], fr * sw, dir * sh, sw, sh, 0, 0, sw, sh); }
  frameCache.set(k, c); return c;
}
// dibuja un cuadro de una animación con su ancla en (x, y); tint: [r,g,b] o '#fff' (destello)
function drawFrame(key, ad, fr, dir, x, y, sc, tint, blanco) {
  const img = IM[key]; if (!img) return;
  const [sw, sh] = ad.src, [cw, ch] = ad.cell, [ax, ay] = ad.anchor;
  if (tint) ctx.drawImage(frameTint(key, ad, fr, dir, tint, blanco), x - ax * sc, y - ay * sc, cw * sc, ch * sc);
  else ctx.drawImage(img, fr * sw, dir * sh, sw, sh, x - ax * sc, y - ay * sc, cw * sc, ch * sc);
}

// floor pattern, squashed to the camera angle and darkened
let floorPat = null, floorK = 1;
function makeFloor(name) {
  const img = IM['floor:' + name]; const c = document.createElement('canvas');
  c.width = img.width; c.height = Math.round(img.width * SQ); const g = c.getContext('2d'); floorK = 512 / img.width;
  g.drawImage(img, 0, 0, c.width, c.height); g.fillStyle = 'rgba(12,9,6,.30)'; g.fillRect(0, 0, c.width, c.height);
  floorPat = ctx.createPattern(c, 'repeat');
}

// ---------------------------------------------------------------- helpers
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dirOf = (dx, dy) => (((Math.round(Math.atan2(dx, dy) * 180 / Math.PI / 45)) % 8) + 8) % 8;
function frameOf(ad, t) { const f = Math.floor(t * ad.fps); return ad.loop ? f % ad.frames : Math.min(f, ad.frames - 1); }
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// ---------------------------------------------------------------- input
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.key === 'Escape' || e.key === 'p') togglePause(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const JB = $('joyBase'), JK = $('joyKnob');
const JOYK = { chico: 0.8, normal: 1, grande: 1.3 };
function joyEstilo() {
  const k = JOYK[O.joy] || 1; document.documentElement.style.setProperty('--joy', k);
  if (O.joyModo === 'fijo') { JB.style.left = (80 * k + 16) + 'px'; JB.style.top = (innerHeight - 80 * k - 30) + 'px'; }
  JB.classList.toggle('hide', !(O.joyModo === 'fijo' && state === 'play'));
}
function joyCentro() { const r = JB.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
cv.addEventListener('pointerdown', e => {
  if (state !== 'play' || joy.id !== null) return;
  if (O.joyModo === 'fijo') { if (e.clientX > innerWidth * 0.6) return; [joy.ox, joy.oy] = joyCentro(); }
  else { if (innerWidth > innerHeight && e.clientX > innerWidth * 0.55) return; joy.ox = e.clientX; joy.oy = e.clientY; JB.style.left = e.clientX + 'px'; JB.style.top = e.clientY + 'px'; }
  joy.id = e.pointerId; joy.x = joy.y = 0; JB.classList.remove('hide'); JK.style.transform = ''; moverJoy(e);
});
function moverJoy(e) { let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy), m = 50 * (JOYK[O.joy] || 1);
  if (l > m) { dx *= m / l; dy *= m / l; } joy.x = dx / m; joy.y = dy / m; JK.style.transform = `translate(${dx}px,${dy}px)`; }
cv.addEventListener('pointermove', e => { if (e.pointerId === joy.id) moverJoy(e); });
const endJoy = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; JK.style.transform = ''; if (O.joyModo !== 'fijo') JB.classList.add('hide'); };
cv.addEventListener('pointerup', endJoy); cv.addEventListener('pointercancel', endJoy);

document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && !b.classList.contains('choice')) AUDIO.sfx('boton', 'interfaz', 0.7); });

// ---------------------------------------------------------------- state
let state = 'load', G = null;

function maestria() { const m = GUARDADO.datos.maestria; return GD.MAESTRIAS[m] ? m : 'soldado'; }
function newGame() {
  const piso = man.floors[Math.floor(Math.random() * man.floors.length)];
  makeFloor(piso); ESCENARIO.nueva((Math.random() * 1e9) | 0, man.floors, piso);
  G = {
    t: 0, kills: 0, gold: 0, level: 1, xp: 0, xpNext: 5, pendingLv: 0, endless: false, bossSpawned: false, bossDead: false,
    P: { x: 0, y: 0, r: 22, hp: 100, maxhp: 100, dir: 0, anim: 'idle', at: 0, arate: 1, inv: 0, hurt: 0, dash: null },
    st: { dmg: 1, cd: 1, area: 1, crit: 0.05, critMul: 1.8, spd: 230, pickup: 90, armor: 0, regen: 0.2 },
    sk: {}, pa: {}, cool: {},
    foes: [], orbs: [], fx: [], nums: [], props: [], waves: [], proj: [], lobs: [], cielos: [], zonas: [], torres: [], pets: [], bladeHits: new Map(),
    dmgBy: {}, killsBy: {}, meta: GUARDADO.meta(), revivido: false, spawnAcc: 0, nextHorde: 60, nextProp: 0, cam: { x: 0, y: 0 }, shake: 0,
  };
  const ms = GD.MAESTRIAS[maestria()]; G.maestria = maestria(); G.hero = ms.hero; G.base = ms.base; G.sk[ms.base] = 1; G.cool[ms.base] = 0.3;
  G.P.maxhp = 0; recalc(); G.P.hp = G.P.maxhp;
  for (let i = 0; i < 10; i++) spawnProp(true);
}

function recalc() {
  const s = G.st, pa = G.pa, P = G.P;
  const oldMax = P.maxhp;
  const M = G.meta;
  P.maxhp = Math.round(100 * (1 + 0.2 * (pa.acond || 0) + M.vida));
  if (P.maxhp > oldMax) P.hp += P.maxhp - oldMax;
  s.armor = Math.min(0.8, 0.07 * (pa.menhir || 0) + M.armor);
  s.dmg = 1 + 0.12 * (pa.veter || 0) + M.dmg;
  s.cd = Math.pow(0.92, pa.mando || 0);
  s.crit = 0.05 + 0.06 * (pa.conde || 0);
  s.spd = 230 * (1 + 0.08 * (pa.marcha || 0) + M.spd);
  s.pickup = 90 * (1 + 0.35 * (pa.rover || 0) + M.pickup);
  s.regen = 0.2 + 0.8 * (pa.sangre || 0) + M.regen;
  renderSkillHud();
}

// ---------------------------------------------------------------- spawning
function spawnFoe(type, opts = {}) {
  const d = GD.ENEMIES[type], ang = opts.ang ?? rnd(0, Math.PI * 2);
  const dist = opts.dist ?? (viewR() + rnd(60, 220));
  const tm = 1 + G.t / 60 * 0.38 + (G.endless ? (G.t - GD.RUN_TIME) / 60 * 0.6 : 0);
  const elite = opts.elite || (G.t > 60 && Math.random() < 0.012);
  const f = { type, x: G.P.x + Math.cos(ang) * dist, y: G.P.y + Math.sin(ang) * dist, r: d.r, spd: d.spd * rnd(.9, 1.1), dmg: d.dmg * (1 + G.t / 300),
    hp: d.hp * tm, maxhp: d.hp * tm, xp: d.xp, dir: 0, anim: 'run', at: rnd(0, 2), atk: 0, flash: 0, slow: 0, stun: 0, dead: 0, kx: 0, ky: 0, scale: 1, mass: d.mass, sheetTint: null };
  if (elite) { AUDIO.sfx('grito_' + type, 'monstruos', 0.9, 300); f.elite = true; f.hp *= 7; f.maxhp = f.hp; f.r *= 1.3; f.scale = 1.32; f.xp *= 8; f.dmg *= 1.6; f.mass *= 3; f.sheetTint = [230, 170, 60]; }
  if (opts.boss) { const B = GD.BOSS; Object.assign(f, { boss: true, hp: B.hp * (1 + G.t / 600), maxhp: B.hp * (1 + G.t / 600), spd: B.spd, dmg: B.dmg, xp: B.xp, r: B.r, scale: B.scale, mass: 50, sheetTint: B.tint }); }
  G.foes.push(f); return f;
}
// el héroe mide lo mismo acostado o de pie: se escala con el lado corto (412 px = teléfono)
function zoomNow() { return O.zoom * DPR * SPR * clamp(Math.min(innerWidth, innerHeight) / 412, 0.9, 2.2); }
function viewR() { return Math.hypot(W / 2, H / 2 / SQ) / zoomNow(); }

function director(dt) {
  const t = G.t;
  const cap = Math.min(80 + t * 1.1, 380) + (G.endless ? 120 : 0);
  const rate = 1.6 + t * 0.055 + (G.endless ? 4 : 0);
  G.spawnAcc += rate * dt;
  const pool = Object.entries(GD.ENEMIES).filter(([k, d]) => t >= d.from).map(([k]) => k);
  while (G.spawnAcc >= 1) { G.spawnAcc -= 1; if (G.foes.length < cap) { const w = Math.random();
      const type = w < 0.45 ? 'zombie' : w < 0.7 ? 'bonerat' : pool[Math.floor(Math.random() * pool.length)]; spawnFoe(type); } }
  if (t >= G.nextHorde) { // encircling horde
    G.nextHorde += 60; const type = t < 120 ? 'zombie' : t < 200 ? 'skeleton' : 'rifthound', n = 28 + Math.floor(t / 15);
    for (let i = 0; i < n; i++) spawnFoe(type, { ang: i / n * Math.PI * 2 });
    banner(t < 120 ? 'Una horda de muertos se acerca' : t < 200 ? 'Los esqueletos se levantan' : 'Los sabuesos abisales cruzan la grieta');
  }
  if (!G.bossSpawned && t >= GD.BOSS_AT) {
    G.bossSpawned = true; const b = spawnFoe(GD.BOSS.base, { boss: true }); G.boss = b;
    $('bossName').textContent = GD.BOSS.name; $('bossBar').classList.remove('hide'); banner('¡' + GD.BOSS.name + '!'); G.shake = 0.6; OPC.vibrar(250); AUDIO.sfx('jefe', 'monstruos'); AUDIO.tema('jefe');
  }
}

function spawnProp(initial) {
  const kinds = ['barrel', 'barrel', 'barrel_slim', 'crate', 'jug'];
  const k = kinds[Math.floor(Math.random() * kinds.length)];
  const ang = rnd(0, Math.PI * 2), d = initial ? rnd(200, 900) : rnd(700, 1100);
  const vr = viewR(); const dd = initial ? d : vr + rnd(80, 300);
  const pr = { kind: k, x: G.P.x + Math.cos(ang) * dd, y: G.P.y + Math.sin(ang) * dd, r: 22, hp: 1 }; ESCENARIO.chocar(pr, 30); G.props.push(pr);
}

// ---------------------------------------------------------------- combat
function hurtFoe(f, dmg, src, kb = 0, fromX, fromY, quiet) {
  if (f.dead) return;
  let crit = Math.random() < G.st.crit; dmg *= G.st.dmg * buffMul() * (crit ? G.st.critMul : 1) * (f.vulnT > G.t ? 1 + f.vuln : 1);
  f.hp -= dmg; f.flash = 0.09; G.dmgBy[src] = (G.dmgBy[src] || 0) + dmg;
  if (!quiet) AUDIO.sfx(f.type === 'skeleton' ? 'golpe_hueso' : 'golpe', 'efectos', 0.45, 55);
  if (kb && !f.boss) { const dx = f.x - fromX, dy = f.y - fromY, l = Math.hypot(dx, dy) || 1; f.kx += dx / l * kb / f.mass; f.ky += dy / l * kb / f.mass; }
  if (O.numeros && G.nums.length < 160) G.nums.push({ x: f.x + rnd(-8, 8), y: f.y, z: 60 * f.scale, v: Math.round(dmg), t: 0, crit });
  if (f.hp <= 0) killFoe(f); else alGolpear(f, src);
}
function killFoe(f) {
  f.dead = 1; f.at = 0; f.anim = 'death'; G.kills++; G.killsBy[f.type] = (G.killsBy[f.type] || 0) + 1; AUDIO.sfx('muerte_' + f.type, 'monstruos', 0.8);
  dropOrb(f.x, f.y, f.xp);
  if (f.elite || f.boss) { G.orbs.push({ x: f.x + 20, y: f.y, v: 0, kind: 'potion' }); G.gold += f.boss ? 250 : 25; }
  else if (Math.random() < 0.02) G.gold += 1 + Math.floor(Math.random() * 3);
  if (f.boss) { G.bossDead = true; G.winAt = G.t + 1.6; $('bossBar').classList.add('hide'); G.shake = 0.8; }
}
function dropOrb(x, y, v) {
  if (G.orbs.length > 420) { // merge into a nearby orb to keep counts down
    const o = G.orbs[Math.floor(Math.random() * G.orbs.length)]; if (o.kind === 'xp') { o.v += v; return; } }
  G.orbs.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), v, kind: 'xp' });
}

// spatial hash
const CELL = 80; let grid = new Map();
function buildGrid() { grid = new Map(); for (const f of G.foes) { if (f.dead) continue; const k = ((f.x / CELL) | 0) * 73856093 ^ ((f.y / CELL) | 0) * 19349663; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(f); } }
function query(x, y, r, cb) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const a = grid.get((i | 0) * 73856093 ^ (j | 0) * 19349663); if (a) for (const f of a) cb(f); }
}
function nearest(x, y, maxd) { let best = null, bd = maxd * maxd; for (const f of G.foes) { if (f.dead) continue; const d = (f.x - x) ** 2 + (f.y - y) ** 2; if (d < bd) { bd = d; best = f; } } return best; }

// ---------------------------------------------------------------- skills (0.4.0: motor por tipos)
const lv = k => G.sk[k] || 0;
const MULT = new Set(['R', 'range', 'dur', 'every', 'w', 'dot', 'vuln', 'freeze', 'dmgMul', 'atk']);
// parámetros de una habilidad a su nivel actual
function sv(k) {
  const d = GD.SKILLS[k], L = lv(k), v = Object.assign({}, d); v.L = L; v.k = k;
  if (d.sub) v.sub = Object.assign({}, d.sub);
  const f = 1 + 0.25 * (L - 1);
  v.dmg = (d.dmg || 0) * f; if (d.dps) v.dps = d.dps * f; if (v.sub) v.sub.dmg = (d.sub.dmg || 0) * f;
  if (d.cd) v.cd = d.cd * Math.pow(0.92, L - 1) * G.st.cd;
  const ap = m => { for (const [key, x] of Object.entries(m)) {
    if (key === 'dmgx') { v.dmg *= x; if (v.dps) v.dps *= x; continue; }
    if (key === 'jumps' && v.sub) { v.sub.jumps = (v.sub.jumps || 0) + x; continue; }
    if (MULT.has(key) && v[key] !== undefined) v[key] *= x; else v[key] = (v[key] || 0) + x; } };
  if (L >= 3 && d.m3) ap(d.m3);
  if (L >= 6 && d.m6) ap(d.m6);
  if (v.R) v.R *= G.st.area; if (v.w) v.w *= G.st.area;
  return v;
}
function descNivel(d, L) {   // texto de la carta para pasar al nivel L+1
  if (L === 0) return d.desc;
  const n = L + 1;
  if (n === 3) return d.t3 + ' · +25% daño';
  if (n === 6) return d.t6 + ' · +25% daño';
  return '+25% daño · −8% enfriamiento';
}
const buffMul = () => (G.buffT > G.t ? 1 + G.buffMul : 1);
function fxTex(tex, x, y, o = {}) { if (G.fx.length < OPC.maxEfectos()) G.fx.push(Object.assign({ k: 'tex', tex, x, y, t: 0, life: 0.4, s0: 80, s1: 160, z: 0, rot: Math.random() * 6.28, rs: 0, a: 1, ground: false }, o)); }

function updateSkills(dt) {
  const P = G.P;
  for (const k of Object.keys(G.sk)) {
    const d = GD.SKILLS[k];
    if (d.type === 'orbit') { orbit(k, dt); continue; }
    if (d.type === 'aura') { aura(k, dt); continue; }
    if (d.type === 'mascota') { mantenerMascotas(k); continue; }
    if (d.type === 'onhit') continue;
    G.cool[k] = (G.cool[k] ?? 0.4) - dt;
    if (G.cool[k] > 0 || P.dash) continue;
    const v = sv(k);
    const ok = lanzar(k, v, P.x, P.y);
    G.cool[k] = ok ? v.cd : 0.25;
  }
}
function lanzar(k, v, ox, oy) {
  switch (v.type) {
    case 'arco': return arco(k, v);
    case 'proj': return proyectil(k, v, ox, oy);
    case 'onda': return onda(k, v);
    case 'nova': return nova(k, v);
    case 'dash': return dash(k, v);
    case 'lobo': return lobo(k, v, ox, oy);
    case 'cielo': return cielo(k, v);
    case 'cadena': return cadena(k, v, ox, oy);
    case 'zona': return zona(k, v);
    case 'buff': G.buffT = G.t + v.dur; G.buffMul = v.dmgMul; AUDIO.sfx(v.sfx); fxTex('anillo_fuego', G.P.x, G.P.y, { life: 0.6, s0: 60, s1: 260, ground: true }); return true;
    case 'torreta': return torreta(k, v);
  }
  return false;
}
function animAtaque(tx, ty, dur) {
  // quieto: ataque completo; corriendo: piernas corriendo y torso atacando (animación combinada horneada)
  const P = G.P, an = G.moving && man.chars[G.hero].anims.runattack ? 'runattack' : 'attack', ad = man.chars[G.hero].anims[an];
  P.dir = dirOf(tx - P.x, ty - P.y); P.anim = an; P.at = 0; P.arate = ad.frames / ad.fps / Math.min(dur, 0.8);
}
// -- golpe en arco (espada, dos hojas, hacha)
function arco(k, v) {
  const P = G.P, tgt = nearest(P.x, P.y, v.R * 2.1); if (!tgt) return false;
  const ang = Math.atan2(tgt.y - P.y, tgt.x - P.x);
  if (v.base) animAtaque(tgt.x, tgt.y, v.cd);
  AUDIO.sfx(v.sfx);
  const n = v.hits || 1;
  for (let i = 0; i < n; i++) setTimeout(() => { if (G && state === 'play') swing(k, v, ang + (i % 2 ? 0.25 : -0.1)); }, 110 + i * 120);
  return true;
}
function swing(k, v, a) {
  const P = G.P, arcs = v.back ? [a, a + Math.PI] : [a];
  for (const aa of arcs) {
    fxTex(v.fx || 'torbellino', P.x + Math.cos(aa) * v.R * 0.45, P.y + Math.sin(aa) * v.R * 0.45, { life: 0.22, s0: v.R * 1.3, s1: v.R * 1.6, rot: aa + Math.PI / 2, z: 30, a: 0.9 });
    query(P.x, P.y, v.R + 30, f => {
      if (f.dead) return; const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy); if (d > v.R + f.r) return;
      let da = Math.atan2(dy, dx) - aa; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > v.arc + f.r / Math.max(d, 1)) return;
      hurtFoe(f, v.dmg, k, v.kb, P.x, P.y);
      if (v.zap && Math.random() < 0.35) cadena(k, { dmg: v.dmg * 0.6, jumps: 1, range: 260, tex: 'cadena', color2: '170,210,255' }, f.x, f.y, f);
    });
    for (const p of G.props) if (p.hp > 0 && Math.hypot(p.x - P.x, p.y - P.y) < v.R + 20) breakProp(p);
  }
}
// Golpe de Fuego: explosión al golpear con el ataque básico
function alGolpear(f, src) {
  if (src !== G.base || !G.sk.golpe_fuego || G.enFuego) return;
  const v = sv('golpe_fuego'); if (Math.random() >= v.chance) return;
  G.enFuego = true; explosion('golpe_fuego', f.x, f.y, v.R, v.dmg, 'explosion', v.sfx);
  if (v.burn) G.zonas.push({ x: f.x, y: f.y, R: v.R * 0.8, dps: v.dmg * 0.3, dur: 2.5, t: 0, tick: 0, tex: 'llama', src: 'golpe_fuego' });
  G.enFuego = false;
}
function explosion(src, x, y, R, dmg, tex, sfx) {
  if (sfx) AUDIO.sfx(sfx, 'efectos', 0.8, 60);
  fxTex(tex || 'explosion', x, y, { life: 0.5, s0: R * 0.8, s1: R * 2.2, z: 20, rs: 1.5 });
  fxTex('humo', x, y, { life: 0.9, s0: R, s1: R * 2.4, z: 30, a: 0.6, add: false });
  query(x, y, R + 30, f => { if (!f.dead && (f.x - x) ** 2 + (f.y - y) ** 2 < (R + f.r) ** 2) hurtFoe(f, dmg, src, 60, x, y); });
  for (const p of G.props) if (p.hp > 0 && Math.hypot(p.x - x, p.y - y) < R) breakProp(p);
}
// -- proyectiles
function proyectil(k, v, ox, oy, angForzado) {
  const P = G.P, tgt = nearest(ox, oy, 750);
  if (!tgt && !v.wander) return false;
  const base = angForzado ?? (tgt ? Math.atan2(tgt.y - oy, tgt.x - ox) : Math.random() * 6.28);
  if (v.base && tgt) animAtaque(tgt.x, tgt.y, v.cd);
  AUDIO.sfx(v.sfx, 'efectos', 0.7);
  const n = v.count || 1, spread = v.spread ?? (n > 1 ? 0.14 * (n - 1) : 0);
  const angs = []; for (let i = 0; i < n; i++) angs.push(base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0));
  if (v.back) for (const a of [...angs]) angs.push(a + Math.PI);
  for (const a of angs) G.proj.push({ x: ox + Math.cos(a) * 20, y: oy + Math.sin(a) * 20, a, spd: v.spd, dmg: v.dmg, R: 26 * (v.size || 0.4) + 10, pierce: v.pierce || 0,
    hit: new Map(), life: v.life || 1.1, tex: v.tex, size: v.size || 0.4, src: k, homing: v.homing, spin: v.spin, aoe: v.aoe, tick: v.tick, wander: v.wander, hitSfx: v.hitSfx });
  return true;
}
function moverProyectiles(dt) {
  for (const p of G.proj) {
    p.life -= dt;
    if (p.homing) { const t = nearest(p.x, p.y, 420); if (t) { let da = Math.atan2(t.y - p.y, t.x - p.x) - p.a; da = Math.atan2(Math.sin(da), Math.cos(da)); p.a += clamp(da, -6 * dt, 6 * dt); } }
    if (p.wander) p.a += (Math.random() - 0.5) * 3 * dt;
    p.x += Math.cos(p.a) * p.spd * dt; p.y += Math.sin(p.a) * p.spd * dt;
    query(p.x, p.y, p.R + 30, f => {
      if (f.dead || p.life <= 0) return;
      const last = p.hit.get(f); if (last !== undefined && (!p.tick || G.t - last < p.tick)) return;
      if ((f.x - p.x) ** 2 + (f.y - p.y) ** 2 > (p.R + f.r) ** 2) return;
      p.hit.set(f, G.t); hurtFoe(f, p.dmg, p.src, 40, p.x - Math.cos(p.a) * 30, p.y - Math.sin(p.a) * 30);
      if (p.hitSfx) AUDIO.sfx(p.hitSfx, 'efectos', 0.5, 80);
      if (p.aoe) explosion(p.src, p.x, p.y, p.aoe, p.dmg * 0.6, 'fuego_morado');
      else fxTex('chispa', p.x, p.y, { life: 0.18, s0: 30, s1: 70, z: 30 });
      if (!p.tick) { p.pierce--; if (p.pierce < 0) p.life = 0; }
    });
    for (const pr of G.props) if (pr.hp > 0 && Math.hypot(pr.x - p.x, pr.y - p.y) < p.R + 15) breakProp(pr);
  }
  G.proj = G.proj.filter(p => p.life > 0);
}
// -- Ola de Fuerza
function onda(k, v) {
  const P = G.P, tgt = nearest(P.x, P.y, 600); if (!tgt) return false;
  const base = Math.atan2(tgt.y - P.y, tgt.x - P.x), angs = [base];
  if (v.dual) angs.push(base + Math.PI); if (v.fan) angs.push(base - 0.5, base + 0.5, base + Math.PI - 0.5);
  AUDIO.sfx(v.sfx);
  for (const a of angs) G.waves.push({ x: P.x, y: P.y, a, d: 0, range: v.range, w: v.w, dmg: v.dmg, hit: new Set(), src: k });
  return true;
}
// -- estallido alrededor del héroe
function nova(k, v) {
  const P = G.P; if (!nearest(P.x, P.y, v.R * 1.1)) return false;
  const go = () => {
    AUDIO.sfx(v.sfx); if (v.sfx2) AUDIO.sfx(v.sfx2, 'efectos', 0.8);
    fxTex(v.tex || 'anillo', P.x, P.y, { life: 0.45, s0: v.R * 0.4, s1: v.R * 2.2, ground: true, rs: v.spin ? 8 : 0.5, a: 0.9 });
    if (v.freeze) fxTex('anillo', P.x, P.y, { life: 0.6, s0: v.R * 0.3, s1: v.R * 2, ground: true, a: 0.7, tint: 'hielo' });
    G.shake = Math.max(G.shake, 0.15);
    query(P.x, P.y, v.R, f => { if (f.dead || (f.x - P.x) ** 2 + (f.y - P.y) ** 2 > v.R * v.R) return;
      hurtFoe(f, v.dmg, k, v.kb || 0, P.x, P.y);
      if (v.slow) f.slow = v.slow; if (v.stun) f.stun = Math.max(f.stun, v.stun);
      if (v.freeze) { f.stun = Math.max(f.stun, v.freeze); f.frozenT = G.t + v.freeze; }
      if (v.dot) { f.dotT = G.t + 4; f.dotDps = v.dot * (1 + 0.25 * (v.L - 1)); f.dotSrc = k; } });
  };
  go(); if (v.twice) setTimeout(() => { if (G && state === 'play') go(); }, 350);
  return true;
}
// -- embestida (Blitz, Golpe de las Sombras)
function dash(k, v) {
  const P = G.P, tgt = nearest(P.x, P.y, v.range); if (!tgt) return false;
  startDash(tgt, v, v.again ? 1 : 0); return true;
}
function startDash(tgt, v, again) {
  const P = G.P; const dx = tgt.x - P.x, dy = tgt.y - P.y, l = Math.hypot(dx, dy) || 1;
  P.dash = { vx: dx / l, vy: dy / l, left: Math.min(l + 80, v.range), hit: new Set(), dmg: v.dmg, again, v, src: v.k };
  P.dir = dirOf(dx, dy); P.anim = 'run'; P.inv = 0.5; AUDIO.sfx(v.sfx);
  if (v.shadow) fxTex('humo', P.x, P.y, { life: 0.5, s0: 60, s1: 140, z: 40, add: false, a: 0.8 });
}
// -- granadas y bombas
function puntoDenso(ox, oy, rango) {
  let best = null, bn = -1;
  for (let i = 0; i < 10; i++) { const f = G.foes[Math.floor(Math.random() * G.foes.length)]; if (!f || f.dead || Math.hypot(f.x - ox, f.y - oy) > rango) continue;
    let n = 0; query(f.x, f.y, 140, o => { if (!o.dead) n++; }); if (n > bn) { bn = n; best = f; } }
  return best;
}
function lobo(k, v, ox, oy) {
  const t0 = puntoDenso(ox, oy, 650) || nearest(ox, oy, 650); if (!t0) return false;
  AUDIO.sfx(k === 'mortero' ? 'mortero' : 'pistola', 'efectos', 0.4);
  for (let i = 0; i < (v.count || 1); i++) {
    const tx = t0.x + (i ? (Math.random() - 0.5) * 220 : 0), ty = t0.y + (i ? (Math.random() - 0.5) * 220 : 0);
    G.lobs.push({ x0: ox, y0: oy, x1: tx, y1: ty, t: 0, T: v.flight || 0.7, dmg: v.dmg, R: v.R, src: k, tex: v.tex, prop: v.prop, cluster: v.cluster || 0, sfx: v.sfx });
  }
  return true;
}
function moverLobs(dt) {
  for (const b of G.lobs) {
    b.t += dt;
    if (b.t >= b.T && !b.done) {
      b.done = true; explosion(b.src, b.x1, b.y1, b.R, b.dmg, b.tex, b.sfx);
      for (let i = 0; i < b.cluster; i++) { const a = Math.random() * 6.28, d = 60 + Math.random() * b.R * 1.6;
        G.lobs.push({ x0: b.x1, y0: b.y1, x1: b.x1 + Math.cos(a) * d, y1: b.y1 + Math.sin(a) * d, t: 0, T: 0.25 + Math.random() * 0.3, dmg: b.dmg * 0.6, R: b.R * 0.6, src: b.src, tex: 'explosion', prop: null, cluster: 0, sfx: 'granada' }); }
    }
  }
  G.lobs = G.lobs.filter(b => !b.done);
}
// -- golpes del cielo (meteoro, rayos)
function cielo(k, v) {
  const P = G.P; const enVista = G.foes.filter(f => !f.dead && Math.hypot(f.x - P.x, f.y - P.y) < 600); if (!enVista.length) return false;
  for (let i = 0; i < v.count; i++) {
    let x, y;
    if (v.around) { const a = Math.random() * 6.28, d = 60 + Math.random() * 360; x = P.x + Math.cos(a) * d; y = P.y + Math.sin(a) * d; const f = enVista[Math.floor(Math.random() * enVista.length)]; if (Math.random() < 0.6) { x = f.x; y = f.y; } }
    else { const f = (i === 0 && puntoDenso(P.x, P.y, 600)) || enVista[Math.floor(Math.random() * enVista.length)]; x = f.x; y = f.y; }
    G.cielos.push({ x, y, t: -i * 0.12, delay: v.delay, dmg: v.dmg, R: v.R, tex: v.tex, tex2: v.tex2, src: k, sfx: v.sfx });
  }
  return true;
}
function moverCielos(dt) {
  for (const c of G.cielos) {
    c.t += dt;
    if (c.t >= c.delay && !c.done) {
      c.done = true; AUDIO.sfx(c.sfx, 'efectos', 0.7, 60);
      if (c.tex === 'rayo_v') { fxTex('rayo_v', c.x, c.y, { life: 0.25, s0: 260, s1: 260, rot: 0, z: 0, strike: 1 }); fxTex('chispa_rayo', c.x, c.y, { life: 0.3, s0: 80, s1: 160, ground: true }); }
      else { fxTex('anillo', c.x, c.y, { life: 0.5, s0: c.R * 0.5, s1: c.R * 2.4, ground: true, tint: 'hielo' }); fxTex(c.tex2 || 'hielo', c.x, c.y, { life: 0.4, s0: c.R, s1: c.R * 1.4, z: 20 }); }
      query(c.x, c.y, c.R + 30, f => { if (!f.dead && (f.x - c.x) ** 2 + (f.y - c.y) ** 2 < (c.R + f.r) ** 2) { hurtFoe(f, c.dmg, c.src, 50, c.x, c.y); if (c.tex !== 'rayo_v') f.slow = 1.5; } });
    }
  }
  G.cielos = G.cielos.filter(c => !c.done);
}
// -- rayo en cadena
function cadena(k, v, ox, oy, primero) {
  let cur = primero || nearest(ox, oy, v.range); if (!cur) return false;
  const pts = [[ox, oy]], hit = new Set();
  for (let j = 0; j <= (v.jumps || 0) && cur; j++) {
    hit.add(cur); pts.push([cur.x, cur.y]); hurtFoe(cur, v.dmg, k, 30, ox, oy);
    let best = null, bd = v.range * v.range;
    for (const f of G.foes) { if (f.dead || hit.has(f)) continue; const d = (f.x - cur.x) ** 2 + (f.y - cur.y) ** 2; if (d < bd) { bd = d; best = f; } }
    cur = best;
  }
  if (v.sfx) AUDIO.sfx(v.sfx, 'efectos', 0.7, 60);
  G.fx.push({ k: 'chain', pts, t: 0, life: 0.28, tex: v.tex || 'cadena', col: v.color2 || '170,210,255' });
  return true;
}
// -- zonas en el suelo
function zona(k, v) {
  const P = G.P, n = 1 + (v.count || 0); let ok = false;
  for (let i = 0; i < n; i++) {
    const t = v.place === 'denso' ? (puntoDenso(P.x, P.y, 550) || nearest(P.x, P.y, 550)) : nearest(P.x, P.y, 450);
    if (!t) break; ok = true;
    G.zonas.push({ x: t.x + (i ? (Math.random() - 0.5) * 200 : 0), y: t.y + (i ? (Math.random() - 0.5) * 200 : 0), R: v.R, dps: v.dps, dur: v.dur, t: 0, tick: 0, slow: v.slow, tex: v.tex, src: k, swarm: v.swarm, follow: v.follow, spin: v.spin, prop: v.prop });
  }
  if (ok) AUDIO.sfx(v.sfx);
  return ok;
}
function moverZonas(dt) {
  for (const z of G.zonas) {
    z.t += dt; z.tick -= dt;
    if (z.follow) { const f = nearest(z.x, z.y, 300); if (f) { const dx = f.x - z.x, dy = f.y - z.y, d = Math.hypot(dx, dy) || 1; z.x += dx / d * 90 * dt; z.y += dy / d * 90 * dt; } }
    if (z.tick <= 0) { z.tick = 0.33;
      query(z.x, z.y, z.R + 20, f => { if (f.dead || (f.x - z.x) ** 2 + (f.y - z.y) ** 2 > (z.R + f.r) ** 2) return; hurtFoe(f, z.dps * 0.33, z.src, 0); if (z.slow) f.slow = 0.5; });
      for (const p of G.props) if (p.hp > 0 && Math.hypot(p.x - z.x, p.y - z.y) < z.R) breakProp(p); }
  }
  G.zonas = G.zonas.filter(z => z.t < z.dur);
}
// -- aura (Maldición de Debilidad)
function aura(k, dt) {
  G.auraT = (G.auraT || 0) - dt; if (G.auraT > 0) return; G.auraT = 0.4;
  const v = sv(k), P = G.P; G.aura = v;
  query(P.x, P.y, v.R, f => { if (f.dead || (f.x - P.x) ** 2 + (f.y - P.y) ** 2 > v.R * v.R) return;
    f.vulnT = G.t + 0.6; f.vuln = v.vuln; f.weak = v.weak; if (v.dps) hurtFoe(f, v.dps * 0.4, k, 0, P.x, P.y, true); });
}
// -- espadas que giran
function orbit(k, dt) {
  const v = sv(k), P = G.P; G.orb = v;
  G.bladeAng = (G.bladeAng || 0) + v.spd * dt * (1 + 0.05 * v.L);
  for (let i = 0; i < v.n; i++) {
    const a = G.bladeAng + i / v.n * Math.PI * 2, bx = P.x + Math.cos(a) * v.R, by = P.y + Math.sin(a) * v.R;
    query(bx, by, 40, f => { if (f.dead) return; if ((f.x - bx) ** 2 + (f.y - by) ** 2 > (f.r + 22) ** 2) return;
      const last = G.bladeHits.get(f) || 0; if (G.t - last < 0.45) return; G.bladeHits.set(f, G.t); AUDIO.sfx(v.sfx, 'efectos', 0.5, 200); hurtFoe(f, v.dmg, k, 40, P.x, P.y); });
  }
}
// -- torretas (mortero, tótem)
function torreta(k, v) {
  const P = G.P, mias = G.torres.filter(t => t.src === k);
  if (mias.length >= v.max) return false;
  const a = Math.random() * 6.28, tr = { x: P.x + Math.cos(a) * 110, y: P.y + Math.sin(a) * 110, t: 0, dur: v.dur, every: v.every, cdt: 0.3, src: k, prop: v.prop, sub: v.sub };
  ESCENARIO.chocar(tr, 30); G.torres.push(tr); AUDIO.sfx(v.sfx);
  fxTex('polvo', tr.x, tr.y, { life: 0.5, s0: 40, s1: 140, ground: true, a: 0.7, add: false });
  return true;
}
function moverTorres(dt) {
  for (const t of G.torres) {
    t.t += dt; t.cdt -= dt;
    if (t.cdt <= 0) { t.cdt = t.every; const s = Object.assign({ L: lv(t.src) }, t.sub);
      if (s.type === 'lobo') lobo(t.src, s, t.x, t.y - 20); else if (s.type === 'cadena') cadena(t.src, s, t.x, t.y - 40); }
  }
  G.torres = G.torres.filter(t => t.t < t.dur);
}
// -- mascotas (Familiar, Sabueso Infernal, Espinas de Brezo)
function mantenerMascotas(k) {
  const v = sv(k), mias = G.pets.filter(p => p.src === k);
  for (let i = mias.length; i < v.count; i++) {
    const a = Math.random() * 6.28; G.pets.push({ src: k, char: v.char, x: G.P.x + Math.cos(a) * 80, y: G.P.y + Math.sin(a) * 80, dir: 0, anim: 'idle', at: 0, atkT: 0, off: a });
    AUDIO.sfx(v.sfx); fxTex('humo', G.P.x + Math.cos(a) * 80, G.P.y + Math.sin(a) * 80, { life: 0.6, s0: 50, s1: 150, z: 30, add: false, a: 0.8 });
  }
}
function moverMascotas(dt) {
  const P = G.P;
  for (const p of G.pets) {
    const v = sv(p.src); p.at += dt; p.atkT -= dt;
    // cada mascota se queda con su presa hasta que muere o se aleja demasiado del héroe
    if (!p.tgt || p.tgt.dead || Math.hypot(p.tgt.x - P.x, p.tgt.y - P.y) > 650) { const c = nearest(p.x, p.y, 420); p.tgt = c && Math.hypot(c.x - P.x, c.y - P.y) < 600 ? c : nearest(P.x, P.y, 520); }
    const t = p.tgt; let tx, ty, cerca = false;
    if (t) { const d = Math.hypot(t.x - p.x, t.y - p.y); tx = t.x; ty = t.y; cerca = d < (t.r + 34); }
    else { tx = P.x + Math.cos(p.off + G.t * 0.5) * 90; ty = P.y + Math.sin(p.off + G.t * 0.5) * 90; }
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
    if (Math.hypot(P.x - p.x, P.y - p.y) > 900) { p.x = P.x; p.y = P.y; }
    if (cerca) {
      if (p.atkT <= 0) { p.atkT = v.atk; p.anim = 'attack'; p.at = 0; p.dir = dirOf(dx, dy);
        setTimeout(() => { if (!G || t.dead) return;
          if (v.slam) { fxTex('polvo', t.x, t.y, { life: 0.4, s0: 40, s1: v.slam * 2, ground: true, add: false, a: 0.8 }); query(t.x, t.y, v.slam + 20, f => { if (!f.dead && Math.hypot(f.x - t.x, f.y - t.y) < v.slam + f.r) hurtFoe(f, v.dmg, p.src, 120, p.x, p.y); }); G.shake = Math.max(G.shake, 0.1); }
          else hurtFoe(t, v.dmg, p.src, 30, p.x, p.y);
          if (v.burn) { t.dotT = G.t + 3; t.dotDps = v.dmg * 0.4; t.dotSrc = p.src; }
          AUDIO.sfx('ataque_rifthound', 'efectos', 0.4, 120);
        }, 200);
      } else if (p.anim === 'attack' && p.at > 0.6) p.anim = 'idle';
    } else if (d > 40) {
      const sp = v.spd * (t ? 1 : (d > 200 ? 1.4 : 0.7)); p.x += dx / d * sp * dt; p.y += dy / d * sp * dt; p.dir = dirOf(dx, dy);
      if (p.anim !== 'run') { p.anim = 'run'; p.at = 0; }
      if (!v.fly) ESCENARIO.chocar(p, 14);
    } else if (p.anim !== 'idle' && p.anim !== 'attack') { p.anim = 'idle'; p.at = 0; }
  }
}
function breakProp(p) {
  p.hp = 0; AUDIO.sfx('romper', 'efectos', 0.7); G.fx.push({ k: 'debris', x: p.x, y: p.y, t: 0, life: 0.6, parts: Array.from({ length: 10 }, () => ({ a: rnd(0, 6.28), s: rnd(60, 180), z: rnd(80, 200) })) });
  const r = Math.random();
  if (r < 0.18) G.orbs.push({ x: p.x, y: p.y, v: 0, kind: 'potion' });
  else if (r < 0.26) G.orbs.push({ x: p.x, y: p.y, v: 0, kind: 'magnet' });
  else { AUDIO.sfx('oro', 'interfaz', 0.8); G.gold += 2 + Math.floor(Math.random() * 6); G.nums.push({ x: p.x, y: p.y, z: 40, v: 'oro', t: 0, gold: true }); }
}

// ---------------------------------------------------------------- update
function update(dt) {
  G.t += dt; const P = G.P, s = G.st;
  if (G.winAt && G.t >= G.winAt && !G.endless) { G.winAt = 0; victory(); return; }
  director(dt); buildGrid();

  // player movement
  let mx = joy.x, my = joy.y;
  if (keys.a || keys.arrowleft) mx = -1; if (keys.d || keys.arrowright) mx = 1;
  if (keys.w || keys.arrowup) my = -1; if (keys.s || keys.arrowdown) my = 1;
  let l = Math.hypot(mx, my);
  if (P.dash) {
    const step = 1500 * dt; P.x += P.dash.vx * step; P.y += P.dash.vy * step / SQ * SQ; P.dash.left -= step;
    if (P.dash.v.shadow) fxTex('humo', P.x, P.y, { life: 0.35, s0: 50, s1: 90, z: 40, add: false, a: 0.5 }); else G.fx.push({ k: 'trail', x: P.x, y: P.y, t: 0, life: 0.25, dir: P.dir });
    query(P.x, P.y, 60, f => { if (f.dead || P.dash.hit.has(f)) return; if ((f.x - P.x) ** 2 + (f.y - P.y) ** 2 < (f.r + 40) ** 2) { P.dash.hit.add(f); hurtFoe(f, P.dash.dmg, P.dash.src, 160, P.x, P.y); } });
    if (P.dash.left <= 0) { const dd = P.dash; P.dash = null; if (dd.again) { const t2 = nearest(P.x, P.y, dd.v.range); if (t2) startDash(t2, dd.v, 0); } }
  } else if (l > 0.12) {
    mx /= Math.max(l, 1); my /= Math.max(l, 1); l = Math.min(l, 1);
    // screen-space input -> world: screen y is squashed, so a screen move of dy is dy/SQ in world
    P.x += mx * s.spd * dt; P.y += my * s.spd * dt / SQ * SQ;
    const ra = man.chars[G.hero].anims.runattack;
    if (P.anim === 'attack') { P.anim = ra ? 'runattack' : 'run'; if (!ra) { P.at = 0; P.arate = 1; } }
    if (P.anim !== 'runattack') { P.dir = dirOf(mx, my); if (P.anim !== 'run') { P.anim = 'run'; P.at = 0; P.arate = 1; } }
  } else if (P.anim === 'run') { P.anim = 'idle'; P.at = 0; P.arate = 1; }
  G.moving = !P.dash && l > 0.12;
  if ((P.anim === 'attack' || P.anim === 'runattack') && P.at * P.arate * man.chars[G.hero].anims[P.anim].fps >= man.chars[G.hero].anims[P.anim].frames) { P.anim = l > 0.12 ? 'run' : 'idle'; P.at = 0; P.arate = 1; }
  if (P.anim === 'runattack' && l <= 0.12) P.anim = 'attack';
  P.at += dt; P.inv -= dt; P.hurt -= dt;
  ESCENARIO.chocar(P, P.r * 0.8);
  P.hp = Math.min(P.maxhp, P.hp + s.regen * dt);

  updateSkills(dt);
  moverProyectiles(dt); moverLobs(dt); moverCielos(dt); moverZonas(dt); moverTorres(dt); moverMascotas(dt);

  // forcewaves
  for (const w of G.waves) {
    const step = 900 * dt; w.d += step; w.x += Math.cos(w.a) * step; w.y += Math.sin(w.a) * step;
    query(w.x, w.y, w.w + 30, f => { if (f.dead || w.hit.has(f)) return; if ((f.x - w.x) ** 2 + (f.y - w.y) ** 2 < (w.w + f.r) ** 2) { w.hit.add(f); hurtFoe(f, w.dmg, w.src || 'onda', 120, w.x - Math.cos(w.a) * 50, w.y - Math.sin(w.a) * 50); } });
    for (const p of G.props) if (p.hp > 0 && Math.hypot(p.x - w.x, p.y - w.y) < w.w + 15) breakProp(p);
  }
  G.waves = G.waves.filter(w => w.d < w.range);

  // foes: de vez en cuando uno cercano gruñe
  G.voxT = (G.voxT || 2) - dt;
  if (G.voxT <= 0) { G.voxT = rnd(1.8, 3.5); const f = G.foes[Math.floor(Math.random() * G.foes.length)]; if (f && !f.dead && Math.hypot(f.x - P.x, f.y - P.y) < 600) AUDIO.sfx('grito_' + f.type, 'monstruos', 0.45, 400); }
  const sep = [];
  for (const f of G.foes) {
    if (f.dead) { f.at += dt; continue; }
    f.flash -= dt; f.at += dt; f.atk -= dt;
    f.x += f.kx * dt; f.y += f.ky * dt; f.kx *= Math.pow(0.002, dt); f.ky *= Math.pow(0.002, dt);
    if (f.dotT > G.t) { f.dotAcc = (f.dotAcc || 0) + dt; if (f.dotAcc >= 0.5) { f.dotAcc = 0; hurtFoe(f, f.dotDps * 0.5, f.dotSrc, 0, 0, 0, true); if (f.dead) continue; } }
    if (f.stun > 0) { f.stun -= dt; continue; }
    const dx = P.x - f.x, dy = P.y - f.y, d = Math.hypot(dx, dy) || 1;
    const reach = f.r + P.r + 6;
    let spd = f.spd * (f.slow > 0 ? 0.45 : 1); f.slow -= dt;
    if (d > reach) { f.x += dx / d * spd * dt; f.y += dy / d * spd * dt; if (f.anim !== 'run' && (f.anim !== 'attack' || f.atk < 0.2)) { f.anim = 'run'; } }
    else if (f.atk <= 0) {
      f.atk = f.boss ? 1.2 : 0.9; f.anim = 'attack'; f.at = 0;
      AUDIO.sfx('ataque_' + f.type, 'monstruos', 0.7);
      if (P.inv <= 0) { const dmg = f.dmg * (1 - s.armor) * (f.vulnT > G.t ? 1 - (f.weak || 0) : 1); P.hp -= dmg; P.hurt = 0.15; OPC.vibrar(f.boss ? 70 : 25); AUDIO.sfx('herido', 'efectos'); G.shake = Math.max(G.shake, f.boss ? 0.3 : 0.08);
        if (P.hp <= 0) { P.hp = 0; die(); return; } }
    }
    // obstáculos: empujar fuera y rodear hacia el héroe
    const nrm = ESCENARIO.chocar(f, f.r * 0.8);
    if (nrm && d > reach) { let tx = -nrm[1], ty = nrm[0]; if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; } f.x += tx * spd * dt * 0.9; f.y += ty * spd * dt * 0.9; }
    f.dir = dirOf(dx, dy);
    // separation
    query(f.x, f.y, f.r * 2, o => { if (o === f || o.dead) return; const ex = f.x - o.x, ey = f.y - o.y, dd = ex * ex + ey * ey, rr = (f.r + o.r) * 0.85;
      if (dd < rr * rr && dd > 0.01) { const dl = Math.sqrt(dd), push = (rr - dl) * 0.5 * (o.mass / (f.mass + o.mass)); f.x += ex / dl * push; f.y += ey / dl * push; } });
    // despawn far stragglers (respawn around)
    if (!f.boss && d > Math.max(1800, viewR() * 1.7)) { const a = rnd(0, 6.28), r = viewR() + 120; f.x = P.x + Math.cos(a) * r; f.y = P.y + Math.sin(a) * r; }
  }
  G.foes = G.foes.filter(f => !f.dead || (O.cadaveres && f.at < 3.2));

  // orbs
  const pr = s.pickup;
  for (const o of G.orbs) {
    const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy);
    if (o.pull || d < pr) { o.pull = true; const sp = 520 + (o.sp = (o.sp || 0) + dt * 900); o.x += dx / d * sp * dt; o.y += dy / d * sp * dt; }
    if (d < P.r + 10) {
      o.got = true;
      if (o.kind === 'xp') gainXp(o.v);
      else if (o.kind === 'potion') { AUDIO.sfx('pocion', 'interfaz'); P.hp = Math.min(P.maxhp, P.hp + P.maxhp * 0.35); G.fx.push({ k: 'ring', x: P.x, y: P.y, r: 70, t: 0, life: 0.4, col: '255,80,80' }); }
      else if (o.kind === 'magnet') { AUDIO.sfx('iman', 'interfaz'); for (const q of G.orbs) if (q.kind === 'xp') q.pull = true; G.fx.push({ k: 'ring', x: P.x, y: P.y, r: 260, t: 0, life: 0.5, col: '120,180,255' }); }
    }
  }
  G.orbs = G.orbs.filter(o => !o.got);

  // props
  G.props = G.props.filter(p => p.hp > 0 && Math.hypot(p.x - P.x, p.y - P.y) < Math.max(1500, viewR() * 1.8));
  G.nextProp -= dt; if (G.nextProp <= 0 && G.props.length < 12) { spawnProp(false); G.nextProp = 4; }

  // fx & numbers
  for (const e of G.fx) {
    e.t += dt;
    if (e.k === 'burn') { e.tick -= dt; if (e.tick <= 0) { e.tick = 0.4; query(e.x, e.y, e.r, f => { if (!f.dead && (f.x - e.x) ** 2 + (f.y - e.y) ** 2 < e.r * e.r) hurtFoe(f, 8, 'fuego', 0); }); } }
  }
  G.fx = G.fx.filter(e => e.t < e.life);
  if (G.fx.length > OPC.maxEfectos()) G.fx.splice(0, G.fx.length - OPC.maxEfectos());
  for (const n of G.nums) { n.t += dt; n.z += 50 * dt; }
  G.nums = G.nums.filter(n => n.t < 0.75);
  G.shake = Math.max(0, G.shake - dt);

  if (G.boss && !G.boss.dead) $('bossFill').style.width = (G.boss.hp / G.boss.maxhp * 100) + '%';
}

function gainXp(v) {
  G.xp += v * (1 + G.meta.xp);
  while (G.xp >= G.xpNext) { G.xp -= G.xpNext; G.level++; G.xpNext = Math.round(5 + G.level * 4 + Math.pow(G.level, 1.6)); G.pendingLv++; }
  if (G.pendingLv && state === 'play') { OPC.vibrar(60); AUDIO.sfx('nivel', 'interfaz'); openLevelUp(); }
}

// ---------------------------------------------------------------- level-up
function choicesFor() {
  const out = [];
  const nAct = Object.keys(G.sk).length, nPas = Object.keys(G.pa).length;
  const pool = [G.base, ...GD.MAESTRIAS[G.maestria].skills];
  for (const k of pool) { const d = GD.SKILLS[k], L = G.sk[k] || 0; if (L < 6) out.push({ k, t: 'sk', L, d, w: L ? 1.3 : 1.15 }); }
  for (const [k, d] of Object.entries(GD.PASSIVES)) { const L = G.pa[k] || 0; if (L < d.max && (L > 0 || nPas < 6)) out.push({ k, t: 'pa', L, d, w: L ? 1.1 : 0.9 }); }
  const pick = [];
  while (pick.length < 3 && out.length) { const tot = out.reduce((a, b) => a + b.w, 0); let r = Math.random() * tot, i = 0; while ((r -= out[i].w) > 0) i++; pick.push(out.splice(i, 1)[0]); }
  if (!pick.length) pick.push({ k: 'heal', t: 'x', d: { name: 'Poción de sanación', icon: '✚', color: '#8b1a12' }, L: 0 }, { k: 'gold', t: 'x', d: { name: 'Bolsa de oro', icon: '◈', color: '#a8823d' }, L: 0 });
  return pick;
}
function openLevelUp() {
  state = 'levelup'; endJoyForce();
  const box = $('choices'); box.innerHTML = '';
  for (const c of choicesFor()) {
    const b = document.createElement('button'); b.className = 'choice'; b.dataset.k = c.k;
    const desc = c.t === 'sk' ? descNivel(c.d, c.L) : c.t === 'pa' ? c.d.desc : (c.k === 'heal' ? 'Recupera toda la vida' : '+50 de oro');
    const ic = document.createElement('div'); ic.className = 'ic'; ic.style.background = c.d.color; ic.textContent = c.d.icon;
    const tx = document.createElement('div');
    const nm = document.createElement('b'); nm.textContent = c.d.name; tx.appendChild(nm);
    const tag = document.createElement('span'); tag.className = c.L ? 'lv' : 'new'; tag.textContent = c.t === 'x' ? '' : c.L ? `Nv ${c.L} → ${c.L + 1}` : (c.t === 'pa' ? 'pasiva nueva' : 'nueva'); tx.appendChild(tag);
    const p = document.createElement('p'); p.textContent = desc; tx.appendChild(p);
    b.append(ic, tx);
    b.onclick = () => { AUDIO.sfx('elegir', 'interfaz'); applyChoice(c); };
    box.appendChild(b);
  }
  $('levelup').classList.remove('hide');
}
function applyChoice(c) {
  if (c.t === 'sk') { G.sk[c.k] = (G.sk[c.k] || 0) + 1; if (G.sk[c.k] === 1) G.cool[c.k] = 0.4; }
  else if (c.t === 'pa') G.pa[c.k] = (G.pa[c.k] || 0) + 1;
  else if (c.k === 'heal') G.P.hp = G.P.maxhp; else G.gold += 50;
  recalc(); G.pendingLv--;
  $('levelup').classList.add('hide');
  if (G.pendingLv > 0) openLevelUp(); else { state = 'play'; last = performance.now(); }
}
function renderSkillHud() {
  const box = $('skills'); box.innerHTML = '';
  for (const [k, L] of Object.entries(G.sk)) { const s = document.createElement('span'); s.className = 'sk'; s.textContent = GD.SKILLS[k].icon + ' ' + L; s.title = GD.SKILLS[k].name; box.appendChild(s); }
  for (const [k, L] of Object.entries(G.pa)) { const s = document.createElement('span'); s.className = 'sk p'; s.textContent = GD.PASSIVES[k].icon + ' ' + L; box.appendChild(s); }
}
function endJoyForce() { joy.id = null; joy.x = joy.y = 0; JK.style.transform = ''; JB.classList.add('hide'); }

// ---------------------------------------------------------------- draw
let banners = [];
function banner(txt) { banners.push({ txt, t: 0 }); }
let frameDt = 1 / 60;
function draw() {
  const Z = zoomNow(), P = G.P;
  G.cam.x += (P.x - G.cam.x) * 0.2; G.cam.y += (P.y - G.cam.y) * 0.2;
  const shk = O.temblor ? G.shake : 0;
  const shx = shk ? rnd(-1, 1) * shk * 18 * DPR : 0, shy = shk ? rnd(-1, 1) * shk * 18 * DPR : 0;
  const ox = W / 2 - G.cam.x * Z + shx, oy = H / 2 - G.cam.y * SQ * Z + shy;
  const sx = x => ox + x * Z, sy = y => oy + y * SQ * Z;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // floor (pattern is pre-squashed; one tile = 512 * TS world units)
  const TS = 0.9, fk = Z * TS * floorK;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(fk, fk); ctx.fillStyle = floorPat;
  ctx.fillRect(-ox / fk, -oy / fk, W / fk, H / fk); ctx.restore();

  // terreno: manchas y objetos de suelo del escenario
  const trz = ESCENARIO.alrededor(G.cam.x, G.cam.y, viewR() + 500);
  const sceneList = [];
  for (const t of trz) {
    for (const g of t.suelo) {
      if (g.parche !== undefined) { const c = ESCENARIO.parches[g.parche]; if (!c) continue; const w = c.width * g.s * Z * 0.9, h = c.height * g.s * Z * 0.9, x = sx(g.x), y = sy(g.y);
        if (x + w < 0 || x - w > W || y + h < 0 || y - h > H) continue; ctx.drawImage(c, x - w / 2, y - h / 2, w, h); continue; }
      drawScen(g, sx(g.x), sy(g.y), Z, 1);
    }
    for (const o of t.items) { const x = sx(o.x), y = sy(o.y); if (x < -500 || x > W + 500 || y < -100 || y > H + 600) continue; sceneList.push(o); }
  }

  // ground fx
  ctx.globalCompositeOperation = 'lighter';
  for (const e of G.fx) {
    const k = e.t / e.life;
    if (e.k === 'ring') { ctx.strokeStyle = `rgba(${e.col},${(1 - k) * 0.8})`; ctx.lineWidth = 10 * DPR * (1 - k) + 2; ctx.beginPath(); ctx.ellipse(sx(e.x), sy(e.y), e.r * k * Z, e.r * k * Z * SQ, 0, 0, 7); ctx.stroke(); }
    else if (e.k === 'tex' && e.ground) drawFx(e, sx, sy, Z, k);
    else if (e.k === 'burn') { const g = ctx.createRadialGradient(sx(e.x), sy(e.y), 0, sx(e.x), sy(e.y), e.r * Z); g.addColorStop(0, `rgba(255,120,30,${0.35 * (1 - k)})`); g.addColorStop(1, 'rgba(120,20,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx(e.x), sy(e.y), e.r * Z, e.r * Z * SQ, 0, 0, 7); ctx.fill(); }
  }
  for (const z of G.zonas) {
    const x = sx(z.x), y = sy(z.y); if (x < -400 || x > W + 400 || y < -300 || y > H + 300) continue;
    const a = Math.min(1, z.t * 4, (z.dur - z.t) * 2);
    if (z.swarm) { const img = IM['fx:mosca']; ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 14; i++) { const ang = i * 2.4 + G.t * (2 + i % 3), rr = z.R * (0.2 + (i * 37 % 10) / 12); const fx = x + Math.cos(ang) * rr * Z, fy = y + Math.sin(ang) * rr * Z * SQ - (20 + i % 4 * 8) * Z;
        if (img) { ctx.globalAlpha = a; ctx.drawImage(img, fx - 7 * Z, fy - 7 * Z, 14 * Z, 14 * Z); } }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; continue; }
    drawGround(z.tex, x, y, z.R * 2.2 * Z, z.spin ? G.t * 6 : z.t * 0.6, 0.75 * a);
    if (z.tex === 'llama') drawGround('llama', x, y, z.R * 1.4 * Z, -G.t * 1.5, 0.5 * a);
  }
  if (G.sk.maldicion && G.aura) drawGround('runas', sx(P.x), sy(P.y), G.aura.R * 2 * Z, G.t * 0.4, 0.35);
  if (G.buffT > G.t) drawGround('anillo_fuego', sx(P.x), sy(P.y), 150 * Z, G.t * 2, 0.8);
  for (const c of G.cielos) { if (c.t < 0) continue; const k = c.t / c.delay; ctx.strokeStyle = `rgba(160,200,255,${0.25 + 0.5 * k})`; ctx.lineWidth = 2 * DPR; ctx.beginPath(); ctx.ellipse(sx(c.x), sy(c.y), c.R * Z, c.R * Z * SQ, 0, 0, 7); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';

  // orbs
  for (const o of G.orbs) {
    const x = sx(o.x), y = sy(o.y); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue;
    const bob = Math.sin(G.t * 5 + o.x) * 3 * DPR;
    if (o.kind === 'xp') { const big = o.v >= 5, mid = o.v >= 2; const col = big ? '255,90,70' : mid ? '110,230,140' : '110,170,255'; const r = (big ? 9 : mid ? 7 : 5.5) * DPR;
      ctx.fillStyle = `rgba(${col},.25)`; ctx.beginPath(); ctx.arc(x, y - 6 * DPR + bob, r * 2.2, 0, 7); ctx.fill();
      ctx.fillStyle = `rgb(${col})`; ctx.beginPath(); ctx.moveTo(x, y - 6 * DPR + bob - r * 1.3); ctx.lineTo(x + r, y - 6 * DPR + bob); ctx.lineTo(x, y - 6 * DPR + bob + r * 1.3); ctx.lineTo(x - r, y - 6 * DPR + bob); ctx.fill(); }
    else if (o.kind === 'potion') { ctx.fillStyle = '#5a1010'; ctx.fillRect(x - 3 * DPR, y - 22 * DPR + bob, 6 * DPR, 6 * DPR); ctx.fillStyle = '#d9302a'; ctx.beginPath(); ctx.arc(x, y - 10 * DPR + bob, 7 * DPR, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x - 3 * DPR, y - 14 * DPR + bob, 2 * DPR, 4 * DPR); }
    else if (o.kind === 'magnet') { ctx.strokeStyle = '#7fb8ff'; ctx.lineWidth = 4 * DPR; ctx.beginPath(); ctx.arc(x, y - 10 * DPR + bob, 8 * DPR, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#e04040'; ctx.fillRect(x - 10 * DPR, y - 10 * DPR + bob, 4 * DPR, 6 * DPR); ctx.fillRect(x + 6 * DPR, y - 10 * DPR + bob, 4 * DPR, 6 * DPR); }
  }

  // depth-sorted sprites
  const list = [];
  for (const p of G.props) list.push({ y: p.y, p });
  for (const o of sceneList) list.push({ y: o.y, o });
  for (const f of G.foes) { const x = sx(f.x), y = sy(f.y); if (x < -260 || y < -260 || x > W + 260 || y > H + 300) continue; list.push({ y: f.y, f }); }
  for (const p of G.pets) list.push({ y: p.y, pet: p });
  for (const t of G.torres) list.push({ y: t.y, tor: t });
  list.push({ y: P.y, h: 1 });
  list.sort((a, b) => a.y - b.y);
  const zs = Z;
  for (const it of list) {
    if (it.p) { const d = man.props[it.p.kind], img = IM['prop:' + it.p.kind]; if (!img) continue; const x = sx(it.p.x), y = sy(it.p.y);
      shadow(x, y, 22 * zs); ctx.drawImage(img, x - d.anchor[0] * zs, y - d.anchor[1] * zs, d.cell[0] * zs, d.cell[1] * zs); continue; }
    if (it.h) { drawHero(sx(P.x), sy(P.y), zs); continue; }
    if (it.pet) { const p = it.pet, m = man.chars[p.char], ad = m.anims[p.anim] || m.anims.idle, img = IM[p.char + ':' + (m.anims[p.anim] ? p.anim : 'idle')]; if (!img) continue;
      const x = sx(p.x), y = sy(p.y), sc = zs, fr = frameOf(ad, p.at); shadow(x, y, 16 * zs);
      drawFrame(p.char + ':' + (m.anims[p.anim] ? p.anim : 'idle'), ad, fr, p.dir, x, y, sc); continue; }
    if (it.tor) { const t = it.tor, d = man.props[t.prop], img = IM['prop:' + t.prop]; if (!img) continue; const x = sx(t.x), y = sy(t.y), sc = zs * 1.3;
      shadow(x, y, 20 * zs); ctx.globalAlpha = Math.min(1, (t.dur - t.t) * 2); ctx.drawImage(img, x - d.anchor[0] * sc, y - d.anchor[1] * sc, d.cell[0] * sc, d.cell[1] * sc); ctx.globalAlpha = 1;
      if (O.efectos !== 'reducidos') { ctx.globalCompositeOperation = 'lighter'; drawGround(t.prop === 'totem' ? 'chispa_rayo' : 'chispa_n', x, y, 70 * zs, G.t * 2, 0.35); ctx.globalCompositeOperation = 'source-over'; } continue; }
    if (it.o) { const o = it.o, d = ESCENARIO.SC[o.n]; const x = sx(o.x), y = sy(o.y);
      // árbol o ruina delante del héroe: se vuelve transparente para no taparlo
      let a = 1; if (o.y > P.y && (o.y - P.y) * SQ < d.cell[1] * 0.85 && Math.abs(o.x - P.x) < d.cell[0] * 0.38) a = d.cell[1] > 160 ? 0.4 : 0.55;
      if (O.sombras && o.r > 0) shadow(x, y, Math.max(o.r * 1.3, d.cell[0] * 0.18) * zs);
      drawScen(o, x, y, zs, a); continue; }
    const f = it.f, m = man.chars[f.type], ad = m.anims[f.anim], x = sx(f.x), y = sy(f.y), sc = zs * f.scale;
    const key = f.type + ':' + f.anim; if (!IM[key]) continue; const tint = f.frozenT > G.t ? [150, 200, 255] : f.sheetTint;
    const fr = frameOf(ad, f.at);
    if (f.dead) ctx.globalAlpha = f.at > 2.2 ? Math.max(0, 1 - (f.at - 2.2)) : 1;
    else shadow(x, y, f.r * 1.1 * zs);
    if ((f.elite || f.boss) && O.efectos !== 'reducidos') { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, f.r * 2 * zs); g.addColorStop(0, f.boss ? 'rgba(170,60,255,.35)' : 'rgba(255,190,80,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, f.r * 2 * zs, f.r * 2 * zs * SQ, 0, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    drawFrame(key, ad, fr, f.dir, x, y, sc, tint);
    if (f.flash > 0 && !f.dead) { ctx.globalAlpha = 0.55; drawFrame(key, ad, fr, f.dir, x, y, sc, '#fff8e8', true); }
    ctx.globalAlpha = 1;
    if (f.elite && !f.dead) { const w = 40 * zs; ctx.fillStyle = '#000'; ctx.fillRect(x - w / 2, y - 95 * sc, w, 4 * DPR); ctx.fillStyle = '#e8b04a'; ctx.fillRect(x - w / 2, y - 95 * sc, w * f.hp / f.maxhp, 4 * DPR); }
  }

  // air fx
  ctx.globalCompositeOperation = 'lighter';
  for (const e of G.fx) {
    const k = e.t / e.life;
    if (e.k === 'arc') { const x = sx(e.x), y = sy(e.y) - 30 * Z; ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ);
      ctx.strokeStyle = `rgba(255,236,200,${0.85 * (1 - k)})`; ctx.lineWidth = 14 * Z * (1 - k * 0.6); ctx.beginPath(); ctx.arc(0, 0, e.r * Z * (0.75 + k * 0.25), e.a - 1.0 + k * 0.4, e.a + 1.0 + k * 0.4); ctx.stroke();
      ctx.strokeStyle = `rgba(255,170,70,${0.5 * (1 - k)})`; ctx.lineWidth = 5 * Z; ctx.beginPath(); ctx.arc(0, 0, e.r * Z * 0.6, e.a - 0.9 + k * 0.4, e.a + 0.9 + k * 0.4); ctx.stroke(); ctx.restore(); }
    else if (e.k === 'fire') { const x = sx(e.x), y = sy(e.y), r = e.r * Z * (0.4 + k * 0.7);
      const g = ctx.createRadialGradient(x, y - 20 * Z, 0, x, y - 20 * Z, r); g.addColorStop(0, `rgba(255,240,180,${1 - k})`); g.addColorStop(0.35, `rgba(255,140,40,${0.85 * (1 - k)})`); g.addColorStop(1, 'rgba(120,20,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 20 * Z, r, r * 0.8, 0, 0, 7); ctx.fill(); }
    else if (e.k === 'tex' && !e.ground) drawFx(e, sx, sy, Z, k);
    else if (e.k === 'chain') { const img = IM['fx:' + e.tex];
      for (let i = 0; i + 1 < e.pts.length; i++) { const [x0, y0] = e.pts[i], [x1, y1] = e.pts[i + 1]; const ax = sx(x0), ay = sy(y0) - 40 * Z, bx = sx(x1), by = sy(y1) - 40 * Z;
        const len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
        if (img) { ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang - Math.PI / 2); ctx.globalAlpha = 1 - k; ctx.drawImage(img, -24 * Z, 0, 48 * Z, len); ctx.restore(); ctx.globalAlpha = 1; }
        ctx.strokeStyle = `rgba(${e.col},${0.6 * (1 - k)})`; ctx.lineWidth = 2 * DPR; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); } }
    else if (e.k === 'trail') { const x = sx(e.x), y = sy(e.y); ctx.fillStyle = `rgba(255,210,120,${0.4 * (1 - k)})`; ctx.beginPath(); ctx.ellipse(x, y - 40 * Z, 18 * Z, 40 * Z, 0, 0, 7); ctx.fill(); }
    else if (e.k === 'debris') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(110,80,50,${1 - k})`;
      for (const p of e.parts) { const d = p.s * e.t, z = p.z * e.t - 400 * e.t * e.t; ctx.fillRect(sx(e.x + Math.cos(p.a) * d) - 3 * Z, sy(e.y + Math.sin(p.a) * d) - Math.max(0, z) * Z - 3 * Z, 6 * Z, 6 * Z); } ctx.globalCompositeOperation = 'lighter'; }
  }
  // forcewaves
  for (const w of G.waves) { const x = sx(w.x), y = sy(w.y) - 20 * Z, k = w.d / w.range; ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.rotate(w.a);
    ctx.strokeStyle = `rgba(190,215,255,${0.9 * (1 - k)})`; ctx.lineWidth = 10 * Z; ctx.beginPath(); ctx.arc(-w.w * Z * 0.6, 0, w.w * Z, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; ctx.lineWidth = 3 * Z; ctx.beginPath(); ctx.arc(-w.w * Z * 0.55, 0, w.w * Z * 0.85, -0.9, 0.9); ctx.stroke(); ctx.restore(); }
  // Barrera de Cuchillas
  if (G.sk.barrera && G.orb) { const v = G.orb, img = IM['fx:cuchilla'];
    for (let i = 0; i < v.n; i++) { const a = G.bladeAng + i / v.n * Math.PI * 2, x = sx(P.x + Math.cos(a) * v.R), y = sy(P.y + Math.sin(a) * v.R) - 35 * Z;
      if (img) { ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI * 0.75); ctx.drawImage(img, -32 * Z, -32 * Z, 64 * Z, 64 * Z); ctx.restore(); } } }
  // proyectiles
  for (const p of G.proj) { const img = IM['fx:' + p.tex]; if (!img) continue; const x = sx(p.x), y = sy(p.y) - 40 * Z, s = 128 * p.size * Z;
    if (x < -100 || x > W + 100 || y < -100 || y > H + 100) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.spin ? G.t * 14 : p.a + Math.PI / 2); ctx.globalAlpha = Math.min(1, p.life * 4); ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore(); ctx.globalAlpha = 1; }
  // granadas en vuelo
  ctx.globalCompositeOperation = 'source-over';
  for (const b of G.lobs) { if (!b.prop) continue; const k = Math.min(1, b.t / b.T), wx = b.x0 + (b.x1 - b.x0) * k, wy = b.y0 + (b.y1 - b.y0) * k, h = Math.sin(k * Math.PI) * 160;
    const d = man.props[b.prop], img = IM['prop:' + b.prop]; if (!img) continue; const x = sx(wx), y = sy(wy), sc = Z * 1.6;
    shadow(x, y, 8 * Z); ctx.save(); ctx.translate(x, y - h * Z); ctx.rotate(k * 9); ctx.drawImage(img, -d.cell[0] * sc / 2, -d.cell[1] * sc / 2, d.cell[0] * sc, d.cell[1] * sc); ctx.restore(); }
  ctx.globalCompositeOperation = 'source-over';

  // niebla baja que se mueve despacio (Opciones: luz y efectos completos)
  if (O.luz && O.efectos !== 'reducidos') {
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const fx = ((i * 977 + G.t * (12 + i * 5)) % 1600) - 800, fy = ((i * 613) % 900) - 450;
      const x = sx(Math.floor(G.cam.x / 1600) * 1600 + fx + (i % 2) * 800), y = sy(G.cam.y + fy), r = (420 + i * 90) * Z;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(120,125,120,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // damage numbers
  if (O.numeros) { ctx.textAlign = 'center'; for (const n of G.nums) { const a = 1 - n.t / 0.75; ctx.globalAlpha = a;
      ctx.font = `${n.crit ? 'bold ' : ''}${(n.crit ? 17 : 13) * DPR}px Georgia`; ctx.fillStyle = '#000'; const x = sx(n.x), y = sy(n.y) - n.z * Z;
      ctx.fillText(n.v, x + 1.5 * DPR, y + 1.5 * DPR); ctx.fillStyle = n.gold ? '#f3d27a' : n.crit ? '#ffd24a' : '#f4ead8'; ctx.fillText(n.v, x, y); } ctx.globalAlpha = 1; }

  // vignette + hurt flash
  if (O.luz || P.hurt > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, P.hurt > 0 ? 'rgba(120,0,0,.65)' : 'rgba(0,0,0,.62)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

  // banners
  for (const b of banners) b.t += frameDt;
  banners = banners.filter(b => b.t < 3);
  if (banners.length) { const b = banners[0], a = Math.min(1, b.t * 3, (3 - b.t) * 2); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.font = `${20 * DPR}px Georgia`;
    ctx.fillStyle = '#000'; ctx.fillText(b.txt, W / 2 + 2, H * 0.28 + 2); ctx.fillStyle = '#f0c870'; ctx.fillText(b.txt, W / 2, H * 0.28); ctx.globalAlpha = 1; }
}
// textura de efecto (FX.arc) en el aire o tendida en el suelo
function drawFx(e, sx, sy, Z, k) {
  const img = IM['fx:' + e.tex]; if (!img) return;
  const s = (e.s0 + (e.s1 - e.s0) * k) * Z, x = sx(e.x), y = sy(e.y) - (e.z || 0) * Z, a = e.a * (1 - k * k);
  const prev = ctx.globalCompositeOperation; if (e.add === false) ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = Math.max(0, a); ctx.save(); ctx.translate(x, y);
  if (e.strike) { ctx.drawImage(img, -s * 0.12, -s, s * 0.24, s); }
  else { if (e.ground) ctx.scale(1, SQ); ctx.rotate(e.rot + e.rs * e.t); ctx.drawImage(e.tint ? tintFx(e.tex, e.tint) : img, -s / 2, -s / 2, s, s); }
  ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = prev;
}
function drawGround(tex, x, y, size, rot, a) {
  const img = IM['fx:' + tex]; if (!img) return; ctx.globalAlpha = a; ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.rotate(rot); ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore(); ctx.globalAlpha = 1;
}
const fxTintCache = {};
function tintFx(tex, tint) { const k = tex + tint; if (fxTintCache[k]) return fxTintCache[k]; const src = IM['fx:' + tex]; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint === 'hielo' ? 'rgba(140,200,255,.85)' : 'rgba(255,140,60,.85)'; g.fillRect(0, 0, c.width, c.height); return (fxTintCache[k] = c); }
function drawScen(o, x, y, z, a) {
  const d = ESCENARIO.SC[o.n], img = IM['scen:' + o.n]; if (!d || !img) return;
  ctx.globalAlpha = a;
  if (o.flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(img, -d.anchor[0] * z, -d.anchor[1] * z, d.cell[0] * z, d.cell[1] * z); ctx.restore(); }
  else ctx.drawImage(img, x - d.anchor[0] * z, y - d.anchor[1] * z, d.cell[0] * z, d.cell[1] * z);
  ctx.globalAlpha = 1;
}
function shadow(x, y, r) { if (!O.sombras) return; ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * SQ * 0.55, 0, 0, 7); ctx.fill(); }
function drawHero(x, y, zs) {
  const P = G.P, m = man.chars[G.hero], an = m.anims[P.anim] ? P.anim : 'run', ad = m.anims[an]; const key = G.hero + ':' + an;
  const fr = frameOf(ad, P.at * P.arate);
  // pickup radius hint
  ctx.strokeStyle = 'rgba(216,180,106,.10)'; ctx.lineWidth = 1.5 * DPR; ctx.beginPath(); ctx.ellipse(x, y, G.st.pickup * zs, G.st.pickup * zs * SQ, 0, 0, 7); ctx.stroke();
  shadow(x, y, 28 * zs);
  // player light
  if (O.luz) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y - 40 * zs, 0, x, y - 40 * zs, 260 * zs); g.addColorStop(0, 'rgba(255,200,130,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 260 * zs, y - 300 * zs, 520 * zs, 520 * zs); ctx.globalCompositeOperation = 'source-over'; }
  if (P.inv > 0 && P.dash == null && Math.floor(G.t * 20) % 2) ctx.globalAlpha = 0.5;
  drawFrame(key, ad, fr, P.dir, x, y, zs);
  if (P.hurt > 0) { ctx.globalAlpha = 0.6; drawFrame(key, ad, fr, P.dir, x, y, zs, [255, 60, 60]); }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD
let hudT = 0;
function hud(dt, fps) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  const P = G.P;
  $('hpFill').style.width = (P.hp / P.maxhp * 100) + '%'; $('hpTxt').textContent = Math.ceil(P.hp) + '/' + P.maxhp;
  $('xpFill').style.width = (G.xp / G.xpNext * 100) + '%'; $('lvl').textContent = 'Nv ' + G.level;
  $('timer').textContent = fmt(G.t); $('kills').textContent = G.kills; $('gold').textContent = G.gold;
  $('fps').textContent = O.verFps ? `${fps.toFixed(0)} FPS · ${G.foes.length} enemigos` : '';
}

// ---------------------------------------------------------------- flow
function show(id, on) { $(id).classList.toggle('hide', !on); }
function start() {
  newGame(); state = 'play'; joyEstilo(); AUDIO.tema('combate'); AUDIO.ambiente('bosque'); show('menu', false); show('over', false); show('hud', true); show('bossBar', false); banners = []; banner('Sobrevive');
  last = performance.now();
}
function die() {
  // Favor de Dreeg (Santuario): una vez por partida, revives con la mitad de la vida
  if (G.meta.revivir && !G.revivido) {
    G.revivido = true; const P = G.P; P.hp = P.maxhp * 0.5; P.inv = 2.5; G.shake = 0.5; OPC.vibrar(150);
    G.fx.push({ k: 'ring', x: P.x, y: P.y, r: 320, t: 0, life: 0.7, col: '140,255,140' }); AUDIO.sfx('nivel', 'interfaz');
    for (const f of G.foes) { if (f.dead) continue; const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1; if (d < 320 && !f.boss) { f.kx += dx / d * 900 / f.mass; f.ky += dy / d * 900 / f.mass; f.stun = 1; } }
    banner('¡Favor de Dreeg: has vuelto!'); return;
  }
  state = 'over'; endJoyForce(); OPC.vibrar(300); AUDIO.sfx('muerte_heroe'); AUDIO.remate('derrota'); AUDIO.ambiente(null); G.P.anim = 'death'; G.P.at = 0; G.P.arate = 1;
  setTimeout(() => results(false), 1400);
  state = 'dying';
}
function victory() { if (state !== 'play') return; state = 'over'; endJoyForce(); AUDIO.remate('victoria'); AUDIO.ambiente(null); results(true); }
// guarda lo nuevo desde el último guardado (la victoria guarda y el modo sin fin suma después lo que falte)
function guardarPartida(win) {
  const a = G.guardado || { t: 0, kills: 0, gold: 0, killsBy: {} };
  const bajasPorTipo = {}; for (const [k, n] of Object.entries(G.killsBy)) bajasPorTipo[k] = n - (a.killsBy[k] || 0);
  const oro = Math.round((G.gold - a.gold) * (1 + G.meta.oro));
  const rec = GUARDADO.finPartida({ tiempo: G.t - a.t, oro, victoria: win && !G.guardado, bajasPorTipo, nivel: G.level, bajas: G.kills });
  if (G.t > GUARDADO.datos.records.tiempo) { GUARDADO.datos.records.tiempo = G.t; GUARDADO.guardar(); }
  G.guardado = { t: G.t, kills: G.kills, gold: G.gold, killsBy: Object.assign({}, G.killsBy) };
  return { oro, rec };
}
function results(win) {
  state = 'over';
  const { oro, rec } = guardarPartida(win);
  $('overTitle').textContent = win ? '¡Victoria!' : 'Has caído';
  const st = $('overStats'); st.innerHTML = '';
  for (const [v, l, k] of [[fmt(G.t), 'tiempo', 'tiempo'], [G.level, 'nivel', 'nivel'], [G.kills, 'bajas', 'bajas'], ['+' + oro, 'oro al Santuario', '']]) {
    const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = v; const s = document.createElement('small'); s.textContent = l + (k && rec.includes(k) ? ' · ¡récord!' : '');
    if (k && rec.includes(k)) d.classList.add('rec'); d.append(b, s); st.appendChild(d); }
  const tb = $('dmgTable'); tb.innerHTML = ''; const tot = Object.values(G.dmgBy).reduce((a, b) => a + b, 0) || 1;
  for (const [k, v] of Object.entries(G.dmgBy).sort((a, b) => b[1] - a[1])) { const tr = document.createElement('tr'); const a = document.createElement('td'); a.textContent = GD.SKILLS[k].name + ' (Nv ' + (G.sk[k] || 0) + ')';
    const bar = document.createElement('div'); bar.className = 'bar'; bar.style.width = (v / tot * 100) + '%'; a.appendChild(bar); const b = document.createElement('td'); b.textContent = Math.round(v).toLocaleString('es'); tr.append(a, b); tb.appendChild(tr); }
  show('bEndless', win && !G.endless); show('over', true);
}
function togglePause() {
  if (state === 'play') { state = 'pause'; endJoyForce(); const ps = $('pauseSkills'); ps.innerHTML = '';
    for (const [k, L] of Object.entries(G.sk)) { const s = document.createElement('span'); s.className = 'sk'; s.textContent = GD.SKILLS[k].name + ' ' + L; ps.appendChild(s); }
    for (const [k, L] of Object.entries(G.pa)) { const s = document.createElement('span'); s.className = 'sk p'; s.textContent = GD.PASSIVES[k].name + ' ' + L; ps.appendChild(s); }
    show('pause', true); }
  else if (state === 'pause') { if (UIOPC.abierta) { UIOPC.cerrar(); return; } state = 'play'; show('pause', false); joyEstilo(); last = performance.now(); }
}
$('bStart').onclick = start; $('bRetry').onclick = start;
$('bMenu').onclick = () => toMenu();
function toMenu() { show('over', false); show('pause', false); show('hud', false); show('menu', true); state = 'menu'; endJoyForce(); updateBest(); AUDIO.tema('menu'); AUDIO.ambiente(null); }
$('bMenuOpc').onclick = () => UIOPC.abrir(() => {});
$('bPauseOpc').onclick = () => { show('pause', false); UIOPC.abrir(() => show('pause', true)); };
$('bSalir').onclick = () => { $('salirWeb').textContent = NATIVO ? 'Tus récords y opciones quedan guardados.' : 'En el navegador, cierra la pestaña para salir.'; show('salir', true); };
$('bSalirNo').onclick = () => show('salir', false);
$('bSalirSi').onclick = () => { try { if (NATIVO && NATIVO.salir) return NATIVO.salir(); } catch (e) { /* nada */ } window.close(); show('salir', false); };
$('bQuit').onclick = () => { show('pause', false); results(false); };
$('bResume').onclick = togglePause; $('bPause').onclick = togglePause;
$('bEndless').onclick = () => { AUDIO.tema('jefe'); AUDIO.ambiente('bosque'); G.endless = true; show('over', false); state = 'play'; joyEstilo(); banner('Modo sin fin'); last = performance.now(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });
// Android: botón atrás (lo pregunta MainActivity) y minimizar
window.psBack = () => {
  if (UIOPC.abierta) { UIOPC.cerrar(); return 'ok'; }
  if (!$('salir').classList.contains('hide')) { show('salir', false); return 'ok'; }
  if (state === 'play' || state === 'pause') { togglePause(); return 'ok'; }
  if (state === 'levelup') return 'ok';
  if (state === 'over') { toMenu(); return 'ok'; }
  return 'exit';
};
window.juegoSilencio = si => { if (!si || !O.fondo) AUDIO.silencio(si); if (si && state === 'play') togglePause(); };
function updateBest() { const d = GUARDADO.datos; $('best').textContent = (d.records.tiempo ? 'Mejor tiempo: ' + fmt(d.records.tiempo) + ' · ' : '') + d.oro.toLocaleString('es') + ' de oro'; }

// ---------------------------------------------------------------- Santuario y Registro
function santuario() {
  const d = GUARDADO.datos; $('santOro').textContent = d.oro.toLocaleString('es');
  const box = $('santLista'); box.innerHTML = '';
  for (const [k, s] of Object.entries(GD.SHOP)) {
    const L = GUARDADO.nivel(k), max = L >= s.max, p = GUARDADO.precio(k);
    const b = document.createElement('button'); b.className = 'choice shop'; b.disabled = max || d.oro < p; b.dataset.k = k;
    const ic = document.createElement('div'); ic.className = 'ic'; ic.style.background = s.color; ic.textContent = s.icon;
    const tx = document.createElement('div'); const nm = document.createElement('b'); nm.textContent = s.name; tx.appendChild(nm);
    const lv = document.createElement('span'); lv.className = 'lv'; lv.textContent = s.max > 1 ? `Nv ${L}/${s.max}` : (L ? 'obtenido' : ''); tx.appendChild(lv);
    const ds = document.createElement('p'); ds.textContent = s.desc; tx.appendChild(ds);
    const pr = document.createElement('span'); pr.className = 'precio'; pr.textContent = max ? 'máximo' : p.toLocaleString('es') + ' oro';
    b.append(ic, tx, pr);
    b.onclick = () => { if (GUARDADO.comprar(k)) { AUDIO.sfx('oro', 'interfaz'); santuario(); updateBest(); } };
    box.appendChild(b);
  }
  show('santuario', true);
}
$('bSant').onclick = santuario; $('bSantVolver').onclick = () => show('santuario', false);
$('bSantReset').onclick = () => { GUARDADO.reembolsar(); santuario(); updateBest(); };
function registro() {
  const d = GUARDADO.datos, box = $('regDatos'); box.innerHTML = '';
  const filas = [['Mejor tiempo', fmt(d.records.tiempo)], ['Nivel más alto', d.records.nivel], ['Más bajas en una partida', d.records.bajas],
    ['Partidas', d.total.partidas], ['Victorias', d.total.victorias], ['Tiempo jugado', fmt(d.total.tiempo)], ['Oro ganado', d.total.oroGanado.toLocaleString('es')]];
  for (const [t, n] of Object.entries(d.total.bajas).sort((a, b) => b[1] - a[1])) filas.push([(GD.ENEMIES[t] ? GD.ENEMIES[t].name : t) + ' derrotados', n.toLocaleString('es')]);
  for (const [a, b] of filas) { const tr = document.createElement('tr'); const x = document.createElement('td'); x.textContent = a; const y = document.createElement('td'); y.textContent = b; tr.append(x, y); box.appendChild(tr); }
  $('regMsg').textContent = '';
  show('registro', true);
}
$('bReg').onclick = registro; $('bRegVolver').onclick = () => show('registro', false);
// respaldo: en la APK con el selector de archivos de Android; en el navegador, descarga y archivo
window.guardadoExportado = ok => { $('regMsg').textContent = ok ? 'Respaldo guardado.' : 'No se guardó el respaldo.'; };
window.guardadoImportado = t => { if (t == null) { $('regMsg').textContent = 'No se abrió ningún archivo.'; return; }
  try { GUARDADO.importar(t); registro(); updateBest(); $('regMsg').textContent = 'Respaldo cargado.'; } catch (e) { $('regMsg').textContent = e.message; } };
$('bExportar').onclick = () => {
  const nombre = 'grimdawn-survivor-respaldo.json', t = GUARDADO.texto();
  if (NATIVO && NATIVO.exportarGuardado) { NATIVO.exportarGuardado(nombre, t); return; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = nombre; a.click(); $('regMsg').textContent = 'Respaldo descargado.'; }
  catch (e) { $('regMsg').textContent = 'Este navegador no deja descargar el respaldo.'; }
};
$('bImportar').onclick = () => { if (NATIVO && NATIVO.importarGuardado) NATIVO.importarGuardado(); else $('regArchivo').click(); };
$('regArchivo').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(window.guardadoImportado); e.target.value = ''; };

// menú: elegir maestría (cada una con su héroe)
const MLIST = Object.keys(GD.MAESTRIAS);
function pintarMaestria() {
  const m = GD.MAESTRIAS[maestria()];
  $('mNombre').textContent = m.name; $('mNombre').style.color = m.color; $('mDesc').textContent = m.desc;
  $('mSkills').textContent = [m.base, ...m.skills].map(k => GD.SKILLS[k].name).join(' · ');
}
function cambiarMaestria(d) { const i = (MLIST.indexOf(maestria()) + d + MLIST.length) % MLIST.length; GUARDADO.datos.maestria = MLIST[i]; GUARDADO.guardar(); pintarMaestria(); }
$('mPrev').onclick = () => cambiarMaestria(-1); $('mNext').onclick = () => cambiarMaestria(1);
pintarMaestria();
const mh = $('menuHero').getContext('2d'); let mt = 0;
function menuHero(dt) { mt += dt; const hero = GD.MAESTRIAS[maestria()].hero, m = man.chars[hero], ad = m.anims.idle, img = IM[hero + ':idle']; mh.clearRect(0, 0, 200, 210); if (!img) return;
  const [sw, sh] = ad.src, [cw, ch] = ad.cell, [ax, ay] = ad.anchor, s = 2.3; mh.fillStyle = 'rgba(0,0,0,.4)'; mh.beginPath(); mh.ellipse(100, 196, 46, 13, 0, 0, 7); mh.fill();
  mh.imageSmoothingQuality = 'high'; mh.drawImage(img, frameOf(ad, mt) * sw, 1 * sh, sw, sh, 100 - ax * s, 196 - ay * s, cw * s, ch * s); }

// cámara: botón en pantalla con 4 distancias (también rueda del ratón y pellizco)
const CAMS = [['Cerca', 2.6], ['Normal', 2.0], ['Lejos', 1.5], ['Muy lejos', 1.15]];
const toast = document.createElement('div'); toast.id = 'camToast'; toast.style.opacity = 0; document.body.appendChild(toast); let toastT = 0;
function avisoCam(txt) { toast.textContent = txt; toast.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => toast.style.opacity = 0, 900); }
function camNombre() { let best = CAMS[0], bd = 9; for (const c of CAMS) { const d = Math.abs(c[1] - O.zoom); if (d < bd) { bd = d; best = c; } } return best[0]; }
function ponerZoom(z, aviso) { OPC.poner('zoom', clamp(Math.round(z * 100) / 100, 1, 3.5)); $('bCam').textContent = 'Cámara: ' + camNombre(); if (aviso) avisoCam('Cámara: ' + camNombre()); }
$('bCam').onclick = e => { e.stopPropagation(); let i = CAMS.findIndex(c => c[0] === camNombre()); ponerZoom(CAMS[(i + 1) % CAMS.length][1], true); };
$('bCam').textContent = 'Cámara: ' + camNombre();
cv.addEventListener('wheel', e => { if (state !== 'play') return; ponerZoom(O.zoom * (e.deltaY > 0 ? 0.9 : 1.1), true); e.preventDefault(); }, { passive: false });
const toques = new Map(); let pinch0 = 0, zoom0 = 2;
cv.addEventListener('pointerdown', e => { toques.set(e.pointerId, [e.clientX, e.clientY]); if (toques.size === 2) { const [a, b] = [...toques.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = O.zoom; } });
cv.addEventListener('pointermove', e => { if (!toques.has(e.pointerId)) return; toques.set(e.pointerId, [e.clientX, e.clientY]);
  if (toques.size === 2 && pinch0 > 0 && state === 'play') { const [a, b] = [...toques.values()]; ponerZoom(zoom0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0, false); } });
const finToque = e => { toques.delete(e.pointerId); if (toques.size < 2) pinch0 = 0; };
cv.addEventListener('pointerup', finToque); cv.addEventListener('pointercancel', finToque);

// ---------------------------------------------------------------- loop
let last = performance.now(), fps = 60;
function loop(now) {
  requestAnimationFrame(loop);
  const lim = OPC.limiteFps(); if (lim && now - last < 1000 / lim - 2) return;
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = Math.max(now, last); frameDt = dt; fps = fps * 0.95 + (1 / Math.max(dt, 1e-4)) * 0.05;
  if (state === 'play') { update(dt); }
  else if (state === 'dying') { G.P.at += dt; for (const f of G.foes) f.at += dt; }
  if (G && state !== 'menu' && state !== 'load') { draw(); hud(dt, fps); }
  else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0e0c09'; ctx.fillRect(0, 0, W, H); }
  if (state === 'menu') menuHero(dt);
}
AUDIO.usar(man); show('loading', false); state = 'menu'; updateBest(); joyEstilo(); AUDIO.tema('menu');
try { if (NATIVO && NATIVO.updBooted) NATIVO.updBooted(); } catch (e) { /* nada */ }   // el actualizador sabe que esta versión arrancó bien
if (location.hash === '#debug') window.GDdbg = { get G() { return G; }, warp(t) { G.t = t; G.nextHorde = Math.ceil(t / 60) * 60; }, lv(k) { G.sk[k] = (G.sk[k] || 0) + 1; recalc(); }, near(x, y, r) { const f = nearest(x, y, r); return f && { x: f.x, y: f.y, type: f.type, hp: f.hp }; }, spawn(t, n = 1, d = 40) { for (let i = 0; i < n; i++) spawnFoe(t, { dist: d }); } };
requestAnimationFrame(loop);
})();
