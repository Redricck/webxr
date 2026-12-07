// Piattaforma delle lezioni VR: la parte FISSA e collaudata, uguale per tutte le materie e tutti gli autori.
// Fa tutto cio' che non dipende dalla lezione: scena e luci, controller e mouse, menu iniziale generato da catalogo.json,
// barra Ricentra/Menu/rotellina, pannello Impostazioni, pannello Info (autore, licenza, stato), audio, progressi (stelle).
//
// Una lezione e' una cartella con `lezione.json` (dati) e `lezione.js` (codice). Vedi GUIDA-AUTORI.md.
//   lezione.js:  export default { async avvia(ctx), aggiorna(t), chiudi() }
//   `ctx` e' quello che la piattaforma da' alla lezione (vedi `creaContesto` piu' sotto).
// Due aree, ciascuna con il suo catalogo.json:
//   lezioni/   = lezioni approvate (revisionate dal docente richiedente e da Riccardo): menu degli studenti
//   sviluppo/  = lezioni in via di sviluppo, NON approvate: non appaiono nel menu degli studenti
import * as THREE from 'three';
import { rilevaSupportoXR, creaPulsanteXR, spostaVerticale } from './xr-supporto.js';
import { GestoreControllerXR, ControlliDesktop } from './controller.js';
import { PannelloTesto } from './pannello.js';
import { creaVisualiInput, manoSenzaGiunti } from './mani.js';
import { Audio } from './audio.js';
import { Impostazioni } from './impostazioni.js';
import { Pulsante3D, premi } from './menu.js';
import { creaLaboratorio } from './laboratorio.js';
import { BANCO, PAVIMENTO_SEDUTO, SEDIA, caricaBanco, caricaSedia, preparaCassetti } from './banco.js';
import { unisciStatici } from './unisci.js';
import { Istanziatore } from './istanze.js';
import { GLTFLoader } from 'comune/lib/three/jsm/loaders/GLTFLoader.js';

const AUTORE_PIATTAFORMA = 'Riccardo Callà';
const OCCHI_BANCO = new THREE.Vector3(0, 1.8, 0);   // dove guardano pannelli e pulsanti attorno al banco (occhi da seduti)

/**
 * Avvia la piattaforma.
 * @param versione  numero di versione mostrato in Impostazioni (serve anche a evitare file vecchi in cache)
 * @param area      'lezioni' (studenti) oppure 'sviluppo' (bozze non approvate)
 */
export async function avviaPiattaforma({ versione, area = 'lezioni' }) {
  const inSviluppo = area === 'sviluppo';
  const RIGA_INFO = `Lezioni VR · v${versione}${inSviluppo ? ' · AREA SVILUPPO' : ''}`;

  // --- Catalogo e dati delle lezioni (testi e dati stanno nei JSON, non nel codice) ---
  // La pagina principale (area 'lezioni') mostra anche le lezioni in sviluppo (colore rosato = bozza non approvata);
  // l'area sviluppo mostra solo quelle in sviluppo.
  const aree = inSviluppo ? ['sviluppo'] : ['lezioni', 'sviluppo'];
  const leggi = async (url) => (await fetch(`${url}?v=${versione}`)).json();
  const lezioni = [];
  let catalogo = { materie: [] };
  for (const a of aree) {
    const dirArea = new URL(`./${a}/`, new URL('../', import.meta.url));   // la cartella "lezioni/" o "sviluppo/" accanto a comune/
    const cat = await leggi(new URL('catalogo.json', dirArea).href);
    for (const m of cat.materie || []) if (!catalogo.materie.some((x) => x.id === m.id)) catalogo.materie.push(m);
    for (const percorso of cat.lezioni || []) {
      try {
        const base = new URL(`${percorso}/`, dirArea);
        const meta = await leggi(new URL('lezione.json', base).href);
        lezioni.push({ percorso, base, meta, area: a });
      } catch (e) { console.warn('Lezione non caricabile:', percorso, e); }
    }
  }

  // --- Renderer, scena, camera ---
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.xr.enabled = true;
  renderer.localClippingEnabled = true;   // piani di taglio per materiale (es. acqua che resta orizzontale in una provetta inclinata)
  // Fluidita' sul visore (v2.16): l'immagine di rendering resta quella consigliata dal visore (1.0; prima era 1.3, cioe' il 69% di
  // pixel in piu' da disegnare a ogni fotogramma) e i bordi dell'immagine, che l'occhio vede sfocati dalle lenti, si disegnano
  // a risoluzione ridotta (foveation). Il centro, dove si leggono i pannelli, resta nitido.
  // Se il testo sembrasse poco nitido: FATTORE_VR = 1.15; se il visore scattasse ancora: FOVEATION = 1.
  const FATTORE_VR = 1.0, FOVEATION = 0.5;
  renderer.xr.setFramebufferScaleFactor(FATTORE_VR); renderer.xr.setFoveation(FOVEATION);
  document.body.appendChild(renderer.domElement);
  const scena = new THREE.Scene();
  scena.background = new THREE.Color(0x0f1a2e);
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 50);
  camera.position.set(0, 1.6, 0.6);   // vista desktop; in VR la camera la muove il visore
  scena.add(new THREE.HemisphereLight(0xeaf2ff, 0x3a3f58, 1.25));
  const luce = new THREE.DirectionalLight(0xfff2de, 1.7); luce.position.set(1.5, 3, 2); scena.add(luce);
  const luceFredda = new THREE.DirectionalLight(0x8fb8ff, 0.5); luceFredda.position.set(-2, 1.5, -1); scena.add(luceFredda);
  const laboratorio = creaLaboratorio();   // sfondo comune: stanza di laboratorio (una lezione puo' nasconderlo con ctx.mostraLaboratorio(false))
  scena.add(laboratorio);
  // Da seduti il pavimento del laboratorio sta a 0,60 m (vedi comune/banco.js): la stanza si vede come la vede chi e' seduto
  laboratorio.addEventListener('pronto', () => unisciStatici(laboratorio));   // stanza + arredi di Blender fusi in poche mesh (fluidita')

  const guida = (html) => { const g = document.getElementById('guida'); if (g) g.innerHTML = html; };   // testo di aiuto per il desktop
  let vistaDesktop = null;
  const audio = new Audio();
  for (const ev of ['pointerdown', 'keydown', 'click']) addEventListener(ev, () => audio.sblocca());

  // --- Pulsanti 3D ---
  const tuttiPiattaforma = [];   // pulsanti della piattaforma (menu, barra, impostazioni): sempre registrati
  function nuovoPulsante(lista, testo, w, h, pos, azione, gruppo, inclina = 0) {
    const p = new Pulsante3D(testo, w, h, azione);
    p.mesh.position.copy(pos); p.mesh.rotation.x = inclina;
    gruppo.add(p.mesh); lista.push(p.mesh);
    return p;
  }
  const pulsante = (...a) => nuovoPulsante(tuttiPiattaforma, ...a);

  // --- Progressi (stelle), solo nel browser ---
  const CHIAVE_PROGRESSI = 'webxr-progressi';
  const leggiProgressi = () => { try { return JSON.parse(localStorage.getItem(CHIAVE_PROGRESSI) || '{}'); } catch (e) { return {}; } };
  const salvaProgresso = (id, stelle) => {
    const p = leggiProgressi(); if ((p[id] || 0) >= stelle) return;
    p[id] = stelle; try { localStorage.setItem(CHIAVE_PROGRESSI, JSON.stringify(p)); } catch (e) { /* ok */ }
  };
  const idLezione = (l) => `${l.area}/${l.percorso}`;

  // =====================================================================================
  // MENU INIZIALE a due livelli, generato da catalogo.json:
  //   1) pagina di partenza: si sceglie la MATERIA
  //   2) esperienze della materia, ognuna con la scritta "titolo - codice autore"
  // Sotto c'e' sempre la riga di navigazione:  Indietro | Impostazioni | Avanti
  // (le liste lunghe si sfogliano a pagine di PER_PAGINA voci)
  // =====================================================================================
  const gruppoMenu = new THREE.Group(); scena.add(gruppoMenu);
  gruppoMenu.position.set(0, 1.55, -1.05);
  const locale = (x, y, z) => new THREE.Vector3(x, y, z).sub(gruppoMenu.position);   // coordinate "di scena" -> locali al menu
  const titolo = new PannelloTesto(1.0, 0.58, 1024);
  titolo.imposta([
    { testo: inSviluppo ? 'Area sviluppo' : 'Lezioni VR', dimensione: 84, grassetto: true, colore: inSviluppo ? '#ffb24a' : '#ffffff' },
    ...(inSviluppo ? [{ testo: 'Lezioni NON approvate: solo per prove, non per gli studenti', dimensione: 34, colore: '#ffb24a' }] : []),
    { testo: 'Grilletto: premi un pulsante, prendi un oggetto', dimensione: 34, colore: '#9ecbff' },
    { testo: 'Presa laterale: prendi un blocco o una scheda', dimensione: 34, colore: '#9ecbff' },
    { testo: 'Levetta: avvicina/allontana e ruota. Tasto A/B (X/Y): ricentra', dimensione: 34, colore: '#9ecbff' },
    { testo: 'Mani nude: tocca i pulsanti col dito; pizzica (pollice+indice) per afferrare, pollice+medio per i blocchi', dimensione: 30, colore: '#7dffc0' },
    { testo: 'Mani: palmo verso il viso = menu del polso', dimensione: 30, colore: '#7dffc0' },
  ]);
  // Dashboard in tre colonne (richiesta di Riccardo dopo la prova sul Pico 4, v2.21): testo a sinistra, pulsanti al centro,
  // Impostazioni a destra (vedi posizionaPannelloImp). Le colonne laterali sono girate verso gli occhi, cosi' si leggono bene.
  titolo.mesh.position.copy(locale(-0.86, 1.2, -0.86)); titolo.mesh.rotation.y = 0.55; titolo.mesh.scale.setScalar(0.78);
  gruppoMenu.add(titolo.mesh);

  const PER_PAGINA = 4;
  const materie = catalogo.materie || [];
  const ordine = [...materie.map((m) => m.id), ...lezioni.map((l) => l.meta.materia)].filter((v, i, a) => a.indexOf(v) === i);
  const nomeMateria = (id) => materie.find((m) => m.id === id)?.nome || id;
  const dellaMateria = (id) => lezioni.filter((l) => l.meta.materia === id);

  const intestMenu = new PannelloTesto(0.7, 0.07, 768);   // titoletto della schermata ("Scegli la materia" / "Scienze")
  intestMenu.mesh.position.copy(locale(0, 1.585, -1.0)); gruppoMenu.add(intestMenu.mesh);
  const vuotoMenu = new PannelloTesto(0.7, 0.14, 768);
  vuotoMenu.imposta([{ testo: 'Nessuna esperienza in questa materia, per ora.', dimensione: 40, colore: '#9ecbff' }]);
  vuotoMenu.mesh.position.copy(locale(0, 1.45, -1.0)); gruppoMenu.add(vuotoMenu.mesh);
  // Quattro pulsanti riusati per le voci della pagina corrente (materie oppure esperienze)
  const vociMenu = [];
  for (let i = 0; i < PER_PAGINA; i++) {
    vociMenu.push(pulsante('', 0.7, 0.15, locale(0, 1.47 - i * 0.165, -1.0), () => {}, gruppoMenu));
  }
  // Riga di navigazione: sempre nello stesso punto
  const Y_NAV = 0.8;
  const bIndietro = pulsante('', 0.19, 0.12, locale(-0.26, Y_NAV, -1.0), () => menuIndietro(), gruppoMenu);
  const bAvanti = pulsante('', 0.19, 0.12, locale(0.26, Y_NAV, -1.0), () => menuAvanti(), gruppoMenu);
  const bImpostazioni = new Pulsante3D('Impostazioni', 0.31, 0.12, () => apriImpostazioni(), 'ingranaggio');   // la rotellina sta nel menu di navigazione
  bImpostazioni.mesh.position.copy(locale(0, Y_NAV, -1.0)); gruppoMenu.add(bImpostazioni.mesh); tuttiPiattaforma.push(bImpostazioni.mesh);
  // Riga discreta con nome e versione in fondo al menu (e nella pagina, vedi index.html)
  const rigaInfoMenu = new PannelloTesto(0.62, 0.06, 768);
  rigaInfoMenu.imposta([{ testo: RIGA_INFO, dimensione: 30, colore: '#9ecbff' }]);
  rigaInfoMenu.mesh.position.copy(locale(0, Y_NAV - 0.12, -1.0)); gruppoMenu.add(rigaInfoMenu.mesh);
  document.getElementById('info') && (document.getElementById('info').textContent = RIGA_INFO);
  // Maniglia per spostare il menu (v2.24, richiesta di Riccardo): con le mani il pizzico sui pulsanti li preme; per spostare
  // il menu si pizzica (o si prende col grilletto) questa barra, che non e' un pulsante: il controller la tratta come un blocco
  const maniglia = new PannelloTesto(0.62, 0.075, 768);
  maniglia.imposta([{ testo: '✥  pizzica qui per spostare il menu  ✥', dimensione: 38, colore: '#cfe2ff' }]);
  maniglia.mesh.position.copy(locale(0, 1.67, -1.0)); gruppoMenu.add(maniglia.mesh);   // sopra il titoletto: sempre in vista, anche col banco davanti

  // Dove siamo: { materia: null } = pagina di partenza (scelta della materia); { materia: 'scienze' } = esperienze di quella materia
  const posMenu = { materia: null, pagina: 0 };
  const elementiMenu = () => posMenu.materia === null
    ? ordine.map((id) => ({ testo: nomeMateria(id), stato: 'normale', azione: () => apriMateria(id) }))
    : dellaMateria(posMenu.materia).map((l) => ({ testo: `${l.meta.titolo} - ${l.meta.codiceAutore}`, stato: l.area === 'sviluppo' ? 'spento' : 'normale', azione: () => avviaLezione(l) }));
  const nPagine = () => Math.max(1, Math.ceil(elementiMenu().length / PER_PAGINA));
  function apriMateria(id) { posMenu.materia = id; posMenu.pagina = 0; aggiornaMenu(); }
  function menuIndietro() {
    if (posMenu.pagina > 0) posMenu.pagina--;
    else if (posMenu.materia !== null) { posMenu.pagina = Math.floor(ordine.indexOf(posMenu.materia) / PER_PAGINA); posMenu.materia = null; }   // dalla prima pagina di una materia si torna alle materie
    aggiornaMenu();
  }
  function menuAvanti() { if (posMenu.pagina < nPagine() - 1) { posMenu.pagina++; aggiornaMenu(); } }
  function aggiornaMenu() {
    const el = elementiMenu(), np = nPagine();
    posMenu.pagina = Math.min(posMenu.pagina, np - 1);
    const pag = np > 1 ? `  ·  ${posMenu.pagina + 1}/${np}` : '';
    intestMenu.imposta([{ testo: (posMenu.materia === null ? 'SCEGLI LA MATERIA' : nomeMateria(posMenu.materia).toUpperCase()) + pag, dimensione: 38, grassetto: true, colore: '#ffd166' }]);
    vociMenu.forEach((v, i) => {
      const e = el[posMenu.pagina * PER_PAGINA + i];
      v.mesh.visible = !!e;
      if (e) { v.mesh.userData.azione = e.azione; v.imposta(e.stato, e.testo); }
    });
    vuotoMenu.mesh.visible = !el.length;
    const primaPagina = posMenu.pagina === 0;
    bIndietro.imposta(primaPagina && posMenu.materia === null ? 'disattivo' : 'normale', primaPagina && posMenu.materia !== null ? '◀ Materie' : '◀ Indietro');
    bAvanti.imposta(posMenu.pagina >= np - 1 ? 'disattivo' : 'normale', 'Avanti ▶');
  }
  aggiornaMenu();
  // v2.22: anche nel menu si sta seduti al banco (richiesta di Riccardo: "sembro seduto per terra"). Il menu sta DIETRO il banco,
  // un po' piu' piccolo e piu' in alto, cosi' il bordo del banco non ne copre la parte bassa (riga Indietro/Impostazioni/Avanti).
  const MENU_POS = new THREE.Vector3(0, 2.23, -1.3), MENU_SCALA = 0.9;
  const IMP_MENU = new THREE.Vector3(1.0, 1.78, -0.72);   // dove si aprono le Impostazioni dal menu (centro del pannello)
  const mettiMenu = () => { gruppoMenu.position.copy(MENU_POS); gruppoMenu.rotation.set(0, 0, 0); gruppoMenu.scale.setScalar(MENU_SCALA); };
  mettiMenu();

  // =====================================================================================
  // BARRA FISSA nelle lezioni: Ricentra, Menu, rotellina (le lezioni non devono rifarli)
  // =====================================================================================
  const barra = new THREE.Group(); scena.add(barra); barra.visible = false;
  // v2.22: i tre pulsanti formano UN blocco che si gira tutto insieme verso gli occhi (prima giravano uno per uno e si sovrapponevano)
  const bloccoBarra = new THREE.Group(); bloccoBarra.position.set(0.72, 0.7, -0.5); barra.add(bloccoBarra);
  pulsante('Ricentra', 0.24, 0.12, new THREE.Vector3(-0.22, 0, 0), () => controller.richiediRicentra(), bloccoBarra).mesh.userData.barra = true;   // userData.barra: i test automatici non li premono
  pulsante('Menu', 0.2, 0.12, new THREE.Vector3(0.04, 0, 0), () => tornaAlMenu(), bloccoBarra).mesh.userData.barra = true;

  // Il blocco della barra si gira sempre verso gli occhi: le scritte si leggono intere da qualunque punto (v2.21-2.22)
  const _occhi = new THREE.Vector3();
  function giraBarra() {
    (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera).getWorldPosition(_occhi);
    bloccoBarra.lookAt(_occhi);
    if (comandiSedia.visible) comandiSedia.lookAt(_occhi);
  }

  // =====================================================================================
  // COMANDI DELLA SEDUTA (v2.23, richiesta di Riccardo): guardando in basso, a destra della sedia, quattro tasti:
  // sedia su/giu' (la stessa regolazione "Sedia" delle Impostazioni) e posto avanti/indietro rispetto al banco.
  // Avanti c'e' un limite: il bordo del banco resta almeno 12 cm davanti agli occhi (come il busto contro un tavolo vero).
  // =====================================================================================
  const POSTO_MIN = -0.3, POSTO_MAX = 0.08, PASSO_POSTO = 0.04;
  const comandiSedia = new THREE.Group(); comandiSedia.visible = false; scena.add(comandiSedia);
  const bSedia = {};
  bSedia.stato = pulsante('Sedia', 0.27, 0.06, new THREE.Vector3(0, 0.075, 0), () => {}, comandiSedia);
  pulsante('▲ su', 0.13, 0.07, new THREE.Vector3(-0.07, 0, 0), () => cambiaAlza(0.05), comandiSedia);
  pulsante('▼ giù', 0.13, 0.07, new THREE.Vector3(-0.07, -0.08, 0), () => cambiaAlza(-0.05), comandiSedia);
  pulsante('▲ avanti', 0.13, 0.07, new THREE.Vector3(0.07, 0, 0), () => cambiaPosto(PASSO_POSTO), comandiSedia);
  pulsante('▼ indietro', 0.13, 0.07, new THREE.Vector3(0.07, -0.08, 0), () => cambiaPosto(-PASSO_POSTO), comandiSedia);
  /** Avvicina (d > 0) o allontana lo studente dal banco: si sposta il riferimento del visore lungo la profondita' della scena. */
  function cambiaPosto(d) {
    const v = Math.round((imp.get('posto') + d) * 100) / 100;
    if (v > POSTO_MAX + 1e-6 || v < POSTO_MIN - 1e-6) { audio.suono('errore'); return; }
    imp.imposta('posto', v); aggiornaImp(); audio.suono('tick');
    const rif = renderer.xr.getReferenceSpace();
    if (rif && renderer.xr.isPresenting) renderer.xr.setReferenceSpace(rif.getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: 0, z: d })));
    else if (vistaDesktop) { vistaDesktop.raggio = Math.max(0.3, vistaDesktop.raggio - d); vistaDesktop._aggiornaCamera(); }   // sul computer: la vista si avvicina
  }

  // =====================================================================================
  // MENU DEL POLSO (solo con le mani nude): palmo rivolto agli occhi = compaiono Menu, Impostazioni, Ricentra
  // sopra il palmo; si toccano con l'indice dell'altra mano (o si puntano col raggio e si pizzica).
  // =====================================================================================
  const menuPolso = new THREE.Group(); scena.add(menuPolso); menuPolso.visible = false;
  pulsante('Menu', 0.09, 0.05, new THREE.Vector3(-0.095, 0, 0), () => tornaAlMenu(), menuPolso);
  aggiungiRotellina(menuPolso, new THREE.Vector3(0, 0, 0), 0, 0.05);
  pulsante('Ricentra', 0.09, 0.05, new THREE.Vector3(0.095, 0, 0), () => controller.richiediRicentra(), menuPolso);
  menuPolso.traverse((o) => { o.renderOrder = 25; });
  function aggiornaMenuPolso() {
    const m = controller.palmoVersoTesta(menuPolso.visible ? 0.45 : 0.75);
    if (!m || !renderer.xr.isPresenting) { menuPolso.visible = false; return; }
    const bersaglio = new THREE.Vector3().copy(m.palmo).addScaledVector(m.normale, 0.13);
    if (!menuPolso.visible) menuPolso.position.copy(bersaglio); else menuPolso.position.lerp(bersaglio, 0.35);
    menuPolso.visible = true;
    const testa = camera.getWorldPosition(new THREE.Vector3());
    menuPolso.lookAt(testa);
  }

  // =====================================================================================
  // IMPOSTAZIONI (rotellina): audio, volumi, posizione, distanza, altezza, input
  // =====================================================================================
  // Le impostazioni sono comuni a tutte le lezioni. Alla prima apertura si copiano quelle gia' scelte in scienze-vr.
  try { if (!localStorage.getItem('webxr-impostazioni') && localStorage.getItem('scienze-vr-impostazioni')) localStorage.setItem('webxr-impostazioni', localStorage.getItem('scienze-vr-impostazioni')); } catch (e) { /* ok */ }
  const imp = new Impostazioni('webxr-impostazioni', { audio: true, volMusica: 0.6, volEffetti: 0.8, seduto: true, distanza: 'normale', input: 'auto', alza: 0, sedia: 0, posto: 0, nitidezza: 'normale' });
  let alBanco = false;   // true durante una lezione al banco (ctx.banco): si sta sempre seduti e l'altezza si regola con la sedia
  const DISTANZE = { vicino: 0.5, normale: 0, lontano: -0.3 };
  const gruppoImp = new THREE.Group(); scena.add(gruppoImp); gruppoImp.visible = false;
  const Z_IMP = -0.8;
  const titoloImp = new PannelloTesto(0.5, 0.1, 512);
  titoloImp.imposta([{ testo: 'Impostazioni', dimensione: 60, grassetto: true }]);
  titoloImp.mesh.position.set(0, 1.86, Z_IMP); gruppoImp.add(titoloImp.mesh);
  const statoMani = new PannelloTesto(0.5, 0.22, 512);   // diagnosi dell'hand tracking
  statoMani.mesh.position.set(0, 0.74, Z_IMP); gruppoImp.add(statoMani.mesh);
  const rigaImp = (i) => 1.74 - i * 0.115;
  const bImp = {};
  const pressImp = (testo, w, x, riga, azione) => pulsante(testo, w, 0.1, new THREE.Vector3(x, rigaImp(riga), Z_IMP), azione, gruppoImp);
  const pc = (v) => Math.round(v * 100) + '%';
  function aggiornaImp() {
    const on = imp.get('audio');
    bImp.audio.imposta(on ? 'normale' : 'spento', on ? 'Audio: sì' : 'Audio: no');
    bImp.musica.imposta('disattivo', 'Musica ' + pc(imp.get('volMusica')));
    bImp.effetti.imposta('disattivo', 'Effetti ' + pc(imp.get('volEffetti')));
    bImp.posizione.imposta(alBanco ? 'disattivo' : 'normale', alBanco ? 'Seduto al banco' : imp.get('seduto') ? 'Posizione: seduto' : 'Posizione: in piedi');
    bImp.distanza.imposta(alBanco ? 'disattivo' : 'normale', alBanco ? 'Dist.: banco' : 'Dist.: ' + imp.get('distanza'));
    bImp.nitidezza.imposta('normale', 'Nitid.: ' + imp.get('nitidezza') + (bImp.nitidezzaSubito === false ? '*' : ''));
    const modo = imp.get('input');
    bImp.mani.imposta(modo === 'auto' ? 'normale' : 'selezionato', 'Input: ' + { auto: 'auto', mani: 'solo mani', controller: 'solo controller' }[modo]);
    const cm = Math.round((alBanco ? imp.get('sedia') : imp.get('alza')) * 100);
    bImp.alza.imposta('disattivo', (alBanco ? 'Sedia ' : 'Altezza ') + (cm > 0 ? '+' : '') + cm + ' cm');
    audio.impostaAttivo(on); audio.impostaVolumi(imp.get('volMusica'), imp.get('volEffetti'));
    controller.modoInput = modo; visuali.visibili = modo !== 'controller'; visuali.modoInput = modo;
    // Seduto: occhi "virtuali" a 1,8 m, cosi' i contenuti stanno poco sotto lo sguardo. In piedi: altezza reale.
    // Al banco si e' sempre seduti, alla distanza del banco, e l'altezza la decide la sedia (non l'altezza generale dell'app).
    const seduto = alBanco || imp.get('seduto');
    controller.opzioniRicentra.altezzaFissa = seduto ? 1.8 : null;
    controller.opzioniRicentra.altezzaMinima = seduto ? 0 : 1.2;
    controller.opzioniRicentra.alza = alBanco ? -imp.get('sedia') : imp.get('alza');
    controller.opzioniRicentra.avanti = alBanco ? imp.get('posto') : DISTANZE[imp.get('distanza')];
    laboratorio.position.y = seduto ? PAVIMENTO_SEDUTO : 0;   // da seduti si vede la stanza come la vede chi e' seduto
    if (sediaAttiva) {
      sediaAttiva.userData.seduta.position.y = imp.get('sedia');   // la seduta sale/scende con lo studente
      sediaAttiva.position.z = SEDIA.z - imp.get('posto');          // e la sedia va avanti/indietro con lui
    }
    // Comandi della seduta: a destra della sedia, all'altezza della mano appoggiata, seguono sedia e posto
    comandiSedia.visible = alBanco;
    comandiSedia.position.set(0.36, PAVIMENTO_SEDUTO + 0.66 + imp.get('sedia'), SEDIA.z - 0.08 - imp.get('posto'));
    const cmS = Math.round(imp.get('sedia') * 100), cmP = Math.round(imp.get('posto') * 100), seg = (n) => (n > 0 ? '+' : '') + n;
    bSedia.stato.imposta('disattivo', `Sedia ${seg(cmS)} · Posto ${seg(cmP)}`);
  }
  const cambiaVol = (nome, d) => { imp.imposta(nome, Math.min(1, Math.max(0, Math.round((imp.get(nome) + d) * 10) / 10))); aggiornaImp(); audio.suono('tick'); };
  bImp.audio = pressImp('Audio', 0.5, 0, 0, () => { audio.sblocca(); imp.imposta('audio', !imp.get('audio')); aggiornaImp(); audio.suono('click'); });
  pressImp('−', 0.1, -0.2, 1, () => cambiaVol('volMusica', -0.1)); bImp.musica = pressImp('Musica', 0.3, 0, 1, () => {}); pressImp('+', 0.1, 0.2, 1, () => cambiaVol('volMusica', 0.1));
  pressImp('−', 0.1, -0.2, 2, () => cambiaVol('volEffetti', -0.1)); bImp.effetti = pressImp('Effetti', 0.3, 0, 2, () => {}); pressImp('+', 0.1, 0.2, 2, () => cambiaVol('volEffetti', 0.1));
  bImp.posizione = pressImp('Posizione', 0.5, 0, 3, () => { if (alBanco) return; imp.imposta('seduto', !imp.get('seduto')); aggiornaImp(); });
  // Altezza dei contenuti: si applica subito (solo in su/giu', la vista non si gira) e resta salvata.
  // Al banco la stessa riga regola la SEDIA: ▲ alza lo studente (il banco sembra piu' basso), ▼ lo abbassa. Stanza, banco e
  // pannelli restano fermi tra loro: cambia solo l'altezza degli occhi rispetto al banco, come su una sedia vera.
  const cambiaAlza = (d) => {
    if (alBanco) {
      const v = Math.round((imp.get('sedia') + d) * 100) / 100; if (Math.abs(v) > 0.25) return;
      imp.imposta('sedia', v); aggiornaImp(); spostaVerticale(renderer, -d); audio.suono('tick'); return;
    }
    const v = Math.round((imp.get('alza') + d) * 100) / 100; if (Math.abs(v) > 0.5) return; imp.imposta('alza', v); aggiornaImp(); spostaVerticale(renderer, d); audio.suono('tick');
  };
  pressImp('▼', 0.1, -0.2, 4, () => cambiaAlza(-0.05)); bImp.alza = pressImp('Altezza', 0.3, 0, 4, () => {}); pressImp('▲', 0.1, 0.2, 4, () => cambiaAlza(0.05));
  // Nitidezza (v2.24): "alta" disegna l'immagine a risoluzione piu' alta (testi meno sgranati, es. in Wolvic) e senza
  // foveation; costa di piu' al visore. Il browser la cambia solo all'ingresso in VR: se si e' gia' dentro vale dal prossimo.
  const applicaNitidezza = () => {
    if (renderer.xr.isPresenting) return false;
    const alta = imp.get('nitidezza') === 'alta';
    renderer.xr.setFramebufferScaleFactor(alta ? 1.35 : FATTORE_VR); renderer.xr.setFoveation(alta ? 0 : FOVEATION); return true;
  };
  applicaNitidezza();
  renderer.xr.addEventListener('sessionend', () => { bImp.nitidezzaSubito = applicaNitidezza(); aggiornaImp(); });
  bImp.nitidezza = pressImp('Nitidezza', 0.24, 0.13, 5, () => { imp.imposta('nitidezza', imp.get('nitidezza') === 'alta' ? 'normale' : 'alta'); bImp.nitidezzaSubito = applicaNitidezza(); aggiornaImp(); audio.suono('tick'); });
  bImp.distanza = pressImp('Distanza', 0.24, -0.13, 5, () => { const o = Object.keys(DISTANZE); imp.imposta('distanza', o[(o.indexOf(imp.get('distanza')) + 1) % o.length]); aggiornaImp(); });
  bImp.mani = pressImp('Input', 0.5, 0, 6, () => { const o = ['auto', 'mani', 'controller']; imp.imposta('input', o[(o.indexOf(imp.get('input')) + 1) % 3]); aggiornaImp(); });
  pressImp('Ricentra', 0.18, -0.2, 7, () => controller.richiediRicentra());
  pressImp('Info', 0.18, 0, 7, () => { aggiornaInfo(); pannelloInfo.mesh.visible = !pannelloInfo.mesh.visible; });
  pressImp('Chiudi', 0.18, 0.2, 7, () => { gruppoImp.visible = false; });
  // Sfondo scuro del pannello (si puo' afferrare ovunque con la presa laterale per spostarlo)
  const sfondoImp = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.42), new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.8 }));
  sfondoImp.position.set(0, 1.26, Z_IMP - 0.01); gruppoImp.add(sfondoImp);
  for (const f of gruppoImp.children) f.position.sub(new THREE.Vector3(0, 1.4, Z_IMP));   // origine del gruppo = centro del pannello

  gruppoImp.traverse((o) => { o.renderOrder = 20; });   // il pannello sta sopra a tutto (anche alle etichette delle lezioni, che ignorano la profondita')

  gruppoImp.traverse((o) => { o.renderOrder = 20; });   // il pannello sta sopra a tutto (anche alle etichette delle lezioni, che ignorano la profondita')
  sfondoImp.renderOrder = 19;   // lo sfondo si disegna sempre prima dei pulsanti (altrimenti, a certi angoli, ai loro angoli si vede la scena dietro)
  // Il pannello si apre davanti allo sguardo, poi resta fermo e si puo' spostare
  const _cp = new THREE.Vector3(), _cq = new THREE.Quaternion(), _dir = new THREE.Vector3(), _asseY = new THREE.Vector3(0, 1, 0);
  function posizionaPannelloImp() {
    if (gruppoMenu.visible) {   // dal menu principale: colonna di destra della dashboard, accanto ai pulsanti (non sopra)
      gruppoMenu.updateMatrixWorld();
      // v2.22: accanto al banco, a destra (fuori dal piano: il bordo del banco non lo copre), girato verso gli occhi
      gruppoImp.position.copy(IMP_MENU).sub(MENU_POS).divideScalar(MENU_SCALA).applyMatrix4(gruppoMenu.matrixWorld);
      gruppoImp.quaternion.copy(gruppoMenu.quaternion).multiply(_cq.setFromAxisAngle(_asseY, -0.9));
      gruppoImp.scale.setScalar(0.65 * gruppoMenu.scale.x / MENU_SCALA);
      return;
    }
    const cam = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera;   // in VR serve la camera del visore
    cam.getWorldPosition(_cp); cam.getWorldQuaternion(_cq);
    _dir.set(0, 0, -1).applyQuaternion(_cq); _dir.y = 0;
    if (_dir.lengthSq() < 1e-4) _dir.set(0, 0, -1);
    _dir.normalize();
    const vr = renderer.xr.isPresenting, dist = 1.0;
    gruppoImp.position.set(_cp.x + _dir.x * dist, _cp.y - 0.05, _cp.z + _dir.z * dist);
    gruppoImp.rotation.set(0, Math.atan2(-_dir.x, -_dir.z), 0);
    gruppoImp.scale.setScalar(vr ? 1.0 : 0.8);
  }
  // Dopo "Ricentra" il pannello aperto va rimesso davanti allo sguardo (NON all'origine della scena, dove sparirebbe):
  // si aspetta qualche fotogramma, perche' la vista ricentrata diventa attiva solo dal fotogramma successivo.
  let riposizionaImp = 0;

  // Pannello Info: piattaforma + lezione in corso (autore con codice, materia, classe, durata, licenza, stato)
  const pannelloInfo = new PannelloTesto(0.9, 0.9, 1024);
  pannelloInfo.mesh.position.set(0.82, 0, 0); pannelloInfo.mesh.visible = false; gruppoImp.add(pannelloInfo.mesh);
  pannelloInfo.mesh.renderOrder = 20;
  function aggiornaInfo() {
    const righe = [{ testo: 'Lezioni VR', dimensione: 58, grassetto: true, colore: '#ffd166' },
      { testo: `Versione ${versione} · piattaforma di ${AUTORE_PIATTAFORMA}${inSviluppo ? ' · AREA SVILUPPO' : ''}`, dimensione: 32, colore: '#cfe2ff' }];
    const m = lezioneAttiva?.meta;
    if (m) {
      righe.push({ testo: m.titolo, dimensione: 46, grassetto: true });
      righe.push({ testo: `Autore: ${m.autore} (${m.codiceAutore})${m.richiedente ? ' · richiesta di ' + m.richiedente : ''}`, dimensione: 34 });
      righe.push({ testo: `${m.materia} · ${m.classe} · ${m.durataMinuti} min · lezione v${m.versione}`, dimensione: 32 });
      righe.push({ testo: `Licenza: ${m.licenza}`, dimensione: 32 });
      const rev = m.stato === 'revisionata' && m.revisione ? `Revisionata da ${m.revisione.da}, ${m.revisione.data}` : 'BOZZA: non ancora approvata';
      righe.push({ testo: rev, dimensione: 34, grassetto: true, colore: m.stato === 'revisionata' ? '#6fe38a' : '#ffb24a' });
      if (m.note) righe.push({ testo: m.note, dimensione: 28, colore: '#9ecbff' });
    }
    righe.push({ testo: 'Nessun tracciamento e nessun account: le impostazioni restano solo in questo browser. Licenze: three.js (MIT); modelli dei controller di webxr-input-profiles (MIT).', dimensione: 26, colore: '#9ecbff' });
    pannelloInfo.imposta(righe);
  }
  function apriImpostazioni() { gruppoImp.visible = !gruppoImp.visible; if (gruppoImp.visible) posizionaPannelloImp(); }
  // Rotellina: nel menu di navigazione con la scritta, nelle lezioni nella barra fissa. Su desktop e' il pulsante in alto a destra.
  function aggiungiRotellina(gruppo, pos, inclina = 0, lato = 0.12, testo = '') {
    const r = new Pulsante3D(testo, testo ? 0.5 : lato, testo ? 0.14 : lato, apriImpostazioni, 'ingranaggio');
    r.mesh.position.copy(pos); r.mesh.rotation.x = inclina;
    gruppo.add(r.mesh); tuttiPiattaforma.push(r.mesh);
    return r;
  }
  document.getElementById('impostazioni')?.addEventListener('click', apriImpostazioni);
  aggiungiRotellina(bloccoBarra, new THREE.Vector3(0.22, 0, 0)).mesh.userData.barra = true;

  // =====================================================================================
  // LEZIONE IN CORSO
  // =====================================================================================
  let lezioneAttiva = null;     // { l, meta, modulo, gruppo, bottoni, ctx, iniziali }
  const inter = () => lezioneAttiva?.ctx.interazione || {};
  const dentro = (o, radice) => { for (let x = o; x; x = x.parent) if (x === radice) return true; return false; };

  /** Il "contesto": tutto quello che una lezione puo' usare. Una lezione non crea mai renderer, controller o impostazioni. */
  function creaContesto(l) {
    const gruppo = new THREE.Group(); scena.add(gruppo);
    const ambiente = new THREE.Group(); scena.add(ambiente);   // oggetti della lezione a scala reale e fuori dal gruppo (banco, pannelli, pulsanti): si tolgono a fine lezione
    const bottoni = [];
    const ctx = {
      THREE, scena, gruppo, ambiente, audio, meta: l.meta, versionePiattaforma: versione,
      /** Importa un altro file della lezione (es. `await ctx.importa('./molecole.js')`): aggiunge ?v= per evitare la cache vecchia. */
      importa: (rel) => import(new URL(rel, l.base).href + `?v=${versione}`),
      /** Legge un JSON della cartella della lezione (es. `await ctx.leggiJson('dati.json')`). */
      leggiJson: (rel) => leggi(new URL(rel, l.base).href),
      /** Pulsante 3D premibile (si toglie da solo a fine lezione). Come `Pulsante3D` ma gia' registrato. */
      pulsante: (testo, w, h, pos, azione, g = gruppo, inclina = 0) => nuovoPulsante(bottoni, testo, w, h, pos, azione, g, inclina),
      /** Testo di aiuto mostrato in alto sul desktop. */
      guida,
      /** Vista desktop: punto guardato, distanza, rotazione, elevazione. */
      vista: (bersaglio, raggio, az = 0, el = 0.1) => vistaDesktop?.impostaVista(bersaglio, raggio, az, el),
      /** Salva le stelle migliori (0-3) di questa lezione nel browser. */
      registraStelle: (n) => { salvaProgresso(idLezione(l), n); aggiornaMenu(); },
      /** Come registraStelle, ma dai punti di una sfida: 90% = 3 stelle, 60% = 2, 30% = 1. */
      registraPunti: (punti, max) => ctx.registraStelle(punti >= max * 0.9 ? 3 : punti >= max * 0.6 ? 2 : punti >= max * 0.3 ? 1 : 0),
      /**
       * Pannello di testo della lezione, in alto a sinistra del banco e girato verso gli occhi (non copre gli esperimenti).
       * Crea un PannelloTesto nuovo, oppure sistema quello passato in `esistente`. Restituisce il pannello.
       */
      pannello: ({ esistente = null, larghezza = 1.0, altezza = 0.5, px = 1280, scala = 0.9, pos = [-0.34, 1.96, -0.9] } = {}) => {
        const p = esistente || new PannelloTesto(larghezza, altezza, px);
        ambiente.add(p.mesh); p.mesh.position.set(...pos); p.mesh.scale.setScalar(scala); p.mesh.lookAt(OCCHI_BANCO);
        return p;
      },
      /**
       * Colonna (o griglia con `colonne` > 1) di pulsanti a destra del banco, girati verso gli occhi: e' il posto standard
       * delle scelte della lezione (esperimenti, Ricomincia, Sfida). Uso:
       *   const col = ctx.colonna({ larghezza: 0.32 });  const b = col.aggiungi('Coesione', () => ...);  col.scegli(b);
       * `scegli(b)` evidenzia b e spegne gli altri pulsanti della colonna (scelta esclusiva).
       */
      colonna: ({ x = 0.6, y = 2.0, z = -0.8, passo = 0.085, colonne = 1, larghezza = 0.32, altezza = 0.078, passoX = null } = {}) => {
        const pulsanti = [];
        return {
          pulsanti,
          aggiungi(testo, azione) {
            const i = pulsanti.length, b = nuovoPulsante(bottoni, testo, larghezza, altezza, new THREE.Vector3(), azione, ambiente);
            b.mesh.position.set(x + (i % colonne) * (passoX ?? larghezza + 0.01), y - Math.floor(i / colonne) * passo, z);
            b.mesh.lookAt(OCCHI_BANCO);
            pulsanti.push(b); return b;
          },
          scegli(b, tra = pulsanti) { for (const p of tra) if (p.stato !== 'disattivo') p.imposta(p === b ? 'selezionato' : 'normale'); },
        };
      },
      vibra: (o, intensita, ms) => controller.vibraOggetto(o, intensita, ms),
      ricentra: () => controller.richiediRicentra(),
      /**
       * Mette la lezione su un BANCO da laboratorio, a distanza di braccio (vedi comune/banco.js). Le coordinate scritte nella lezione restano valide:
       * il gruppo della lezione viene rimpicciolito di `scala` attorno a `pivot` (punto della lezione, es. il centro della base degli oggetti)
       * e il pivot viene portato in `centro` (sul piano del banco). Gli oggetti che devono restare a scala reale e fuori dagli esperimenti
       * (pannelli di testo, pulsanti di scelta) si mettono in `ctx.ambiente` con coordinate del mondo: usare `aMondo` per convertire.
       * La barra Ricentra/Menu/rotellina si sposta sul bordo destro del banco. E' asincrona (carica il modello): `const b = await ctx.banco({...})`. Restituisce { scala, aMondo(x,y,z), BANCO }.
       */
      banco: async ({ scala = 0.65, pivot = [0, 1.02, -0.8], centro = null, zCentro = -0.62, sopra = 0.004 } = {}) => {
        // `centro` [x,y,z] in coordinate del mondo; oppure, meglio, `sopra` (m sopra il piano del banco) e `zCentro` (distanza dagli occhi)
        const pv = new THREE.Vector3(...pivot), c = centro ? new THREE.Vector3(...centro) : new THREE.Vector3(0, BANCO.y + sopra, zCentro);
        gruppo.scale.setScalar(scala); gruppo.position.copy(c).addScaledVector(pv, -scala);
        await siediAlBanco(ambiente);
        lezioneAttiva && (lezioneAttiva.alBanco = true);
        // La barra (Ricentra, Menu, rotellina) sta sul bordo destro del banco, piu' piccola e fuori dalla zona degli esperimenti
        barra.scale.setScalar(0.75); barra.position.set(0.245, 0.9, 0.105);
        const aMondo = (x, y, z) => new THREE.Vector3(x, y, z).sub(pv).multiplyScalar(scala).add(c);
        return { scala, aMondo, BANCO };
      },
      /** Mostra/nasconde la stanza di laboratorio (una lezione con un suo ambiente, es. un teatro, la nasconde; a fine lezione torna visibile). */
      mostraLaboratorio: (si) => { laboratorio.visible = !!si; },
      /** I due controller del visore (oggetti della scena: posizione e direzione servono per gesti liberi, es. dirigere con la bacchetta). */
      controllerXR: () => controller.controller,
      /** True se la sessione VR e' in corso. */
      inVR: () => renderer.xr.isPresenting,
      /**
       * Cosa la lezione rende interattivo (la lezione assegna questo oggetto in avvia). Tutti i campi sono facoltativi:
       *   afferrabili(): array di oggetti piccoli da prendere;  alAfferra(o), alRilascio(o)
       *   alUsa(o): l'oggetto tenuto viene "usato" (tasto della presa col dito medio in VR, pizzico pollice+medio con le mani,
       *             barra spaziatrice o tasto destro sul computer): es. spruzzare il sapone, far cadere una goccia
       *   premibili(): altri oggetti da premere (oltre ai pulsanti creati con ctx.pulsante);  onPremi(mesh) non serve: parte l'azione
       *   schede: array di pannelli/blocchi spostabili e scalabili con la presa laterale (tornano al posto con Ricentra)
       *   blocchi: array di gruppi spostabili e scalabili con la presa laterale ma NON puntabili come 'grandi' (es. la tabella periodica); tornano al posto con Ricentra
       *   grandi(): oggetti grandi puntabili;  blocco(colpito): { oggetto, scalabile, ... } per blocchi speciali
       *   riporta(): rimette a posto i propri oggetti al Ricentra
       */
      interazione: {},
    };
    return { ctx, gruppo, bottoni, ambiente };
  }

  let banco3D = null, sedia3D = null;   // promesse dei modelli del banco e della sedia (vedi ctx.banco)
  let sediaAttiva = null;                // sedia della lezione in corso (la seduta segue l'impostazione "Sedia")
  let cassetti = null;                   // cassetti del banco della lezione in corso (vedi preparaCassetti in banco.js)

  /**
   * Siede lo studente al banco (menu e lezioni col banco, v2.22): banco e sedia di Blender (caricati una volta sola e alleggeriti,
   * vedi comune/banco.js e comune/unisci.js) messi in `contenitore`, cassetti attivi, altezza degli occhi fissa rispetto al banco
   * (piu' la regolazione "Sedia"). Si ricentra SOLO se prima non si era al banco: tra menu e lezioni al banco il posto e' lo
   * stesso, quindi la vista non si sposta (il menu resta dove l'ultimo Ricentra l'aveva messo).
   */
  async function siediAlBanco(contenitore, attiva = true) {
    banco3D ??= caricaBanco(new GLTFLoader(), new URL(`./modelli/banco.glb?v=${versione}`, import.meta.url).href);
    sedia3D ??= caricaSedia(new GLTFLoader(), new URL(`./modelli/sedia.glb?v=${versione}`, import.meta.url).href);
    const banco = (await banco3D).clone(true), sedia = (await sedia3D).clone(true);
    sedia.userData.seduta = sedia.getObjectByName('sedia_seduta');
    banco.position.y = PAVIMENTO_SEDUTO;                       // banco e sedia stanno sul pavimento del laboratorio (da seduti)
    sedia.position.set(SEDIA.x, PAVIMENTO_SEDUTO, SEDIA.z);
    contenitore.add(banco, sedia);
    const c = preparaCassetti(banco, (n) => audio.suono(n === 'apri' ? 'prendi' : 'tick'));   // cassetti che si aprono
    if (attiva) attivaBanco(sedia, c);
    return { banco, sedia, cassetti: c };
  }
  function attivaBanco(sedia, c) {
    const prima = alBanco;
    alBanco = true; sediaAttiva = sedia; cassetti = c; aggiornaImp();
    if (!prima && renderer.xr.isPresenting) controller.richiediRicentra();
  }
  function lasciaBanco() {
    if (!alBanco) return;
    alBanco = false; sediaAttiva = null; cassetti = null; aggiornaImp();
    if (renderer.xr.isPresenting) controller.richiediRicentra();   // lezione senza banco (es. orchestra): posizione e altezza delle impostazioni
  }
  // Banco e sedia del menu (si caricano la prima volta che si apre il menu)
  const ambienteMenu = new THREE.Group(); scena.add(ambienteMenu);
  let bancoMenu = null;

  async function avviaLezione(l) {
    controller?.rilasciaTutto();   // (v2.23) un attrezzo del banco del menu tenuto in mano torna al suo banco
    chiudiLezione();
    const { ctx, gruppo, bottoni, ambiente } = creaContesto(l);
    const lez = { l, meta: l.meta, modulo: null, gruppo, ambiente, bottoni, ctx, iniziali: [] };
    lezioneAttiva = lez;
    gruppoMenu.visible = false; barra.visible = true; ambienteMenu.visible = false; cassetti = null;
    gruppoImp.visible = false; pannelloInfo.mesh.visible = false;   // le Impostazioni aperte nel menu si chiudono entrando nella lezione
    guida(`<b>${l.meta.titolo}.</b> Caricamento...`);
    try {
      lez.modulo = (await import(new URL('lezione.js', l.base).href + `?v=${versione}`)).default;
      await lez.modulo.avvia(ctx);
      // Posizione iniziale di schede e blocchi, per riportarli al loro posto con Ricentra
      lez.iniziali = [...(ctx.interazione.schede || []), ...(ctx.interazione.blocchi || [])].map((m) => ({ m, p: m.position.clone(), r: m.rotation.clone(), s: m.scale.clone() }));
      if (lezioneAttiva === lez && !lez.alBanco) lasciaBanco();   // lezione senza banco
    } catch (e) {
      console.error(e);
      guida(`<b>Errore nella lezione "${l.meta.titolo}":</b> ${e.message} &nbsp; <a style="color:#fff" href="?r=${Date.now()}">Ricarica senza cache</a>`);
      tornaAlMenu(); return;
    }
    if (lezioneAttiva === lez && gruppoImp.visible) aggiornaInfo();
  }

  function chiudiLezione() {
    const lez = lezioneAttiva; if (!lez) return;
    lezioneAttiva = null;
    try { lez.modulo?.chiudi?.(); } catch (e) { console.warn('chiudi:', e); }
    scena.remove(lez.gruppo); scena.remove(lez.ambiente);
    barra.position.set(0, 0, 0); barra.scale.setScalar(1); cassetti = null;   // la barra torna al suo posto (la lezione col banco l'aveva spostata)
    laboratorio.visible = true;   // la stanza torna per le altre lezioni e per il menu
    controller?.rilasciaTutto();
  }

  function tornaAlMenu() {
    chiudiLezione();
    barra.visible = false; gruppoMenu.visible = true; ambienteMenu.visible = true;
    gruppoImp.visible = false; pannelloInfo.mesh.visible = false;
    // Seduti al banco anche nel menu: stessa posizione delle lezioni al banco, quindi niente ricentro passando dall'uno alle altre
    if (bancoMenu) attivaBanco(bancoMenu.sedia, bancoMenu.cassetti);
    else siediAlBanco(ambienteMenu, false).then((b) => { bancoMenu = b; if (!lezioneAttiva) attivaBanco(b.sedia, b.cassetti); });
    aggiornaMenu();
    vistaDesktop?.impostaVista(new THREE.Vector3(0, 1.75, -1.2), 1.7, 0, 0.12);
    guida(`<b>${inSviluppo ? 'Area sviluppo (lezioni non approvate)' : 'Lezioni VR'}.</b> Scegli la materia, poi l'esperienza: usa i pulsanti Indietro / Avanti.`);
  }

  // Oggetti grandi spostabili con la presa laterale: la scheda, il menu, il pannello Impostazioni
  const gruppiBlocco = [gruppoMenu, gruppoImp];
  function riportaOggetti() {
    const lez = lezioneAttiva;
    if (lez) { for (const { m, p, r, s } of lez.iniziali) { m.position.copy(p); m.rotation.copy(r); m.scale.copy(s); } lez.ctx.interazione.riporta?.(); }
    if (!lez) mettiMenu();
    if (gruppoImp.visible) riposizionaImp = 4;   // il pannello Impostazioni NON va all'origine: si rimette davanti allo sguardo
  }
  function bloccoDi(colpito) {
    const i = inter();
    const speciale = i.blocco?.(colpito); if (speciale) return speciale;
    const scheda = (i.schede || []).find((m) => dentro(colpito, m));
    if (scheda) return { oggetto: scheda, scalabile: true };
    const bl = (i.blocchi || []).find((m) => dentro(colpito, m));
    if (bl) return { oggetto: bl, scalabile: true };
    const g = gruppiBlocco.find((x) => dentro(colpito, x));
    return g ? { oggetto: g, scalabile: true } : null;
  }

  // --- Ingressi: controller del visore + mouse su desktop ---
  // (v2.23) anche gli attrezzi dei cassetti si prendono: li gestisce comune/banco.js, la lezione non li vede
  const afferrabili = () => [...(inter().afferrabili?.() || []), ...(cassetti?.attrezzi() || [])];
  const alAfferra = (o) => { audio.sblocca(); if (cassetti?.possiede(o)) { cassetti.afferra(o); audio.suono('prendi'); return; } inter().alAfferra?.(o); };
  const alRilascio = (o) => {
    delete o.userData.corrBanco; sopraIlBanco(o, false);
    if (cassetti?.possiede(o)) { cassetti.rilascia(o); return; }
    inter().alRilascio?.(o);
  };

  // BANCO SOLIDO (v2.21, richiesta di Riccardo): al banco gli oggetti tenuti in mano non possono entrare nel piano.
  // Ogni fotogramma si toglie la correzione del fotogramma prima, si guarda il punto piu' basso delle parti VISIBILI
  // dell'oggetto e, se sta sotto il piano (e sopra l'area del banco), lo si alza quel tanto che basta. Al rilascio la
  // correzione resta: l'oggetto rimane appoggiato sul banco.
  const _box = new THREE.Box3(), _bb = new THREE.Box3(), _w = new THREE.Vector3();
  function partiVisibili(o) {
    _box.makeEmpty(); o.updateWorldMatrix(true, true);
    o.traverse((m) => {
      if (!m.isMesh || m.material?.visible === false) return;
      for (let x = m; x && x !== o; x = x.parent) if (!x.visible) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      _box.union(_bb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
    });
    return _box;
  }
  function sopraIlBanco(o, tieniCorrezione = true) {
    const ud = o.userData;
    if (ud.corrBanco) { o.position.sub(ud.corrBanco); ud.corrBanco = null; }
    if (!alBanco || !o.parent || o === gruppoMenu || o === gruppoImp || (inter().schede || []).includes(o)) return;
    const b = partiVisibili(o); if (b.isEmpty()) return;
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    if (Math.abs(cx) > BANCO.xMax + 0.03 || cz < BANCO.zFondo - 0.02 || cz > BANCO.zFronte + 0.02) return;   // fuori dal banco: libero
    const su = BANCO.y + 0.002 - b.min.y; if (su <= 0) return;
    o.getWorldPosition(_w); _w.y += su;
    const corr = o.parent.worldToLocal(_w).sub(o.position);
    o.position.add(corr); if (tieniCorrezione) ud.corrBanco = corr;
  }
  const alUsa = (o) => inter().alUsa?.(o);   // tasto della presa (VR) / spazio o tasto destro (desktop) con l'oggetto in mano
  const premibili = () => [...tuttiPiattaforma, ...(lezioneAttiva?.bottoni || []), ...(inter().premibili?.() || []), ...(cassetti?.premibili || [])];
  const alPremi = (mesh) => {
    audio.sblocca();
    if (!mesh.userData.nessunSuono && !mesh.userData.elemento) audio.suono('click');
    premi(mesh);
  };
  const visuali = creaVisualiInput(renderer, scena);     // modelli dei controller / mani in VR
  const controller = new GestoreControllerXR(renderer, scena, afferrabili, {
    onAfferra: alAfferra, onRilascia: alRilascio, onUsa: alUsa, premibili, onPremi: alPremi,
    grandi: () => [...(inter().schede || []), ...(inter().grandi?.() || []), titolo.mesh, sfondoImp, maniglia.mesh], blocco: bloccoDi,
    onRicentra: riportaOggetti,
  });
  aggiornaImp();   // applica le impostazioni salvate
  vistaDesktop = new ControlliDesktop(renderer.domElement, camera, scena, afferrabili, {
    onAfferra: alAfferra, onRilascia: alRilascio, onUsa: alUsa, premibili, onPremi: alPremi,
    bersaglio: new THREE.Vector3(0, 1.3, -0.7), attivo: () => !renderer.xr.isPresenting,
  });

  // --- Pulsante VR (solo se il visore supporta immersive-vr) ---
  const supporto = await rilevaSupportoXR();
  if (supporto.vr) {
    document.getElementById('pulsanti')?.prepend(creaPulsanteXR(renderer, 'immersive-vr', {
      onInizio: () => controller.richiediRicentraStabile(),   // un solo ricentro, a testa ferma
      onFine: () => controller.rilasciaTutto(),
    }));
  }

  // Diagnosi dell'hand tracking: mostra nel pannello Impostazioni se il visore l'ha concesso e se vede le mani
  let ultimoStatoMani = '';
  function aggiornaStatoMani() {
    const sess = renderer.xr.getSession && renderer.xr.getSession();
    let righe;
    if (!sess) righe = [['Entra in VR per', '#ffffff'], ['verificare le mani', '#ffffff'], [`v${versione}`, '#9ecbff']];
    else {
      const concesso = sess.enabledFeatures ? sess.enabledFeatures.includes('hand-tracking') : null;
      const src = [...sess.inputSources];
      // v2.24: tre tipi di input: mani con le articolazioni, mani senza articolazioni (es. Wolvic) e controller
      const nMani = src.filter((i) => i.hand).length, nSemplici = src.filter((i) => manoSenzaGiunti(i, imp.get('input'))).length;
      const nCtrl = src.length - nMani - nSemplici;
      const profili = [...new Set(src.map((i) => (i.profiles || [])[0] || '?'))].join(', ').slice(0, 40) || 'nessun input';
      const browser = /Wolvic/i.test(navigator.userAgent) ? 'Wolvic' : /Pico/i.test(navigator.userAgent) ? 'Pico Browser' : /OculusBrowser/i.test(navigator.userAgent) ? 'Meta Browser' : 'browser';
      righe = [[`Mani: ${nMani} con dita, ${nSemplici} senza · Controller: ${nCtrl}`, nMani + nSemplici ? '#7dff9b' : '#ffd37d'],
        [`${browser} · hand tracking ${concesso === false ? 'NON concesso' : concesso ? 'concesso' : '?'}`, concesso === false ? '#ff8080' : '#ffffff'],
        [`Profili: ${profili}`, '#cfe2ff'], [`v${versione}`, '#9ecbff']];
    }
    const testo = righe.map((r) => r[0]).join('|');
    if (testo !== ultimoStatoMani) { ultimoStatoMani = testo; statoMani.imposta(righe.map(([t, c]) => ({ testo: t, dimensione: 34, colore: c }))); }
  }

  // Tempi medi per fotogramma (ms, media mobile): logica JS e invio del disegno. Servono a strumenti/test-xr/prova-prestazioni.cjs.
  const tempi = { logica: 0, render: 0 };
  // Oggetti uguali (atomi, sfere, cilindri delle molecole) disegnati con un solo disegno per occhio: vedi comune/istanze.js
  const istanze = new Istanziatore(scena);
  let tPrima = null;
  renderer.setAnimationLoop((t, frame) => {
    const t0 = performance.now();
    if (riposizionaImp > 0 && --riposizionaImp === 0 && gruppoImp.visible) posizionaPannelloImp();
    if (gruppoImp.visible) aggiornaStatoMani();
    controller.aggiorna(frame); visuali.aggiorna(frame); aggiornaMenuPolso();
    if (alBanco) { for (const c of controller.controller) if (c.userData.tenuto) sopraIlBanco(c.userData.tenuto); if (vistaDesktop?.tenuto) sopraIlBanco(vistaDesktop.tenuto, false); }
    if (barra.visible || comandiSedia.visible) giraBarra();
    cassetti?.aggiorna(Math.min(0.1, (t - (tPrima ?? t)) / 1000)); tPrima = t;
    try { lezioneAttiva?.modulo?.aggiorna?.(t / 1000); } catch (e) { console.error(e); }
    istanze.prepara();
    const t1 = performance.now();
    renderer.render(scena, camera);
    istanze.ripristina();
    tempi.logica += (t1 - t0 - tempi.logica) * 0.05; tempi.render += (performance.now() - t1 - tempi.render) * 0.05;
  });
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  tornaAlMenu();
  // Apertura diretta di una lezione: index.html?l=scienze/dna-RICA (utile per i docenti che provano la loro lezione)
  const richiesta = new URLSearchParams(location.search).get('l');
  const daAprire = lezioni.find((x) => x.percorso === richiesta);
  if (daAprire) avviaLezione(daAprire);

  // Copia dei file nel visore (sw.js nella cartella principale): dalla seconda apertura l'app parte subito anche con la rete
  // lenta della scuola. Le pagine e i file senza numero di versione si chiedono sempre prima alla rete (niente copie vecchie).
  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url).pathname).catch((e) => console.warn('Copia offline non attiva:', e?.message || e));
  }

  // Per i test automatici da console / script (non serve all'utente).
  window.__piattaforma = { THREE, renderer, vistaDesktop, maniglia, visuali, tempi, istanze, menuPolso, scena, camera, lezioni, avviaLezione, tornaAlMenu, riportaOggetti, apriImpostazioni, gruppoImp, gruppoMenu, comandiSedia, imp, get cassetti() { return cassetti; }, controller, get lezioneAttiva() { return lezioneAttiva; } };
}
