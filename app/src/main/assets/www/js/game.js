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
await Promise.all(jobs);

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

// floor pattern, squashed to the camera angle and darkened
let floorPat = null;
function makeFloor(name) {
  const img = IM['floor:' + name]; const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * SQ); const g = c.getContext('2d');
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

function newGame() {
  makeFloor(man.floors[Math.floor(Math.random() * man.floors.length)]);
  G = {
    t: 0, kills: 0, gold: 0, level: 1, xp: 0, xpNext: 5, pendingLv: 0, endless: false, bossSpawned: false, bossDead: false,
    P: { x: 0, y: 0, r: 22, hp: 100, maxhp: 100, dir: 0, anim: 'idle', at: 0, arate: 1, inv: 0, hurt: 0, dash: null },
    st: { dmg: 1, cd: 1, area: 1, crit: 0.05, critMul: 1.8, spd: 230, pickup: 90, armor: 0, regen: 0.2 },
    sk: { espada: 1 }, pa: {}, cool: { espada: 0.3, onda: 1.5, blitz: 3, grito: 4 },
    foes: [], orbs: [], fx: [], nums: [], props: [], waves: [], blades: 0, bladeHits: new Map(),
    dmgBy: {}, spawnAcc: 0, nextHorde: 60, nextProp: 0, cam: { x: 0, y: 0 }, shake: 0,
  };
  recalc();
  for (let i = 0; i < 10; i++) spawnProp(true);
}

function recalc() {
  const s = G.st, pa = G.pa, P = G.P;
  const oldMax = P.maxhp;
  P.maxhp = Math.round(100 * (1 + 0.2 * (pa.acond || 0)));
  if (P.maxhp > oldMax) P.hp += P.maxhp - oldMax;
  s.armor = 0.07 * (pa.menhir || 0);
  s.dmg = 1 + 0.12 * (pa.veter || 0);
  s.cd = Math.pow(0.92, pa.mando || 0);
  s.crit = 0.05 + 0.06 * (pa.conde || 0);
  s.spd = 230 * (1 + 0.08 * (pa.marcha || 0));
  s.pickup = 90 * (1 + 0.35 * (pa.rover || 0));
  s.regen = 0.2 + 0.8 * (pa.sangre || 0);
  G.blades = G.sk.barrera ? [0, 2, 3, 3, 4, 4, 6][G.sk.barrera] : 0;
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
  G.props.push({ kind: k, x: G.P.x + Math.cos(ang) * dd, y: G.P.y + Math.sin(ang) * dd, r: 22, hp: 1 });
}

// ---------------------------------------------------------------- combat
function hurtFoe(f, dmg, src, kb = 0, fromX, fromY) {
  if (f.dead) return;
  let crit = Math.random() < G.st.crit; dmg *= G.st.dmg * (crit ? G.st.critMul : 1);
  f.hp -= dmg; f.flash = 0.09; G.dmgBy[src] = (G.dmgBy[src] || 0) + dmg;
  AUDIO.sfx(f.type === 'skeleton' ? 'golpe_hueso' : 'golpe', 'efectos', 0.45, 55);
  if (kb && !f.boss) { const dx = f.x - fromX, dy = f.y - fromY, l = Math.hypot(dx, dy) || 1; f.kx += dx / l * kb / f.mass; f.ky += dy / l * kb / f.mass; }
  if (O.numeros && G.nums.length < 160) G.nums.push({ x: f.x + rnd(-8, 8), y: f.y, z: 60 * f.scale, v: Math.round(dmg), t: 0, crit });
  if (f.hp <= 0) killFoe(f);
}
function killFoe(f) {
  f.dead = 1; f.at = 0; f.anim = 'death'; G.kills++; AUDIO.sfx('muerte_' + f.type, 'monstruos', 0.8);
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

// ---------------------------------------------------------------- skills
const lv = k => G.sk[k] || 0;
function updateSkills(dt) {
  const P = G.P, c = G.cool, s = G.st;
  // ---- sword
  c.espada -= dt;
  const eL = lv('espada');
  const eCd = 0.95 / (eL >= 4 ? 1.2 : 1) * s.cd;
  if (c.espada <= 0 && !P.dash) {
    const tgt = nearest(P.x, P.y, 260 * (eL >= 3 ? 1.2 : 1) * s.area);
    if (tgt) {
      c.espada = eCd;
      const ang = Math.atan2(tgt.y - P.y, tgt.x - P.x);
      P.dir = dirOf(tgt.x - P.x, tgt.y - P.y); P.anim = 'attack'; P.at = 0;
      P.arate = man.chars.hero_soldier.anims.attack.frames / man.chars.hero_soldier.anims.attack.fps / Math.min(eCd, 0.8);
      const R = 125 * (eL >= 3 ? 1.2 : 1) * s.area, dmg = 20 * (eL >= 2 ? 1.25 : 1) * (eL >= 5 ? 1.3 : 1);
      setTimeout(() => G && swing(ang, R, dmg, eL >= 6), 120); AUDIO.sfx('espada');
    }
  }
  // ---- forcewave
  if (lv('onda')) {
    c.onda -= dt; const L = lv('onda');
    if (c.onda <= 0) {
      c.onda = 2.6 * (L >= 3 ? 0.85 : 1) * s.cd;
      const tgt = nearest(P.x, P.y, 600); const base = tgt ? Math.atan2(tgt.y - P.y, tgt.x - P.x) : Math.atan2(Math.cos(P.dir * Math.PI / 4), Math.sin(P.dir * Math.PI / 4));
      const angs = [base]; if (L >= 4) angs.push(base + Math.PI); if (L >= 6) angs.push(base - 0.5, base + 0.5, base + Math.PI - 0.5);
      const dmg = 32 * (L >= 2 ? 1.3 : 1) * (L >= 5 ? 1.3 : 1), range = 520 * (L >= 5 ? 1.3 : 1);
      AUDIO.sfx('onda'); for (const a of angs) G.waves.push({ x: P.x, y: P.y, a, d: 0, range, w: 70 * s.area, dmg, hit: new Set() });
    }
  }
  // ---- blade barrier
  if (G.blades) {
    const L = lv('barrera'), R = 115 * (L >= 4 ? 1.15 : 1) * s.area, spdA = 3.2 * (L >= 5 ? 1.25 : 1);
    const dmg = 13 * (L >= 3 ? 1.25 : 1) * (L >= 5 ? 1.25 : 1);
    G.bladeAng = (G.bladeAng || 0) + spdA * dt;
    for (let i = 0; i < G.blades; i++) {
      const a = G.bladeAng + i / G.blades * Math.PI * 2, bx = P.x + Math.cos(a) * R, by = P.y + Math.sin(a) * R;
      query(bx, by, 40, f => { if (f.dead) return; if ((f.x - bx) ** 2 + (f.y - by) ** 2 > (f.r + 20) ** 2) return;
        const last = G.bladeHits.get(f) || 0; if (G.t - last < 0.45) return; G.bladeHits.set(f, G.t); AUDIO.sfx('barrera', 'efectos', 0.55, 200); hurtFoe(f, dmg, 'barrera', 40, P.x, P.y); });
    }
  }
  // ---- blitz
  if (lv('blitz')) {
    c.blitz -= dt; const L = lv('blitz');
    if (c.blitz <= 0 && !P.dash) {
      const tgt = nearest(P.x, P.y, 480 * (L >= 4 ? 1.4 : 1));
      if (tgt) { c.blitz = 5.5 * (L >= 3 ? 0.8 : 1) * s.cd; startDash(tgt, L >= 6 ? 1 : 0); }
    }
  }
  // ---- war cry
  if (lv('grito')) {
    c.grito -= dt; const L = lv('grito');
    if (c.grito <= 0) {
      c.grito = 6.5 * (L >= 4 ? 0.8 : 1) * s.cd;
      const R = 210 * (L >= 2 ? 1.2 : 1) * (L >= 6 ? 1.3 : 1) * s.area, dmg = 22 * (L >= 3 ? 1.3 : 1) * (L >= 6 ? 1.3 : 1);
      G.fx.push({ k: 'ring', x: P.x, y: P.y, r: R, t: 0, life: 0.45, col: '255,120,70' }); G.shake = Math.max(G.shake, 0.18); AUDIO.sfx('grito'); AUDIO.sfx('grito_voz', 'efectos', 0.8);
      query(P.x, P.y, R, f => { if (f.dead || (f.x - P.x) ** 2 + (f.y - P.y) ** 2 > R * R) return; hurtFoe(f, dmg, 'grito', 260, P.x, P.y); f.slow = 2.2; if (L >= 5) f.stun = 1; });
    }
  }
}
function swing(ang, R, dmg, behind) {
  const P = G.P; const half = 1.0;
  const arcs = behind ? [ang, ang + Math.PI] : [ang];
  for (const a of arcs) {
    G.fx.push({ k: 'arc', x: P.x, y: P.y, a, r: R, t: 0, life: 0.22 });
    query(P.x, P.y, R + 30, f => {
      if (f.dead) return; const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy); if (d > R + f.r) return;
      let da = Math.atan2(dy, dx) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > half + f.r / Math.max(d, 1)) return;
      hurtFoe(f, dmg, 'espada', 70, P.x, P.y);
      const L = lv('fuego');
      if (L && Math.random() < 0.25 + (L >= 2 ? 0.1 : 0) + (L >= 5 ? 0.1 : 0)) fireBurst(f.x, f.y, L);
    });
    for (const p of G.props) if (p.hp > 0 && Math.hypot(p.x - P.x, p.y - P.y) < R + 20) breakProp(p);
  }
}
function fireBurst(x, y, L) {
  const R = 80 * (L >= 4 ? 1.25 : 1) * G.st.area, dmg = 26 * (L >= 3 ? 1.35 : 1);
  G.fx.push({ k: 'fire', x, y, r: R, t: 0, life: 0.5 }); AUDIO.sfx('fuego');
  query(x, y, R, f => { if (!f.dead && (f.x - x) ** 2 + (f.y - y) ** 2 < R * R) hurtFoe(f, dmg, 'fuego', 30, x, y); });
  if (L >= 6) G.fx.push({ k: 'burn', x, y, r: R * 0.8, t: 0, life: 2.5, tick: 0 });
}
function startDash(tgt, again) {
  const P = G.P, L = lv('blitz'); const dx = tgt.x - P.x, dy = tgt.y - P.y, l = Math.hypot(dx, dy) || 1;
  const dist = Math.min(l + 80, 480 * (L >= 4 ? 1.4 : 1));
  P.dash = { vx: dx / l, vy: dy / l, left: dist, hit: new Set(), dmg: 55 * (L >= 2 ? 1.3 : 1) * (L >= 5 ? 1.3 : 1), again };
  P.dir = dirOf(dx, dy); P.anim = 'run'; P.inv = 0.5; AUDIO.sfx('blitz');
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
    G.fx.push({ k: 'trail', x: P.x, y: P.y, t: 0, life: 0.25, dir: P.dir });
    query(P.x, P.y, 60, f => { if (f.dead || P.dash.hit.has(f)) return; if ((f.x - P.x) ** 2 + (f.y - P.y) ** 2 < (f.r + 40) ** 2) { P.dash.hit.add(f); hurtFoe(f, P.dash.dmg, 'blitz', 160, P.x, P.y); } });
    if (P.dash.left <= 0) { const again = P.dash.again; P.dash = null; if (again) { const t2 = nearest(P.x, P.y, 480); if (t2) startDash(t2, 0); } }
  } else if (l > 0.12) {
    mx /= Math.max(l, 1); my /= Math.max(l, 1); l = Math.min(l, 1);
    // screen-space input -> world: screen y is squashed, so a screen move of dy is dy/SQ in world
    P.x += mx * s.spd * dt; P.y += my * s.spd * dt / SQ * SQ;
    if (P.anim !== 'attack' || P.at * P.arate * man.chars.hero_soldier.anims.attack.fps >= man.chars.hero_soldier.anims.attack.frames) {
      P.dir = dirOf(mx, my); if (P.anim !== 'run') { P.anim = 'run'; P.at = 0; P.arate = 1; } }
  } else if (P.anim === 'run') { P.anim = 'idle'; P.at = 0; P.arate = 1; }
  if (P.anim === 'attack' && P.at * P.arate * man.chars.hero_soldier.anims.attack.fps >= man.chars.hero_soldier.anims.attack.frames) { P.anim = l > 0.12 ? 'run' : 'idle'; P.at = 0; P.arate = 1; }
  P.at += dt; P.inv -= dt; P.hurt -= dt;
  P.hp = Math.min(P.maxhp, P.hp + s.regen * dt);

  updateSkills(dt);

  // forcewaves
  for (const w of G.waves) {
    const step = 900 * dt; w.d += step; w.x += Math.cos(w.a) * step; w.y += Math.sin(w.a) * step;
    query(w.x, w.y, w.w + 30, f => { if (f.dead || w.hit.has(f)) return; if ((f.x - w.x) ** 2 + (f.y - w.y) ** 2 < (w.w + f.r) ** 2) { w.hit.add(f); hurtFoe(f, w.dmg, 'onda', 120, w.x - Math.cos(w.a) * 50, w.y - Math.sin(w.a) * 50); } });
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
    if (f.stun > 0) { f.stun -= dt; continue; }
    const dx = P.x - f.x, dy = P.y - f.y, d = Math.hypot(dx, dy) || 1;
    const reach = f.r + P.r + 6;
    let spd = f.spd * (f.slow > 0 ? 0.45 : 1); f.slow -= dt;
    if (d > reach) { f.x += dx / d * spd * dt; f.y += dy / d * spd * dt; if (f.anim !== 'run' && (f.anim !== 'attack' || f.atk < 0.2)) { f.anim = 'run'; } }
    else if (f.atk <= 0) {
      f.atk = f.boss ? 1.2 : 0.9; f.anim = 'attack'; f.at = 0;
      AUDIO.sfx('ataque_' + f.type, 'monstruos', 0.7);
      if (P.inv <= 0) { const dmg = f.dmg * (1 - s.armor); P.hp -= dmg; P.hurt = 0.15; OPC.vibrar(f.boss ? 70 : 25); AUDIO.sfx('herido', 'efectos'); G.shake = Math.max(G.shake, f.boss ? 0.3 : 0.08);
        if (P.hp <= 0) { P.hp = 0; die(); return; } }
    }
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
  G.xp += v;
  while (G.xp >= G.xpNext) { G.xp -= G.xpNext; G.level++; G.xpNext = Math.round(5 + G.level * 4 + Math.pow(G.level, 1.6)); G.pendingLv++; }
  if (G.pendingLv && state === 'play') { OPC.vibrar(60); AUDIO.sfx('nivel', 'interfaz'); openLevelUp(); }
}

// ---------------------------------------------------------------- level-up
function choicesFor() {
  const out = [];
  const nAct = Object.keys(G.sk).length, nPas = Object.keys(G.pa).length;
  for (const [k, d] of Object.entries(GD.SKILLS)) { const L = G.sk[k] || 0; if (L < d.max && (L > 0 || nAct < 6)) out.push({ k, t: 'sk', L, d, w: L ? 1.3 : 1 }); }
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
    const desc = c.t === 'sk' ? c.d.desc[c.L] : c.t === 'pa' ? c.d.desc : (c.k === 'heal' ? 'Recupera toda la vida' : '+50 de oro');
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
  if (c.t === 'sk') { G.sk[c.k] = (G.sk[c.k] || 0) + 1; if (c.k === 'onda' && G.sk[c.k] === 1) G.cool.onda = 0.5; }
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
  const TS = 0.9, fk = Z * TS;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(fk, fk); ctx.fillStyle = floorPat;
  ctx.fillRect(-ox / fk, -oy / fk, W / fk, H / fk); ctx.restore();

  // ground fx
  ctx.globalCompositeOperation = 'lighter';
  for (const e of G.fx) {
    const k = e.t / e.life;
    if (e.k === 'ring') { ctx.strokeStyle = `rgba(${e.col},${(1 - k) * 0.8})`; ctx.lineWidth = 10 * DPR * (1 - k) + 2; ctx.beginPath(); ctx.ellipse(sx(e.x), sy(e.y), e.r * k * Z, e.r * k * Z * SQ, 0, 0, 7); ctx.stroke(); }
    else if (e.k === 'burn') { const g = ctx.createRadialGradient(sx(e.x), sy(e.y), 0, sx(e.x), sy(e.y), e.r * Z); g.addColorStop(0, `rgba(255,120,30,${0.35 * (1 - k)})`); g.addColorStop(1, 'rgba(120,20,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx(e.x), sy(e.y), e.r * Z, e.r * Z * SQ, 0, 0, 7); ctx.fill(); }
  }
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
  for (const f of G.foes) { const x = sx(f.x), y = sy(f.y); if (x < -260 || y < -260 || x > W + 260 || y > H + 300) continue; list.push({ y: f.y, f }); }
  list.push({ y: P.y, h: 1 });
  list.sort((a, b) => a.y - b.y);
  const zs = Z;
  for (const it of list) {
    if (it.p) { const d = man.props[it.p.kind], img = IM['prop:' + it.p.kind]; if (!img) continue; const x = sx(it.p.x), y = sy(it.p.y);
      shadow(x, y, 22 * zs); ctx.drawImage(img, x - d.anchor[0] * zs, y - d.anchor[1] * zs, d.cell[0] * zs, d.cell[1] * zs); continue; }
    if (it.h) { drawHero(sx(P.x), sy(P.y), zs); continue; }
    const f = it.f, m = man.chars[f.type], ad = m.anims[f.anim], x = sx(f.x), y = sy(f.y), sc = zs * f.scale;
    const key = f.type + ':' + f.anim; const img = f.sheetTint ? tinted(key, f.sheetTint, 1) : IM[key]; if (!img) continue;
    const fr = frameOf(ad, f.at); const [cw, ch] = m.cell, [ax, ay] = m.anchor;
    if (f.dead) ctx.globalAlpha = f.at > 2.2 ? Math.max(0, 1 - (f.at - 2.2)) : 1;
    else shadow(x, y, f.r * 1.1 * zs);
    if ((f.elite || f.boss) && O.efectos !== 'reducidos') { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, f.r * 2 * zs); g.addColorStop(0, f.boss ? 'rgba(170,60,255,.35)' : 'rgba(255,190,80,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, f.r * 2 * zs, f.r * 2 * zs * SQ, 0, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.drawImage(img, fr * cw, f.dir * ch, cw, ch, x - ax * sc, y - ay * sc, cw * sc, ch * sc);
    if (f.flash > 0) { ctx.globalAlpha = 0.55; ctx.drawImage(flashSheet(key), fr * cw, f.dir * ch, cw, ch, x - ax * sc, y - ay * sc, cw * sc, ch * sc); }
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
    else if (e.k === 'trail') { const x = sx(e.x), y = sy(e.y); ctx.fillStyle = `rgba(255,210,120,${0.4 * (1 - k)})`; ctx.beginPath(); ctx.ellipse(x, y - 40 * Z, 18 * Z, 40 * Z, 0, 0, 7); ctx.fill(); }
    else if (e.k === 'debris') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(110,80,50,${1 - k})`;
      for (const p of e.parts) { const d = p.s * e.t, z = p.z * e.t - 400 * e.t * e.t; ctx.fillRect(sx(e.x + Math.cos(p.a) * d) - 3 * Z, sy(e.y + Math.sin(p.a) * d) - Math.max(0, z) * Z - 3 * Z, 6 * Z, 6 * Z); } ctx.globalCompositeOperation = 'lighter'; }
  }
  // forcewaves
  for (const w of G.waves) { const x = sx(w.x), y = sy(w.y) - 20 * Z, k = w.d / w.range; ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.rotate(w.a);
    ctx.strokeStyle = `rgba(190,215,255,${0.9 * (1 - k)})`; ctx.lineWidth = 10 * Z; ctx.beginPath(); ctx.arc(-w.w * Z * 0.6, 0, w.w * Z, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; ctx.lineWidth = 3 * Z; ctx.beginPath(); ctx.arc(-w.w * Z * 0.55, 0, w.w * Z * 0.85, -0.9, 0.9); ctx.stroke(); ctx.restore(); }
  // blade barrier
  if (G.blades) { const L = lv('barrera'), R = 115 * (L >= 4 ? 1.15 : 1) * G.st.area;
    for (let i = 0; i < G.blades; i++) { const a = G.bladeAng + i / G.blades * Math.PI * 2, x = sx(P.x + Math.cos(a) * R), y = sy(P.y + Math.sin(a) * R) - 35 * Z;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); const g = ctx.createLinearGradient(0, -26 * Z, 0, 26 * Z); g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(0.5, 'rgba(210,230,255,.95)'); g.addColorStop(1, 'rgba(150,180,255,.2)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -28 * Z); ctx.lineTo(6 * Z, 0); ctx.lineTo(0, 28 * Z); ctx.lineTo(-6 * Z, 0); ctx.fill(); ctx.restore(); } }
  ctx.globalCompositeOperation = 'source-over';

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
function shadow(x, y, r) { if (!O.sombras) return; ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * SQ * 0.55, 0, 0, 7); ctx.fill(); }
function drawHero(x, y, zs) {
  const P = G.P, m = man.chars.hero_soldier, ad = m.anims[P.anim]; const key = 'hero_soldier:' + P.anim; const img = IM[key];
  const fr = frameOf(ad, P.at * P.arate); const [cw, ch] = m.cell, [ax, ay] = m.anchor;
  // pickup radius hint
  ctx.strokeStyle = 'rgba(216,180,106,.10)'; ctx.lineWidth = 1.5 * DPR; ctx.beginPath(); ctx.ellipse(x, y, G.st.pickup * zs, G.st.pickup * zs * SQ, 0, 0, 7); ctx.stroke();
  shadow(x, y, 28 * zs);
  // player light
  if (O.luz) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y - 40 * zs, 0, x, y - 40 * zs, 260 * zs); g.addColorStop(0, 'rgba(255,200,130,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 260 * zs, y - 300 * zs, 520 * zs, 520 * zs); ctx.globalCompositeOperation = 'source-over'; }
  if (P.inv > 0 && P.dash == null && Math.floor(G.t * 20) % 2) ctx.globalAlpha = 0.5;
  ctx.drawImage(img, fr * cw, P.dir * ch, cw, ch, x - ax * zs, y - ay * zs, cw * zs, ch * zs);
  if (P.hurt > 0) { ctx.globalAlpha = 0.6; ctx.drawImage(tinted(key, [255, 60, 60], 1), fr * cw, P.dir * ch, cw, ch, x - ax * zs, y - ay * zs, cw * zs, ch * zs); }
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
  state = 'over'; endJoyForce(); OPC.vibrar(300); AUDIO.sfx('muerte_heroe'); AUDIO.remate('derrota'); AUDIO.ambiente(null); G.P.anim = 'death'; G.P.at = 0; G.P.arate = 1;
  setTimeout(() => results(false), 1400);
  state = 'dying';
}
function victory() { if (state !== 'play') return; state = 'over'; endJoyForce(); AUDIO.remate('victoria'); AUDIO.ambiente(null); results(true); }
function results(win) {
  state = 'over';
  const best = store.get('best', 0); if (G.t > best) store.set('best', G.t);
  $('overTitle').textContent = win ? '¡Victoria!' : 'Has caído';
  const st = $('overStats'); st.innerHTML = '';
  for (const [v, l] of [[fmt(G.t), 'tiempo'], [G.level, 'nivel'], [G.kills, 'bajas'], [G.gold, 'oro']]) { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = v; const s = document.createElement('small'); s.textContent = l; d.append(b, s); st.appendChild(d); }
  const tb = $('dmgTable'); tb.innerHTML = ''; const tot = Object.values(G.dmgBy).reduce((a, b) => a + b, 0) || 1;
  for (const [k, v] of Object.entries(G.dmgBy).sort((a, b) => b[1] - a[1])) { const tr = document.createElement('tr'); const a = document.createElement('td'); a.textContent = GD.SKILLS[k].name + ' (Nv ' + (G.sk[k] || 0) + ')';
    const bar = document.createElement('div'); bar.className = 'bar'; bar.style.width = (v / tot * 100) + '%'; a.appendChild(bar); const b = document.createElement('td'); b.textContent = Math.round(v).toLocaleString('es'); tr.append(a, b); tb.appendChild(tr); }
  show('bEndless', win); show('over', true);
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
function updateBest() { const b = store.get('best', 0); $('best').textContent = b ? 'Mejor tiempo: ' + fmt(b) : ''; }

// menu hero preview
const mh = $('menuHero').getContext('2d'); let mt = 0;
function menuHero(dt) { mt += dt; const m = man.chars.hero_soldier, ad = m.anims.idle, img = IM['hero_soldier:idle']; mh.clearRect(0, 0, 200, 210);
  const [cw, ch] = m.cell, [ax, ay] = m.anchor, s = 2.3; mh.fillStyle = 'rgba(0,0,0,.4)'; mh.beginPath(); mh.ellipse(100, 196, 46, 13, 0, 0, 7); mh.fill();
  mh.drawImage(img, frameOf(ad, mt) * cw, 1 * ch, cw, ch, 100 - ax * s, 196 - ay * s, cw * s, ch * s); }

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
if (location.hash === '#debug') window.GDdbg = { get G() { return G; }, warp(t) { G.t = t; G.nextHorde = Math.ceil(t / 60) * 60; }, lv(k) { G.sk[k] = (G.sk[k] || 0) + 1; recalc(); }, spawn(t, n = 1, d = 40) { for (let i = 0; i < n; i++) spawnFoe(t, { dist: d }); } };
requestAnimationFrame(loop);
})();
