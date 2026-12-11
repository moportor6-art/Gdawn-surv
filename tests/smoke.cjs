// Prueba automática del juego sin internet: menú, opciones, partida, subir de nivel, pausa, jefe y fin.
// Uso: node tests/smoke.cjs <carpeta www> <carpeta capturas>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const WWW = path.resolve(process.argv[2] || 'app/src/main/assets/www'), OUT = process.argv[3] || 'capturas';
const HOST = 'https://grimdawn.offline/';
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', webp: 'image/webp' };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  const page = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, hasTouch: true });
  page.setDefaultTimeout(90000);
  const errores = [];
  page.on('pageerror', e => errores.push('error: ' + (e.stack || e.message).slice(0, 600)));
  page.on('console', m => { if (m.type() === 'error') errores.push('consola: ' + m.text()); });
  // Igual que la APK: el juego se sirve desde la carpeta y nada sale a internet
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.origin + '/' !== HOST) { errores.push('intentó salir a internet: ' + u.href); return r.abort(); }
    const f = path.join(WWW, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(WWW) || !fs.existsSync(f)) { errores.push('falta archivo: ' + u.pathname); return r.fulfill({ status: 404, body: '' }); }
    r.fulfill({ status: 200, contentType: MIME[path.extname(f).slice(1)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const paso = async (nombre, fn) => { try { await fn(); } catch (e) { console.log(`::error::${nombre}: ${String(e.message).split('\n')[0]}`); try { console.log('::error::estado ' + await page.evaluate(() => JSON.stringify({ t: GDdbg.G.t, boss: GDdbg.G.boss && { type: GDdbg.G.boss.type, hp: GDdbg.G.boss.hp, inm: GDdbg.G.boss.inmune, dead: GDdbg.G.boss.dead }, mid: GDdbg.G.midSpawned, bs: GDdbg.G.bossSpawned, pantallas: [...document.querySelectorAll('.screen:not(.hide)')].map(e => e.id), listos: GDdbg.listos && [...GDdbg.listos] }))); } catch (_) {} throw e; } console.log('ok ·', nombre); };
  const visible = s => page.waitForSelector(s, { state: 'visible', timeout: 60000 });
  // espera una ventana eligiendo las mejoras que vayan saliendo
  // pausa aunque justo salga una ventana de subir de nivel
  const pausar = async () => { for (let i = 0; i < 40; i++) { if (await page.isVisible('#pause')) return; if (await page.isVisible('#levelup')) await page.click('.choice >> nth=0'); else await page.keyboard.press('Escape'); await page.waitForTimeout(150); } throw new Error('no se pudo pausar'); };
  const esperar = async s => { for (let i = 0; i < 200; i++) { if (await page.isVisible(s)) return; if (await page.isVisible('#levelup')) await page.click('.choice >> nth=0'); await page.waitForTimeout(150); } throw new Error('no apareció ' + s); };

  await page.goto(HOST + '#debug');
  await paso('menú', async () => { await visible('#bStart'); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/1-menu.png` }); });
  await paso('opciones', async () => {
    await page.click('#bMenuOpc'); await visible('#opPag');
    for (let i = 0; i < 4; i++) { await page.click(`#opTabs button >> nth=${i}`); await page.screenshot({ path: `${OUT}/2-opciones-${i}.png` }); }
    await page.click('#opTabs button >> nth=0');
    await page.selectOption('#opPag select >> nth=2', '60');
    if ((await page.evaluate(() => OPC.datos.fps)) !== 60) throw new Error('la opción de FPS no se guardó');
    await page.selectOption('#opPag select >> nth=2', '0');
    await page.click('#bOpcVolver');
  });
  await paso('santuario y registro', async () => {
    await page.evaluate(() => { GUARDADO.datos.oro = 500; GUARDADO.guardar(); });
    await page.click('#bSant'); await visible('#santLista'); await page.screenshot({ path: `${OUT}/2b-santuario.png` });
    await page.click('#santLista button[data-k="fuerza"]');
    if ((await page.evaluate(() => GUARDADO.nivel('fuerza'))) !== 1) throw new Error('no se compró la mejora');
    await page.click('#bSantReset'); if ((await page.evaluate(() => GUARDADO.datos.oro)) !== 500) throw new Error('no se devolvió el oro');
    await page.click('#bSantVolver');
    await page.click('#bReg'); await visible('#regDatos'); await page.screenshot({ path: `${OUT}/2c-registro.png` }); await page.click('#bRegVolver');
  });
  await paso('partida', async () => {
    await page.click('#bStart');
    await page.waitForFunction(() => window.GDdbg && GDdbg.G && GDdbg.G.t > 0.3);
    const x0 = await page.evaluate(() => GDdbg.G.P.x);
    await page.keyboard.down('KeyD'); await page.waitForTimeout(1200); await page.keyboard.up('KeyD');
    if (!(await page.evaluate(x0 => GDdbg.G.P.x > x0 + 40, x0))) throw new Error('el héroe no se movió');
    const esc = await page.evaluate(() => ESCENARIO.alrededor(GDdbg.G.P.x, GDdbg.G.P.y, 1500).reduce((n, t) => n + t.items.length, 0));
    if (esc < 5) throw new Error('casi no hay escenario: ' + esc);
    await page.screenshot({ path: `${OUT}/3-partida.png` });
  });
  await paso('habilidades y subir de nivel', async () => {
    await page.evaluate(() => { for (const k of GD.MAESTRIAS[GDdbg.G.maestria].skills) GDdbg.lv(k); GDdbg.G.P.hp = 1e9; GDdbg.G.P.maxhp = 1e9; });
    await page.evaluate(() => { const G = GDdbg.G; G.xp = G.xpNext - 0.5; });
    await page.waitForTimeout(3000);
    await page.evaluate(() => { const G = GDdbg.G; const f = G.foes.find(f => !f.dead); if (f) { G.orbs.push({ x: G.P.x, y: G.P.y, v: 50, kind: 'xp' }); } });
    await visible('#levelup');
    await page.screenshot({ path: `${OUT}/4-nivel.png` });
    while (await page.isVisible('#levelup')) { await page.click('.choice >> nth=0'); await page.waitForTimeout(150); }
  });
  await paso('pausa', async () => {
    await page.keyboard.press('Escape'); await visible('#pause');
    await page.click('#bPauseOpc'); await visible('#opPag'); await page.click('#bOpcVolver'); await visible('#pause');
    await page.click('#bResume');
  });
  await paso('bestiario del Acto 1 y héroes con nombre', async () => {
    const tipos = ['weavil', 'garrarroca', 'sabueso_cont', 'brujo_esq', 'colmillo', 'reanimador', 'ghul', 'caballero_esq', 'carnicero', 'espantapajaros', 'corpulento'];
    await page.evaluate(t => { GDdbg.G.P.hp = GDdbg.G.P.maxhp = 1e9; for (const k of t) GDdbg.spawn(k, 2, 300); GDdbg.spawn('ghul', 1, 220, { heroe: true }); }, tipos);
    await page.waitForFunction(t => t.every(k => GDdbg.listos.has(k)), tipos, { timeout: 120000 });
    for (let i = 0; i < 20; i++) { if (await page.isVisible('#levelup')) await page.click('.choice >> nth=0'); await page.waitForTimeout(250); }
    await page.screenshot({ path: `${OUT}/5-bestiario.png` });
    const n = await page.evaluate(() => GDdbg.G.foes.filter(f => f.heroe).length + GDdbg.G.orbs.filter(o => o.kind === 'cofre').length);
    if (n < 1) throw new Error('no apareció el héroe con nombre');
  });
  await paso('jefes: Kalis Ka y Alcaide Krieg', async () => {
    await page.evaluate(() => { window._auto = setInterval(() => { const c = document.querySelector('#levelup:not(.hide) .choice'); if (c) c.click(); const P = GDdbg.G.P; P.inv = 1e9; }, 300); GDdbg.G.foes = []; GDdbg.warp(GD.MID_AT - 1); });
    await page.waitForFunction(() => GDdbg.G.boss, null, { timeout: 60000 });
    await page.evaluate(() => { const G = GDdbg.G; G.boss.hp = 1; });
    await page.waitForFunction(() => !GDdbg.G.boss || GDdbg.G.boss.dead, null, { timeout: 60000 });
    if (await page.evaluate(() => GDdbg.G.bossDead)) throw new Error('el jefe intermedio no debe ganar la partida');
    await page.evaluate(() => GDdbg.warp(GD.BOSS_AT - 1));
    await page.waitForFunction(() => GDdbg.G.boss && GDdbg.G.boss.final, null, { timeout: 60000 });
    await page.evaluate(() => { const G = GDdbg.G; G.boss.x = G.P.x + 180; G.boss.y = G.P.y; });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/5-jefe.png` });
    // a la mitad de la vida muta (fase 2, invulnerable mientras se transforma) y luego cae
    await page.waitForFunction(() => { const b = GDdbg.G.boss, P = GDdbg.G.P; P.inv = 1e9; if (!b.inmune && !b.dead) b.hp = 1; if (document.querySelector('#levelup:not(.hide)')) document.querySelector('.choice').click(); return GDdbg.G.bossDead; }, null, { timeout: 120000, polling: 300 });
    await esperar('#over'); await page.evaluate(() => { clearInterval(window._auto); GDdbg.G.P.inv = 0; });
    await page.screenshot({ path: `${OUT}/6-victoria.png` });
    const g = await page.evaluate(() => GUARDADO.datos);
    if (g.total.partidas < 1 || g.total.victorias < 1 || g.oro < 1) throw new Error('la partida no se guardó: ' + JSON.stringify(g.total));
  });
  await paso('derrota', async () => {
    await page.click('#bRetry'); await page.waitForFunction(() => GDdbg.G.t > 0.2);
    await page.evaluate(() => { const G = GDdbg.G; G.P.hp = 1; G.st.armor = 0; G.st.regen = 0; GDdbg.spawn('zombie', 30, 30); });
    await esperar('#over'); await page.screenshot({ path: `${OUT}/7-derrota.png` });
  });
  await paso('6 maestrías y cámara', async () => {
    await page.click('#bMenu'); await visible('#bStart');
    for (const m of ['soldado', 'demoledor', 'ocultista', 'nocturna', 'arcanista', 'chaman']) {
      await page.evaluate(m => { GUARDADO.datos.maestria = m; }, m);
      await page.click('#mNext'); await page.click('#mPrev');
      await page.evaluate(() => { GDdbg.G && (GDdbg.G.viejo = true); });
      await page.click('#bStart'); await page.waitForFunction(() => GDdbg.G && !GDdbg.G.viejo && GDdbg.G.t > 0.2);
      await page.evaluate(m => { const G = GDdbg.G, M = GD.MAESTRIAS[m]; for (const k of [M.base, ...M.skills]) G.sk[k] = 6; G.P.hp = G.P.maxhp = 1e9; GDdbg.spawn('zombie', 40, 220); GDdbg.spawn('skeleton', 20, 260); }, m);
      for (let i = 0; i < 16; i++) { await page.waitForTimeout(200); if (await page.isVisible('#levelup')) await page.click('.choice >> nth=0'); }
      const usadas = await page.evaluate(() => Object.keys(GDdbg.G.dmgBy).length);
      await page.screenshot({ path: `${OUT}/8b-${m}.png` });
      if (usadas < 3) throw new Error(m + ': solo hicieron daño ' + usadas + ' habilidades');
      await pausar(); await page.click('#bQuit'); await visible('#over'); await page.click('#bMenu'); await visible('#bStart');
    }
    await page.evaluate(() => { GDdbg.G.viejo = true; }); await page.click('#bStart'); await page.waitForFunction(() => !GDdbg.G.viejo && GDdbg.G.t > 0.2);
    const z0 = await page.evaluate(() => OPC.datos.zoom); await page.click('#bCam');
    if ((await page.evaluate(() => OPC.datos.zoom)) === z0) throw new Error('el botón de cámara no cambió la distancia');
    await pausar(); await page.click('#bQuit'); await visible('#over');
  });
  await paso('sonido cargado', async () => {
    const man = await page.evaluate(() => fetch('assets/manifest.json').then(r => r.json()));
    if (!man.sounds || Object.keys(man.sounds).length < 20 || !man.music || !man.music.combate) throw new Error('faltan sonidos o música en el manifiesto');
    for (const [k, fs] of Object.entries(man.sounds)) for (const f of fs) if (!fs.length || !require('fs').existsSync(path.join(WWW, 'assets/sfx', f))) throw new Error('falta sonido ' + f);
    for (const f of Object.values(man.music)) if (!require('fs').existsSync(path.join(WWW, 'assets/music', f))) throw new Error('falta música ' + f);
  });
  await paso('pantalla vertical', async () => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.click('#bMenu'); await visible('#bStart'); await page.screenshot({ path: `${OUT}/9-vertical-menu.png` });
    await page.evaluate(() => { GDdbg.G.viejo = true; });   // para esperar la partida nueva, no la anterior
    await page.click('#bStart');
    await page.waitForFunction(() => GDdbg.G && !GDdbg.G.viejo && GDdbg.G.t > 0.3);
    await page.evaluate(() => { const G = GDdbg.G; G.P.hp = G.P.maxhp = 1e9; G.orbs.push({ x: G.P.x, y: G.P.y, v: 30, kind: 'xp' }); });
    await esperar('#levelup'); await page.screenshot({ path: `${OUT}/9-vertical-nivel.png` });
    while (await page.isVisible('#levelup')) { await page.click('.choice >> nth=0'); await page.waitForTimeout(150); }
    await page.setViewportSize({ width: 915, height: 412 });
  });
  await paso('visor de sprites', async () => {
    await page.goto(HOST + 'viewer.html'); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/8-visor.png` });
  });
  await browser.close();
  if (errores.length) { console.error('FALLÓ:\n' + [...new Set(errores)].join('\n')); for (const e of [...new Set(errores)].slice(0, 8)) console.log('::error::' + e.split('\n')[0].slice(0, 300)); process.exit(1); }
  console.log('Todo bien');
})().catch(e => { console.error('FALLÓ:', e.message); process.exit(1); });
