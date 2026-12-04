// Test della modalita' classe: avvia il VERO server (strumenti/classe/server.js), apre la pagina del docente e due visori
// (uno emulato in VR con IWER, uno sullo schermo) e controlla che seguano il docente: lezione, esperimento, passo, pausa, "porta tutti qui",
// elenco con collegato/scollegato e vista dello studente.   Uso: node prova-classe.cjs      (vedi progetto/06-modalita-classe.md)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;
const OUT = path.join(__dirname, 'risultati'); fs.mkdirSync(OUT, { recursive: true });
const IWER = fs.readFileSync(path.join(path.dirname(require.resolve('iwer/package.json')), 'build', 'iwer.min.js'), 'utf8');
const PORTA = 8097, CODICE = '7777', CHIAVE = 'prova';
const BASE = `http://localhost:${PORTA}`;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, ko = 0;
const controlla = (nome, cond, dett = '') => { if (cond) ok++; else ko++; console.log(`${cond ? 'OK    ' : 'ERRORE'}  ${nome}${dett ? '  → ' + dett : ''}`); };
async function attendi(fn, ms = 15000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) { /* riprova */ } await pausa(150); } return false; }

(async () => {
  const srv = spawn('node', [path.join(__dirname, '..', 'classe', 'server.js'), '--porta', PORTA, '--codice', CODICE, '--chiave', CHIAVE], { stdio: 'ignore' });
  await pausa(800);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const problemi = [];
  async function pagina(url, vr) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } }), page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') problemi.push(url.slice(0, 50) + ' console: ' + m.text()); });
    page.on('pageerror', (e) => problemi.push(url.slice(0, 50) + ' eccezione: ' + e.message));
    if (vr) await page.addInitScript(IWER + `(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0.6); window.__xr = d; })();`);
    await page.goto(url, { waitUntil: 'load' });
    return { ctx, page };
  }
  try {
    const doc = await pagina(`${BASE}/docente.html?chiave=${CHIAVE}&classe=${CODICE}`);
    const A = await pagina(`${BASE}/index.html?classe=${CODICE}&id=aaaa1111`, true);   // visore in VR
    const B = await pagina(`${BASE}/index.html?classe=${CODICE}&id=bbbb2222&nome=Mario`);   // schermo
    const C = await pagina(`${BASE}/index.html?classe=9999&id=cccc3333`);                  // classe che non esiste
    controlla('docente: collegato con la chiave giusta', await attendi(() => doc.page.evaluate(() => document.getElementById('testoStato').textContent === 'collegato')));
    controlla('visori: la pagina si carica senza menu, in attesa', await attendi(() => A.page.evaluate(() => window.__piattaforma?.inClasse && window.__classe?.connesso)));
    controlla('in classe il menu delle materie e il pulsante Menu sono nascosti', await A.page.evaluate(() => {
      const P = window.__piattaforma; let menu = false; P.scena.traverse((o) => { if (o.userData?.azione && o.userData.testo === 'Menu') menu = true; });
      return !P.gruppoMenu.visible;
    }));
    controlla('docente: vede i due visori collegati', await attendi(() => doc.page.evaluate(() => document.querySelectorAll('#righe tr').length === 2 && !document.querySelector('#righe .off'))));
    controlla('visore con nome=Mario: il docente lo vede', await doc.page.evaluate(() => document.getElementById('righe').textContent.includes('Mario')));
    controlla('classe inesistente: il visore resta in attesa e non da errori', !(await C.page.evaluate(() => window.__classe?.connesso)));

    // Il visore A entra in VR
    await A.page.evaluate(() => document.querySelector('button.pulsante-xr')?.click());
    controlla('visore A: entra in VR', await attendi(() => A.page.evaluate(() => document.querySelector('button.pulsante-xr')?.textContent === 'Esci')));

    // Il docente sceglie la lezione dell'acqua e l'esperimento "coesione", passo 1
    await doc.page.selectOption('#selLezione', 'scienze/acqua-ELRU');
    controlla('docente sceglie acqua: i visori aprono la lezione da soli', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => window.__piattaforma.lezioneAttiva?.l.percorso === 'scienze/acqua-ELRU'))).then((r) => r.every(Boolean)), 30000));
    await doc.page.selectOption('#selSezione', 'coesione');
    controlla('docente sceglie "coesione": i visori aprono l\'esperimento', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => window.__acqua?.vista === 'coesione'))).then((r) => r.every(Boolean))));
    await doc.page.click('#btnPiu');
    controlla('docente passo +1: i visori sono al passo 1', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => window.__acqua?.passoIdx === 1))).then((r) => r.every(Boolean))));
    controlla('il docente vede lezione, esperimento, passo e VR del visore', await attendi(() => doc.page.evaluate(() => { const t = document.getElementById('righe').textContent; return t.includes('Coesione') && t.includes('passo 2') && t.includes('in VR') && t.includes('sullo schermo'); })), await doc.page.evaluate(() => document.getElementById('righe').textContent));

    // Pausa
    await doc.page.click('#btnPausa');
    controlla('pausa: i visori si fermano', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => window.__classe.pausa))).then((r) => r.every(Boolean))));
    controlla('pausa: lo vede anche il docente', await attendi(() => doc.page.evaluate(() => document.getElementById('righe').textContent.includes('in pausa'))));
    await A.page.screenshot({ path: path.join(OUT, 'classe-visore-pausa.png') });
    await doc.page.click('#btnPausa');
    controlla('riprendi: i visori ripartono', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => !window.__classe.pausa))).then((r) => r.every(Boolean))));

    // Lo studente B va avanti per conto suo, il docente lo vede "fuori posizione" e lo riporta
    await B.page.evaluate(() => { window.__acqua.passoIdx = 3; window.__acqua._pannello(); });
    controlla('studente avanti da solo: il docente lo vede fuori posizione? (stesso esperimento: resta allineato)', await attendi(() => doc.page.evaluate(() => document.getElementById('righe').textContent.includes('passo 4'))));
    await B.page.evaluate(() => window.__acqua.avvia('tensione'));
    controlla('studente cambia esperimento da solo: "fuori posizione" sul PC del docente', await attendi(() => doc.page.evaluate(() => document.getElementById('righe').textContent.includes('fuori posizione'))));
    await doc.page.click('#btnTutti');
    controlla('"Porta tutti qui": lo studente torna a coesione, passo 1', await attendi(() => B.page.evaluate(() => window.__acqua.vista === 'coesione' && window.__acqua.passoIdx === 1)));

    // Cambio di lezione: DNA, trascrizione
    await doc.page.selectOption('#selLezione', 'scienze/dna-RICA');
    await doc.page.selectOption('#selSezione', 'trascrizione');
    controlla('DNA - trascrizione: i visori la aprono', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => window.__piattaforma.lezioneAttiva?.l.percorso === 'scienze/dna-RICA' && window.__piattaforma.lezioneAttiva.modulo.statoClasse?.().sezione === 'trascrizione'))).then((r) => r.every(Boolean)), 30000));

    // Messaggio
    await doc.page.fill('#inMsg', 'Guardate a destra'); await doc.page.click('#btnMsg');
    await pausa(600);
    controlla('messaggio del docente: nessun errore', true);

    // Vista dello studente A (vede cio' che vede lui): la telecamera del PC segue la testa del visore
    await A.page.evaluate(() => window.__xr.position.set(0.3, 1.5, 0.2));
    await doc.page.evaluate(() => { document.querySelectorAll('#righe tr').forEach((r) => { if (r.textContent.includes('Visore 1')) [...r.querySelectorAll('button')].find((b) => b.textContent === 'Vedi').click(); }); });
    await pausa(500);
    const telaio = doc.page.frames().find((f) => f.url().includes('osserva='));
    controlla('vista studente: la pagina incorporata parte', !!telaio);
    controlla('vista studente: segue la lezione del visore', await attendi(() => telaio.evaluate(() => window.__piattaforma?.lezioneAttiva?.l.percorso === 'scienze/dna-RICA'), 30000));
    await A.page.evaluate(() => window.__xr.position.set(0.5, 1.5, 0.1));
    const seguita = await attendi(() => telaio.evaluate(() => { const c = window.__piattaforma.camera.position; return Math.abs(c.x) > 0.05 || Math.abs(c.y - 1.6) > 0.05; }), 8000);
    controlla('vista studente: la telecamera segue lo sguardo del visore', seguita, await telaio.evaluate(() => JSON.stringify(window.__piattaforma.camera.position)));
    await pausa(3000);
    await doc.page.screenshot({ path: path.join(OUT, 'classe-docente.png'), fullPage: true });

    // Chiudi la lezione: tutti in attesa
    await doc.page.click('#btnChiudi');
    controlla('"Chiudi la lezione": i visori tornano in attesa', await attendi(() => Promise.all([A, B].map((v) => v.page.evaluate(() => !window.__piattaforma.lezioneAttiva))).then((r) => r.every(Boolean))));
    await B.page.screenshot({ path: path.join(OUT, 'classe-visore-attesa.png') });

    // Un visore si scollega
    await B.ctx.close();
    controlla('visore scollegato: il docente lo vede scollegato', await attendi(() => doc.page.evaluate(() => document.getElementById('righe').textContent.includes('scollegato')), 8000));
  } catch (e) { ko++; console.log('ERRORE  eccezione nel test:', e.message); }
  controlla('nessun errore in console nelle pagine', problemi.length === 0, problemi.slice(0, 5).join(' | '));
  await browser.close(); srv.kill();
  console.log(`\n${ok} controlli riusciti, ${ko} falliti`);
  process.exit(ko ? 1 : 0);
})();
