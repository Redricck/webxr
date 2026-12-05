// Prova di gioco dei tre brani della lezione "Dirigi l'orchestra" sul computer (senza visore):
// sceglie ogni brano, avvia, batte il tempo con la barra spaziatrice (a 170 al minuto per far presto), chiama le sezioni
// con i tasti numerici quando compare il segnale, e controlla: organico, suono da campioni, entrate chiamate/mancate, nessun errore.
// Uso:  node prova-brani.cjs      (circa 1-2 minuti; non prova il Pico 4)
const fs = require('fs'), path = require('path'), http = require('http');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }
const RADICE = path.resolve(__dirname, '..', '..');
const OUT = path.join(__dirname, 'risultati');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.join(RADICE, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(RADICE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(fs.readFileSync(p));
});
let errori = 0;
const controllo = (nome, ok, d = '') => { if (!ok) errori++; console.log(`${ok ? 'OK ' : 'NO '} ${nome}${d ? '  (' + d + ')' : ''}`); };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const BPM = 170;

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await playwright.chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  const problemi = [];
  page.on('console', (m) => { if (m.type() === 'error') problemi.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problemi.push('eccezione: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400) problemi.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${server.address().port}/sviluppo.html?l=musica/direzione-orchestra-RICA`);
  await page.waitForFunction(() => window.__piattaforma?.lezioneAttiva?.modulo?.stato?.(), null, { timeout: 30000 });
  await pausa(2500);
  const stato = () => page.evaluate(() => window.__piattaforma.lezioneAttiva.modulo.stato());
  const bottone = (i) => page.evaluate((i) => window.__piattaforma.lezioneAttiva.bottoni[i].mesh?.userData.azione?.() ?? window.__piattaforma.lezioneAttiva.bottoni[i].userData?.azione?.(), i);

  const ATTESI = [
    { id: 'beethoven-gioia', sezioni: 7, entrate: 5 },
    { id: 'mozart-k525', sezioni: 5, entrate: 3 },
    { id: 'grieg-montagna', sezioni: 7, entrate: 4 },
  ];
  for (let i = 0; i < ATTESI.length; i++) {
    const A = ATTESI[i];
    await bottone(i); await pausa(2500);
    let s = await stato();
    controllo(`${A.id}: scelto, organico di ${A.sezioni} sezioni`, s?.brano === A.id && s.sezioni.length === A.sezioni, s ? `${s.brano}, ${s.sezioni.length}` : 'nessuno stato');
    controllo(`${A.id}: musicisti in scena`, s.musicisti >= 14, `${s.musicisti} musicisti, ${s.modelli} con modello di Blender`);
    controllo(`${A.id}: ${A.entrate} entrate da chiamare`, s.entrate.length === A.entrate);
    await page.screenshot({ path: path.join(OUT, `brani-${A.id}-scelta.png`) });
    // Inizia (il primo pulsante dopo i tre dei brani) e batte il tempo
    await bottone(3);
    await page.evaluate((bpm) => {
      window.__pilota = { n: 0, id: setInterval(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); window.__pilota.n++; }, 60000 / bpm) };
    }, BPM);
    let chiamate = 0, fotoSegnale = false, t0 = Date.now(), ultimaCorona = 0;
    // si va avanti finche' tutte le entrate sono risolte (o al massimo 120 s); alle corone si da' il colpo di stacco da solo (i battiti continuano)
    while (Date.now() - t0 < 120000) {
      await pausa(80);
      s = await stato();
      if (s.prossimaEntrata && s.prossimaEntrata.tra < 1.0 && s.prossimaEntrata.tra > 0.1 && chiamate % 2 === 0) {      // la prima entrata si chiama, la seconda si lascia perdere (prova dell'attacco piano)
        await page.keyboard.press(`Digit${s.prossimaEntrata.numero}`); chiamate++;
      } else if (s.prossimaEntrata && s.prossimaEntrata.tra <= 0.1) chiamate++;
      if (s.segnali.length && !fotoSegnale) { fotoSegnale = true; await page.screenshot({ path: path.join(OUT, `brani-${A.id}-segnale.png`) }); }
      if (s.entrate.every((x) => x.stato !== 'attesa') || s.fase === 'fine') break;
    }
    s = await stato();
    controllo(`${A.id}: l'orchestra suona con i campioni`, s.notePerCampioni > 20 && s.notePerSintesi === 0, `campioni ${s.notePerCampioni}, sintesi ${s.notePerSintesi}, suono ${s.suono}`);
    controllo(`${A.id}: avanza nel brano (battuta ${s.pos.toFixed(1)}, tempo ${Math.round(s.bpm)}), punti ${s.punti}`, s.pos > 5 && s.punti > 100);
    const ok = s.entrate.filter((x) => x.stato === 'ok').length, mancate = s.entrate.filter((x) => x.stato === 'mancata').length;
    controllo(`${A.id}: entrate chiamate ${ok}, mancate ${mancate}`, ok >= 1 && fotoSegnale, fotoSegnale ? '' : 'segnale mai comparso');
    await page.screenshot({ path: path.join(OUT, `brani-${A.id}-gioco.png`) });
    await page.evaluate(() => clearInterval(window.__pilota.id));
  }
  controllo('nessun errore in console/rete', problemi.length === 0, problemi.slice(0, 4).join(' | '));
  await browser.close(); server.close();
  console.log(`\n${errori ? 'ERRORI: ' + errori : 'Tutto ok'}`);
  process.exit(errori ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
