'use strict';
// Opciones del jugador (localStorage 'gds-opciones'): gráficos, sonido, controles. Se carga antes que el juego.
// En la APK habla con la parte nativa (BRNative): frecuencia de pantalla, batería, vibración, orientación, actualizador.
const NATIVO = window.BRNative || null;
const OPC = (() => {
  const BASE = {
    // gráficos
    calidad: 'ultra',     // resolución del lienzo: ultra (la nativa del teléfono, hasta 3x), alta (2x), media (1.5x), baja (1x)
    efectos: 'todos',     // todos | reducidos (menos efectos y brillos a la vez)
    fps: 0,               // límite: 0 = sin límite (la frecuencia de la pantalla), 120, 90, 60, 30
    hz: 0,                // frecuencia de la pantalla en Android: 0 = la más alta
    ahorro: true,         // con batería baja (≤20 % sin cargar) limita a 30 FPS
    verFps: true,
    numeros: true,        // números de daño
    cadaveres: true,      // animación de muerte de los enemigos
    sombras: true,
    temblor: true,        // temblor de cámara
    luz: true,            // luz del héroe y viñeta
    zoom: 2,
    // sonido
    maestro: 1, musica: 0.6, ambienteVol: 0.5, efectosVol: 0.8, monstruosVol: 0.8, interfazVol: 0.7,
    fondo: false,         // seguir sonando al minimizar la app
    // controles
    vibracion: 'normal',  // apagada | suave | normal | fuerte (solo Android)
    joy: 'normal',        // tamaño del joystick: chico | normal | grande
    joyModo: 'flotante',  // flotante (aparece donde tocas) | fijo (abajo a la izquierda)
    orientacion: 'horizontal', // horizontal (predeterminada, pantalla ancha) | vertical | auto (solo Android)
    v: 4,                 // versión del formato de opciones
  };
  let o = Object.assign({}, BASE);
  try {
    Object.assign(o, JSON.parse(localStorage.getItem('gds-opciones') || '{}'));
    // 0.2.0 guardaba zoom / fps / números sueltos: se migran una vez
    const viejo = k => { const v = localStorage.getItem('gds_' + k); return v == null ? undefined : JSON.parse(v); };
    if (!localStorage.getItem('gds-opciones')) {
      if (viejo('zoom') !== undefined) o.zoom = viejo('zoom');
      if (viejo('fps') !== undefined) o.verFps = viejo('fps');
      if (viejo('nums') !== undefined) o.numeros = viejo('nums');
    }
    // 0.3: la pantalla horizontal pasa a ser la predeterminada (antes era 'auto')
    if ((o.v || 0) < 3) { if (o.orientacion === 'auto') o.orientacion = 'horizontal'; }
    // 0.4.2: resolución nativa del teléfono por defecto (antes se limitaba a 2x y se veía borroso)
    if ((o.v || 0) < 4) { if (o.calidad === 'alta') o.calidad = 'ultra'; o.v = 4; localStorage.setItem('gds-opciones', JSON.stringify(o)); }
  } catch (e) { /* sin almacenamiento: valores por defecto */ }
  const avisos = [];
  function poner(k, v) {
    o[k] = v;
    try { localStorage.setItem('gds-opciones', JSON.stringify(o)); } catch (e) { /* nada */ }
    aplicarNativo(k);
    for (const f of avisos) f(k, v);
  }
  function aplicarNativo(k) {
    if (!NATIVO) return;
    try {
      if ((k === 'hz' || k === '*') && NATIVO.setRefreshRate) NATIVO.setRefreshRate(+o.hz || 0);
      if ((k === 'orientacion' || k === '*') && NATIVO.setOrientation) NATIVO.setOrientation(o.orientacion);
    } catch (e) { /* nada */ }
  }
  // ---- vibración (solo APK) ----
  const VIB = { suave: 0.5, normal: 1, fuerte: 1.6 };
  let ultVib = 0;
  function vibrar(ms) {
    const f = VIB[o.vibracion]; if (!f || !NATIVO || !NATIVO.vibrar) return;
    const t = Date.now(); if (t - ultVib < 80) return; ultVib = t;
    try { NATIVO.vibrar(Math.round(ms * f)); } catch (e) { /* nada */ }
  }
  // ---- batería (solo APK): "nivel,cargando" ----
  let bateria = null, batT = 0;
  function leerBateria() {
    const t = Date.now(); if (t - batT < 30000) return bateria; batT = t;
    try { if (NATIVO && NATIVO.battery) { const [n, c] = NATIVO.battery().split(',').map(Number); bateria = { nivel: n, cargando: !!c }; } } catch (e) { bateria = null; }
    return bateria;
  }
  function limiteFps() {
    let l = +o.fps || 0;
    if (o.ahorro) { const b = leerBateria(); if (b && !b.cargando && b.nivel <= 20) l = l ? Math.min(l, 30) : 30; }
    return l;
  }
  function frecuencias() {
    try { if (NATIVO && NATIVO.refreshRates) return [...new Set(NATIVO.refreshRates().split(',').filter(Boolean).map(Number))].sort((a, b) => a - b); } catch (e) { /* nada */ }
    return [];
  }
  const DPR = { ultra: 3, alta: 2, media: 1.5, baja: 1 };
  aplicarNativo('*');
  return {
    get datos() { return o; }, BASE,
    poner, vibrar, limiteFps, frecuencias, leerBateria,
    alCambiar: f => avisos.push(f),
    dprMax: () => DPR[o.calidad] || 2,
    maxEfectos: () => (o.efectos === 'reducidos' ? 40 : 160),
    restaurar() { for (const k of Object.keys(BASE)) o[k] = BASE[k]; poner('zoom', BASE.zoom); aplicarNativo('*'); },
  };
})();
