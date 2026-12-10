'use strict';
// Audio: música, ambiente y efectos originales de Grim Dawn (Sound.arc, convertidos con tools/bake_sounds.py).
// Los archivos se listan en assets/manifest.json → "sounds" (efectos) y "music" (temas, ambiente y remates).
// Nunca se generan sonidos por código: si un archivo falta, ese sonido simplemente no suena.
const AUDIO = (() => {
  const O = OPC.datos;
  let ctx = null, master = null, buses = {}, callado = false, lista = { sounds: {}, music: {} };
  const buffers = {}, ultimo = {}, sonando = {};
  const musica = new Audio(), amb = new Audio(); amb.loop = true;
  let tema = null, cola = [], ambId = null;
  const LISTAS = { combate: ['combate', 'combate2'] };   // temas que se alternan

  const volM = () => Math.max(0, Math.min(1, O.maestro * O.musica));
  const volA = () => Math.max(0, Math.min(1, O.maestro * (O.ambienteVol ?? 0.5)));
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
    musica.volume = volM(); amb.volume = volA();
  }
  function cargar(n) {
    if (!ctx || buffers[n] !== undefined) return;
    const archivos = lista.sounds[n]; if (!archivos || !archivos.length) return;
    buffers[n] = null;
    Promise.all(archivos.map(f => fetch('assets/sfx/' + f).then(r => r.arrayBuffer()).then(a => new Promise((ok, mal) => ctx.decodeAudioData(a, ok, mal)))))
      .then(bs => { buffers[n] = bs; }).catch(() => { /* sin ese sonido */ });
  }
  // El navegador solo deja sonar después de tocar la pantalla
  function iniciar() {
    crear();
    if (ctx && ctx.state === 'suspended' && !callado) ctx.resume();
    if (callado) return;
    if (tema && musica.paused) musica.play().catch(() => { /* espera el primer toque */ });
    if (ambId && amb.paused) amb.play().catch(() => { /* nada */ });
  }
  addEventListener('pointerdown', iniciar); addEventListener('keydown', iniciar);

  // bus: 'efectos' (habilidades), 'monstruos', 'interfaz'. Máximo 4 copias del mismo sonido a la vez.
  function sfx(nombre, bus = 'efectos', v = 1, espacio = 70) {
    if (!ctx || callado || !lista.sounds[nombre]) return;
    const ahora = performance.now();
    if (ultimo[nombre] && ahora - ultimo[nombre] < espacio) return;
    if ((sonando[nombre] || 0) >= 4) return;
    ultimo[nombre] = ahora;
    const b = buffers[nombre];
    if (b === undefined) return cargar(nombre);
    if (!b) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b[Math.floor(Math.random() * b.length)];
    s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = v; s.connect(g).connect(buses[bus] || buses.efectos);
    sonando[nombre] = (sonando[nombre] || 0) + 1; s.onended = () => { sonando[nombre]--; };
    s.start();
  }
  function poner(id) {
    const f = lista.music[id]; if (!f) return false;
    musica.src = 'assets/music/' + f; musica.volume = volM();
    if (!callado) musica.play().catch(() => { /* espera el primer toque */ });
    return true;
  }
  musica.addEventListener('ended', () => {
    if (!tema) return;
    if (cola.length) { cola.push(cola.shift()); poner(cola[0]); } else musica.play().catch(() => {});
  });
  function musicaTema(id) {
    if (tema === id) return;
    tema = id;
    if (!id) { musica.pause(); return; }
    cola = (LISTAS[id] || [id]).filter(t => lista.music[t]);
    if (!cola.length) { musica.pause(); tema = null; return; }
    cola.sort(() => Math.random() - 0.5);
    musica.loop = cola.length === 1;
    poner(cola[0]);
  }
  // remate corto (victoria, derrota): corta la música y suena una vez
  function remate(id) { tema = null; cola = []; musica.loop = false; poner(id); }
  function ambiente(id) {
    if (ambId === id) return;
    ambId = id && lista.music[id] ? id : null;
    if (!ambId) { amb.pause(); return; }
    amb.src = 'assets/music/' + lista.music[ambId]; amb.volume = volA();
    if (!callado) amb.play().catch(() => { /* espera el primer toque */ });
  }
  function silencio(si) {
    callado = si;
    if (si) { musica.pause(); amb.pause(); if (ctx) ctx.suspend(); } else iniciar();
  }
  OPC.alCambiar(k => { if (/Vol$|^maestro$|^musica$/.test(k)) volumenes(); });
  return {
    usar(man) { lista = { sounds: man.sounds || {}, music: man.music || {} }; if (ctx) for (const n of Object.keys(lista.sounds)) cargar(n); },
    sfx, tema: musicaTema, remate, ambiente, silencio,
    get disponible() { return Object.keys(lista.sounds).length + Object.keys(lista.music).length > 0; },
  };
})();
