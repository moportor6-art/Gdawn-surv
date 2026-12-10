'use strict';
// Audio: música y efectos originales de Grim Dawn (Sounds.arc / música del juego).
// Los archivos se listan en assets/manifest.json → "sounds" (efectos) y "music" (temas). Mientras no estén,
// el juego queda en silencio: nunca se generan sonidos por código.
const AUDIO = (() => {
  const O = OPC.datos;
  let ctx = null, master = null, buses = {}, callado = false, lista = { sounds: {}, music: {} };
  const buffers = {}, ultimo = {};
  const musica = new Audio(); musica.loop = true; let tema = null;

  function volMusica() { return O.maestro * O.musica; }
  function crear() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    for (const b of ['efectos', 'monstruos', 'interfaz']) { buses[b] = ctx.createGain(); buses[b].connect(master); }
    volumenes();
    for (const n of Object.keys(lista.sounds)) cargar(n);
  }
  function volumenes() {
    if (master) { master.gain.value = O.maestro; buses.efectos.gain.value = O.efectosVol; buses.monstruos.gain.value = O.monstruosVol; buses.interfaz.gain.value = O.interfazVol; }
    musica.volume = Math.max(0, Math.min(1, volMusica()));
  }
  function cargar(n) {
    if (!ctx || buffers[n] !== undefined) return;
    const archivos = lista.sounds[n]; if (!archivos || !archivos.length) return;
    buffers[n] = null;
    Promise.all(archivos.map(f => fetch('assets/sfx/' + f).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a))))
      .then(bs => { buffers[n] = bs; }).catch(() => { /* sin ese sonido */ });
  }
  // El navegador solo deja sonar después de tocar la pantalla
  function iniciar() {
    crear();
    if (ctx && ctx.state === 'suspended' && !callado) ctx.resume();
    if (tema && musica.paused && !callado) musica.play().catch(() => { /* espera el primer toque */ });
  }
  addEventListener('pointerdown', iniciar); addEventListener('keydown', iniciar);

  // bus: 'efectos' (habilidades), 'monstruos', 'interfaz'
  function sfx(nombre, bus = 'efectos', v = 1) {
    if (!ctx || callado || !lista.sounds[nombre]) return;
    const ahora = performance.now();
    if (ultimo[nombre] && ahora - ultimo[nombre] < 70) return;   // cientos de enemigos: no apilar el mismo sonido
    ultimo[nombre] = ahora;
    const b = buffers[nombre];
    if (b === undefined) return cargar(nombre);
    if (!b) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b[Math.floor(Math.random() * b.length)];
    s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = v; s.connect(g).connect(buses[bus] || buses.efectos); s.start();
  }
  function musicaTema(id) {
    const f = lista.music[id]; if (!f) { musica.pause(); tema = null; return; }
    if (tema === id) return;
    tema = id; musica.src = 'assets/music/' + f; volumenes();
    if (!callado) musica.play().catch(() => { /* espera el primer toque */ });
  }
  function silencio(si) {
    callado = si;
    if (si) { musica.pause(); if (ctx) ctx.suspend(); } else iniciar();
  }
  OPC.alCambiar(k => { if (/Vol$|^maestro$|^musica$/.test(k)) volumenes(); });
  return {
    usar(man) { lista = { sounds: man.sounds || {}, music: man.music || {} }; if (ctx) for (const n of Object.keys(lista.sounds)) cargar(n); },
    sfx, tema: musicaTema, silencio,
    get disponible() { return Object.keys(lista.sounds).length + Object.keys(lista.music).length > 0; },
  };
})();
