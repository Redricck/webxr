// Test delle mani nude (hand tracking) con l'emulatore IWER: tocco dei pulsanti, pizzico per afferrare, menu del polso,
// passaggio controller <-> mani. Uso: node prova-mani.cjs     NON prova il Pico 4 (il suo browser puo' non passare le mani alla pagina).
const fs = require('fs'), path = require('path'), http = require('http');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;
const RADICE = path.resolve(__dirname, '..', '..'), OUT = path.join(__dirname, 'risultati');
const IWER = fs.readFileSync(path.join(path.dirname(require.resolve('iwer/package.json')), 'build', 'iwer.min.js'), 'utf8');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = path.join(RADICE, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(RADICE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(fs.readFileSync(p));
});
let errori = 0;
const ok = (nome, v, det = '') => { if (!v) errori++; console.log(`${v ? 'OK    ' : 'ERRORE'}  ${nome}${det ? '  → ' + det : ''}`); };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  const problemi = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) problemi.push(m.text()); });
  page.on('pageerror', (e) => problemi.push('eccezione: ' + e.message));
  await page.addInitScript(IWER + `(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0.6); window.__xr = d; })();`);
  await page.goto(base + 'sviluppo.html?l=scienze/molecole-RICA', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__piattaforma, null, { timeout: 15000 });
  await page.evaluate(() => { window.__xr.primaryInputMode = 'hand'; });
  await page.evaluate(() => document.querySelector('button.pulsante-xr').click());
  await page.waitForFunction(() => document.querySelector('button.pulsante-xr')?.textContent === 'Esci', null, { timeout: 8000 });
  await pausa(2500);
  const n = await page.evaluate(() => window.__piattaforma.controller.maniAttive);
  ok('le mani emulate arrivano alla piattaforma', n >= 1, `${n} mani`);

  // Sposta la punta dell'indice (anchor) in un punto della scena (coordinate della scena, non del visore)
  const punta = (mano, x, y, z) => page.evaluate(([mano, x, y, z]) => {
    const d = window.__xr, P = window.__piattaforma, cam = new P.THREE.Vector3(); P.camera.getWorldPosition(cam);
    const sp = [cam.x - d.position.x, cam.y - d.position.y, cam.z - d.position.z];
    d.hands[mano].setPin({ anchor: 'index-tip', target: [x - sp[0], y - sp[1], z - sp[2]] });
  }, [mano, x, y, z]);
  const pulsanti = () => page.evaluate(() => {
    const P = window.__piattaforma, out = [], v = new P.THREE.Vector3();
    P.scena.traverse((o) => { if (typeof o.userData?.azione !== 'function') return; for (let n = o; n; n = n.parent) if (!n.visible) return;
      o.getWorldPosition(v); const f = new P.THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld); out.push({ x: v.x, y: v.y, z: v.z, fz: f.z, dis: !!o.userData.disattivo, id: o.uuid }); });
    return out.sort((a, b) => b.y - a.y);
  });
  await page.screenshot({ path: path.join(OUT, 'mani-1-lezione.png') });

  // --- Tocco: si cerca un pulsante attivo (barra Ricentra/Menu) e lo si tocca con l'indice ---
  const ps = (await pulsanti()).filter((p) => !p.dis);
  ok('ci sono pulsanti da toccare', ps.length > 0, `${ps.length}`);
  // Si tocca un pulsante della barra (Ricentra) e si conta quante volte parte onPremi (non cambia la scena)
  const bar = await page.evaluate(() => { const P = window.__piattaforma, v = new P.THREE.Vector3(); let r = null;
    // (dalla v2.21 i pulsanti della barra sono girati verso gli occhi: ci si avvicina lungo la loro normale)
    P.scena.traverse((o) => { if (o.userData?.barra && typeof o.userData.azione === 'function' && !r) { o.getWorldPosition(v); const n = new P.THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld); r = { x: v.x, y: v.y, z: v.z, nx: n.x, ny: n.y, nz: n.z }; } });
    window.__prese = 0; const c = P.controller, orig = c.onPremi; c.onPremi = (m) => { window.__prese++; orig(m); }; return r; });
  const menu = bar || ps[ps.length - 1];
  const nb = menu.nx !== undefined ? menu : { nx: 0, ny: 0, nz: 1 };
  await punta('right', menu.x + nb.nx * 0.06, menu.y + nb.ny * 0.06, menu.z + nb.nz * 0.06); await pausa(500);
  await punta('right', menu.x, menu.y, menu.z + 0.0); await pausa(600);
  const prese = await page.evaluate(() => window.__prese);
  ok('toccare un pulsante con l\'indice lo preme una volta sola', prese === 1, `${prese} pressioni`);
  await page.screenshot({ path: path.join(OUT, 'mani-2-tocco-menu.png') });
  await punta('right', 0.3, 1.0, 0.0); await pausa(300);

  // --- Pizzico: si riapre la lezione molecole e si afferra un atomo ---
  await page.evaluate(() => { const P = window.__piattaforma; P.avviaLezione(P.lezioni.find((l) => /molecole/.test(l.percorso))); });
  await pausa(2500);
  const atomo = await page.evaluate(() => { const P = window.__piattaforma, a = P.controller.afferrabili()[0], v = new P.THREE.Vector3(); a.getWorldPosition(v); return { x: v.x, y: v.y, z: v.z }; });
  await punta('right', atomo.x, atomo.y, atomo.z); await pausa(500);
  await page.evaluate(() => window.__xr.hands.right.updatePinchValue(1)); await pausa(700);
  const tenuto = await page.evaluate(() => !!window.__piattaforma.controller.controller.find((c) => c.userData.tenuto));
  ok('il pizzico afferra l\'atomo vicino', tenuto);
  await punta('right', atomo.x + 0.15, atomo.y + 0.1, atomo.z + 0.1); await pausa(700);
  const sposto = await page.evaluate(([x]) => { const P = window.__piattaforma, c = P.controller.controller.find((c) => c.userData.tenuto); if (!c) return -1; const v = new P.THREE.Vector3(); c.userData.tenuto.getWorldPosition(v); return v.x - x; }, [atomo.x]);
  ok('l\'atomo segue la mano', sposto > 0.08, `spostato di ${sposto.toFixed(2)} m`);
  await page.screenshot({ path: path.join(OUT, 'mani-3-pizzico.png') });
  await page.evaluate(() => window.__xr.hands.right.updatePinchValue(0)); await pausa(600);
  ok('rilasciando il pizzico l\'atomo si lascia', await page.evaluate(() => !window.__piattaforma.controller.controller.find((c) => c.userData.tenuto)));

  // --- Menu del polso: palmo verso la testa ---
  const m0 = await page.evaluate(() => window.__piattaforma.menuPolso.visible);
  await page.evaluate(() => {
    const d = window.__xr, h = d.hands.left;
    // polso davanti al petto, dita in avanti-alto, palmo verso il viso (il polso emulato ha -Z lungo le dita, +Y sul dorso)
    h.setPin({ anchor: 'wrist', target: [-0.15, 1.25, 0.2], wristRotation: [-0.707, 0, 0, 0.707] });
  });
  await pausa(900);
  const info = await page.evaluate(() => { const c = window.__piattaforma.controller.controller.map((c) => c.userData.mano && { sx: c.userData.mano.sinistra, v: +c.userData.mano.versoTesta.toFixed(2) }); return { c, vis: window.__piattaforma.menuPolso.visible }; });
  console.log('  palmo:', JSON.stringify(info));
  ok('menu del polso nascosto all\'inizio', !m0);
  ok('palmo verso il viso: compare il menu del polso', info.vis);
  // l'altra mano tocca "Menu" del polso
  const mp = await page.evaluate(() => { const P = window.__piattaforma, b = P.menuPolso.children[0], v = new P.THREE.Vector3(); b.getWorldPosition(v); const f = new P.THREE.Vector3(0, 0, 1).transformDirection(b.matrixWorld); return { x: v.x, y: v.y, z: v.z, f: f.toArray() }; });
  await page.evaluate(() => window.__piattaforma.avviaLezione(window.__piattaforma.lezioni[0]));
  await pausa(1500);
  await punta('right', mp.x + mp.f[0] * 0.06, mp.y + mp.f[1] * 0.06, mp.z + mp.f[2] * 0.06); await pausa(500);
  await punta('right', mp.x, mp.y, mp.z); await pausa(700);
  ok('toccare "Menu" del polso riporta al menu', await page.evaluate(() => !window.__piattaforma.lezioneAttiva));
  await page.screenshot({ path: path.join(OUT, 'mani-4-polso.png') });
  // --- Orchestra: la mano fa da bacchetta (solo fumo: nessun errore e bacchetta visibile) ---
  await page.evaluate(() => { const P = window.__piattaforma; P.avviaLezione(P.lezioni.find((l) => /musica/.test(l.percorso))); });
  await pausa(2500);
  await page.evaluate(() => window.__xr.hands.left.setPin(null));
  for (let k = 0; k < 12; k++) { await punta('right', 0.2, k % 2 ? 1.0 : 1.35, -0.4); await pausa(180); }
  const bac = await page.evaluate(() => { let n = 0; window.__piattaforma.lezioneAttiva && window.__piattaforma.scena.traverse((o) => { if (o.geometry?.type === 'CylinderGeometry' && o.geometry.parameters.height === 0.32 && o.visible) { let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; if (v) n++; } }); return n; });
  ok('orchestra: la bacchetta-mano e\' visibile e senza errori', bac >= 1, `${bac} bacchette visibili`);
  await page.screenshot({ path: path.join(OUT, 'mani-5-orchestra.png') });
  // --- Passaggio mani -> controller: i controller tornano a funzionare ---
  await page.evaluate(() => window.__piattaforma.tornaAlMenu());
  await page.evaluate(() => { window.__xr.hands.right.setPin(null); window.__xr.primaryInputMode = 'controller'; });
  await pausa(1200);
  const sw = await page.evaluate(() => { const c = window.__piattaforma.controller; return { mani: c.maniAttive, ctrl: c.controller.filter((x) => x.userData.sorgente && !x.userData.sorgente.hand).length }; });
  ok('passando ai controller le mani spariscono e i controller tornano', sw.mani === 0 && sw.ctrl >= 1, JSON.stringify(sw));
  await page.evaluate(() => window.__xr.primaryInputMode = 'hand'); await pausa(1200);
  ok('e di nuovo alle mani', (await page.evaluate(() => window.__piattaforma.controller.maniAttive)) >= 1);
  ok('problemi in console', problemi.length === 0, problemi.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(errori ? `\n${errori} controlli falliti` : '\nTutto ok'); process.exit(errori ? 1 : 0);
})();
