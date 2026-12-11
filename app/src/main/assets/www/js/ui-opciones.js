'use strict';
// Ventana de Opciones: Gráficos · Sonido · Controles · Actualizador. Se arma desde un esquema.
const UIOPC = (() => {
  const $ = id => document.getElementById(id);
  const sel = (k, n, ops, ayuda) => ({ k, n, t: 'sel', ops, ayuda });
  const chk = (k, n, ayuda) => ({ k, n, t: 'chk', ayuda });
  const rng = (k, n, min, max, step, fmt) => ({ k, n, t: 'rng', min, max, step, fmt });
  const pct = v => Math.round(v * 100) + ' %';
  const PAGS = {
    graficos: ['Gráficos', () => [
      ...(NATIVO ? [sel('orientacion', 'Pantalla', [['horizontal', 'Horizontal (recomendada)'], ['vertical', 'Vertical'], ['auto', 'Girar con el teléfono']])] : []),
      sel('calidad', 'Resolución', [['ultra', 'Ultra (nativa, la más nítida)'], ['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja (más FPS)']]),
      sel('efectos', 'Efectos', [['todos', 'Todos'], ['reducidos', 'Reducidos']]),
      sel('fps', 'Límite de FPS', [['0', 'Sin límite'], ['120', '120'], ['90', '90'], ['60', '60'], ['30', '30']]),
      ...(OPC.frecuencias().length > 1 ? [sel('hz', 'Frecuencia de pantalla', [['0', 'La más alta'], ...OPC.frecuencias().map(h => [String(h), h + ' Hz'])])] : []),
      ...(NATIVO ? [chk('ahorro', 'Ahorro con batería baja', 'Con 20 % o menos y sin cargar, limita a 30 FPS.')] : []),
      rng('zoom', 'Zoom de la cámara', 1, 3.5, 0.25, v => v.toFixed(2) + '×'),
      chk('verFps', 'Mostrar FPS'),
      chk('numeros', 'Números de daño'),
      chk('cadaveres', 'Animación de muerte'),
      chk('sombras', 'Sombras'),
      chk('luz', 'Luz del héroe y viñeta'),
      chk('temblor', 'Temblor de cámara'),
    ]],
    sonido: ['Sonido', () => [
      rng('maestro', 'Volumen general', 0, 1, 0.05, pct),
      rng('musica', 'Música', 0, 1, 0.05, pct),
      rng('ambienteVol', 'Ambiente', 0, 1, 0.05, pct),
      rng('efectosVol', 'Habilidades', 0, 1, 0.05, pct),
      rng('monstruosVol', 'Monstruos', 0, 1, 0.05, pct),
      rng('interfazVol', 'Interfaz', 0, 1, 0.05, pct),
      chk('fondo', 'Seguir sonando al minimizar'),
      { t: 'txt', txt: AUDIO.disponible ? 'Música, ambiente y efectos originales de Grim Dawn.' : '' },
    ]],
    controles: ['Controles', () => [
      sel('joyModo', 'Joystick', [['flotante', 'Aparece donde tocas'], ['fijo', 'Fijo abajo a la izquierda']]),
      sel('joy', 'Tamaño del joystick', [['chico', 'Chico'], ['normal', 'Normal'], ['grande', 'Grande']]),
      ...(NATIVO ? [sel('vibracion', 'Vibración', [['apagada', 'Apagada'], ['suave', 'Suave'], ['normal', 'Normal'], ['fuerte', 'Fuerte']])] : []),
      { t: 'txt', txt: 'Teclado: WASD o flechas para moverte · Esc o P pausa · 1-3 elegir mejora.' },
      { t: 'btn', txt: 'Restaurar opciones', fn: () => { OPC.restaurar(); pagina(actual); } },
    ]],
    actualizador: ['Actualizador', () => {
      let info = {}; try { info = NATIVO ? JSON.parse(NATIVO.updInfo()) : {}; } catch (e) { info = {}; }
      const filas = [{ t: 'txt', txt: NATIVO ? `${info.name || ''} · contenido build ${info.active || info.base || '?'}` : 'Versión web (la APK se actualiza sola desde GitHub).' }];
      if (NATIVO && info.enabled !== false) {
        filas.push({ t: 'btn', txt: 'Buscar actualización', fn: () => NATIVO.updCheck() });
        filas.push({ t: 'btn', txt: 'Volver al contenido de la APK', fn: () => NATIVO.updReset() });
      }
      filas.push({ t: 'txt', txt: 'Al abrir la app se busca la última versión publicada. Si solo cambió el juego se bajan únicamente los archivos nuevos; tus récords y opciones se conservan.' });
      return filas;
    }],
  };
  let actual = 'graficos', alCerrar = null;
  function abrir(cerrar) {
    alCerrar = cerrar;
    const tabs = $('opTabs'); tabs.innerHTML = '';
    for (const [id, [nombre]] of Object.entries(PAGS)) {
      const b = document.createElement('button'); b.textContent = nombre; b.dataset.p = id; b.onclick = () => pagina(id); tabs.appendChild(b);
    }
    pagina(actual);
    $('opciones').classList.remove('hide');
  }
  function pagina(id) {
    actual = id;
    for (const b of $('opTabs').children) b.classList.toggle('on', b.dataset.p === id);
    const box = $('opPag'); box.innerHTML = '';
    const O = OPC.datos;
    for (const f of PAGS[id][1]()) {
      if (f.t === 'txt') { if (!f.txt) continue; const p = document.createElement('p'); p.className = 'op-ayuda'; p.textContent = f.txt; box.appendChild(p); continue; }
      if (f.t === 'btn') { const b = document.createElement('button'); b.textContent = f.txt; b.onclick = f.fn; b.className = 'op-btn'; box.appendChild(b); continue; }
      const row = document.createElement('label'); row.className = 'op-fila';
      const nm = document.createElement('span'); nm.textContent = f.n; row.appendChild(nm);
      let inp;
      if (f.t === 'sel') { inp = document.createElement('select'); for (const [v, t] of f.ops) inp.add(new Option(t, v)); inp.value = String(O[f.k]);
        inp.onchange = () => OPC.poner(f.k, typeof OPC.BASE[f.k] === 'number' ? +inp.value : inp.value); }
      else if (f.t === 'chk') { inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!O[f.k]; inp.onchange = () => OPC.poner(f.k, inp.checked); }
      else { inp = document.createElement('input'); inp.type = 'range'; inp.min = f.min; inp.max = f.max; inp.step = f.step; inp.value = O[f.k];
        const out = document.createElement('output'); out.textContent = f.fmt(+O[f.k]);
        inp.oninput = () => { out.textContent = f.fmt(+inp.value); OPC.poner(f.k, +inp.value); }; row.appendChild(inp); row.appendChild(out); box.appendChild(row);
        if (f.ayuda) { const p = document.createElement('small'); p.textContent = f.ayuda; box.appendChild(p); } continue; }
      row.appendChild(inp); box.appendChild(row);
      if (f.ayuda) { const p = document.createElement('small'); p.className = 'op-ayuda'; p.textContent = f.ayuda; box.appendChild(p); }
    }
  }
  function cerrar() { $('opciones').classList.add('hide'); if (alCerrar) alCerrar(); }
  document.getElementById('bOpcVolver').onclick = cerrar;
  return { abrir, cerrar, get abierta() { return !$('opciones').classList.contains('hide'); } };
})();
