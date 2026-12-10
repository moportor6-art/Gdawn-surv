'use strict';
// GUARDADO (localStorage 'gds-guardado'): oro, mejoras del Santuario, récords y estadísticas entre partidas.
// Las opciones van aparte (gds-opciones). Se conserva al actualizar la app; se puede exportar e importar.
const GUARDADO = (() => {
  const CLAVE = 'gds-guardado';
  const nuevo = () => ({ v: 1, oro: 0, compras: {},
    records: { tiempo: 0, nivel: 0, bajas: 0, victorias: 0 },
    total: { partidas: 0, victorias: 0, tiempo: 0, oroGanado: 0, bajas: {} } });
  let d = nuevo();
  function normalizar(x) {
    const n = nuevo();
    if (!x || typeof x !== 'object') return n;
    n.oro = Math.max(0, +x.oro || 0); if (x.maestria) n.maestria = x.maestria;
    n.compras = Object.assign({}, x.compras);
    Object.assign(n.records, x.records); Object.assign(n.total, x.total);
    n.total.bajas = Object.assign({}, x.total && x.total.bajas);
    return n;
  }
  try {
    const t = localStorage.getItem(CLAVE);
    if (t) d = normalizar(JSON.parse(t));
    else { const viejo = +JSON.parse(localStorage.getItem('gds_best') || '0'); if (viejo) d.records.tiempo = viejo; }   // 0.2: solo el mejor tiempo
  } catch (e) { /* sin almacenamiento */ }
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch (e) { /* nada */ } }

  const nivel = k => d.compras[k] || 0;
  const precio = k => { const s = GD.SHOP[k]; return Math.round(s.base * Math.pow(nivel(k) + 1, 1.55)); };
  function comprar(k) {
    const s = GD.SHOP[k]; if (!s || nivel(k) >= s.max) return false;
    const p = precio(k); if (d.oro < p) return false;
    d.oro -= p; d.compras[k] = nivel(k) + 1; guardar(); return true;
  }
  function reembolsar() {   // devuelve todo el oro gastado
    for (const k of Object.keys(d.compras)) { const s = GD.SHOP[k]; if (!s) continue; for (let i = 0; i < d.compras[k]; i++) d.oro += Math.round(s.base * Math.pow(i + 1, 1.55)); }
    d.compras = {}; guardar();
  }
  // Fin de partida: suma todo y dice qué récords se rompieron
  function finPartida(r) {
    const nuevos = [];
    d.total.partidas++; d.total.tiempo += r.tiempo; d.total.oroGanado += r.oro; d.oro += r.oro;
    if (r.victoria) { d.total.victorias++; }
    for (const [t, n] of Object.entries(r.bajasPorTipo || {})) d.total.bajas[t] = (d.total.bajas[t] || 0) + n;
    if (r.tiempo > d.records.tiempo) { d.records.tiempo = r.tiempo; nuevos.push('tiempo'); }
    if (r.nivel > d.records.nivel) { d.records.nivel = r.nivel; nuevos.push('nivel'); }
    if (r.bajas > d.records.bajas) { d.records.bajas = r.bajas; nuevos.push('bajas'); }
    guardar();
    return nuevos;
  }
  // ---- respaldo ----
  function texto() { return JSON.stringify({ juego: 'Grim Dawn Survivor', guardado: d, opciones: OPC.datos }, null, 1); }
  function importar(t) {
    const x = JSON.parse(t);
    if (!x || x.juego !== 'Grim Dawn Survivor' || !x.guardado) throw new Error('El archivo no es un respaldo de Grim Dawn Survivor.');
    try { localStorage.setItem(CLAVE + '-respaldo', JSON.stringify(d)); } catch (e) { /* nada */ }
    d = normalizar(x.guardado); guardar();
    if (x.opciones) for (const [k, v] of Object.entries(x.opciones)) if (k in OPC.BASE) OPC.poner(k, v);
  }
  return {
    get datos() { return d; }, guardar, nivel, precio, comprar, reembolsar, finPartida, texto, importar,
    // valores de las mejoras para el juego
    meta() { return { vida: 0.10 * nivel('vida'), dmg: 0.06 * nivel('fuerza'), armor: 0.04 * nivel('piel'), spd: 0.05 * nivel('paso'),
      pickup: 0.20 * nivel('iman'), xp: 0.08 * nivel('saber'), oro: 0.15 * nivel('fortuna'), regen: 0.3 * nivel('sangre'), revivir: nivel('revivir') > 0 }; },
  };
})();
