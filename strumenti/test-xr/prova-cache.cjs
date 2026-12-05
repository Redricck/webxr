// Prova della copia dei file nel visore (sw.js): che acceleri senza mai mostrare versioni vecchie.
// Controlla: 1) alla seconda apertura i file numerati (?v=) non si scaricano di nuovo; 2) la pagina si chiede sempre alla rete;
// 3) senza rete l'app si apre lo stesso; 4) con un numero di versione nuovo si scaricano i file nuovi e le copie vecchie spariscono.
// Uso:  node prova-cache.cjs   (CHROMIUM=/percorso/chrome se il Chromium di Playwright manca)
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');

const RADICE = path.resolve(__dirname, '..', '..');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
let richieste = [], versioneFinta = null;
const server = http.createServer((req, res) => {
  const pulito = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(RADICE, pulito);
  richieste.push(req.url);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  let dati = fs.readFileSync(p);
  // Simula una pubblicazione nuova: la pagina chiede i file con un altro numero di versione
  if (versioneFinta && pulito.endsWith('.html')) dati = Buffer.from(dati.toString().replace(/\?v=[0-9.]+/g, `?v=${versioneFinta}`).replace(/avvia\(\s*'([0-9.]+)'/, `avvia('${versioneFinta}'`));
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream' });
  res.end(dati);
});
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let errori = 0;
const controlla = (nome, ok, dett = '') => { if (!ok) errori++; console.log(`${ok ? 'OK    ' : 'ERRORE'}  ${nome}${dett ? '  → ' + dett : ''}`); };

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const problemi = [];
  page.on('pageerror', (e) => problemi.push(e.message));
  const pronta = () => page.waitForFunction(() => window.__piattaforma, null, { timeout: 20000 }).then(() => true).catch(() => false);

  await page.goto(base + 'sviluppo.html'); await pronta();
  await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready, null, { timeout: 10000 });
  await page.reload(); await pronta(); await pausa(1500);   // ora la pagina e' controllata dal service worker e la cache e' piena
  const controllata = await page.evaluate(() => !!navigator.serviceWorker.controller);
  controlla('il service worker controlla la pagina', controllata);

  // 1-2) Seconda apertura
  richieste = [];
  await page.reload(); const ok2 = await pronta(); await pausa(1500);
  const numerate = richieste.filter((u) => /[?&]v=/.test(u));
  controlla('seconda apertura: la piattaforma parte', ok2);
  controlla('seconda apertura: nessun file numerato riscaricato', numerate.length === 0, `${numerate.length} file numerati dalla rete, ${richieste.length} richieste in tutto`);
  controlla('la pagina si chiede sempre alla rete', richieste.some((u) => u.startsWith('/sviluppo.html')));

  // 3) Senza rete
  await ctx.setOffline(true);
  await page.reload().catch(() => {}); const ok3 = await pronta();
  controlla('senza rete: l\'app si apre dalla copia', ok3);
  await ctx.setOffline(false);

  // 4) Pubblicazione nuova (numero di versione diverso)
  versioneFinta = '9.99'; richieste = [];
  await page.reload(); const ok4 = await pronta(); await pausa(2000);
  const nuove = richieste.filter((u) => u.includes('v=9.99'));
  controlla('versione nuova: la piattaforma parte', ok4);
  controlla('versione nuova: i file nuovi arrivano dalla rete', nuove.length > 5, `${nuove.length} file con v=9.99`);
  const vecchie = await page.evaluate(async () => {
    const c = await caches.open('webxr-file-v1'); const k = await c.keys();
    const piattaforma = k.filter((r) => r.url.includes('/comune/piattaforma.js'));
    return piattaforma.map((r) => new URL(r.url).search);
  });
  controlla('versione nuova: in cache resta solo la copia nuova di piattaforma.js', vecchie.length === 1 && vecchie[0].includes('9.99'), JSON.stringify(vecchie));
  controlla('nessun errore nella pagina', problemi.length === 0, problemi.slice(0, 2).join(' | '));

  console.log(errori ? `\nErrori: ${errori}` : '\nTutto ok');
  await browser.close(); server.close();
  process.exit(errori ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
