'use strict';
// ESCENARIO (0.3.1): mundo por trozos alrededor del héroe con objetos reales de Level Art (árboles, rocas, ruinas,
// tumbas, carretas…), manchas de terreno y colisión simple. Todo se genera con una semilla por partida.
const ESCENARIO = (() => {
  const CH = 1100;                         // tamaño de un trozo (unidades del mundo = px del sprite)
  let SC = {}, IMG = {}, semilla = 1, trozos = new Map(), parches = [], SQ = 0.766;
  let obst = new Map();                    // rejilla de obstáculos (celda 160)
  const CELDA = 160;
  const POR_TIPO = k => Object.keys(SC).filter(n => SC[n].kind === k);

  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ semilla) | 0;

  function iniciar(man, imgs, sq) {
    SC = man.scenery || {}; IMG = imgs; SQ = sq;
  }
  // manchas de terreno: textura de otro suelo con borde difuminado
  function hacerParches(floors, base) {
    parches = [];
    for (const f of floors) {
      if (f === base) continue;
      const img = IMG['floor:' + f]; if (!img) continue;
      const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * SQ);
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in';
      const gr = g.createRadialGradient(256, c.height / 2, 40, 256, c.height / 2, 250);
      gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(0.6, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.scale(1, SQ * 0 + 1); g.fillStyle = gr; g.fillRect(0, 0, 512, c.height); g.restore();
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(12,9,6,.30)'; g.fillRect(0, 0, 512, c.height);
      parches.push(c);
    }
  }
  function nueva(seed, floors, base) { semilla = seed | 0; trozos = new Map(); obst = new Map(); hacerParches(floors, base); }

  function generar(cx, cy) {
    const r = rng(hash(cx, cy)), items = [], suelo = [];
    const x0 = cx * CH, y0 = cy * CH;
    const libre = (x, y, d) => Math.hypot(x, y) > 300 && items.every(o => Math.hypot(o.x - x, o.y - y) > d + (o.r || 20));
    const poner = (n, x, y, extra = {}) => { const s = SC[n]; if (!s) return; if (s.kind === 'suelo') { suelo.push({ n, x, y, flip: r() < 0.5 }); return; }
      if (!libre(x, y, Math.max(40, s.r))) return; items.push(Object.assign({ n, x, y, r: s.r, kind: s.kind, flip: r() < 0.5 }, extra)); };
    const pick = a => a[Math.floor(r() * a.length)];
    const arboles = POR_TIPO('arbol'), rocas = POR_TIPO('roca'), arbustos = POR_TIPO('arbusto'), troncos = POR_TIPO('tronco');
    // manchas de terreno
    for (let i = 0, n = 2 + Math.floor(r() * 3); i < n && parches.length; i++) suelo.push({ parche: Math.floor(r() * parches.length), x: x0 + r() * CH, y: y0 + r() * CH, s: 0.8 + r() * 1.4 });
    // bosquecillos
    for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) {
      const gx = x0 + r() * CH, gy = y0 + r() * CH;
      for (let j = 0, m = 2 + Math.floor(r() * 4); j < m; j++) poner(pick(arboles), gx + (r() - 0.5) * 320, gy + (r() - 0.5) * 320);
      for (let j = 0, m = Math.floor(r() * 4); j < m; j++) poner(pick(arbustos), gx + (r() - 0.5) * 420, gy + (r() - 0.5) * 420);
    }
    for (let i = 0, n = Math.floor(r() * 3); i < n; i++) poner(pick(rocas), x0 + r() * CH, y0 + r() * CH);
    for (let i = 0, n = 2 + Math.floor(r() * 5); i < n; i++) poner(pick(arbustos), x0 + r() * CH, y0 + r() * CH);
    if (r() < 0.5) poner(pick(troncos), x0 + r() * CH, y0 + r() * CH);
    for (let i = 0, n = Math.floor(r() * 3); i < n; i++) poner(pick(['huesos', 'huesos', 'vaca_muerta', 'caballo_muerto']), x0 + r() * CH, y0 + r() * CH);
    // lugares especiales
    const t = r(), lx = x0 + 200 + r() * (CH - 400), ly = y0 + 200 + r() * (CH - 400);
    if (t < 0.16) {           // cementerio
      poner('tumbas', lx, ly);
      for (let j = 0; j < 5; j++) poner(pick(['lapida_1', 'lapida_2']), lx + (r() - 0.5) * 300, ly + (r() - 0.5) * 220);
      if (r() < 0.6) poner('ataudes', lx + 160, ly - 60);
    } else if (t < 0.28) {    // ruinas
      poner('columna', lx, ly); poner('muro_piedra', lx + 220, ly + 80); if (r() < 0.6) poner('estatua', lx - 200, ly + 60);
    } else if (t < 0.40) {    // granja abandonada
      poner('pajar', lx, ly); poner('espantapajaros', lx + 180, ly + 40); poner('cerca', lx - 160, ly + 90); poner('cerca', lx - 20, ly + 150);
      if (r() < 0.5) poner('carreta_rota', lx + 60, ly - 180);
    } else if (t < 0.48) {    // pozo
      poner('pozo', lx, ly); poner(pick(arbustos), lx + 120, ly + 60);
    } else if (t < 0.55) {
      poner('carreta_rota', lx, ly); poner('caballo_muerto', lx + 120, ly + 40);
    } else if (t < 0.62) {
      poner('menhir', lx, ly); poner('menhir', lx + 150, ly + 40);
    }
    const tr = { items, suelo };
    for (const o of items) if (o.r > 0) { const k = clave(o.x, o.y); let a = obst.get(k); if (!a) obst.set(k, a = []); a.push(o); }
    return tr;
  }
  const clave = (x, y) => Math.floor(x / CELDA) * 92821 + Math.floor(y / CELDA);
  function trozo(cx, cy) { const k = cx + ',' + cy; let t = trozos.get(k); if (!t) { t = generar(cx, cy); trozos.set(k, t); } return t; }
  // trozos visibles alrededor de un punto; los lejanos se olvidan
  function alrededor(x, y, radio) {
    const out = [], c0x = Math.floor((x - radio) / CH), c1x = Math.floor((x + radio) / CH), c0y = Math.floor((y - radio) / CH), c1y = Math.floor((y + radio) / CH);
    for (let i = c0x; i <= c1x; i++) for (let j = c0y; j <= c1y; j++) out.push(trozo(i, j));
    if (trozos.size > 80) {   // limpiar
      for (const [k, t] of trozos) { const [i, j] = k.split(',').map(Number); if (Math.abs((i + 0.5) * CH - x) > radio + CH * 2 || Math.abs((j + 0.5) * CH - y) > radio + CH * 2) {
        for (const o of t.items) { const a = obst.get(clave(o.x, o.y)); if (a) { const p = a.indexOf(o); if (p >= 0) a.splice(p, 1); } } trozos.delete(k); } }
    }
    return out;
  }
  // empuja a una entidad fuera de los obstáculos; devuelve la normal del último choque (o null)
  function chocar(e, er) {
    let n = null;
    const cx = Math.floor(e.x / CELDA), cy = Math.floor(e.y / CELDA);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
      const a = obst.get(i * 92821 + j); if (!a) continue;
      for (const o of a) {
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = o.r + er;
        if (d < m && d > 0.001) { e.x = o.x + dx / d * m; e.y = o.y + dy / d * m; n = [dx / d, dy / d]; }
      }
    }
    return n;
  }
  return { iniciar, nueva, alrededor, chocar, get parches() { return parches; }, get SC() { return SC; }, CH };
})();
