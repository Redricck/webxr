// Test automatico della piattaforma WebXR: apre le pagine in Chromium (senza finestra), emula un visore con IWER,
// entra in VR, preme i pulsanti 3D col controller emulato, apre ogni lezione e salva screenshot e rapporto.
// Uso:  node prova-xr.cjs [--solo <parte del nome lezione>] [--visibile]      (vedi progetto/04-test-automatici.md)
// NON prova il Pico 4: verifica codice, caricamento, errori e logica; resta da provare a mano cio' che dipende dal visore.
const fs = require('fs'), path = require('path'), http = require('http');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;

const RADICE = path.resolve(__dirname, '..', '..');           // cartella del progetto (accanto a index.html)
const OUT = path.join(__dirname, 'risultati');
const args = process.argv.slice(2);
const SOLO = args.includes('--solo') ? args[args.indexOf('--solo') + 1] : null;
const VISIBILE = args.includes('--visibile');
const IWER = fs.readFileSync(path.join(path.dirname(require.resolve('iwer/package.json')), 'build', 'iwer.min.js'), 'utf8');

// --- Piccolo server statico (localhost = contesto sicuro, WebXR funziona senza HTTPS) ---
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.md': 'text/plain', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.join(RADICE, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(RADICE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    const idx = path.join(p, 'index.html');
    if (p.startsWith(RADICE) && fs.existsSync(idx)) { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(idx)); }
    res.writeHead(404); return res.end('non trovato');
  }
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(fs.readFileSync(p));
});

const risultati = [];
let nControlli = 0;
const rapporto = (nome, ok, dettaglio = '') => { nControlli++; risultati.push({ nome, ok, dettaglio }); console.log(`${ok ? 'OK    ' : 'ERRORE'}  ${nome}${dettaglio ? '  → ' + dettaglio : ''}`); };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function nuovaPagina(browser, url, nomeFile) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
  const page = await ctx.newPage();
  const problemi = [];
  page.on('console', (m) => { if (m.type() === 'error') problemi.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problemi.push('eccezione: ' + e.message));
  page.on('requestfailed', (r) => problemi.push('richiesta fallita: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) problemi.push(`HTTP ${r.status()}: ${r.url()}`); });
  // Visore emulato: Meta Quest 3 (stessi controller a levetta/grilletto/presa del Pico 4; il Pico NON e' disponibile in IWER)
  await page.addInitScript(IWER + `
    (() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0.6); window.__xr = d; })();`);
  await page.goto(url, { waitUntil: 'load' });
  return { ctx, page, problemi };
}

// Mette il controller destro in modo che il raggio (asse -Z) punti il punto (x,y,z) del mondo e preme/rilascia il grilletto.
async function puntaEPremi(page, punto, tasto = 'trigger') {
  await page.evaluate(([x, y, z]) => {
    const d = window.__xr, c = d.controllers.right, P = window.__piattaforma.THREE;
    // L'app ricentra la vista all'ingresso in VR: il mondo della scena e' spostato rispetto allo spazio del visore.
    // Spostamento = (posizione della camera nella scena) - (posizione della testa emulata); la rotazione resta zero (si guarda a -Z).
    const cam = new P.Vector3(); window.__piattaforma.camera.getWorldPosition(cam);
    const sp = new P.Vector3(cam.x - d.position.x, cam.y - d.position.y, cam.z - d.position.z);
    const bersaglio = new P.Vector3(x, y, z).sub(sp);
    const origine = new P.Vector3(0.25, 1.3, -0.1);
    const m = new P.Matrix4().lookAt(origine, bersaglio, new P.Vector3(0, 1, 0));
    const q = new P.Quaternion().setFromRotationMatrix(m);
    c.position.set(origine.x, origine.y, origine.z); c.quaternion.set(q.x, q.y, q.z, q.w);
  }, punto);
  await pausa(250);
  await page.evaluate((t) => window.__xr.controllers.right.updateButtonValue(t, 1), tasto);
  await pausa(250);
  await page.evaluate((t) => window.__xr.controllers.right.updateButtonValue(t, 0), tasto);
  await pausa(400);
}

// Pulsanti 3D visibili (mesh con userData.azione): posizione nel mondo, ordinati dall'alto in basso.
const pulsantiVisibili = (page) => page.evaluate(() => {
  const P = window.__piattaforma, out = [], v = new P.THREE.Vector3();
  P.scena.traverse((o) => {
    if (!o.userData || typeof o.userData.azione !== 'function') return;
    let vis = true; for (let n = o; n; n = n.parent) if (!n.visible) { vis = false; break; }
    if (!vis) return;
    o.getWorldPosition(v); out.push({ x: v.x, y: v.y, z: v.z, disattivo: !!o.userData.disattivo, barra: !!o.userData.barra });
  });
  return out.sort((a, b) => b.y - a.y);
});

async function entraInVR(page) {
  const ha = await page.locator('button.pulsante-xr').count();
  if (!ha) return false;
  await page.evaluate(() => document.querySelector('button.pulsante-xr').click());
  await page.waitForFunction(() => window.__xr && window.__piattaforma && document.querySelector('button.pulsante-xr')?.textContent === 'Esci', null, { timeout: 8000 }).catch(() => {});
  await pausa(1200);
  return page.evaluate(() => document.querySelector('button.pulsante-xr')?.textContent === 'Esci');
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ headless: !VISIBILE, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });

  // Elenco lezioni dai due catalogo.json
  const lezioni = [];
  for (const area of ['lezioni', 'sviluppo']) {
    const cat = JSON.parse(fs.readFileSync(path.join(RADICE, area, 'catalogo.json'), 'utf8'));
    for (const l of cat.lezioni || []) lezioni.push({ area, percorso: l, pagina: area === 'lezioni' ? 'index.html' : 'sviluppo.html' });
  }

  // === 1. Pagine principali: nessun errore, WebXR emulato presente, menu disegnato ===
  for (const pagina of ['index.html', 'sviluppo.html']) {
    const { ctx, page, problemi } = await nuovaPagina(browser, base + pagina);
    await page.waitForFunction(() => window.__piattaforma, null, { timeout: 15000 }).catch(() => {});
    const pronta = await page.evaluate(() => !!window.__piattaforma);
    rapporto(`${pagina}: la piattaforma parte`, pronta);
    if (pronta) {
      const sup = await page.evaluate(() => navigator.xr.isSessionSupported('immersive-vr'));
      rapporto(`${pagina}: immersive-vr supportato (emulato)`, sup);
      const n = (await pulsantiVisibili(page)).length;
      rapporto(`${pagina}: pulsanti 3D del menu visibili`, n >= 3, `${n} pulsanti`);
      await pausa(500); await page.screenshot({ path: path.join(OUT, `${pagina.replace('.html', '')}-desktop.png`) });

      // === 2. In VR: menu a due livelli usato col controller emulato (solo su sviluppo.html, che ha le lezioni) ===
      if (pagina === 'sviluppo.html') {
        const dentro = await entraInVR(page);
        rapporto('sviluppo.html: la sessione VR parte (Entra in VR)', dentro);
        if (dentro) {
          const sess = await page.evaluate(() => window.__xr && [...(window.__xr.controllers ? Object.keys(window.__xr.controllers) : [])]);
          await page.screenshot({ path: path.join(OUT, 'sviluppo-vr-1-menu-materie.png') });
          const prima = await pulsantiVisibili(page);
          await puntaEPremi(page, [prima[0].x, prima[0].y, prima[0].z]);
          const dopo = await pulsantiVisibili(page);
          const cambiato = JSON.stringify(prima) !== JSON.stringify(dopo);
          rapporto('VR: grilletto sul primo pulsante (materia) cambia il menu', cambiato, `controller emulati: ${sess}`);
          await page.screenshot({ path: path.join(OUT, 'sviluppo-vr-2-menu-lezioni.png') });
          const voci = await pulsantiVisibili(page);
          await puntaEPremi(page, [voci[0].x, voci[0].y, voci[0].z]);
          const attiva = await page.evaluate(() => !!window.__piattaforma.lezioneAttiva);
          rapporto('VR: grilletto su una lezione la avvia', attiva);
          await pausa(1500);
          await page.screenshot({ path: path.join(OUT, 'sviluppo-vr-3-lezione.png') });
          // tasto A/B = ricentra: non deve dare errori
          await page.evaluate(() => window.__xr.controllers.right.updateButtonValue('a-button', 1)); await pausa(300);
          await page.evaluate(() => window.__xr.controllers.right.updateButtonValue('a-button', 0)); await pausa(300);
          await page.evaluate(() => window.__piattaforma.tornaAlMenu()); await pausa(500);
          rapporto('VR: torna al menu', await page.evaluate(() => !window.__piattaforma.lezioneAttiva));
          await page.evaluate(() => document.querySelector('button.pulsante-xr').click()); await pausa(500);
          rapporto('VR: uscita dalla sessione', await page.evaluate(() => document.querySelector('button.pulsante-xr')?.textContent !== 'Esci'));
        }
      }
    }
    rapporto(`${pagina}: nessun errore in console/rete`, problemi.length === 0, problemi.slice(0, 5).join(' | '));
    await ctx.close();
  }

  // === 3. Ogni lezione: si apre da sola (?l=), disegna per un po', anche dentro la VR, senza errori ===
  for (const l of lezioni) {
    if (SOLO && !l.percorso.includes(SOLO)) continue;
    const nome = l.percorso.replace(/\//g, '-');
    const { ctx, page, problemi } = await nuovaPagina(browser, `${base}${l.pagina}?l=${l.percorso}`);
    await page.waitForFunction(() => window.__piattaforma?.lezioneAttiva, null, { timeout: 20000 }).catch(() => {});
    const aperta = await page.evaluate(() => !!window.__piattaforma?.lezioneAttiva);
    rapporto(`lezione ${l.area}/${l.percorso}: si apre`, aperta);
    if (aperta) {
      await pausa(2000);
      await page.screenshot({ path: path.join(OUT, `lezione-${nome}-desktop.png`) });
      const dentro = await entraInVR(page);
      rapporto(`lezione ${l.percorso}: entra in VR`, dentro);
      if (dentro) {
        await pausa(1500);
        const bott = await pulsantiVisibili(page);
        // preme in sequenza fino a 3 pulsanti della lezione (non quelli della barra fissa Ricentra/Menu/rotellina: userData.barra)
        const lez = bott.filter((b) => !b.barra && !b.disattivo).slice(0, 3);   // esclude la barra fissa (Ricentra, Menu, rotellina)
        for (const b of lez) await puntaEPremi(page, [b.x, b.y, b.z]);
        // presa laterale su un punto della scena (afferra un blocco, se c'e')
        await puntaEPremi(page, [0, 1.3, -0.9], 'squeeze');
        await pausa(800);
        await page.screenshot({ path: path.join(OUT, `lezione-${nome}-vr.png`) });
        rapporto(`lezione ${l.percorso}: pulsanti 3D premuti ${lez.length} + presa laterale senza errori`, true, lez.length ? '' : 'AVVISO: nessun pulsante 3D visibile (normale se la lezione usa solo oggetti da afferrare)');
        await page.evaluate(() => document.querySelector('button.pulsante-xr').click()); await pausa(500);
      }
    }
    rapporto(`lezione ${l.percorso}: nessun errore in console/rete`, problemi.length === 0, problemi.slice(0, 5).join(' | '));
    await ctx.close();
  }

  await browser.close(); server.close();
  const ko = risultati.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, 'rapporto.json'), JSON.stringify({ data: new Date().toISOString(), controlli: nControlli, errori: ko.length, risultati }, null, 2));
  console.log(`\nControlli: ${nControlli} · errori: ${ko.length} · screenshot e rapporto in ${OUT}`);
  process.exit(ko.length ? 1 : 0);
})().catch((e) => { console.error(e); try { server.close(); } catch (_) {} process.exit(2); });
