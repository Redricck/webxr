// Lezione "Dirigi l'orchestra" (musica), ispirata ai simulatori di direzione d'orchestra.
// Il controller e' la bacchetta: i colpi dall'alto verso il basso danno il battito (tempo), la grandezza del gesto da' la
// dinamica (piano/forte). L'orchestra segue il direttore. Interfaccia standard: avvia(ctx), aggiorna(t), chiudi().
//
// File della lezione:
//   gesto.js           dal movimento della bacchetta ai battiti, al tempo e alla dinamica
//   esecuzione.js      la posizione nel brano, l'orchestra che segue, le corone e il punteggio
//   campionatore.js    i suoni dell'orchestra: campioni veri (cartella campioni/), espressione per famiglia
//   sintetizzatore.js  suoni generati in codice (riserva se i campioni non si caricano) e applauso
//   orchestra.js       disposizione dell'orchestra; versione stilizzata di riserva
//   musicisti.js       musicisti e sala modellati in Blender (cartella modelli/)
//   brano.json         le note (arrangiamento dell'Inno alla gioia), la dinamica richiesta, le corone
//   testi.json         tutti i testi
import { FONT } from 'comune/menu.js';

let S = null;   // stato della lezione (tutto quello che chiudi() deve poter togliere)

const PANNELLO = { w: 0.96, h: 0.6, px: 1024 };
const COLORE = { perfetto: '#6fe38a', buono: '#b6e36f', incerto: '#ffd166', fuori: '#ff6b6b', ripartenza: '#9ecbff' };

export default {
  async avvia(ctx) {
    const { THREE, gruppo, scena, audio } = ctx;
    const [brano, testi] = await Promise.all([ctx.leggiJson('brano.json'), ctx.leggiJson('testi.json')]);
    const { RiconoscitoreGesto } = await ctx.importa('./gesto.js');
    const { Esecuzione } = await ctx.importa('./esecuzione.js');
    const { Orchestrale } = await ctx.importa('./campionatore.js');
    const { Orchestra } = await ctx.importa('./orchestra.js');

    S = { ctx, THREE, brano, testi, fase: 'pronto', messaggio: '', aiuto: false, gesti: [new RiconoscitoreGesto(), new RiconoscitoreGesto()],
      dinGesto: 0.4, dinSmussata: 0.4, ultimoBattito: -1, tPrec: null, giudizio: null, tFineApplauso: 0, sfondoPrima: scena.background,
      mouse: null, tastiera: null, anelli: [], bacchette: [], avvisoAudio: false, ultimoDisegno: 0, firma: '' };

    // Ambiente: il laboratorio sparisce, al suo posto il teatro con l'orchestra
    ctx.mostraLaboratorio(false);
    scena.background = new THREE.Color(0x0b0d16);
    S.orch = new Orchestra(gruppo, brano.sezioni);
    S.sint = new Orchestrale(audio, brano.sezioni, { base: new URL('campioni/', import.meta.url).href, versione: new URL(import.meta.url).searchParams.get('v') || '' });
    // Modelli di Blender: arrivano quando sono pronti; se mancano, resta l'orchestra costruita a codice
    const stato = S;
    ctx.importa('./musicisti.js').then(async (m) => {
      const modelli = await m.caricaModelli();
      if (S === stato) S.orch.usaModelli(m, modelli);
    }).catch((e) => console.warn('Modelli di Blender non caricati, uso quella stilizzata:', e));
    S.esec = new Esecuzione(brano, {
      suona: (sez, nota, ritardo, durata, opz) => { S.sint.suona(sez, nota, ritardo, durata, opz); S.orch.nota(sez, durata); },
      rilascia: () => S.sint.rilascia(),
      evento: (nome, dati) => evento(nome, dati),
    });

    // Cruscotto (il "leggio"): un pannello con tempo, dinamica, punti. Si puo' spostare con la presa laterale.
    const canvas = document.createElement('canvas'); canvas.width = PANNELLO.px; canvas.height = Math.round(PANNELLO.px * PANNELLO.h / PANNELLO.w);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PANNELLO.w, PANNELLO.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    mesh.position.set(0, 1.2, -1.0); mesh.rotation.x = -0.4;
    gruppo.add(mesh);
    S.pannello = { canvas, c2d: canvas.getContext('2d'), tex, mesh };

    // Pulsanti
    S.bInizia = ctx.pulsante('Inizia', 0.34, 0.12, new THREE.Vector3(-0.22, 0.62, -0.55), () => inizia(), gruppo, -0.6);
    S.bAiuto = ctx.pulsante('Aiuto', 0.3, 0.12, new THREE.Vector3(0.2, 0.62, -0.55), () => { S.aiuto = !S.aiuto; disegna(true); }, gruppo, -0.6);

    // Bacchetta: in VR e' attaccata ai due controller; sul computer e' un oggetto che segue il mouse
    const faiBacchetta = () => {
      const g = new THREE.Group();
      const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 0.32, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      asta.rotation.x = Math.PI / 2; asta.position.z = -0.16; g.add(asta);
      const manico = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd9a066 }));
      manico.position.z = -0.01; g.add(manico);
      return g;
    };
    for (const c of ctx.controllerXR()) { const b = faiBacchetta(); c.add(b); S.bacchette.push({ c, b }); }
    S.bacchettaDesktop = faiBacchetta(); S.bacchettaDesktop.rotation.x = 0.35; S.bacchettaDesktop.visible = false; gruppo.add(S.bacchettaDesktop);

    // Cerchi che compaiono dove avviene il battito (colore = giudizio)
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.05, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthTest: false }));
      r.renderOrder = 10; r.visible = false; r.userData.vita = 0; gruppo.add(r); S.anelli.push(r);
    }

    // Ingressi del computer: mouse (su e giu') e barra spaziatrice
    S.alMouse = (e) => { S.mouse = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; };
    S.alTasto = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault(); S.tastiera = { t: performance.now() / 1000 };
    };
    addEventListener('pointermove', S.alMouse); addEventListener('keydown', S.alTasto);

    ctx.interazione = { afferrabili: () => [], schede: [mesh] };
    ctx.vista(new THREE.Vector3(0, 1.0, -2.6), 5.0, 0, 0.2);
    ctx.guida(testi.guidaDesktop);
    imposta('pronto');
    disegna(true);
  },

  aggiorna(t) {
    if (!S) return;
    const { THREE, ctx, esec, sint, orch } = S;
    const dt = S.tPrec === null ? 0.016 : Math.min(0.1, Math.max(0, t - S.tPrec)); S.tPrec = t;
    sint.prepara();

    // 1) Gesto: la punta della bacchetta di ogni controller (o il mouse sul computer)
    let battito = null, punto = null;
    if (ctx.inVR()) {
      const p = new THREE.Vector3(), d = new THREE.Vector3();
      S.bacchette.forEach(({ c }, i) => {
        if (!c.visible) return;
        c.getWorldPosition(p); c.getWorldDirection(d);
        const punta = p.clone().addScaledVector(d, -0.3);                      // la bacchetta e' lunga 30 cm davanti al controller
        const b = S.gesti[i].aggiorna(t, punta.y);
        if (b && !battito && t - S.ultimoBattito > 0.22) { battito = b; punto = punta; }
      });
    } else if (S.mouse) {
      const y = 1.45 - (S.mouse.y - 0.5) * 1.3, x = (S.mouse.x - 0.5) * 1.1;   // 100 pixel verso il basso = circa 19 cm di gesto
      S.bacchettaDesktop.visible = true; S.bacchettaDesktop.position.set(x, y - 0.1, -0.45);
      const b = S.gesti[0].aggiorna(t, y);
      if (b) { battito = b; punto = new THREE.Vector3(x, y, -0.55); }
    }
    if (S.tastiera) {                                                         // barra spaziatrice = battito di ampiezza media
      const b = S.gesti[0].registraBattito(S.tastiera.t, 0.24); S.tastiera = null;
      if (!battito) { battito = b; punto = new THREE.Vector3(0, 1.3, -0.55); }
    }
    if (battito) {
      S.ultimoBattito = t; S.dinGesto = battito.dinamica;
      if (S.fase === 'gioco') S.giudizio = null;
    }

    // 2) Esecuzione: l'orchestra segue (solo dopo "Inizia"; prima la bacchetta si puo' provare)
    if (S.fase === 'gioco') {
      esec.aggiorna(dt, t, battito);
      if (esec.stato === 'finale' && S.fase === 'gioco') { /* gestito in evento('fine') */ }
    }
    if (battito) mostraAnello(punto, battito);

    // 3) Suono e immagini
    S.dinSmussata += (S.dinGesto - S.dinSmussata) * Math.min(1, dt * 6);
    sint.impostaDinamica(S.dinSmussata);
    const applaude = S.tFineApplauso > t ? Math.min(1, (S.tFineApplauso - t) / 1.5) * S.forzaApplauso : 0;
    orch.impostaApplauso(applaude);
    orch.anima(t, dt, esec.pos, S.dinSmussata, S.fase === 'gioco' && (esec.stato === 'suona' || esec.stato === 'corona'));
    for (const r of S.anelli) if (r.visible) {                               // i cerchi del battito si allargano e svaniscono
      r.userData.vita += dt; const k = r.userData.vita / 0.5;
      if (k >= 1) { r.visible = false; continue; }
      r.scale.setScalar(1 + k * 1.8); r.material.opacity = 0.9 * (1 - k);
    }
    if (!S.avvisoAudio && S.fase === 'gioco' && audio_spento()) { S.avvisoAudio = true; disegna(true); }
    disegna(false);
  },

  chiudi() {
    if (!S) return;
    removeEventListener('pointermove', S.alMouse); removeEventListener('keydown', S.alTasto);
    for (const { c, b } of S.bacchette) c.remove(b);
    S.sint.chiudi();
    S.ctx.scena.background = S.sfondoPrima;
    S = null;
  },

  /** Per i test automatici: fotografia dello stato. */
  stato() {
    if (!S) return null;
    const e = S.esec;
    return { fase: S.fase, stato: e.stato, pos: e.pos, bpm: e.bpm, bpmObiettivo: e.bpmObiettivo, punti: e.punti, stelle: e.stelle, sintonia: e.sintonia,
      giudizio: e.giudizio, dinamica: S.dinSmussata, chiusura: e.chiusura, musicisti: S.orch.nMusicisti, modelli: S.orch.nModelli, notePronte: !!S.sint.ac, vive: S.sint.vive.size, ...S.sint.diagnosi() };
  },
};

function audio_spento() { return !S.ctx.audio.musicaAttiva; }

// ---------- Logica della lezione ----------
function inizia() {
  S.esec.azzera(); S.sint.fermaTutto();
  S.orch.impostaApplauso(0); S.tFineApplauso = 0;
  for (const g of S.gesti) g.azzera();
  S.fase = 'gioco'; S.giudizio = null; S.aiuto = false; S.dinGesto = 0.4;
  S.bInizia.imposta('normale', 'Ricomincia');
  imposta('attesa');
  S.ctx.audio.suono('click');
  disegna(true);
}

/** Cambia il messaggio principale del cruscotto. */
function imposta(nome) {
  const t = S.testi;
  S.stato = nome;
  S.messaggio = nome === 'pronto' ? (S.ctx.inVR() ? t.pronto : t.prontoDesktop) : t[nome] ?? '';
}

/** Eventi dell'esecuzione (cambio di stato, giudizi, fine). */
function evento(nome, d) {
  if (!S) return;
  switch (nome) {
    case 'conta': imposta('conta'); break;
    case 'attesa': imposta('attesa'); break;
    case 'parti': case 'riparti': imposta('suona'); break;
    case 'ferma': imposta('ferma'); break;
    case 'corona': imposta(d.fine ? 'coronaFine' : 'corona'); break;
    case 'giudizio': S.giudizio = d; if (d.tempo === 'Fuori tempo') S.orch.richiamo(); break;
    case 'fine': {
      S.fase = 'fine'; S.stelleFinali = d.stelle;
      S.messaggio = S.testi.fine[d.stelle] + ' ' + S.testi.fineDettaglio; S.stato = 'fine';
      S.ctx.registraStelle(d.stelle);
      S.forzaApplauso = 0.4 + d.stelle * 0.2; S.tFineApplauso = (S.tPrec ?? 0) + 4.5;
      S.sint.applauso(S.forzaApplauso, 4.5);
      S.ctx.audio.suono(d.stelle > 0 ? 'successo' : 'errore');
      break;
    }
    default: break;
  }
  disegna(true);
}

function mostraAnello(punto, b) {
  const r = S.anelli.find((x) => !x.visible); if (!r || !punto) return;
  let colore = '#ffffff';
  if (S.fase === 'gioco' && S.giudizio) colore = { Perfetto: COLORE.perfetto, Buono: COLORE.buono, Incerto: COLORE.incerto, 'Fuori tempo': COLORE.fuori, Ripartenza: COLORE.ripartenza }[S.giudizio.tempo] || '#ffffff';
  r.material.color.set(colore); r.position.copy(punto); r.userData.vita = 0; r.scale.setScalar(1); r.material.opacity = 0.9; r.visible = true;
  S.ctx.audio.suono('tick');
}

// ---------- Il cruscotto (disegnato su un canvas) ----------
function testoACapo(c, testo, x, y, larghezza, interlinea, max = 5) {
  const parole = testo.split(' '); let riga = '', n = 0;
  for (const p of parole) {
    const prova = riga ? riga + ' ' + p : p;
    if (c.measureText(prova).width > larghezza && riga) { c.fillText(riga, x, y + n * interlinea); n++; riga = p; if (n >= max) return; } else riga = prova;
  }
  if (riga) c.fillText(riga, x, y + n * interlinea);
}
function barra(c, x, y, w, h, valore, colore) {
  c.fillStyle = '#243a5e'; c.fillRect(x, y, w, h);
  c.fillStyle = colore; c.fillRect(x, y, Math.max(0, Math.min(1, valore)) * w, h);
}

function disegna(forza) {
  if (!S) return;
  const e = S.esec, ora = performance.now();
  const dinamica = S.dinSmussata, richiesta = e.dinamicaRichiesta();
  // Si ridisegna solo se cambia qualcosa di visibile (il canvas costa) e al massimo 10 volte al secondo
  const firma = [S.messaggio, S.aiuto, S.fase, e.stato, Math.round(e.bpm), Math.round(e.bpmObiettivo), e.punti, Math.round(dinamica * 25), Math.round(richiesta * 25), Math.round(e.pos * 2), Math.round(e.sintonia * 20), S.giudizio?.tempo, S.giudizio?.dinamica, S.avvisoAudio].join('|');
  if (!forza && (firma === S.firma || ora - S.ultimoDisegno < 100)) return;
  S.firma = firma; S.ultimoDisegno = ora;

  const { c2d: c, canvas, tex } = S.pannello, W = canvas.width, H = canvas.height, t = S.testi;
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(12,22,42,0.94)'; c.beginPath(); if (c.roundRect) c.roundRect(0, 0, W, H, 28); else c.rect(0, 0, W, H); c.fill();
  c.strokeStyle = '#3d6aa8'; c.lineWidth = 4; c.stroke();
  c.textBaseline = 'alphabetic';

  // Intestazione: brano e tempo
  c.font = `bold 30px ${FONT}`; c.fillStyle = '#ffd166'; c.textAlign = 'left'; c.fillText(t.brano, 32, 52);
  c.textAlign = 'right'; c.fillStyle = '#cfe2ff';
  c.fillText(S.fase === 'gioco' && e.bpm > 5 ? `♩ = ${Math.round(e.bpm)}` : '♩ = --', W - 32, 52);

  // Messaggio principale (o aiuto)
  c.textAlign = 'left'; c.fillStyle = '#ffffff'; c.font = `bold 42px ${FONT}`;
  if (S.aiuto) { c.font = `30px ${FONT}`; c.fillStyle = '#cfe2ff'; testoACapo(c, t.aiuto, 32, 110, W - 64, 40, 6); }
  else {
    testoACapo(c, S.messaggio, 32, 112, W - 64, 50, 4);
    if (S.fase === 'fine') {
      c.font = `bold 64px ${FONT}`; c.fillStyle = '#ffd166'; c.textAlign = 'center';
      c.fillText('★'.repeat(S.stelleFinali) + '☆'.repeat(3 - S.stelleFinali), W / 2, 296);
    }
  }

  // Dinamica: scala pp..ff, barra = il tuo gesto, rombo = quanto chiede lo spartito
  const x0 = 200, w0 = W - x0 - 40, y0 = 346;
  c.textAlign = 'left'; c.font = `bold 28px ${FONT}`; c.fillStyle = '#9ecbff'; c.fillText('DINAMICA', 32, y0 + 22);
  barra(c, x0, y0, w0, 28, dinamica, dinamica > richiesta + 0.3 ? '#ff8a6b' : dinamica < richiesta - 0.3 ? '#6bb7ff' : '#4fd1a5');
  c.font = `22px ${FONT}`; c.fillStyle = '#9ecbff'; c.textAlign = 'center';
  t.dinamiche.forEach((n, i) => c.fillText(n, x0 + (i / 5) * w0, y0 + 56));
  if (S.fase === 'gioco' || S.fase === 'pronto') {
    const mx = x0 + richiesta * w0; c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(mx, y0 - 14); c.lineTo(mx + 11, y0 + 14); c.lineTo(mx, y0 + 42); c.lineTo(mx - 11, y0 + 14); c.closePath(); c.fill();
  }

  // Avanzamento nel brano: barra con i punti delle corone
  const yp = 428;
  c.textAlign = 'left'; c.font = `bold 28px ${FONT}`; c.fillStyle = '#9ecbff'; c.fillText('BRANO', 32, yp + 22);
  barra(c, x0, yp, w0, 20, S.fase === 'fine' ? 1 : e.pos / e.lunghezza, '#5aa0ff');
  c.fillStyle = '#ffd166';
  for (const k of S.brano.coroni || []) c.fillRect(x0 + (k.battito / e.lunghezza) * w0 - 2, yp - 6, 4, 32);

  // Punti, giudizio e sintonia
  const yb = 506;
  c.textAlign = 'left'; c.font = `bold 46px ${FONT}`; c.fillStyle = '#ffffff'; c.fillText(`Punti ${e.punti}`, 32, yb + 24);
  if (S.fase === 'gioco' && e.serie > 1) { c.font = `bold 28px ${FONT}`; c.fillStyle = '#6fe38a'; c.fillText(`serie ${e.serie}`, 32, yb + 62); }
  if (S.giudizio && S.fase === 'gioco') {
    const g = S.giudizio, col = { Perfetto: COLORE.perfetto, Buono: COLORE.buono, Incerto: COLORE.incerto, 'Fuori tempo': COLORE.fuori, Ripartenza: COLORE.ripartenza }[g.tempo];
    c.font = `bold 38px ${FONT}`; c.fillStyle = col; c.fillText(g.tempo, 340, yb + 22);
    c.font = `28px ${FONT}`; c.fillStyle = g.dinamica === 'Giusta' ? COLORE.perfetto : COLORE.incerto; c.fillText(g.dinamica, 340, yb + 62);
  }
  c.textAlign = 'right'; c.font = `bold 26px ${FONT}`; c.fillStyle = '#9ecbff'; c.fillText('SINTONIA', W - 32, yb + 14);
  barra(c, W - 32 - 260, yb + 26, 260, 22, e.sintonia, e.sintonia > 0.65 ? '#6fe38a' : e.sintonia > 0.35 ? '#ffd166' : '#ff8a6b');
  if (S.avvisoAudio) { c.textAlign = 'center'; c.font = `24px ${FONT}`; c.fillStyle = '#ffb24a'; c.fillText(t.avvisoAudio, W / 2, H - 14); }
  tex.needsUpdate = true;
}
