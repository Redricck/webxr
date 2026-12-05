// Misura del peso di ogni scena (senza visore): disegni per fotogramma, triangoli, luci, materiali trasparenti,
// texture in memoria, programmi shader e tempo della logica JS. Serve a confrontare "prima" e "dopo" un'ottimizzazione.
// Uso:  node prova-prestazioni.cjs [--solo <parte del nome scena>] [--json uscita.json]
// I numeri vengono da Chromium con rendering software (SwiftShader) ed emulatore IWER (Quest 3): disegni, triangoli,
// texture e shader sono gli stessi che vedra' il Pico 4; i millisecondi NO (il Pico ha CPU e GPU diverse): valgono
// solo come confronto tra due versioni misurate sullo stesso computer.
// In VR il visore disegna due occhi: "disegni" e "triangoli" sono la somma dei due occhi (come li paga il Pico).
const fs = require('fs'), path = require('path'), http = require('http');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;

const RADICE = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
const SOLO = args.includes('--solo') ? args[args.indexOf('--solo') + 1] : null;
const USCITA = args.includes('--json') ? args[args.indexOf('--json') + 1] : path.join(__dirname, 'risultati', 'prestazioni.json');
const IWER = fs.readFileSync(path.join(path.dirname(require.resolve('iwer/package.json')), 'build', 'iwer.min.js'), 'utf8');

const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.webm': 'audio/webm', '.opus': 'audio/ogg' };
const byteServiti = { n: 0 };
const server = http.createServer((req, res) => {
  const p = path.join(RADICE, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(RADICE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const dati = fs.readFileSync(p); byteServiti.n += dati.length;
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(dati);
});
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// Raccoglie le statistiche della scena attuale (eseguita nella pagina).
function statistiche() {
  const P = window.__piattaforma, r = P.renderer, info = r.info;
  let luci = 0, ombre = 0, mesh = 0, trasparenti = 0, istanze = 0, sprite = 0, materiali = new Set(), trianVis = 0;
  const visibile = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
  P.scena.traverse((o) => {
    if (o.isLight && visibile(o)) { luci++; if (o.castShadow) ombre++; }
    if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && visibile(o)) {
      mesh++; if (o.isSprite) sprite++;
      if (o.isInstancedMesh) istanze += o.count;
      const mm = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mm) { if (!m) continue; materiali.add(m.uuid); if (m.transparent) { trasparenti++; break; } }
    }
  });
  // Memoria texture stimata (RGBA 8 bit + mipmap = x1,33)
  let byteTex = 0; const viste = new Set();
  P.scena.traverse((o) => {
    const mm = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mm) for (const k of ['map', 'alphaMap', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
      const t = m[k]; if (!t || viste.has(t.source.uuid)) continue; viste.add(t.source.uuid);   // stessa immagine = una sola copia in memoria
      const im = t.image; if (im && im.width) byteTex += im.width * im.height * 4 * (t.generateMipmaps !== false ? 1.33 : 1);
    }
  });
  return {
    disegni: info.render.calls, triangoli: info.render.triangles, luci, ombre: r.shadowMap.enabled ? ombre : 0,
    oggettiVisibili: mesh, trasparenti, sprite, istanze, materiali: materiali.size, programmi: info.programs ? info.programs.length : 0,
    geometrie: info.memory.geometries, texture: info.memory.textures, mbTexture: +(byteTex / 1048576).toFixed(1),
    msLogica: +P.tempi.logica.toFixed(2), msRender: +P.tempi.render.toFixed(2),
    mbHeapJS: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(0) : null,
  };
}

// Pulsante 3D visibile con una certa scritta: ne chiama l'azione (come una pressione col grilletto).
async function premi(page, testo) {
  return page.evaluate((t) => {
    let fatto = false;
    window.__piattaforma.scena.traverse((o) => {
      if (fatto || !o.userData?.pulsante) return;
      for (let n = o; n; n = n.parent) if (!n.visible) return;
      if ((o.userData.pulsante.testo || '').replace(/\n/g, ' ').startsWith(t)) { o.userData.azione(); fatto = true; }
    });
    return fatto;
  }, testo);
}

async function apri(browser, base, pagina, lezione) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 500 } });
  const page = await ctx.newPage();
  const errori = [];
  page.on('pageerror', (e) => errori.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await page.addInitScript(IWER + `
    (() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0.6); window.__xr = d; })();`);
  byteServiti.n = 0;
  const t0 = Date.now();
  await page.goto(base + pagina + (lezione ? '?l=' + lezione : ''), { waitUntil: 'load' });
  await page.waitForFunction(() => window.__piattaforma, null, { timeout: 20000 });
  if (lezione) await page.waitForFunction(() => window.__piattaforma.lezioneAttiva, null, { timeout: 20000 });
  await page.evaluate(() => document.querySelector('button.pulsante-xr')?.click());
  await page.waitForFunction(() => window.__piattaforma.renderer.xr.isPresenting, null, { timeout: 10000 });
  await pausa(3500);    // ricentri automatici, modelli GLB, campioni
  return { ctx, page, errori, msCaricamento: Date.now() - t0 };
}

async function misura(page, nome, out, extra = {}) {
  await pausa(1500);   // la media mobile dei tempi si assesta
  const s = await page.evaluate(statistiche);
  out.push({ scena: nome, ...s, ...extra });
  console.log(`${nome.padEnd(34)} disegni ${String(s.disegni).padStart(4)}  triangoli ${String(s.triangoli).padStart(7)}  luci ${s.luci}  trasp ${String(s.trasparenti).padStart(3)}  oggetti ${String(s.oggettiVisibili).padStart(4)}  tex ${String(s.mbTexture).padStart(5)} MB  shader ${s.programmi}  logica ${s.msLogica} ms`);
}

(async () => {
  fs.mkdirSync(path.dirname(USCITA), { recursive: true });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--enable-precise-memory-info'] });
  const out = [];
  const vuole = (n) => !SOLO || n.includes(SOLO);

  // Menu della piattaforma (sviluppo.html, area con tutte le lezioni)
  if (vuole('menu')) {
    const { ctx, page, errori, msCaricamento } = await apri(browser, base, 'sviluppo.html');
    await misura(page, 'menu', out, { msCaricamento, kbScaricati: Math.round(byteServiti.n / 1024) });
    if (errori.length) console.log('  errori:', errori.slice(0, 3));
    await ctx.close();
  }

  const scienze = [
    ['molecole', 'scienze/molecole-RICA'], ['tavola', 'scienze/tavola-periodica-RICA'], ['dna', 'scienze/dna-RICA'],
  ];
  for (const [nome, l] of scienze) {
    if (!vuole(nome)) continue;
    const { ctx, page, errori, msCaricamento } = await apri(browser, base, 'sviluppo.html', l);
    await misura(page, nome, out, { msCaricamento, kbScaricati: Math.round(byteServiti.n / 1024) });
    if (errori.length) console.log('  errori:', errori.slice(0, 3));
    await ctx.close();
  }

  if (vuole('acqua')) {
    const { ctx, page, errori, msCaricamento } = await apri(browser, base, 'sviluppo.html', 'scienze/acqua-ELRU');
    for (const v of ['paradosso', 'coesione', 'adesione', 'tensione', 'moneta', 'capillarita']) {
      await page.evaluate((v) => window.__acqua.avvia(v), v);
      await misura(page, 'acqua ' + v, out, v === 'paradosso' ? { msCaricamento, kbScaricati: Math.round(byteServiti.n / 1024) } : {});
    }
    if (errori.length) console.log('  errori:', errori.slice(0, 3));
    await ctx.close();
  }

  if (vuole('orchestra')) {
    const { ctx, page, errori, msCaricamento } = await apri(browser, base, 'sviluppo.html', 'musica/direzione-orchestra-RICA');
    await pausa(4000);   // musicisti Blender e campioni
    await misura(page, 'orchestra (leggio)', out, { msCaricamento, kbScaricati: Math.round(byteServiti.n / 1024) });
    const ok = await premi(page, 'Inizia');
    // Battiti simulati con la barra spaziatrice (come al computer): l'orchestra suona e i musicisti si muovono
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Space'); await pausa(600); }
    await misura(page, 'orchestra (suona)' + (ok ? '' : ' [Inizia non trovato]'), out);
    // Testa girata verso la platea
    await page.evaluate(() => window.__xr.quaternion.set(0, 1, 0, 0));
    await misura(page, 'orchestra (verso il pubblico)', out);
    if (errori.length) console.log('  errori:', errori.slice(0, 3));
    await ctx.close();
  }

  fs.writeFileSync(USCITA, JSON.stringify({ data: new Date().toISOString(), scene: out }, null, 1));
  console.log('\nRisultati in ' + USCITA);
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
