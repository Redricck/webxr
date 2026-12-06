// Prova delle correzioni v2.21 (dopo la prova di Riccardo sul Pico 4), senza visore, sul computer:
// cassetti del banco, banco solido, contagocce (una goccia per pressione), spruzzo di sapone, provetta che si versa,
// barra girata verso gli occhi, Impostazioni a destra del menu.
// Uso:  node prova-banco.cjs   (CHROMIUM=/percorso/chrome se il Chromium di Playwright manca)
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const RADICE = path.resolve(__dirname, '..', '..');
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const p = path.join(RADICE, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream' }); res.end(fs.readFileSync(p));
});
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let errori = 0;
const controlla = (nome, ok, dett = '') => { if (!ok) errori++; console.log(`${ok ? 'OK    ' : 'ERRORE'}  ${nome}${dett !== '' ? '  → ' + dett : ''}`); };

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const page = await browser.newPage();
  const problemi = []; page.on('pageerror', (e) => problemi.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/sviluppo.html`);
  await page.waitForFunction(() => window.__piattaforma, null, { timeout: 20000 });

  // Impostazioni dal menu: a destra dei pulsanti, non sopra
  const imp = await page.evaluate(() => { const P = window.__piattaforma; P.apriImpostazioni(); const v = P.gruppoImp.getWorldPosition(new P.THREE.Vector3()); P.apriImpostazioni(); return v.x; });
  controlla('Impostazioni aperte dal menu: a destra dei pulsanti', imp > 0.5, imp.toFixed(2));

  await page.evaluate(async () => { const P = window.__piattaforma; await P.avviaLezione(P.lezioni.find((l) => l.percorso.includes('acqua'))); });
  await page.waitForFunction(() => window.__acqua?.molecole?.length, null, { timeout: 20000 }); await pausa(800);

  // Cassetti: premendo il frontale si apre (scorre verso lo studente), premendo di nuovo si chiude
  const cas = await page.evaluate(async () => {
    const P = window.__piattaforma, cs = [], vis = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
    P.scena.traverse((o) => { if (/^cassetto_\d+$/.test(o.name) && vis(o.parent)) cs.push(o); });   // solo il banco visibile (quello del menu e' nascosto)
    if (!cs.length) return null;
    const c = cs[0], z0 = c.position.z, presa = c.children.find((m) => m.userData.azione);
    const chiusoNascosto = !c.getObjectByName('interno')?.visible;
    presa.userData.azione(); await new Promise((r) => setTimeout(r, 700)); const aperto = c.position.z - z0, dentro = c.getObjectByName('interno')?.visible;
    presa.userData.azione(); await new Promise((r) => setTimeout(r, 700)); const chiuso = c.position.z - z0;
    return { n: cs.length, aperto, chiuso, chiusoNascosto, dentro };
  });
  controlla('cassetto chiuso: interno nascosto (meno disegni); aperto: attrezzi visibili', cas?.chiusoNascosto && cas?.dentro);
  controlla('il banco ha 4 cassetti', cas?.n === 4, cas?.n);
  controlla('il cassetto si apre e si richiude', cas && cas.aperto > 0.25 && Math.abs(cas.chiuso) < 0.005, cas && `${cas.aperto.toFixed(3)} / ${cas.chiuso.toFixed(3)}`);

  // Barra Ricentra/Menu/Impostazioni girata verso gli occhi
  const giro = await page.evaluate(() => { const P = window.__piattaforma, v = new P.THREE.Vector3(), occhi = P.camera.getWorldPosition(new P.THREE.Vector3()); let peggio = 1;
    P.scena.traverse((o) => { if (o.userData?.barra && o.visible) { const n = new P.THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld); const d = occhi.clone().sub(o.getWorldPosition(v)).normalize(); peggio = Math.min(peggio, n.dot(d)); } });
    return peggio; });
  controlla('il blocco della barra guarda gli occhi', giro > 0.95, giro.toFixed(3));

  // Banco solido: una molecola trascinata sotto il piano resta sopra
  const solido = await page.evaluate(async () => {
    const P = window.__piattaforma, a = window.__acqua, m = a.molecole.find((x) => x.mobile !== false) || a.molecole[0];
    a.alAfferra(m.g); P.vistaDesktop.tenuto = m.g; const w = m.g.getWorldPosition(new P.THREE.Vector3()); w.y = 1.2; m.g.position.copy(m.g.parent.worldToLocal(w));
    await new Promise((r) => setTimeout(r, 300));
    const box = new P.THREE.Box3(), bb = new P.THREE.Box3(); m.g.updateWorldMatrix(true, true);   // solo le parti visibili (non la presa invisibile)
    m.g.traverse((o) => { if (o.isMesh && o.material.visible !== false && o.visible) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } }); P.vistaDesktop.tenuto = null; a.alRilascio(m.g); return box.min.y;
  });
  controlla('una molecola spinta sotto il banco resta sopra il piano', solido > 1.355 && solido < 1.38, solido.toFixed(3));

  // Moneta: il contagocce non gocciola da solo; una pressione = una goccia
  const mon = await page.evaluate(async () => {
    const a = window.__acqua; a.avvia('moneta'); const cg = a.contagocce, m = a.mon;
    cg.position.set(m.c.x, m.c.y + 0.12, m.c.z); a.alAfferra(cg);
    await new Promise((r) => setTimeout(r, 1500)); const senza = m.n;
    a.alUsa(cg); await new Promise((r) => setTimeout(r, 1500)); const una = m.n;
    a.alUsa(cg); a.alUsa(cg); await new Promise((r) => setTimeout(r, 1500)); const tre = m.n;
    a.alRilascio(cg); return { senza, una, tre };
  });
  controlla('contagocce tenuto sopra la moneta: nessuna goccia da solo', mon.senza === 0, mon.senza);
  controlla('una pressione = una goccia', mon.una === 1 && mon.tre === 3, `${mon.una}, ${mon.tre}`);

  // Sapone: tenuto sopra la vaschetta non cade da solo; con lo spruzzo l'insetto affonda
  const sap = await page.evaluate(async () => {
    const a = window.__acqua; a.avvia('tensione'); const f = a.flacone, v = a.vasca;
    f.position.set(a.insetto.position.x, v.centro.y + 0.15 - f.userData.alto, a.insetto.position.z); a.alAfferra(f);
    await new Promise((r) => setTimeout(r, 1200)); const prima = a.sapone;
    f.position.set(a.insetto.position.x, v.centro.y + 0.12 - f.userData.alto, a.insetto.position.z);
    a.alUsa(f); await new Promise((r) => setTimeout(r, 3000));
    const dopo = a.sapone, giu = a.insetto.position.y < v.centro.y - 0.01; a.alRilascio(f); return { prima, dopo, giu };
  });
  controlla('flacone sopra la vaschetta: niente sapone senza premere', sap.prima === false);
  controlla('spruzzo sull\'insetto: sapone nell\'acqua e insetto che affonda', sap.dopo && sap.giu, JSON.stringify(sap));

  // Provetta: inclinata molto, l'acqua esce; lasciata, torna piena
  const prov = await page.evaluate(async () => {
    const a = window.__acqua; a.avvia('adesione'); const t = a.tuboProvetta, pieno = t.livello;
    a.alAfferra(a.provetta); a.provetta.rotation.z = 0.3; await new Promise((r) => setTimeout(r, 600)); const poco = t.livello;
    a.provetta.rotation.z = 2.0; await new Promise((r) => setTimeout(r, 2500)); const vuota = t.livello;
    a.alRilascio(a.provetta); return { pieno, poco, vuota, dopo: t.livello };
  });
  controlla('provetta poco inclinata: l\'acqua resta', Math.abs(prov.poco - prov.pieno) < 1e-6);
  controlla('provetta rovesciata: l\'acqua esce', prov.vuota < prov.pieno * 0.2, `${prov.pieno.toFixed(3)} -> ${prov.vuota.toFixed(3)}`);
  controlla('lasciata, la provetta torna piena', Math.abs(prov.dopo - prov.pieno) < 1e-6);

  controlla('nessun errore nella pagina', problemi.length === 0, problemi.slice(0, 2).join(' | '));
  console.log(errori ? `\nErrori: ${errori}` : '\nTutto ok');
  await browser.close(); server.close(); process.exit(errori ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
