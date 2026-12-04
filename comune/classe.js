// Modalita' classe, lato visore (e lato "vista del docente"). Si carica SOLO se l'indirizzo ha ?classe=CODICE; senza, non cambia nulla.
//
// Un visore collegato al server di classe (strumenti/classe/server.js) segue il docente:
//   - il docente sceglie lezione, sezione (es. un esperimento) e passo: il visore apre la lezione da solo, senza menu;
//   - il docente puo' mettere in pausa (schermo scuro, comandi fermi) o mandare un messaggio;
//   - il visore dice al docente dove si trova (lezione, sezione, passo, in VR si/no) ogni volta che cambia e ogni 2 secondi.
// Una lezione partecipa con tre funzioni FACOLTATIVE nel suo oggetto esportato (le altre restano comunque seguibili a livello di lezione):
//   statoClasse()        -> { sezione, sezioneNome, passo, totale }   dove si trova lo studente
//   vaiClasse({sezione, passo})                                       porta la lezione a quel punto (passo = numero da 0)
// Le sezioni disponibili per il docente sono elencate in lezione.json ("sezioni": [{ "id", "nome", "passi" }]).
//
// Parametri dell'indirizzo:  classe=CODICE  [server=wss://...]  [nome=Mario]  [id=...]
//   osserva=ID_VISORE&chiave=...  = vista del docente: la stessa lezione sul PC, che segue sezione, passo e sguardo di quel visore.

export async function avviaClasse(P, { codice, server, nome, id, chiave, osserva }) {
  const THREE = P.THREE;
  const osservatore = !!osserva;
  const lezionePer = (percorso) => P.lezioni.find((l) => l.percorso === percorso);

  // ---- identita' del visore: resta uguale se la pagina si ricarica (cosi' il docente lo riconosce) ----
  let mioId = id;
  if (!mioId) { try { mioId = localStorage.getItem('webxr-classe-id'); } catch (e) { /* ok */ } }
  if (!mioId) { mioId = Math.random().toString(16).slice(2, 10); try { localStorage.setItem('webxr-classe-id', mioId); } catch (e) { /* ok */ } }

  const url = server || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/classe-ws`;
  const el = (i) => document.getElementById(i);
  const guida = (html) => { const g = el('guida'); if (g) g.innerHTML = html; };

  // Pagina del visore/studente: tolti i collegamenti ad altre aree; vista del docente: tolta tutta l'interfaccia
  for (const i of ['altre', ...(osservatore ? ['guida', 'pulsanti', 'impostazioni', 'info'] : [])]) { const x = el(i); if (x) x.style.display = 'none'; }

  let ws = null, aperto = false, accolto = false, nomeVisore = nome || null, osservato = false, ultimaRev = -1;
  const schermataAttesa = (righe) => P.pannelloAttesa.imposta(righe);
  const attesa = (testo, colore = '#9ecbff') => schermataAttesa([
    { testo: 'Lezione di classe', dimensione: 64, grassetto: true },
    { testo, dimensione: 44, colore },
    { testo: `Classe ${codice}${nomeVisore ? ' · ' + nomeVisore : ''}`, dimensione: 36, colore: '#9ecbff' },
  ]);
  attesa(osservatore ? 'Vista del docente: in attesa dello studente' : 'In attesa del docente...');
  if (!osservatore) guida('<b>Lezione di classe.</b> Premi «Entra in VR» e attendi: il docente sceglie la lezione.');

  // ---- pausa: sfera scura attorno alla testa + scritta; i comandi sono fermi (P.setPausa) ----
  const sfera = new THREE.Mesh(new THREE.SphereGeometry(2.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0x0a1020, side: THREE.BackSide, transparent: true, opacity: 0.94, depthTest: false, depthWrite: false }));
  sfera.renderOrder = 998; sfera.visible = false; sfera.frustumCulled = false; P.scena.add(sfera);
  const pannelloPausa = new P.PannelloTesto(0.9, 0.3, 768);
  pannelloPausa.imposta([{ testo: 'Pausa', dimensione: 72, grassetto: true }, { testo: 'Il docente ha fermato la lezione. Attendi.', dimensione: 40, colore: '#9ecbff' }]);
  pannelloPausa.mesh.material.depthTest = false; pannelloPausa.mesh.renderOrder = 999; pannelloPausa.mesh.visible = false; P.scena.add(pannelloPausa.mesh);
  const pannelloMsg = new P.PannelloTesto(1.0, 0.3, 1024);
  pannelloMsg.mesh.material.depthTest = false; pannelloMsg.mesh.renderOrder = 999; pannelloMsg.mesh.visible = false; P.scena.add(pannelloMsg.mesh);
  let pausa = false, finoMsg = 0;
  const testa = () => (P.renderer.xr.isPresenting ? P.renderer.xr.getCamera() : P.camera);
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _d = new THREE.Vector3();
  function davantiAlloSguardo(mesh, dist, giu = 0) {
    const t = testa(); t.getWorldPosition(_p); t.getWorldQuaternion(_q);
    _d.set(0, 0, -1).applyQuaternion(_q);
    mesh.position.copy(_p).addScaledVector(_d, dist); mesh.position.y += giu; mesh.quaternion.copy(_q);
  }
  function impostaPausa(si) {
    if (pausa === si) return; pausa = si; P.setPausa(si);
    sfera.visible = si; pannelloPausa.mesh.visible = si;
    if (si) davantiAlloSguardo(pannelloPausa.mesh, 1.2);
  }
  function mostraMessaggio(testo) {
    pannelloMsg.imposta([{ testo: 'Dal docente', dimensione: 36, colore: '#9ecbff' }, { testo, dimensione: 52, grassetto: true }]);
    finoMsg = performance.now() + 9000; pannelloMsg.mesh.visible = true; davantiAlloSguardo(pannelloMsg.mesh, 1.1, 0.25);
  }

  // ---- seguire il docente ----
  let coda = Promise.resolve();
  const applica = (stato) => { coda = coda.then(() => applicaStato(stato)).catch((e) => console.error('classe:', e)); return coda; };
  async function applicaStato(st) {
    if (!osservatore) {
      if (st.messaggio) mostraMessaggio(st.messaggio);
      impostaPausa(!!st.pausa);
    }
    if (!st.lezione) { if (P.lezioneAttiva) P.attesa(); attesa(osservatore ? 'Lo studente non ha ancora aperto una lezione.' : 'In attesa del docente...'); return; }
    const l = lezionePer(st.lezione);
    if (!l) { attesa(`Lezione «${st.lezione}» non trovata su questo visore.`, '#ff9e9e'); return; }
    const cambiata = !P.lezioneAttiva || P.lezioneAttiva.l !== l;
    if (cambiata) {
      guida(`<b>Lezione di classe:</b> ${l.meta.titolo}`);
      await P.apri(l);
      if (P.renderer.xr.isPresenting) P.ricentra();   // si apre davanti allo studente, all'altezza giusta
    }
    const mod = P.lezioneAttiva?.modulo;
    if (st.sezione != null && mod?.vaiClasse) await mod.vaiClasse({ sezione: st.sezione, passo: st.passo ?? 0 });
  }

  // ---- collegamento al server (si riconnette da solo) ----
  let ultimoInvio = '', ultimoTempo = 0;
  const manda = (o) => { if (ws && aperto && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  function connetti() {
    try { ws = new WebSocket(url); } catch (e) { attesa('Indirizzo del server non valido', '#ff9e9e'); return; }
    ws.onopen = () => {
      aperto = true; ultimoInvio = '';
      manda(osservatore ? { t: 'ciao', ruolo: 'osservatore', classe: codice, chiave } : { t: 'ciao', ruolo: 'studente', classe: codice, id: mioId, nome });
    };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'benvenuto') {
        accolto = true;
        if (m.nome) nomeVisore = m.nome;
        if (osservatore) { manda({ t: 'osserva', id: osserva }); attesa('Vista del docente: in attesa dello studente'); }
        else { attesa('Collegato. In attesa del docente...', '#9bffb0'); applica(m.stato); }
      } else if (m.t === 'stato') {
        if (!osservatore) applica(m.stato);
      } else if (m.t === 'osservato') osservato = !!m.si;
      else if (m.t === 'rapporto' && osservatore) applica({ lezione: m.lezione, sezione: m.sezione, passo: m.passo });
      else if (m.t === 'posa' && osservatore) posaStudente = m;
      else if (m.t === 'errore') {
        if (m.motivo === 'classe-non-trovata') { attesa(`La classe ${codice} non esiste ancora: riprovo...`, '#ffd37d'); try { ws.close(); } catch (e) { /* si riconnette da solo */ } }
        else if (m.motivo === 'chiave-errata') attesa('Chiave del docente errata', '#ff9e9e');
      }
    };
    ws.onclose = () => { const eraAccolto = accolto; aperto = false; accolto = false; osservato = false; if (!osservatore && eraAccolto) attesa('Collegamento perso: riprovo...', '#ffd37d'); setTimeout(connetti, 2500); };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* ok */ } };
  }
  connetti();

  // ---- dire al docente dove ci si trova ----
  function rapporto() {
    const lez = P.lezioneAttiva, mod = lez?.modulo;
    const s = (lez && mod?.statoClasse?.()) || {};
    return { t: 'rapporto', lezione: lez?.l.percorso ?? null, titolo: lez?.meta.titolo ?? null, sezione: s.sezione ?? null, sezioneNome: s.sezioneNome ?? null, passo: s.passo ?? null, totale: s.totale ?? null, inVR: P.renderer.xr.isPresenting, pausa };
  }
  if (!osservatore) setInterval(() => {
    const r = rapporto(), txt = JSON.stringify(r), ora = performance.now();
    if (txt !== ultimoInvio || ora - ultimoTempo > 2000) { ultimoInvio = txt; ultimoTempo = ora; manda(r); }
  }, 500);

  // ---- posa (testa e mani) del visore: solo mentre il docente lo sta guardando, 5 volte al secondo ----
  let ultimaPosa = 0;
  const arr = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 1000) / 1000);
  let posaStudente = null;   // (vista del docente) ultima posa ricevuta
  P.ganciFotogramma.push((t) => {
    if (pausa) { davantiAlloSguardo(pannelloPausa.mesh, 1.2); sfera.position.copy(_p); }
    if (finoMsg && performance.now() > finoMsg) { finoMsg = 0; pannelloMsg.mesh.visible = false; }
    if (!osservatore && osservato && aperto && t - ultimaPosa > 0.2) {
      ultimaPosa = t;
      const c = testa(); c.getWorldPosition(_p); c.getWorldQuaternion(_q);
      const mani = (P.controllerXR() || []).filter((x) => x.visible).map((x) => arr(x.getWorldPosition(new THREE.Vector3())));
      manda({ t: 'posa', testa: { p: arr(_p), q: [_q.x, _q.y, _q.z, _q.w] }, mani });
    }
    if (osservatore && posaStudente?.testa) {   // la telecamera del PC si mette dove e' la testa dello studente (con un po' di morbidezza)
      const { p, q } = posaStudente.testa;
      P.camera.position.lerp(_d.set(p[0], p[1], p[2]), 0.35);
      P.camera.quaternion.slerp(_q.set(q[0], q[1], q[2], q[3]), 0.35);
    }
  });
  window.__classe = { get connesso() { return accolto; }, get pausa() { return pausa; }, id: mioId, rapporto };
}
