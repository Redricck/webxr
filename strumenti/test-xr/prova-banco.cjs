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

  // v2.23: flacone e brocca restano dove li si lascia (sul banco), non tornano all'inizio
  const resta = await page.evaluate(async () => {
    const a = window.__acqua; a.avvia('tensione'); const f = a.flacone, i0 = f.userData.inizio.clone();
    a.alAfferra(f); f.position.set(-0.1, 1.2, -0.7); f.rotation.set(0.5, 1, 0.3); a.alRilascio(f);
    const su = f.position.clone(), dritto = Math.abs(new window.__piattaforma.THREE.Euler().setFromQuaternion(f.quaternion, 'YXZ').x) < 1e-3;
    a.alAfferra(f); f.position.set(9, 1.2, -0.7); a.alRilascio(f); const fuori = f.position.distanceTo(i0);
    return { lontano: su.distanceTo(i0), y: su.y, dritto, fuori };
  });
  controlla('flacone lasciato sul banco: resta li\', dritto e appoggiato', resta.lontano > 0.2 && Math.abs(resta.y - 1.02) < 1e-6 && resta.dritto, JSON.stringify(resta));
  controlla('flacone lasciato fuori dal banco: torna al suo posto', resta.fuori < 1e-6);

  // v2.23: Tensione con 45 molecole; moneta da 2 euro bimetallica (texture disegnata)
  const ten = await page.evaluate(() => { const a = window.__acqua; a.avvia('tensione'); const n = a.molecole.length; a.avvia('moneta'); return { n, euro: !!a._texEuro }; });
  controlla('Tensione: blocco di 45 molecole (meno confusione)', ten.n === 45, ten.n);
  controlla('moneta da 2 euro disegnata', ten.euro);

  // v2.23: attrezzi dei cassetti: si prendono solo a cassetto aperto, si lasciano sul banco, sopra il cassetto tornano a posto
  const att = await page.evaluate(async () => {
    const P = window.__piattaforma, T = P.THREE, C = P.cassetti; if (!C) return null;
    const chiusi = C.attrezzi().length;
    const vis = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
    const cs = []; P.scena.traverse((o) => { if (/^cassetto_\d+$/.test(o.name) && vis(o.parent)) cs.push(o); });
    const c = cs.find((x) => x.getObjectByName('attrezzo')); c.children.find((m) => m.userData.azione).userData.azione();
    await new Promise((r) => setTimeout(r, 700));
    const lista = C.attrezzi(), a = lista[0], nomi = lista.map((x) => x.userData.attrezzo);
    C.afferra(a); P.scena.attach(a); a.position.set(-0.4, 1.5, -0.6); C.rilascia(a);
    const w = a.getWorldPosition(new T.Vector3()), sulBanco = a.parent !== c.getObjectByName('interno') && Math.abs(w.y - (1.36 + a.userData.sotto)) < 0.01;
    C.afferra(a); P.scena.attach(a); const wi = c.getObjectByName('interno').localToWorld(a.userData.casa.p.clone()); a.position.copy(wi).add(new T.Vector3(0, 0.08, 0)); C.rilascia(a);
    const aCasa = a.parent === c.getObjectByName('interno') && a.position.distanceTo(a.userData.casa.p) < 1e-6;
    c.children.find((m) => m.userData.azione).userData.azione();
    return { chiusi, n: lista.length, nomi, sulBanco, aCasa };
  });
  controlla('attrezzi: nessuno prendibile a cassetti chiusi, prendibili a cassetto aperto', att && att.chiusi === 0 && att.n >= 2, att && `${att.n}: ${att.nomi.join(', ')}`);
  controlla('attrezzo lasciato sul banco: appoggiato sul piano', att?.sulBanco);
  controlla('attrezzo lasciato sopra il cassetto: torna al suo posto', att?.aCasa);

  // v2.23: comandi della seduta (a destra della sedia): posto avanti con limite, sedia su/giu'
  const sed = await page.evaluate(() => {
    const P = window.__piattaforma, g = P.comandiSedia, tasti = {}; g.traverse((o) => { if (o.userData.pulsante) tasti[o.userData.pulsante.testo] = o; });
    const premi = (t) => tasti[t].userData.azione(); P.imp.imposta('posto', 0); P.imp.imposta('sedia', 0);
    for (let i = 0; i < 10; i++) premi('▲ avanti'); const max = P.imp.get('posto');
    premi('▼ indietro'); const dopo = P.imp.get('posto'); premi('▲ su'); const sedia = P.imp.get('sedia');
    const pos = g.getWorldPosition(new P.THREE.Vector3());
    premi('▼ giù'); P.imp.imposta('posto', 0); premi('▲ avanti'); premi('▼ indietro');
    return { visibile: g.visible, max, dopo, sedia, x: pos.x, y: pos.y };
  });
  controlla('comandi della seduta visibili, a destra e in basso', sed.visibile && sed.x > 0.2 && sed.y < 1.36, JSON.stringify(sed));
  controlla('avanti fino al limite (bordo del banco 12 cm davanti agli occhi)', Math.abs(sed.max - 0.08) < 1e-6 && Math.abs(sed.dopo - 0.04) < 1e-6);
  controlla('sedia su di 5 cm', Math.abs(sed.sedia - 0.05) < 1e-6);

  // v2.24: mani senza giunti (Wolvic): riconosciute dal profilo o con "Input: solo mani"; maniglia del menu
  const ms = await page.evaluate(async () => {
    const { manoSenzaGiunti: f } = await import('/comune/mani.js');
    return [f({ profiles: ['generic-hand-select'] }), f({ profiles: ['pico-4'] }), f({ profiles: ['pico-4'] }, 'mani'), f({ profiles: ['generic-hand'], hand: {} }), f({ profiles: ['generic-hand'] }, 'controller')];
  });
  controlla('mano senza giunti riconosciuta (profilo "hand" o Input: solo mani), controller no', JSON.stringify(ms) === '[true,false,true,false,false]', JSON.stringify(ms));
  const mg = await page.evaluate(() => { const P = window.__piattaforma; return P.controller.grandi().includes(P.maniglia.mesh) && P.maniglia.mesh.parent === P.gruppoMenu; });
  controlla('menu: maniglia per spostarlo (presa come blocco, non e\' un pulsante)', mg);

  controlla('nessun errore nella pagina', problemi.length === 0, problemi.slice(0, 2).join(' | '));
  console.log(errori ? `\nErrori: ${errori}` : '\nTutto ok');
  await browser.close(); server.close(); process.exit(errori ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
