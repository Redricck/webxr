// Prova del suono dell'orchestra senza altoparlanti: Chromium calcola l'audio (OfflineAudioContext) e si misura il risultato.
// Controlla: campioni caricati, intonazione delle note, forte/piano, espressione per famiglia, note lunghe (anello),
// rilascio della corona, riserva sintetizzata se i campioni mancano, memoria occupata.
// Uso:  node prova-suono.cjs      (non prova il Pico 4: latenza e scatti si sentono solo li')
const fs = require('fs'), path = require('path'), http = require('http');
let playwright; try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }

const RADICE = path.resolve(__dirname, '..', '..');
const LEZIONE = 'sviluppo/musica/direzione-orchestra-RICA';
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/prova') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><meta charset="utf-8"><title>prova</title>'); }
  const p = path.join(RADICE, url);
  if (!p.startsWith(RADICE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPI[path.extname(p)] || 'application/octet-stream' }); res.end(fs.readFileSync(p));
});

let errori = 0;
const controllo = (nome, ok, dettaglio = '') => { if (!ok) errori++; console.log(`${ok ? 'OK ' : 'NO '} ${nome}${dettaglio ? '  (' + dettaglio + ')' : ''}`); };

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await playwright.chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/prova`);

  const r = await page.evaluate(async (LEZIONE) => {
    const { Orchestrale, midi } = await import(`/${LEZIONE}/campionatore.js`);
    const brano = await (await fetch(`/${LEZIONE}/brani/beethoven-gioia.json`)).json();
    const SR = 48000;
    // Suona le note richieste in un contesto "a tavolino" e restituisce l'audio calcolato
    async function resa(note, { dinamica = 0.6, durata = 3, base = `/${LEZIONE}/campioni/`, rilascioA = null } = {}) {
      const ac = new OfflineAudioContext(2, Math.ceil(SR * durata), SR);
      Object.defineProperty(ac, 'state', { get: () => 'running' });
      const o = new Orchestrale({ ctx: ac, gMusica: ac.destination, musica: null, musicaAttiva: true }, brano.sezioni, { base });
      await o.scaricamento;
      o.dinamica = dinamica; o.prepara(); await o.decodifica;
      o.umido.gain.value = 0;                                   // senza riverbero le misure sono ripetibili
      for (const [sez, nota, rit, dur, opz] of note) o.suona(sez, nota, rit, dur, opz);
      if (rilascioA !== null) ac.suspend(rilascioA).then(() => { o.rilascia(); ac.resume(); });
      const buf = await ac.startRendering();
      return { x: buf.getChannelData(0), y: buf.getChannelData(1), diagnosi: o.diagnosi(), o };
    }
    const rms = (v, da, a) => { let s = 0; const i0 = Math.floor(da * SR), i1 = Math.floor(a * SR); for (let i = i0; i < i1; i++) s += v.x[i] ** 2 + v.y[i] ** 2; return Math.sqrt(s / (2 * (i1 - i0))); };
    // Intonazione: autocorrelazione cercata entro 3 semitoni dalla nota scritta
    function altezza(v, atteso) {
      const i0 = Math.floor(0.8 * SR), N = 16384, seg = new Float64Array(N);
      for (let i = 0; i < N; i++) seg[i] = v.x[i0 + i] + v.y[i0 + i];
      const f = (m) => 440 * 2 ** ((m - 69) / 12), lo = Math.floor(SR / f(atteso + 3)), hi = Math.ceil(SR / f(atteso - 3));
      const ac = []; for (let L = lo - 1; L <= hi + 1; L++) { let s = 0; for (let i = 0; i + L < N; i++) s += seg[i] * seg[i + L]; ac[L] = s / (N - L); }
      let m = lo; for (let L = lo; L <= hi; L++) if (ac[L] > ac[m]) m = L;
      const lag = m + 0.5 * (ac[m - 1] - ac[m + 1]) / (ac[m - 1] - 2 * ac[m] + ac[m + 1]);
      return 69 + 12 * Math.log2(SR / lag / 440);
    }

    const out = { intonazione: [], muti: [] };
    // 1) Ogni nota di ogni sezione del brano: si sente ed e' intonata
    for (const voce of brano.voci) {
      for (const nota of new Set(voce.note.map((n) => n[0]))) {
        const v = await resa([[voce.sezione, nota, 0, 2]], { durata: 1.4 });
        if (v.diagnosi.notePerCampioni !== 1 || rms(v, 0.4, 1.2) < 0.003) out.muti.push(`${voce.sezione} ${nota}`);
        out.intonazione.push([voce.sezione, nota, altezza(v, midi(nota)) - midi(nota), rms(v, 0.4, 1.2)]);
        out.stato = v.diagnosi.suono;
      }
    }
    // 2) Forte e piano, per famiglia
    out.dinamica = {};
    for (const [sez, nota] of [['violini1', 'E5'], ['flauti', 'D6'], ['corni', 'C3']]) {
      const p = await resa([[sez, nota, 0, 2]], { dinamica: 0.1, durata: 1.4 }), f = await resa([[sez, nota, 0, 2]], { dinamica: 0.95, durata: 1.4 });
      out.dinamica[sez] = rms(f, 0.4, 1.2) / rms(p, 0.4, 1.2);
    }
    // 3) Corona: nota di 9 secondi (piu' lunga del campione) e rilascio a comando
    const lunga = await resa([['violini1', 'E5', 0, 9, { corona: true }]], { durata: 10 });
    out.corona = [rms(lunga, 1, 2), rms(lunga, 5.5, 6.5), rms(lunga, 8, 8.9)];
    const staccata = await resa([['corni', 'C3', 0, 6, { corona: true }]], { durata: 5, rilascioA: 2 });
    out.stacco = [rms(staccata, 1, 1.9), rms(staccata, 3.5, 4.5)];
    // 4) Tutta l'orchestra fortissimo: non deve distorcere
    const pieno = await resa(brano.voci.map((v) => [v.sezione, v.note[v.note.length - 1][0], 0, 2]), { dinamica: 1, durata: 1.5 });
    let picco = 0; for (const c of [pieno.x, pieno.y]) for (const s of c) picco = Math.max(picco, Math.abs(s));
    out.picco = picco;
    out.memoria = 0; for (const lista of pieno.o.strumenti.values()) for (const c of lista) out.memoria += c.buffer.length * c.buffer.numberOfChannels * 4;
    // 5) Campioni mancanti: suona il sintetizzatore
    const senza = await resa([['violini1', 'E5', 0, 2]], { durata: 1.4, base: '/non-esiste/' });
    out.riserva = { ...senza.diagnosi, volume: rms(senza, 0.4, 1.2) };
    return out;
  }, LEZIONE);

  controllo('campioni caricati', r.stato === 'campioni', r.stato);
  controllo(`tutte le note del brano suonano (${r.intonazione.length})`, r.muti.length === 0, r.muti.join(', '));
  const stonate = r.intonazione.filter((n) => Math.abs(n[2]) > 0.35);
  controllo('intonazione entro 35 centesimi', stonate.length === 0, stonate.map((n) => `${n[0]} ${n[1]} ${n[2].toFixed(2)}`).join(', '));
  console.log('    volume per sezione:', [...new Set(r.intonazione.map((n) => n[0]))].map((s) => `${s} ${(r.intonazione.filter((n) => n[0] === s).reduce((a, n) => a + n[3], 0) / r.intonazione.filter((n) => n[0] === s).length).toFixed(3)}`).join('  '));
  const d = r.dinamica;
  controllo('forte piu\' forte del piano', Object.values(d).every((x) => x > 2), JSON.stringify(d, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
  controllo('gli ottoni crescono piu\' degli archi, il flauto meno', d.corni > d.violini1 && d.flauti < d.violini1);
  controllo('la corona resta tenuta oltre la lunghezza del campione', r.corona[2] > r.corona[0] * 0.6, r.corona.map((x) => x.toFixed(3)).join(' '));
  controllo('lo stacco spegne la corona', r.stacco[1] < r.stacco[0] * 0.02, r.stacco.map((x) => x.toFixed(4)).join(' '));
  controllo('tutti insieme fortissimo senza distorsione', r.picco < 1, r.picco.toFixed(2));
  controllo('memoria dei campioni sotto 60 MB', r.memoria < 60e6, (r.memoria / 1e6).toFixed(1) + ' MB');
  controllo('senza campioni suona la riserva sintetizzata', r.riserva.suono === 'riserva' && r.riserva.notePerSintesi === 1 && r.riserva.volume > 0.003, JSON.stringify(r.riserva));

  await browser.close(); server.close();
  console.log(`\nerrori: ${errori}`); process.exit(errori ? 1 : 0);
})().catch((e) => { console.error(e); server.close(); process.exit(2); });
