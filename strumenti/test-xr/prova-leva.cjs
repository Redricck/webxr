// Prova delle leve a scorrimento della lezione dell'acqua (comune/cursore.js): afferrata la presa e spostata la "mano" in un punto
// qualsiasi (anche lontano dal binario), la leva deve restare SUL binario, la temperatura deve cambiare, e al rilascio la presa torna sulla leva.
// Uso: node prova-leva.cjs   (stesso server e stesso Chromium di prova-xr.cjs, senza visore)
const fs = require('fs'), path = require('path'), http = require('http');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }
const RADICE = path.resolve(__dirname, '..', '..');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = path.join(RADICE, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!p.startsWith(RADICE) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream' }); res.end(fs.readFileSync(p));
});
let errori = 0;
const ok = (nome, cond, det = '') => { if (!cond) errori++; console.log(`${cond ? 'OK    ' : 'ERRORE'}  ${nome}${det ? '  → ' + det : ''}`); };
(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await playwright.chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const page = await browser.newPage();
  const problemi = []; page.on('pageerror', (e) => problemi.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/sviluppo.html?l=scienze/acqua-ELRU`);
  await page.waitForFunction(() => window.__acqua?.par?.cursore, null, { timeout: 60000 });
  // Simula la mano: la presa viene "staccata" (come fa il controller) e portata in punti del mondo, poi si aggiorna.
  const r = await page.evaluate(() => {
    const A = window.__acqua, P = window.__piattaforma, THREE = P.THREE, c = A.par.cursore;
    const scena = P.scena, mondo = (v) => A.radice.localToWorld(v.clone());
    const sulBinario = () => { const p = c.maniglia.position, d = c.da, a = c.a; const t = (p.x - d.x) / (a.x - d.x); return Math.abs(p.y - d.y) < 1e-6 && Math.abs(p.z - d.z) < 1e-6 && t > -1e-6 && t < 1 + 1e-6; };
    const out = { T0: A.par.T };
    A.alAfferra(c.presa); scena.attach(c.presa);
    // mano molto in alto e in avanti, a destra del binario: la leva va a fine corsa e resta sul binario
    c.presa.position.copy(mondo(c.a).add(new THREE.Vector3(0.3, 0.4, -0.3))); A.aggiorna(performance.now() / 1000);
    out.Tmax = A.par.T; out.sul1 = sulBinario();
    // mano a meta' binario ma 20 cm sopra: temperatura a meta' scala
    c.presa.position.copy(mondo(c.punto(0.5)).add(new THREE.Vector3(0, 0.2, 0))); A.aggiorna(performance.now() / 1000);
    out.Tmeta = A.par.T; out.sul2 = sulBinario();
    A.radice.attach(c.presa); A.alRilascio(c.presa);
    out.presaSuLeva = c.presa.position.distanceTo(c.maniglia.position) < 1e-6;
    // leva dei legami: portata a sinistra (NO) e lasciata a 1/3: scatta su NO e i legami si spengono
    const l = A.leva; A.alAfferra(l.presa); scena.attach(l.presa);
    l.presa.position.copy(mondo(l.punto(0.3))); A.aggiorna(performance.now() / 1000);
    A.radice.attach(l.presa); A.alRilascio(l.presa);
    out.levaValore = l.valore; out.legamiH = A.legamiH;
    return out;
  });
  ok('la leva della temperatura parte da -70 °C', r.T0 === -70, r.T0);
  ok('mano lontana oltre la fine: la leva va a fine corsa (+120 °C)', r.Tmax === 120, r.Tmax);
  ok('la leva resta sul binario anche con la mano lontana', r.sul1 && r.sul2);
  ok('mano a meta\' binario (e piu\' in alto): circa +25 °C', Math.abs(r.Tmeta - 25) <= 5, r.Tmeta);
  ok('lasciata, la presa torna sulla leva', r.presaSuLeva);
  ok('leva Legami H lasciata a 1/3: scatta su NO e spegne i legami', r.levaValore === 0 && r.legamiH === false, JSON.stringify([r.levaValore, r.legamiH]));
  ok('nessun errore in pagina', !problemi.length, problemi.join(' | '));
  await browser.close(); server.close();
  console.log(errori ? `\nErrori: ${errori}` : '\nTutto ok');
  process.exit(errori ? 1 : 0);
})();
