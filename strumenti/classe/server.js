// Server "modalita' classe" per le lezioni VR: un solo file, SOLO moduli interni di Node (nessun npm install).
//   - serve le pagine del sito (la cartella principale del progetto) e
//   - fa da centralino WebSocket (/classe-ws) tra la pagina del docente e i visori degli studenti.
// Nessun dato personale: si scambiano solo codice classe, nome del visore ("Visore 1"), lezione e passo.
//
// Avvio (vedi progetto/06-modalita-classe.md):
//   node strumenti/classe/server.js                      -> http://localhost:8765  (provare sul PC, oppure col visore via adb reverse)
//   node strumenti/classe/server.js --porta 8443 --cert cert.pem --key chiave.pem   -> HTTPS (certificato locale, es. mkcert)
// Opzioni: --codice 1234 (codice della classe iniziale)  --chiave segreta (chiave del docente)  --radice <cartella del sito>
// Su un servizio online le stesse cose si danno con le variabili d'ambiente PORT, CODICE, CHIAVE (il servizio mette l'HTTPS).
'use strict';
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

// ---------------------------------------------------------------- opzioni
const arg = (nome, def) => { const i = process.argv.indexOf('--' + nome); return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : def; };
const PORTA = parseInt(arg('porta', process.env.PORT || '8765'), 10);
const RADICE = path.resolve(arg('radice', path.join(__dirname, '..', '..')));
const CERT = arg('cert', null), CHIAVE_TLS = arg('key', null);
const CHIAVE_DOCENTE = arg('chiave', process.env.CHIAVE || crypto.randomBytes(4).toString('hex'));   // la chiave del docente: senza, nessuno puo' comandare i visori
const CODICE_INIZIALE = String(arg('codice', process.env.CODICE || String(1000 + crypto.randomInt(9000))));

// ---------------------------------------------------------------- classi
// classe = { codice, stato (quello che i visori devono seguire), studenti: Map(id -> studente), vigili: Set(ws docente/osservatore) }
const classi = new Map();
function classe(codice) {
  if (!classi.has(codice)) classi.set(codice, { codice, stato: { lezione: null, sezione: null, passo: null, pausa: false, messaggio: '', rev: 0 }, studenti: new Map(), vigili: new Set(), contatore: 0 });
  return classi.get(codice);
}
classe(CODICE_INIZIALE);

const vistaStudente = (s) => ({ id: s.id, nome: s.nome, connesso: s.ws !== null, ultimo: s.rapporto, visto: s.visto });
function elenco(c) { return [...c.studenti.values()].map(vistaStudente); }
// L'elenco agli osservatori si manda al massimo ~5 volte al secondo (ogni cambio di stato lo chiede, uno solo parte)
const inAttesa = new Set();
function mandaElenco(c) {
  if (inAttesa.has(c)) return; inAttesa.add(c);
  setTimeout(() => { inAttesa.delete(c); const m = JSON.stringify({ t: 'studenti', lista: elenco(c), stato: c.stato }); for (const v of c.vigili) invia(v, m); }, 200);
}

// ---------------------------------------------------------------- WebSocket (RFC 6455, quanto basta per messaggi di testo JSON)
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function invia(ws, dati) {
  if (!ws || ws.chiuso || ws.sock.destroyed) return;
  const corpo = Buffer.from(typeof dati === 'string' ? dati : JSON.stringify(dati));
  const n = corpo.length; let intest;
  if (n < 126) intest = Buffer.from([0x81, n]);
  else if (n < 65536) { intest = Buffer.alloc(4); intest[0] = 0x81; intest[1] = 126; intest.writeUInt16BE(n, 2); }
  else { intest = Buffer.alloc(10); intest[0] = 0x81; intest[1] = 127; intest.writeBigUInt64BE(BigInt(n), 2); }
  try { ws.sock.write(Buffer.concat([intest, corpo])); } catch (e) { /* connessione gia' chiusa */ }
}
function inviaControllo(ws, codice, corpo = Buffer.alloc(0)) { try { ws.sock.write(Buffer.concat([Buffer.from([0x80 | codice, corpo.length]), corpo])); } catch (e) { /* ok */ } }

function apriWebSocket(req, sock) {
  const chiave = req.headers['sec-websocket-key'];
  if (!chiave) { sock.destroy(); return; }
  const accetta = crypto.createHash('sha1').update(chiave + GUID).digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accetta}\r\n\r\n`);
  sock.setNoDelay(true);
  const ws = { sock, chiuso: false, ruolo: null, classe: null, studente: null, osserva: null, vivo: true };
  let buf = Buffer.alloc(0), frammenti = [];
  sock.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = (buf[0] & 0x80) !== 0, op = buf[0] & 0x0f, mascherato = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) { sock.destroy(); return; }   // niente messaggi enormi
      const m = mascherato ? 4 : 0;
      if (buf.length < off + m + len) return;
      const mask = mascherato ? buf.subarray(off, off + 4) : null;
      const corpo = Buffer.from(buf.subarray(off + m, off + m + len));
      if (mask) for (let i = 0; i < corpo.length; i++) corpo[i] ^= mask[i & 3];
      buf = buf.subarray(off + m + len);
      if (op === 0x8) { chiudi(ws); try { sock.end(); } catch (e) { /* ok */ } return; }
      if (op === 0x9) { inviaControllo(ws, 0xA, corpo); continue; }   // ping -> pong
      if (op === 0xA) { ws.vivo = true; continue; }
      if (op === 0x1 || op === 0x0) {
        frammenti.push(corpo);
        if (fin) { const testo = Buffer.concat(frammenti).toString('utf8'); frammenti = []; try { messaggio(ws, JSON.parse(testo)); } catch (e) { /* messaggio non valido: ignorato */ } }
      }
    }
  });
  sock.on('close', () => chiudi(ws)); sock.on('error', () => chiudi(ws));
  ws.ping = setInterval(() => { if (!ws.vivo) { sock.destroy(); return; } ws.vivo = false; inviaControllo(ws, 0x9); }, 15000);
}

function chiudi(ws) {
  if (ws.chiuso) return; ws.chiuso = true; clearInterval(ws.ping);
  const c = ws.classe && classi.get(ws.classe);
  if (!c) return;
  c.vigili.delete(ws);
  if (ws.studente && ws.studente.ws === ws) { ws.studente.ws = null; ws.studente.visto = Date.now(); mandaElenco(c); }
}

// ---------------------------------------------------------------- messaggi
function messaggio(ws, m) {
  if (m.t === 'ciao') return ciao(ws, m);
  const c = ws.classe && classi.get(ws.classe); if (!c) return;
  if (ws.ruolo === 'studente') {
    const s = ws.studente;
    if (m.t === 'rapporto') {   // dove si trova lo studente (lezione, sezione, passo), ogni volta che cambia e ogni 2 secondi
      const nuovo = { lezione: m.lezione ?? null, titolo: m.titolo ?? null, sezione: m.sezione ?? null, sezioneNome: m.sezioneNome ?? null, passo: m.passo ?? null, totale: m.totale ?? null, inVR: !!m.inVR, pausa: !!m.pausa, rev: m.rev ?? 0 };
      const cambiato = JSON.stringify(nuovo) !== JSON.stringify(s.rapporto);
      s.rapporto = nuovo; s.visto = Date.now();
      if (cambiato) { mandaElenco(c); for (const v of c.vigili) if (v.osserva === s.id) invia(v, { t: 'rapporto', id: s.id, ...nuovo }); }
    } else if (m.t === 'posa') {   // posizione di testa e mani, solo se qualcuno guarda questo studente
      for (const v of c.vigili) if (v.osserva === s.id) invia(v, { t: 'posa', id: s.id, testa: m.testa, mani: m.mani });
    }
    return;
  }
  // docente / osservatore: solo con la chiave giusta (controllata in 'ciao')
  if (m.t === 'comando' && ws.ruolo === 'docente') {
    const campi = {}; for (const k of ['lezione', 'sezione', 'passo', 'pausa', 'messaggio']) if (k in m.stato) campi[k] = m.stato[k];
    if (m.a) {   // comando per un solo visore
      const s = c.studenti.get(m.a); if (s && s.ws) invia(s.ws, { t: 'stato', stato: { ...c.stato, ...campi, rev: ++c.stato.rev }, soloTu: true });
    } else {
      Object.assign(c.stato, campi); c.stato.rev++;
      for (const s of c.studenti.values()) invia(s.ws, { t: 'stato', stato: c.stato });
      c.stato.messaggio = '';   // il messaggio si mostra una volta sola (chi entra dopo non lo vede)
    }
    mandaElenco(c);
  } else if (m.t === 'osserva') {   // il docente (o la vista incorporata) vuole seguire un solo studente da vicino
    const prima = ws.osserva; ws.osserva = m.id || null;
    for (const id of [prima, ws.osserva]) { const s = id && c.studenti.get(id); if (s && s.ws) invia(s.ws, { t: 'osservato', si: [...c.vigili].some((v) => v.osserva === s.id) }); }
    const s = ws.osserva && c.studenti.get(ws.osserva);
    if (s && s.rapporto) invia(ws, { t: 'rapporto', id: s.id, ...s.rapporto });
  }
}

function ciao(ws, m) {
  const codice = String(m.classe || '').trim();
  if (m.ruolo === 'docente' || m.ruolo === 'osservatore') {
    if (m.chiave !== CHIAVE_DOCENTE) { invia(ws, { t: 'errore', motivo: 'chiave-errata' }); return; }
    const c = classe(codice || CODICE_INIZIALE);   // il docente puo' creare una classe nuova con un codice a scelta
    ws.ruolo = m.ruolo; ws.classe = c.codice; c.vigili.add(ws);
    invia(ws, { t: 'benvenuto', ruolo: ws.ruolo, classe: c.codice, stato: c.stato, lista: elenco(c) });
    return;
  }
  const c = classi.get(codice);
  if (!c) { invia(ws, { t: 'errore', motivo: 'classe-non-trovata' }); return; }
  const id = String(m.id || crypto.randomBytes(4).toString('hex')).slice(0, 40);
  let s = c.studenti.get(id);
  if (!s) { s = { id, nome: String(m.nome || '').slice(0, 30) || `Visore ${++c.contatore}`, ws: null, rapporto: null, visto: Date.now() }; c.studenti.set(id, s); }
  if (s.ws && s.ws !== ws) { try { s.ws.sock.destroy(); } catch (e) { /* ok */ } }   // stesso visore riconnesso: vale l'ultima connessione
  s.ws = ws; s.visto = Date.now(); ws.ruolo = 'studente'; ws.classe = c.codice; ws.studente = s;
  invia(ws, { t: 'benvenuto', ruolo: 'studente', id: s.id, nome: s.nome, classe: c.codice, stato: c.stato });
  mandaElenco(c);
}

// ---------------------------------------------------------------- pagine statiche
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
// Cartelle che non si servono mai (non servono al sito e non vanno mostrate in rete)
const NASCOSTE = new Set(['.git', 'node_modules', 'strumenti', 'sorgenti-3d', '_da_eliminare']);

function servi(req, res) {
  const url = new URL(req.url, 'http://x');
  let rel; try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400).end(); return; }
  if (rel === '/') rel = '/index.html';
  if (rel === '/stato') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ ok: true, classi: [...classi.keys()] })); return; }
  const file = path.resolve(RADICE, '.' + rel);
  const parti = path.relative(RADICE, file).split(path.sep);
  if (parti[0] === '..' || path.isAbsolute(path.relative(RADICE, file)) || parti.some((p) => NASCOSTE.has(p) || p.startsWith('.') && p !== '.nojekyll')) { res.writeHead(404).end('Non trovato'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404).end('Non trovato'); return; }
    // Niente cache: durante la demo si modificano i file e i visori devono sempre avere l'ultima versione
    res.writeHead(200, { 'Content-Type': TIPI[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
}

// ---------------------------------------------------------------- avvio
const usaHttps = CERT && CHIAVE_TLS;
const server = usaHttps ? https.createServer({ cert: fs.readFileSync(CERT), key: fs.readFileSync(CHIAVE_TLS) }, servi) : http.createServer(servi);
server.on('upgrade', (req, sock) => { if (new URL(req.url, 'http://x').pathname === '/classe-ws') apriWebSocket(req, sock); else sock.destroy(); });
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `La porta ${PORTA} e' gia' occupata: chiudi l'altro server oppure usa --porta ${PORTA + 1}` : e); process.exit(1); });
server.listen(PORTA, () => {   // senza indirizzo: ascolta su IPv4 e IPv6 (su Windows "localhost" puo' voler dire ::1)
  const schema = usaHttps ? 'https' : 'http';
  const indirizzi = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log('\n=== Modalita\' classe: server acceso ===');
  console.log(`Cartella del sito: ${RADICE}`);
  console.log(`\nDOCENTE (sul PC):    ${schema}://localhost:${PORTA}/docente.html?chiave=${CHIAVE_DOCENTE}&classe=${CODICE_INIZIALE}`);
  console.log(`VISORE (studente):   ${schema}://localhost:${PORTA}/index.html?classe=${CODICE_INIZIALE}      (con adb reverse, vedi la guida)`);
  for (const ip of indirizzi) console.log(`  stessa rete Wi-Fi:  ${schema}://${ip}:${PORTA}/index.html?classe=${CODICE_INIZIALE}${usaHttps ? '' : '   (senza HTTPS il visore NON entra in VR)'}`);
  console.log(`\nCodice classe: ${CODICE_INIZIALE}    Chiave docente: ${CHIAVE_DOCENTE}    (non darla agli studenti)\nPer fermare: Ctrl+C\n`);
});
// Visori che non danno segni di vita da piu' di 10 secondi: la chiusura vera della connessione la sente il server da solo; qui si pulisce l'elenco
setInterval(() => { for (const c of classi.values()) { let cambiato = false; for (const s of c.studenti.values()) if (s.ws && Date.now() - s.visto > 12000) { try { s.ws.sock.destroy(); } catch (e) { /* ok */ } cambiato = true; } if (cambiato) mandaElenco(c); } }, 5000);
