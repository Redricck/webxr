// Modulo 4 di scienze-vr: "L'acqua e le sue proprietà".
// Contenuti dalla bozza di lezione di Riccardo ("Bozza Lezione Proprietà Acqua", file .odt), testi in dati/acqua.json.
// Sei viste, scelte con i pulsanti:
//   - Paradosso: H2S e H2O a confronto. Una manopola della temperatura (da −70 a +120 °C) fa "bollire" prima H2S
//               (−60 °C) e poi l'acqua (+100 °C). Un interruttore toglie i legami a idrogeno: l'acqua si comporta come H2S.
//   - Coesione: una goccia di molecole d'acqua tenute insieme da legami a idrogeno (linee tratteggiate) che "danzano".
//               Lo studente tira via una molecola: i legami si allungano (arancioni), il controller vibra, la goccia la richiama.
//               Con i legami a idrogeno spenti la goccia si sfalda.
//   - Adesione: le molecole d'acqua vicino a una parete di vetro (superficie polare) si aggrappano alla parete
//               (legami azzurri) e salgono lungo il vetro: si forma il menisco concavo.
//   - Tensione superficiale: per la molecola evidenziata si vedono le forze verso le vicine e la risultante (gialla).
//               Accanto, una vaschetta con una graffetta da appoggiare piano sull'acqua e un insetto; una goccia di
//               sapone rompe la "pelle" e li fa affondare.
//   - Moneta: con un contagocce si fanno cadere gocce su una moneta: si forma una cupola piu' alta del bordo, poi trabocca.
//   - Capillarita': tubi di diverso diametro (l'acqua sale di piu' in quelli sottili), un tubicino, una striscia di carta
//               assorbente e una zolletta di zucchero da immergere.
// "Prima indovina, poi guarda": prima di alcuni esperimenti il pannello chiede di prevedere cosa succedera'.
// Piu' la "Sfida": 6 domande (una per proprieta' + 2 sul paradosso), 2 punti al primo tentativo, 1 al secondo.
// Geometrie leggere (sfere a pochi segmenti, materiali condivisi) per il visore.
import * as THREE from 'three';
import { PannelloTesto } from 'comune/pannello.js';
import { Pulsante3D } from 'comune/menu.js';
import { GLTFLoader } from 'comune/lib/three/jsm/loaders/GLTFLoader.js';

/** Viste del modulo, nell'ordine dei pulsanti. */
export const VISTE_ACQUA = ['paradosso', 'coesione', 'adesione', 'tensione', 'moneta', 'capillarita'];
export const NOMI_VISTE_ACQUA = { paradosso: 'Paradosso', coesione: 'Coesione', adesione: 'Adesione', tensione: 'Tensione', moneta: 'Moneta', capillarita: 'Capillarità' };

// Misure del modello (metri nella scena: le molecole sono enormemente ingrandite)
const R_O = 0.02, R_H = 0.013, D_OH = 0.03;   // raggi di O e H, distanza O-H
const PASSO = 0.085;          // distanza tra le molecole nei gruppi piccoli
const D_LEGAME = 0.13;        // distanza massima tra due molecole per disegnare un legame a idrogeno
const D_TESO = 0.11;          // oltre questa distanza il legame e' "teso" (arancione, il controller vibra)
const D_SITO = 0.075;         // distanza massima molecola-parete per disegnare l'adesione
const D_TORNA = 0.16;         // se rilasciata entro questa distanza da un'altra molecola, la molecola torna al suo posto
const R_VICINE = 0.125;       // tensione superficiale: raggio entro cui una molecola "sente" le vicine
const ANGOLO_H2S = 92;        // solo per il disegno di H2S (valore indicativo, non usato in nessun calcolo)
const T_MIN = -70, T_MAX = 120, T_INIZIO = -70;   // manopola della temperatura (°C)
const AMBIENTE = 20;          // temperatura ambiente usata nelle scritte (°C)

const COLORI = { O: 0xe0453a, H: 0xf2f2f2, S: 0xf2d24e };
const AZZURRO = new THREE.Color(0x8fd3ff), ARANCIO = new THREE.Color(0xffa040), CIANO = new THREE.Color(0x3ff0d0);
const virg = (v) => String(v).replace('.', ',');
const gradi = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' °C';
const TINTA_OK = 'rgba(22,86,50,0.94)', TINTA_NO = 'rgba(100,32,32,0.94)';   // sfondo del pannello nel feedback della Sfida
const VERDE = '#6fe38a', ROSSO = '#ff9c7a', GIALLO = '#ffd166';

/**
 * "Prima indovina, poi guarda": domande di previsione (testi scritti da Claude, da far controllare).
 * giusta = indice della risposta corretta; dopo = spiegazione mostrata quando si vede l'esperimento.
 */
const PREVISIONI = {
  scalda: { domanda: 'Scaldi piano tutte e due da −70 °C. Quale diventa gas per prima?', opzioni: ['H₂S', 'H₂O', 'Insieme'], giusta: 0 },
  spegni: { domanda: 'Se l\'acqua non avesse i legami a idrogeno, a 20 °C sarebbe...', opzioni: ['Ancora liquida', 'Un gas, come H₂S'], giusta: 1 },
  goccia: { domanda: 'Se spegni i legami a idrogeno, cosa fa la goccia?', opzioni: ['Resta unita', 'Si sfalda'], giusta: 1 },
  sapone: { domanda: 'Aggiungi una goccia di sapone nella vaschetta. Cosa succede alla graffetta che galleggia?', opzioni: ['Niente', 'Affonda', 'Sale più su'], giusta: 1 },
  moneta: { domanda: 'Gocce su una moneta: cosa succede quando l\'acqua arriva al bordo?', opzioni: ['Trabocca subito', 'Cupola più alta del bordo', 'Scende sotto il bordo'], giusta: 1 },
  tubi: { domanda: 'Tre tubi di vetro nell\'acqua: in quale l\'acqua salirà più in alto?', opzioni: ['Largo', 'Medio', 'Sottile'], giusta: 2 },
};

export class ModuloAcqua {
  /** @param scena, dati = dati/acqua.json, tavola = dati/tavola.json (per le elettronegativita') */
  constructor(scena, dati, tavola) {
    this.scena = scena; this.dati = dati;
    this.en = Object.fromEntries(tavola.filter((e) => ['H', 'O', 'S'].includes(e.simbolo)).map((e) => [e.simbolo, e]));
    this.attivo = false; this.vista = null; this.sfida = null;
    this.suoni = null;            // oggetto Audio, assegnato dall'app
    this.vibra = null;            // (oggetto, intensita', ms): vibrazione del controller che tiene l'oggetto (assegnata dall'app)
    this.alFineSfida = null;      // (punti, max) a fine sfida
    this.radice = new THREE.Group(); scena.add(this.radice);   // oggetti fissi della vista corrente
    this.molecole = [];           // { g, casa, fase, libera, tenuta, mobile, legami, gas, sost }
    this.oggetti = [];            // altri oggetti afferrabili (graffetta, tubicino, contagocce, ...)
    this.siti = [];               // punti polari della parete di vetro (adesione)
    this.evidenziate = [];        // tensione: molecole di cui si mostrano le forze
    this.gocce = [];              // gocce che cadono (moneta, sapone)
    this.premibiliVista = [];     // pulsanti creati dalla vista corrente
    this.previsti = new Set();    // previsioni gia' fatte in questa visita della vista
    this.statPrev = { giuste: 0, tot: 0 };   // previsioni giuste in tutto il modulo
    this.prev = null;             // previsione in attesa di risposta
    this._tPrec = null;

    // Materiali e geometrie condivisi
    this.geoSfera = new THREE.SphereGeometry(1, 14, 10);
    this.geoCil = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    this.geoCilPieno = new THREE.CylinderGeometry(1, 1, 1, 16); this.geoCilPieno.translate(0, 0.5, 0);   // base in y=0
    this.geoCupola = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);                // mezza sfera, base in y=0
    this.mat = Object.fromEntries(Object.entries(COLORI).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })]));
    this.matPresa = new THREE.MeshBasicMaterial({ visible: false });
    this.matAcqua = new THREE.MeshStandardMaterial({ color: 0x3f8fe0, transparent: true, opacity: 0.55, roughness: 0.15 });
    this.matGoccia = new THREE.MeshStandardMaterial({ color: 0x4fa8ff, transparent: true, opacity: 0.8, roughness: 0.1 });
    this.matSapone = new THREE.MeshStandardMaterial({ color: 0x7dff9b, transparent: true, opacity: 0.85, roughness: 0.2 });
    this.matMenisco = new THREE.MeshStandardMaterial({ color: 0x6fb4ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    this.matVetro = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    this.matAlone = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.25, depthWrite: false });
    this.matMetallo = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.8, roughness: 0.3 });
    this.matLegno = new THREE.MeshStandardMaterial({ color: 0x8a6e52, roughness: 0.8 });
    // Menisco concavo di raggio 1 (si scala sul raggio del tubo): conca profonda mezzo raggio
    this.geoMenisco = new THREE.LatheGeometry([0, 0.35, 0.65, 0.88, 1].map((x) => new THREE.Vector2(x, -0.5 + 0.5 * x * x)), 16);

    // Legami a idrogeno: un'unica serie di segmenti tratteggiati aggiornata a ogni fotogramma
    const MAX = 400;
    this.lineeGeo = new THREE.BufferGeometry();
    this.lineeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.lineeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.lineeGeo.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(MAX * 2), 1).setUsage(THREE.DynamicDrawUsage));
    this.linee = new THREE.LineSegments(this.lineeGeo, new THREE.LineDashedMaterial({ vertexColors: true, dashSize: 0.008, gapSize: 0.006 }));
    this.linee.frustumCulled = false; this.linee.raycast = () => {};
    this.maxLinee = MAX; scena.add(this.linee);

    // Frecce delle forze (tensione superficiale): 2 molecole x (10 sottili + 1 risultante)
    this.frecce = [0, 1].map(() => ({
      vicine: Array.from({ length: 10 }, () => this._freccia(0x9fd8ff, 0.012, 0.008)),
      ris: this._freccia(0xffd23f, 0.022, 0.016),
      etichetta: null, testo: '',
    }));

    // Pannello del modulo e pulsanti propri (Avanti, previsioni, risposte della sfida)
    this.pannello = new PannelloTesto(1.2, 0.66, 1280);
    this.pannello.mesh.position.set(0, 1.86, -1.0);
    this.pannello.mesh.rotation.x = 0.28;   // inclinato verso chi guarda dal basso: si legge senza alzare troppo la testa
    scena.add(this.pannello.mesh);
    this.premibiliFissi = [];
    this.btnAvanti = new Pulsante3D('Perché? ▸', 0.26, 0.09, () => this._paginaParadosso(this.paginaTesto ? this.pagina + 1 : this.pagina));
    this.btnAvanti.mesh.position.set(0.72, 1.62, -0.97); scena.add(this.btnAvanti.mesh); this.premibiliFissi.push(this.btnAvanti.mesh);
    // Tre pulsanti per le previsioni, davanti alla parte bassa del pannello
    this.gruppoPrev = new THREE.Group(); scena.add(this.gruppoPrev); this.gruppoPrev.visible = false;
    this.bottoniPrev = [0, 1, 2].map((i) => {
      const p = new Pulsante3D('', 0.34, 0.1, () => this._rispondiPrev(i));
      p.mesh.position.set(-0.36 + i * 0.36, 1.6, -0.97); p.mesh.userData.nessunSuono = true;
      this.gruppoPrev.add(p.mesh); this.premibiliFissi.push(p.mesh);
      return p;
    });
    // Quattro pulsanti di risposta per la sfida (le scritte cambiano con la domanda)
    this.gruppoRisposte = new THREE.Group(); scena.add(this.gruppoRisposte);
    this.risposte = [0, 1, 2, 3].map((i) => {
      const p = new Pulsante3D('', 0.42, 0.12, () => this._rispondi(i, p));
      p.mesh.position.set(i % 2 ? 0.23 : -0.23, i < 2 ? 1.34 : 1.18, -0.85);
      p.mesh.userData.nessunSuono = true;   // il suono lo decide la risposta (giusta/sbagliata)
      this.gruppoRisposte.add(p.mesh); this.premibiliFissi.push(p.mesh);
      return p;
    });
    // Indicatore di progresso della Sfida: un pallino per domanda (grigio = da fare, giallo = in corso, verde = giusta, arancio = al 2o tentativo, rosso = sbagliata)
    this.gruppoPallini = new THREE.Group(); this.gruppoPallini.position.set(0, 1.5, -0.93); scena.add(this.gruppoPallini); this.gruppoPallini.visible = false;
    this.pallini = [];
    this.mostra(false);
  }

  /** Ridisegna i pallini della Sfida in base allo stato (`esiti[i]`: 'ok' | 'quasi' | 'no' | undefined). */
  _pallini() {
    const s = this.sfida; if (!s) { this.gruppoPallini.visible = false; return; }
    const n = s.domande.length;
    while (this.pallini.length < n) { const m = new THREE.Mesh(this.geoSfera, new THREE.MeshBasicMaterial({ color: 0x55607a })); m.raycast = () => {}; this.gruppoPallini.add(m); this.pallini.push(m); }
    const col = { ok: 0x6fe38a, quasi: 0xffa040, no: 0xff6a5a };
    this.pallini.forEach((m, i) => {
      m.visible = i < n; m.position.x = (i - (n - 1) / 2) * 0.07;
      const stato = s.esiti[i];
      m.material.color.setHex(stato ? col[stato] : (i === s.i ? 0xffd166 : 0x55607a));
      m.scale.setScalar(i === s.i && !stato ? 0.021 : 0.015);
    });
    this.gruppoPallini.visible = true;
  }

  // ---------- Modelli 3D (Blender) ----------

  /**
   * Carica i modelli fatti in Blender (cartella `modelli/`, file GLB leggeri: insetto, contagocce, flacone del sapone).
   * Se un file manca o non si carica, la lezione usa il disegno semplice fatto in codice: non si blocca mai.
   */
  async caricaModelli() {
    this.modelli = {};
    const caricatore = new GLTFLoader();
    await Promise.all(['insetto', 'contagocce', 'flacone'].map(async (nome) => {
      try { this.modelli[nome] = (await caricatore.loadAsync(new URL(`modelli/${nome}.glb`, import.meta.url).href)).scene; }
      catch (e) { console.warn('Modello 3D non caricato (uso il disegno semplice):', nome, e?.message || e); }
    }));
  }

  /** Copia del modello `nome` (geometrie e materiali condivisi), oppure null se non e' stato caricato. */
  _modello(nome) {
    const m = this.modelli?.[nome]; if (!m) return null;
    const c = m.clone(true); c.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
    return c;
  }

  // ---------- Stato generale ----------

  get afferrabili() { return this.attivo && !this.sfida ? [...this.molecole.filter((m) => m.mobile).map((m) => m.g), ...this.oggetti] : []; }

  /** Tutti i pulsanti del modulo (fissi + quelli della vista): l'app li aggiunge a quelli premibili. */
  get premibili() { return [...this.premibiliFissi, ...this.premibiliVista]; }

  /** true se l'oggetto afferrato appartiene a questo modulo */
  possiede(o) { return this.molecole.some((m) => m.g === o) || this.oggetti.includes(o); }

  mostra(si) {
    this.attivo = si;
    for (const o of [this.pannello.mesh, this.linee, this.radice]) o.visible = si;
    if (!si) this.gruppoPallini.visible = false;
    this.btnAvanti.mesh.visible = false; this.gruppoRisposte.visible = false; this.gruppoPrev.visible = false;
    if (!si) { this._pulisci(); this.vista = null; this.sfida = null; }
  }

  _nascondiFrecce() { for (const F of this.frecce) { for (const a of F.vicine) a.visible = false; F.ris.visible = false; } }

  _pulisci() {
    for (const m of this.molecole) m.g.parent?.remove(m.g);
    for (const o of this.oggetti) o.parent?.remove(o);
    for (const d of this.gocce) d.mesh.parent?.remove(d.mesh);
    this.radice.traverse((o) => { if (o.isSprite) o.material.map.dispose(); });
    this.radice.clear();
    for (const f of this.frecce) { f.etichetta = null; f.testo = ''; }
    this.molecole = []; this.oggetti = []; this.siti = []; this.evidenziate = []; this.gocce = []; this.premibiliVista = [];
    this._nascondiFrecce();
    this.graffetta = null; this.tuboMobile = null; this.insetto = null; this.vasca = null;
    this.par = null; this.mon = null; this.tubiFissi = []; this.assorbenti = []; this.sapone = false; this.btnSapone = null;
    this.legamiH = true; this.btnLegami = null; this.tubiVia = false; this.etTubi = null; this.onda = null; this.contagocce = null;
    this.prev = null; this.gruppoPrev.visible = false;
    this.lineeGeo.setDrawRange(0, 0);
    this.btnAvanti.mesh.visible = false; this.sfida = null; this._pallini();
  }

  /** Apre una vista: 'paradosso', 'coesione', 'adesione', 'tensione', 'moneta', 'capillarita'. */
  avvia(vista) {
    this._pulisci();
    this.sfida = null; this.gruppoRisposte.visible = false; this.radice.visible = true; this.linee.visible = true;
    this.vista = vista; this.previsti.clear();
    ({ paradosso: () => this._creaParadosso(), coesione: () => this._creaCoesione(), adesione: () => this._creaAdesione(),
       tensione: () => this._creaTensione(), moneta: () => this._creaMoneta(), capillarita: () => this._creaCapillarita() })[vista]();
    if (vista === 'paradosso') this._paginaParadosso(0);
    else if (vista === 'capillarita') this._prevedi('tubi', () => { this.tubiVia = true; });   // si indovina prima di vedere i tubi riempirsi
    else this._pannello();
  }

  // ---------- Pannello ----------

  /** Scrive sul pannello: nessuna riga sotto i 36 px (leggibilita' nel visore); `sfondo` colora il pannello per il feedback. */
  _scrivi(righe, sfondo = null) {
    this.pannello.imposta(righe.map((r) => ({ ...r, dimensione: Math.max(r.dimensione || 44, 36) })), sfondo);
  }

  /** Paradosso: tre pagine con il testo della lezione; il pulsante "Perché?" va avanti. */
  _paginaParadosso(n) {
    if (this.prev) return;
    const d = this.dati, en = (s) => virg(this.en[s].elettronegativita);
    this.pagina = ((n % 3) + 3) % 3; this.paginaTesto = true;
    const righe = [{ testo: `${d.titolo}: ${d.sottotitolo.toLowerCase()}`, dimensione: 50, grassetto: true, colore: GIALLO }];
    if (this.pagina === 0) {
      righe.push({ testo: d.paradosso[0], dimensione: 36 });
      righe.push({ testo: `Ossigeno e zolfo sono nel gruppo ${this.en.O.gruppo}. Usa la manopola rossa (o ◀ ▶) per scaldare le due sostanze.`, dimensione: 32, colore: '#9ecbff' });
    } else if (this.pagina === 1) {
      righe.push({ testo: d.paradosso[1], dimensione: 36 });
      righe.push({ testo: `Elettronegatività (tavola periodica): O ${en('O')} · S ${en('S')} · H ${en('H')}. Le linee tratteggiate tra le molecole d'acqua sono i legami a idrogeno.`, dimensione: 32, colore: '#9ecbff' });
    } else {
      righe.push({ testo: d.paradosso[2], dimensione: 40, grassetto: true, colore: VERDE });
      righe.push({ testo: d.obiettivo, dimensione: 36 });
      righe.push({ testo: 'Scegli una proprietà con i pulsanti in basso, oppure prova la Sfida.', dimensione: 32, colore: '#9ecbff' });
    }
    this._scrivi(righe);
    this.btnAvanti.imposta('normale', ['Perché? ▸', 'Avanti ▸', 'Dall\'inizio ↺'][this.pagina]);
    this.btnAvanti.mesh.visible = true;
  }

  /** Paradosso durante l'esperimento: temperatura e stato delle due sostanze. */
  _pannelloParadosso(msg = null) {
    const p = this.par; if (!p) return;
    this.paginaTesto = false;
    const ebAcqua = this._ebAcqua();
    const stato = (gas) => (gas ? 'GAS' : 'molecole unite');
    const righe = [
      { testo: `Temperatura: ${gradi(p.T)}`, dimensione: 56, grassetto: true, colore: GIALLO },
      { testo: `H₂S: ${stato(p.T >= this.dati.ebollizione.H2S)}  (bolle a ${gradi(this.dati.ebollizione.H2S)})`, dimensione: 38 },
      { testo: `H₂O: ${stato(p.T >= ebAcqua)}  (${this.legamiH ? `bolle a ${gradi(ebAcqua)}` : 'senza legami a idrogeno: come H₂S'})`, dimensione: 38 },
    ];
    if (msg) righe.push({ testo: msg.testo, dimensione: 34, grassetto: true, colore: msg.colore });
    righe.push({ testo: 'Manopola rossa o ◀ ▶: cambia la temperatura. "Legami H": accende/spegne i legami a idrogeno dell\'acqua. "Perché?": torna al testo.', dimensione: 28, colore: '#9ecbff' });
    this._scrivi(righe);
    this.btnAvanti.imposta('normale', 'Testo ▸'); this.btnAvanti.mesh.visible = true;
  }

  /** Scheda della vista corrente: origine molecolare, esempi, ruolo biologico + istruzione o messaggio. */
  _pannello(messaggio = null) {
    if (this.prev) return;               // c'e' una previsione in attesa: il pannello resta sulla domanda
    if (this.vista === 'paradosso') { this._pannelloParadosso(messaggio); return; }
    if (this.vista === 'moneta') { this._pannelloMoneta(messaggio); return; }
    const p = this.dati.proprieta[this.vista];
    const istruzioni = {
      coesione: 'Prendi una molecola della goccia e tirala via: i legami a idrogeno si allungano, poi lasciala. Prova anche "Legami H: no".',
      adesione: 'Le molecole vicino al vetro si aggrappano alla parete (legami azzurri) e salgono: menisco concavo. Prova a spostarne una.',
      tensione: 'Frecce: forze verso le vicine; gialla: risultante. Sposta una molecola. Nella vaschetta appoggia piano la graffetta, poi prova il sapone.',
      capillarita: 'Prendi il tubicino, la carta assorbente o la zolletta di zucchero e immergili nella vaschetta.',
    };
    const righe = [
      { testo: p.titolo, dimensione: 50, grassetto: true, colore: GIALLO },
      { testo: `Origine molecolare: ${p.origine}`, dimensione: 34 },
      { testo: `Esempi: ${p.esempi.join('; ')}.`, dimensione: 33, colore: '#cfe2ff' },
      { testo: `Ruolo biologico: ${p.ruolo}`, dimensione: 33, colore: '#b8f0c8' },
      messaggio ? { testo: messaggio.testo, dimensione: 34, grassetto: true, colore: messaggio.colore } : { testo: istruzioni[this.vista], dimensione: 31, colore: '#9ecbff' },
    ];
    this._scrivi(righe);
  }

  _pannelloMoneta(msg = null) {
    const m = this.mon; if (!m) return;
    const righe = [
      { testo: 'Cupola d\'acqua sulla moneta', dimensione: 52, grassetto: true, colore: GIALLO },
      { testo: `Gocce: ${m.n}`, dimensione: 46, grassetto: true },
      { testo: `Tensione superficiale: ${this.dati.proprieta.tensione.origine} La coesione tiene unite le gocce.`, dimensione: 32, colore: '#cfe2ff' },
    ];
    righe.push(msg ? { testo: msg.testo, dimensione: 34, grassetto: true, colore: msg.colore }
      : { testo: 'Prendi il contagocce e tienilo sopra la moneta (oppure premi "Goccia"). Quante gocce ci stanno? Dipende dalla moneta e dalle gocce.', dimensione: 30, colore: '#9ecbff' });
    this._scrivi(righe);
  }

  _messaggio(testo, colore = GIALLO) { if (this.vista && !this.sfida) this._pannello({ testo, colore }); }

  // ---------- Prima indovina, poi guarda ----------

  /**
   * Se la previsione `chiave` non e' ancora stata fatta in questa vista, mostra la domanda e i pulsanti
   * e restituisce false (l'esperimento parte dopo la risposta, chiamando `poi`). Altrimenti chiama `poi` e restituisce true.
   */
  _prevedi(chiave, poi) {
    if (this.previsti.has(chiave)) { poi?.(); return true; }
    if (this.prev) return false;
    const P = PREVISIONI[chiave];
    this.prev = { chiave, poi };
    this._scrivi([
      { testo: 'Prima indovina, poi guarda!', dimensione: 50, grassetto: true, colore: GIALLO },
      { testo: P.domanda, dimensione: 42, grassetto: true },
      { testo: this.statPrev.tot ? `Previsioni giuste finora: ${this.statPrev.giuste} su ${this.statPrev.tot}` : 'Scegli una risposta qui sotto.', dimensione: 30, colore: '#9ecbff' },
    ]);
    this.bottoniPrev.forEach((b, i) => { b.mesh.visible = i < P.opzioni.length; if (i < P.opzioni.length) b.imposta('normale', P.opzioni[i]); });
    this.gruppoPrev.visible = true; this.btnAvanti.mesh.visible = false;
    this.suoni?.suono('tick');
    return false;
  }

  _rispondiPrev(i) {
    const pr = this.prev; if (!pr) return;
    const P = PREVISIONI[pr.chiave], giusta = i === P.giusta;
    this.statPrev.tot++; if (giusta) this.statPrev.giuste++;
    this.previsti.add(pr.chiave); this.prev = null; this.gruppoPrev.visible = false;
    this.suoni?.suono(giusta ? 'successo' : 'click');
    this._messaggio(giusta ? `Previsione giusta (${this.statPrev.giuste} su ${this.statPrev.tot})! Ora guarda...` : `Era "${P.opzioni[P.giusta]}". Guarda cosa succede...`, giusta ? VERDE : ROSSO);
    pr.poi?.();
  }

  // ---------- Pezzi di costruzione ----------

  /** Molecola H2O (o H2S): atomo centrale + 2 idrogeni piegati, con un'area di presa invisibile. */
  _molecola(tipo = 'H2O', s = 1) {
    const g = new THREE.Group();
    const centrale = tipo === 'H2S' ? 'S' : 'O';
    const c = new THREE.Mesh(this.geoSfera, this.mat[centrale]); c.scale.setScalar((tipo === 'H2S' ? 0.026 : R_O) * s); g.add(c);
    const mezzo = (tipo === 'H2S' ? ANGOLO_H2S : this.dati.angolo_H2O) * Math.PI / 360;
    const d = (tipo === 'H2S' ? 0.037 : D_OH) * s;
    const H = [-1, 1].map((seg) => {
      const h = new THREE.Mesh(this.geoSfera, this.mat.H); h.scale.setScalar(R_H * s);
      h.position.set(seg * Math.sin(mezzo) * d, -Math.cos(mezzo) * d, 0); g.add(h); return h;
    });
    const presa = new THREE.Mesh(this.geoSfera, this.matPresa); presa.scale.setScalar(0.042 * s); g.add(presa);
    g.userData = { centro: c, H };
    return g;
  }

  /** Aggiunge una molecola alla scena con la sua "casa" (posizione di riposo). */
  _aggiungi(casa, opz = {}) {
    const g = this._molecola(opz.tipo, opz.scala);
    g.position.copy(casa);
    const r0 = new THREE.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
    g.rotation.copy(r0);
    this.scena.add(g);
    const m = { g, casa: casa.clone(), r0, fase: Math.random() * 100, libera: false, tenuta: false, sost: opz.tipo || 'H2O',
      mobile: opz.mobile !== false, legami: opz.legami !== false, gas: opz.gas || null, inGas: false, ampiezza: opz.ampiezza ?? 0.006, nLegami: 0 };
    g.visible = this.radice.visible;
    this.molecole.push(m);
    return m;
  }

  /** Scritta sempre leggibile (sprite). */
  _etichetta(testo, colore = '#ffffff', larghezza = 0.22) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 112;
    const x = c.getContext('2d');
    x.font = 'bold 56px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = x.measureText(testo).width; if (w > 490) { x.font = `bold ${Math.floor(56 * 490 / w)}px sans-serif`; }
    x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(testo, 256, 58);
    x.fillStyle = colore; x.fillText(testo, 256, 58);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
    s.scale.set(larghezza, larghezza * 112 / 512, 1); s.renderOrder = 10; s.raycast = () => {};
    return s;
  }
  _scritta(testo, pos, colore, larghezza) { const s = this._etichetta(testo, colore, larghezza * 1.35); s.position.copy(pos); this.radice.add(s); return s; }
  /** Sostituisce una scritta con un nuovo testo (stessa posizione). */
  _riscrivi(vecchia, testo, colore, larghezza) {
    const n = this._scritta(testo, vecchia.position, colore, larghezza);
    this.radice.remove(vecchia); vecchia.material.map.dispose();
    return n;
  }

  _freccia(colore, testa, larghezzaTesta) {
    const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.05, colore, testa, larghezzaTesta);
    a.visible = false; a.line.raycast = () => {}; a.cone.raycast = () => {};
    this.scena.add(a);
    return a;
  }

  /** Pulsante che appartiene alla vista corrente (sparisce quando si cambia vista). */
  _comando(testo, w, h, pos, azione, inclina = 0) {
    const p = new Pulsante3D(testo, w, h, azione);
    p.mesh.position.copy(pos); p.mesh.rotation.x = inclina;
    this.radice.add(p.mesh); this.premibiliVista.push(p.mesh);
    return p;
  }

  _supporto(x, y, z, lx = 0.07, ly = 0.03, lz = 0.07) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), this.matLegno); s.position.set(x, y, z); this.radice.add(s); return s;
  }

  /** Vaschetta d'acqua: vetro + acqua. centro = centro della superficie dell'acqua. */
  _vaschetta(centro, lx, lz, prof) {
    const vetro = new THREE.Mesh(new THREE.BoxGeometry(lx, prof + 0.03, lz), this.matVetro);
    vetro.position.set(centro.x, centro.y - prof / 2 + 0.015, centro.z); this.radice.add(vetro);
    const acqua = new THREE.Mesh(new THREE.BoxGeometry(lx - 0.006, prof, lz - 0.006), this.matAcqua);
    acqua.position.set(centro.x, centro.y - prof / 2, centro.z); this.radice.add(acqua);
    const supporto = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.04, 0.02, lz + 0.04), new THREE.MeshStandardMaterial({ color: 0x5d6b80, roughness: 0.8 }));
    supporto.position.set(centro.x, centro.y - prof - 0.01, centro.z); this.radice.add(supporto);
    return { centro: centro.clone(), lx, lz, prof, acqua };
  }

  /** Tubo di vetro (origine alla base) con colonna d'acqua e menisco concavo. Restituisce { g, colonna, menisco, r, lung }. */
  _tubo(r, lung) {
    const g = new THREE.Group();
    const vetro = new THREE.Mesh(this.geoCil, this.matVetro); vetro.scale.set(r, lung, r); vetro.position.y = lung / 2; g.add(vetro);
    const bordo = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0015, 6, 20), this.matVetro); bordo.rotation.x = Math.PI / 2; bordo.position.y = lung; g.add(bordo);
    const colonna = new THREE.Mesh(this.geoCilPieno, this.matAcqua); colonna.scale.set(r * 0.92, 0.001, r * 0.92); g.add(colonna);
    const menisco = new THREE.Mesh(this.geoMenisco, this.matMenisco); menisco.scale.set(r * 0.92, r * 0.92, r * 0.92); g.add(menisco);
    const t = { g, colonna, menisco, r, lung, livello: 0 };
    this._livelloTubo(t, 0);
    return t;
  }
  /** Altezza dell'acqua nel tubo (dalla base del tubo): colonna + menisco con i bordi a quell'altezza. */
  _livelloTubo(t, h) {
    t.livello = h;
    const vis = h > 0.002;
    t.colonna.visible = t.menisco.visible = vis;
    t.colonna.scale.y = Math.max(0.001, h - t.r * 0.46);   // la conca del menisco scende di mezzo raggio
    t.menisco.position.y = h;
  }

  /** Pulsante "Legami H: si'/no" (paradosso e coesione). */
  _pulsanteLegami(pos) {
    this.btnLegami = this._comando('Legami H: sì', 0.3, 0.09, pos, () => {
      const cambia = () => {
        this.legamiH = !this.legamiH;
        this.btnLegami.imposta(this.legamiH ? 'normale' : 'spento', this.legamiH ? 'Legami H: sì' : 'Legami H: no');
        this.suoni?.suono(this.legamiH ? 'legame' : 'bolle');
        if (this.vista === 'coesione') {
          for (const m of this.molecole) { m.inGas = !this.legamiH; m.libera = false; }
          this._messaggio(this.legamiH ? 'Legami a idrogeno accesi: le molecole tornano a "tenersi per mano" e la goccia si riforma.'
            : 'Senza legami a idrogeno nulla tiene unite le molecole: la goccia si sfalda.', this.legamiH ? VERDE : ROSSO);
        } else {
          this._aggiornaTemperatura(true);
          this._messaggio(this.legamiH ? 'Con i legami a idrogeno l\'acqua resta unita fino a +100 °C.'
            : 'Senza legami a idrogeno l\'acqua farebbe come H₂S: è la previsione (sbagliata) del chimico extraterrestre.', this.legamiH ? VERDE : ROSSO);
        }
      };
      this._prevedi(this.vista === 'coesione' ? 'goccia' : 'spegni', cambia);
    });
  }

  // ---------- Viste ----------

  _creaParadosso() {
    const Y0 = 1.0, ALT = 0.46;   // scala delle temperature
    const yT = (T) => Y0 + (T - T_MIN) / (T_MAX - T_MIN) * ALT;
    this.par = { T: T_INIZIO, yT, lati: {}, gasPrima: { H2S: false, H2O: false } };
    [['H2S', -1], ['H2O', 1]].forEach(([tipo, lato]) => {
      const eb = this.dati.ebollizione[tipo];
      // Modello grande (non afferrabile) che ruota piano
      const grande = this._aggiungi(new THREE.Vector3(lato * 0.3, 1.38, -0.82), { tipo, scala: 1.8, mobile: false, legami: false, ampiezza: 0.003 });
      grande.g.rotation.set(0, 0, 0); grande.r0 = new THREE.Euler(0, 0, 0);
      this._scritta(tipo === 'H2O' ? 'H₂O · acqua' : 'H₂S · acido solfidrico', new THREE.Vector3(lato * 0.3, 1.47, -0.82), '#ffffff', 0.3);
      const etStato = this._scritta('molecole unite', new THREE.Vector3(lato * 0.3, 1.03, -0.78), '#7dc8ff', 0.24);
      // Piccolo gruppo di molecole: unite (vicine) sotto l'ebollizione, gas (sparse e veloci) sopra
      const cx = lato * 0.3, cy = 1.15;
      [[0, 0, 0], [PASSO, 0, 0], [-PASSO, 0, 0], [PASSO / 2, PASSO * 0.85, 0], [-PASSO / 2, PASSO * 0.85, 0], [0, 0, PASSO], [0, PASSO * 0.4, -PASSO]]
        .forEach(([x, y, z]) => this._aggiungi(new THREE.Vector3(cx + x, cy - 0.03 + y, -0.8 + z * 0.6),
          { tipo, scala: tipo === 'H2S' ? 0.8 : 1, ampiezza: 0.004, legami: tipo === 'H2O', gas: { cx, cy, cz: -0.8 } }));
      // Scala delle temperature: zona "gas" (sopra l'ebollizione) colorata, linea dell'ambiente, cursore della temperatura
      const xs = lato * 0.58, zs = -0.85;
      const asta = new THREE.Mesh(this.geoCilPieno, new THREE.MeshStandardMaterial({ color: 0x3a4766 })); asta.scale.set(0.006, ALT, 0.006); asta.position.set(xs, Y0, zs); this.radice.add(asta);
      const gas = new THREE.Mesh(this.geoCilPieno, new THREE.MeshStandardMaterial({ color: 0xffd37d, transparent: true, opacity: 0.55 }));
      gas.position.set(xs, yT(eb), zs); this.radice.add(gas);
      const tacca = (T, colore, testo, dx) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: colore }));
        m.position.set(xs, yT(T), zs); this.radice.add(m);
        return { m, s: this._scritta(testo, new THREE.Vector3(xs + dx, yT(T), zs), '#' + colore.toString(16).padStart(6, '0'), 0.2) };
      };
      const ebT = tacca(eb, 0xff7b6b, `bolle a ${gradi(eb)}`, lato * 0.13);
      tacca(AMBIENTE, 0x6fe38a, `ambiente ${AMBIENTE} °C`, -lato * 0.13);
      tacca(0, 0x9fb4d8, '0 °C', lato * 0.08);
      this._scritta('gas', new THREE.Vector3(xs, yT(T_MAX) + 0.03, zs), '#ffd37d', 0.08);
      const cursore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.012), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      cursore.position.set(xs, yT(T_INIZIO), zs); this.radice.add(cursore);
      this.par.lati[tipo] = { gas, ebT, cursore, etStato, xs, zs, lato };
    });
    // Manopola della temperatura: binario con un pomello rosso da prendere, e pulsanti ◀ ▶
    const xc = 0, yc = 1.1, zc = -0.66, L = 0.3;
    const binario = new THREE.Mesh(new THREE.BoxGeometry(L, 0.01, 0.02), new THREE.MeshStandardMaterial({ color: 0x3a4766 }));
    binario.position.set(xc, yc, zc); this.radice.add(binario);
    const sfumatura = new THREE.Mesh(new THREE.BoxGeometry(L, 0.004, 0.022), new THREE.MeshBasicMaterial({ color: 0xff7b4b, transparent: true, opacity: 0.5 }));
    sfumatura.position.set(xc, yc + 0.006, zc); this.radice.add(sfumatura);
    const pomello = new THREE.Group();
    pomello.add(new THREE.Mesh(this.geoSfera, new THREE.MeshStandardMaterial({ color: 0xe8483a, roughness: 0.4 }))); pomello.children[0].scale.setScalar(0.022);
    const presa = new THREE.Mesh(this.geoSfera, this.matPresa); presa.scale.setScalar(0.045); pomello.add(presa);
    this.scena.add(pomello); this.oggetti.push(pomello);
    Object.assign(this.par, { pomello, binario: { xc, yc, zc, L } });
    this.par.etT = this._scritta(gradi(T_INIZIO), new THREE.Vector3(xc, yc + 0.06, zc), GIALLO, 0.16);
    this._scritta(`${gradi(T_MIN)}`, new THREE.Vector3(xc - L / 2, yc - 0.035, zc), '#9fd8ff', 0.1);
    this._scritta(`${gradi(T_MAX)}`, new THREE.Vector3(xc + L / 2, yc - 0.035, zc), '#ff9c7a', 0.1);
    this._comando('◀', 0.09, 0.08, new THREE.Vector3(xc - L / 2 - 0.08, yc, zc), () => this._cambiaT(-10));
    this._comando('▶', 0.09, 0.08, new THREE.Vector3(xc + L / 2 + 0.08, yc, zc), () => this._cambiaT(+10));
    this._pulsanteLegami(new THREE.Vector3(0, 1.22, -0.7));
    this._aggiornaTemperatura(true);
    this._posaPomello();
  }

  /** Temperatura di ebollizione dell'acqua: senza legami a idrogeno si usa quella di H2S (previsione dell'"extraterrestre"). */
  _ebAcqua() { return this.legamiH ? this.dati.ebollizione.H2O : this.dati.ebollizione.H2S; }

  _cambiaT(d) {
    this._prevedi('scalda', () => {
      const p = this.par; p.T = THREE.MathUtils.clamp(p.T + d, T_MIN, T_MAX);
      this.suoni?.suono('tick'); this._aggiornaTemperatura();
    });
  }

  /** Aggiorna scale, scritte, stato delle molecole e pannello dopo un cambio di temperatura. */
  _aggiornaTemperatura(forza = false) {
    const p = this.par; if (!p) return;
    const ebs = { H2S: this.dati.ebollizione.H2S, H2O: this._ebAcqua() };
    let msg = null;
    for (const [tipo, L] of Object.entries(p.lati)) {
      const eb = ebs[tipo], gas = p.T >= eb;
      L.cursore.position.y = p.yT(p.T);
      L.gas.scale.set(0.014, Math.max(0.001, p.yT(T_MAX) - p.yT(eb)), 0.014); L.gas.position.y = p.yT(eb);
      L.ebT.m.position.y = p.yT(eb);
      if (gas !== p.gasPrima[tipo] || forza) {
        if (gas && !p.gasPrima[tipo] && !forza) {
          this.suoni?.suono('bolle');
          msg = tipo === 'H2S' ? { testo: `A ${gradi(ebs.H2S)} H₂S bolle: le sue molecole si staccano e volano via. L'acqua è ancora unita!`, colore: VERDE }
            : { testo: `A ${gradi(ebs.H2O)} anche l'acqua bolle. Ci vuole molto più calore per rompere i legami a idrogeno.`, colore: VERDE };
        }
        p.gasPrima[tipo] = gas;
        L.etStato = this._riscrivi(L.etStato, gas ? 'GAS: molecole libere' : 'molecole unite', gas ? '#ffd37d' : '#7dc8ff', 0.24);
      }
      for (const m of this.molecole) if (m.gas && m.sost === tipo) m.inGas = gas;
    }
    p.etT = this._riscrivi(p.etT, gradi(p.T), GIALLO, 0.16);
    // Agitazione termica: le molecole unite vibrano di piu' quando fa piu' caldo
    for (const m of this.molecole) if (m.gas) m.ampiezza = 0.003 + 0.01 * (p.T - T_MIN) / (T_MAX - T_MIN);
    if (!forza || msg) this._pannelloParadosso(msg);
  }

  _creaCoesione() {
    // Goccia: molecole ai nodi di una griglia entro una sfera
    const c = new THREE.Vector3(0, 1.28, -0.8);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      if (i * i + j * j + k * k > 2) continue;   // niente angoli: forma quasi sferica (19 molecole)
      this._aggiungi(new THREE.Vector3(c.x + i * 0.1, c.y + j * 0.1, c.z + k * 0.1), { gas: { cx: c.x, cy: c.y + 0.02, cz: c.z, largo: true } });   // passo 0.1: legami solo tra vicine dirette
    }
    this._scritta('goccia d\'acqua (molecole ingrandite)', new THREE.Vector3(0, 1.45, -0.8), '#cfe2ff', 0.36);
    this._scritta('- - -  legame a idrogeno', new THREE.Vector3(0.36, 1.08, -0.8), '#8fd3ff', 0.26);
    this._pulsanteLegami(new THREE.Vector3(-0.36, 1.1, -0.7));
  }

  _creaAdesione() {
    // Parete di vetro a sinistra con punti polari (δ−) sulla superficie
    const xp = -0.32, z = -0.82;
    const parete = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.5, 0.3), new THREE.MeshStandardMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.45, roughness: 0.05 }));
    parete.position.set(xp - 0.0125, 1.24, z); this.radice.add(parete);
    const matSito = new THREE.MeshStandardMaterial({ color: 0xff8a7a, emissive: 0x551100 });
    for (let y = 1.04; y <= 1.46; y += 0.06) for (const dz of [-0.06, 0.06]) {
      const s = new THREE.Mesh(this.geoSfera, matSito); s.scale.setScalar(0.009); s.position.set(xp + 0.002, y, z + dz); this.radice.add(s);
      this.siti.push(s.position.clone());
    }
    this._scritta('vetro: superficie polare', new THREE.Vector3(xp - 0.02, 1.53, z), '#cfe8f5', 0.3);
    // Superficie dell'acqua che sale vicino al vetro (menisco concavo)
    const ys = (x) => 1.2 + 0.2 * Math.exp(-(x - xp - 0.05) / 0.09);
    for (let col = 0; col < 5; col++) {
      const x = xp + 0.07 + col * PASSO;
      for (let riga = 0; ; riga++) {
        const y = 1.06 + riga * PASSO;
        if (y > ys(x)) break;
        this._aggiungi(new THREE.Vector3(x + (riga % 2 ? 0.013 : 0), y, z + (riga % 2 ? 0.03 : -0.03)));
      }
    }
    const profilo = Array.from({ length: 30 }, (_, i) => { const x = xp + 0.01 + i * 0.016; return new THREE.Vector3(x, Math.min(ys(x), 1.36) - 0.01, z); });
    const linea = new THREE.Line(new THREE.BufferGeometry().setFromPoints(profilo), new THREE.LineBasicMaterial({ color: 0x9fe3ff }));
    this.radice.add(linea);
    this._scritta('menisco concavo', new THREE.Vector3(0.1, 1.33, z), '#9fe3ff', 0.22);
    this._scritta('- - -  adesione (acqua-vetro)', new THREE.Vector3(-0.05, 0.99, z), '#3ff0d0', 0.3);
    this._scritta('- - -  coesione (acqua-acqua)', new THREE.Vector3(0.28, 0.99, z), '#8fd3ff', 0.3);
    // A destra: provetta "vera" con il menisco concavo
    const t = this._tubo(0.035, 0.3); t.g.position.set(0.5, 1.0, -0.85); this.radice.add(t.g); this._livelloTubo(t, 0.17);
    this._scritta('provetta di vetro', new THREE.Vector3(0.5, 1.35, -0.85), '#cfe2ff', 0.22);
  }

  _creaTensione() {
    // Blocco d'acqua visto in sezione: 7 colonne x 4 righe, la riga in alto e' la superficie
    const x0 = -0.5, y0 = 1.09, z = -0.82, NC = 7, NR = 4, DY = 0.075;
    const mol = [];
    for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
      mol.push(this._aggiungi(new THREE.Vector3(x0 + c * 0.08 + (r % 2 ? 0.04 : 0), y0 + r * DY, z), { ampiezza: 0.003, legami: false }));
    }
    const ySup = y0 + (NR - 1) * DY;
    const sfondo = new THREE.Mesh(new THREE.PlaneGeometry(NC * 0.08 + 0.08, ySup - y0 + 0.07), new THREE.MeshBasicMaterial({ color: 0x2a6fc0, transparent: true, opacity: 0.25, depthWrite: false }));
    sfondo.position.set(x0 + (NC - 1) * 0.04 + 0.02, (ySup + y0) / 2, z - 0.05); this.radice.add(sfondo);
    this._scritta('ARIA', new THREE.Vector3(x0 + 0.26, ySup + 0.1, z), '#cfe2ff', 0.16);
    this._scritta('ACQUA (sezione)', new THREE.Vector3(x0 - 0.02, y0 - 0.06, z), '#8fd3ff', 0.22);
    this.evidenziate = [mol[(NR - 1) * NC + 3], mol[NC + 3]];   // una in superficie e una all'interno
    this._aloni();
    // Vaschetta con graffetta, insetto e flacone di sapone
    const v = this._vaschetta(new THREE.Vector3(0.45, 1.12, -0.82), 0.3, 0.22, 0.07); this.vasca = v;
    this._scritta('vaschetta: appoggia qui la graffetta', new THREE.Vector3(0.45, 1.25, -0.93), '#cfe2ff', 0.32);
    this._supporto(0.68, 1.095, -0.66, 0.08, 0.05, 0.06);
    this.graffetta = this._creaGraffetta(); this.graffetta.userData.inizio = new THREE.Vector3(0.68, 1.125, -0.66);
    this.graffetta.position.copy(this.graffetta.userData.inizio); this.scena.add(this.graffetta); this.oggetti.push(this.graffetta);
    this.graffetta.userData.stato = 'appoggiata';
    this.insetto = this._creaInsetto(); this.insetto.position.set(0.4, v.centro.y, -0.82); this.radice.add(this.insetto);
    // Flacone di sapone (solo disegno) e pulsante per far cadere una goccia
    const flacone = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.08, 12), this.matSapone);
    flacone.position.set(0.27, 1.16, -0.7); this.radice.add(flacone);
    const tappo = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.025, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    tappo.position.set(0.27, 1.212, -0.7); this.radice.add(tappo);
    const mFl = this._modello('flacone');
    if (mFl) { flacone.visible = tappo.visible = false; mFl.position.set(0.27, 1.12, -0.7); this.radice.add(mFl); }
    this.btnSapone = this._comando('Goccia di sapone', 0.3, 0.08, new THREE.Vector3(0.45, 1.39, -0.8), () => {
      if (this.sapone) { this.avvia('tensione'); return; }    // "Acqua pulita": si ricomincia
      this._prevedi('sapone', () => this._gocciaSapone());
    });
  }

  _gocciaSapone() {
    const v = this.vasca;
    this.btnSapone.imposta('disattivo', '...');
    this._lanciaGoccia(new THREE.Vector3(v.centro.x - 0.06, v.centro.y + 0.2, v.centro.z), this.matSapone, v.centro.y, () => {
      this.sapone = true;
      this.suoni?.suono('splash');
      // Onda che si allarga sulla superficie
      const onda = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), new THREE.MeshBasicMaterial({ color: 0x9dffb0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
      onda.rotation.x = -Math.PI / 2; onda.position.set(v.centro.x - 0.06, v.centro.y + 0.002, v.centro.z); onda.scale.setScalar(0.01);
      this.radice.add(onda); this.onda = { mesh: onda, t0: performance.now() };
      v.acqua.material = v.acqua.material.clone(); v.acqua.material.color.setHex(0x5fb0c8);   // acqua saponata
      const g = this.graffetta;
      if (g && g.userData.stato === 'galleggia' && g.parent === this.scena) this._affondaGraffetta(g);
      if (this.insetto) this.insetto.userData.affonda = performance.now();
      this.btnSapone.imposta('normale', 'Acqua pulita ↺');
      this._messaggio('Il sapone è un tensioattivo: abbassa la tensione superficiale e la "pelle" non regge più graffetta e insetto. Anche il surfactante degli alveoli è un tensioattivo.', VERDE);
    });
  }

  _creaGraffetta() {
    const p = [[0.026, -0.004], [-0.024, -0.004], [-0.03, 0.0015], [-0.024, 0.007], [0.032, 0.007], [0.037, 0.001], [0.032, -0.006], [-0.016, -0.006]]
      .map(([x, y]) => new THREE.Vector3(x, 0, y * 1.4));
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, 0.0016, 6), this.matMetallo));
    const presa = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.05), this.matPresa); g.add(presa);
    const conca = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.05, 24), new THREE.MeshBasicMaterial({ color: 0x1d4f8f, transparent: true, opacity: 0.6, depthWrite: false }));
    conca.rotation.x = -Math.PI / 2; conca.scale.set(1, 0.5, 1); conca.position.y = -0.001; conca.visible = false; g.add(conca);
    g.userData.conca = conca;
    return g;
  }

  /** Insetto che cammina sull'acqua: corpo + 6 zampe sottili, con le "fossette" sulla superficie. */
  _creaInsetto() {
    const g = new THREE.Group();
    const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.04, 4, 8), new THREE.MeshStandardMaterial({ color: 0x3b2e25 }));
    corpo.rotation.z = Math.PI / 2; corpo.position.y = 0.02; g.add(corpo);
    const matZ = new THREE.LineBasicMaterial({ color: 0x2a211b });
    const matF = new THREE.MeshBasicMaterial({ color: 0x1d4f8f, transparent: true, opacity: 0.6, depthWrite: false });
    for (const [x, lung] of [[0.02, 0.03], [0, 0.05], [-0.02, 0.06]]) for (const s of [-1, 1]) {
      const piede = new THREE.Vector3(x + (x < 0 ? -0.02 : x > 0 ? 0.01 : 0), 0.001, s * lung);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0.02, 0), new THREE.Vector3(x, 0.03, s * lung * 0.5), piede]), matZ));
      const f = new THREE.Mesh(new THREE.RingGeometry(0.002, 0.008, 12), matF); f.rotation.x = -Math.PI / 2; f.position.copy(piede); g.add(f);
    }
    const modello = this._modello('insetto');
    if (modello) {   // modello di Blender: nascondo corpo e zampe disegnati in codice (restano le fossette sull'acqua)
      for (const o of g.children) if (o === corpo || o.isLine) o.visible = false;
      g.add(modello);
    }
    g.scale.setScalar(0.9);
    return g;
  }

  _creaMoneta() {
    const c = new THREE.Vector3(0, 1.13, -0.8), R = 0.07;
    this._supporto(c.x, c.y - 0.02, c.z, 0.34, 0.02, 0.26);
    const moneta = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.008, 40), new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.7, roughness: 0.35 }));
    moneta.position.set(c.x, c.y - 0.006, c.z); this.radice.add(moneta);
    const bordo = new THREE.Mesh(new THREE.TorusGeometry(R, 0.003, 6, 40), new THREE.MeshStandardMaterial({ color: 0xb8913a, metalness: 0.7, roughness: 0.35 }));
    bordo.rotation.x = Math.PI / 2; bordo.position.set(c.x, c.y - 0.002, c.z); this.radice.add(bordo);
    const cupola = new THREE.Mesh(this.geoCupola, new THREE.MeshStandardMaterial({ color: 0x5aaeff, transparent: true, opacity: 0.6, roughness: 0.05 }));
    cupola.position.copy(c); cupola.scale.set(R * 0.98, 0.0005, R * 0.98); cupola.visible = false; this.radice.add(cupola);
    const pozza = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x5aaeff, transparent: true, opacity: 0.5, depthWrite: false }));
    pozza.rotation.x = -Math.PI / 2; pozza.position.set(c.x, c.y - 0.0095, c.z); pozza.scale.setScalar(0.001); pozza.visible = false; this.radice.add(pozza);
    // Quante gocce ci stanno: un po' diverso a ogni prova (dipende da moneta e gocce)
    this.mon = { c, R, n: 0, cap: 22 + Math.floor(Math.random() * 9), cupola, pozza, traboccata: false, sopraBordo: false, ultimaGoccia: 0, pozzaR: 0 };
    this.mon.et = this._scritta('Gocce: 0', new THREE.Vector3(c.x, c.y + 0.12, c.z), '#ffffff', 0.24);
    this._scritta('moneta', new THREE.Vector3(c.x + 0.13, c.y + 0.01, c.z + 0.05), '#ffe7a0', 0.12);
    // Contagocce: si prende; tenuto sopra la moneta fa cadere una goccia ogni 0,6 s
    const cg = new THREE.Group();
    const vetro = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.003, 0.11, 12), this.matVetro); vetro.position.y = 0.055; cg.add(vetro);
    const dentro = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.07, 10), this.matAcqua); dentro.position.y = 0.04; cg.add(dentro);
    const pera = new THREE.Mesh(this.geoSfera, new THREE.MeshStandardMaterial({ color: 0xd63b3b, roughness: 0.6 })); pera.scale.set(0.014, 0.022, 0.014); pera.position.y = 0.125; cg.add(pera);
    const presa = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), this.matPresa); presa.position.y = 0.075; cg.add(presa);
    const mCg = this._modello('contagocce');
    if (mCg) { vetro.visible = dentro.visible = pera.visible = false; cg.add(mCg); }
    cg.position.set(0.25, c.y - 0.01, c.z + 0.05); cg.userData.inizio = cg.position.clone();
    this.scena.add(cg); this.oggetti.push(cg); this.contagocce = cg;
    this._scritta('contagocce: prendimi', new THREE.Vector3(0.25, c.y + 0.19, c.z + 0.05), '#7dffc0', 0.24);
    this._comando('Goccia', 0.18, 0.08, new THREE.Vector3(-0.27, c.y + 0.05, c.z + 0.06), () => this._gocciaMoneta(new THREE.Vector3(c.x + (Math.random() - 0.5) * 0.02, c.y + 0.2, c.z)));
    this._comando('Asciuga ↺', 0.18, 0.08, new THREE.Vector3(-0.27, c.y - 0.05, c.z + 0.06), () => this.avvia('moneta'));
  }

  /** Una goccia sulla moneta (dopo la previsione). */
  _gocciaMoneta(da) {
    const m = this.mon; if (!m) return;
    this._prevedi('moneta', () => {
      this.suoni?.suono('goccia');
      if (this.contagocce?.userData.tenuto) this.vibra?.(this.contagocce, 0.15, 20);
      const sopra = Math.hypot(da.x - m.c.x, da.z - m.c.z) < m.R;
      const fondo = sopra && !m.traboccata ? m.c.y + m.cupola.scale.y : m.c.y - 0.009;
      this._lanciaGoccia(da, this.matGoccia, fondo, () => this._arrivaGoccia(sopra));
    });
  }

  _arrivaGoccia(sopra) {
    const m = this.mon; if (!m) return;
    if (!sopra) { this.suoni?.suono('splash'); m.pozzaR = Math.min(0.15, m.pozzaR + 0.01); return; }
    if (m.traboccata) { m.pozzaR = Math.min(0.16, m.pozzaR + 0.006); this.suoni?.suono('goccia'); this._pannelloMoneta({ testo: 'È già traboccata: premi "Asciuga" per ricominciare.', colore: ROSSO }); return; }
    m.n++;
    m.et = this._riscrivi(m.et, `Gocce: ${m.n}`, '#ffffff', 0.24);
    if (m.n > m.cap) {   // la "pelle" non regge piu': trabocca
      m.traboccata = true; m.pozzaR = 0.15;
      this.suoni?.suono('splash');
      this._pannelloMoneta({ testo: `Traboccata alla goccia ${m.n}! La tensione superficiale ha retto ${m.cap} gocce, poi la "pelle" si è rotta e l'acqua è scesa dalla moneta.`, colore: ROSSO });
      return;
    }
    this.suoni?.suono('goccia');
    const h = 0.055 * Math.pow(m.n / m.cap, 0.7);   // altezza della cupola (non e' un dato misurato: solo per il disegno)
    m.cupola.visible = true; m.cupola.scale.y = h;
    if (!m.sopraBordo && h > 0.02) {
      m.sopraBordo = true;
      this._pannelloMoneta({ testo: 'Guarda di lato: l\'acqua è già più alta del bordo della moneta, ma non trabocca! La "pelle" la tiene come un palloncino.', colore: VERDE });
    } else this._pannelloMoneta();
  }

  /** Fa cadere una goccia da `da` fino all'altezza `fino`, poi chiama `arrivo`. */
  _lanciaGoccia(da, materiale, fino, arrivo) {
    const mesh = new THREE.Mesh(this.geoSfera, materiale); mesh.scale.set(0.006, 0.008, 0.006); mesh.position.copy(da);
    this.scena.add(mesh);
    this.gocce.push({ mesh, v: 0, fino, arrivo });
  }

  _creaCapillarita() {
    const v = this._vaschetta(new THREE.Vector3(0, 1.1, -0.85), 0.5, 0.2, 0.08); this.vasca = v;
    // Tre tubi fissi: l'altezza raggiunta e' inversamente proporzionale al raggio (legge di Jurin, solo qualitativa)
    const K = 0.0016;
    this.tubiVia = false;
    this.tubiFissi = [[-0.15, 0.03, 'largo'], [-0.03, 0.017, 'medio'], [0.09, 0.009, 'sottile']].map(([x, r, nome]) => {
      const t = this._tubo(r, 0.34); t.g.position.set(x, v.centro.y - 0.06, v.centro.z); this.radice.add(t.g);
      t.meta = 0.06 + K / r; this._livelloTubo(t, 0.06);
      this._scritta(nome, new THREE.Vector3(x, v.centro.y + 0.31, v.centro.z), '#cfe2ff', 0.16);
      return t;
    });
    this.etTubi = this._scritta('più sottile = più in alto', new THREE.Vector3(-0.03, 1.47, -0.85), GIALLO, 0.34);
    this.etTubi.visible = false;
    // Tubicino da prendere, in piedi su un supporto a destra della vaschetta
    this._supporto(0.38, 1.065, -0.75, 0.06, 0.03, 0.06);
    const t = this._tubo(0.012, 0.26);
    const presa = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), this.matPresa); presa.position.y = 0.13; t.g.add(presa);
    t.g.position.set(0.38, 1.08, -0.75); t.g.userData.inizio = t.g.position.clone(); t.altezza = K / 0.012;
    this.scena.add(t.g); this.oggetti.push(t.g); this.tuboMobile = t;
    this._scritta('tubicino', new THREE.Vector3(0.38, 1.38, -0.75), '#7dffc0', 0.16);
    this._scritta('Nelle piante: lo xilema è fatto di tubicini sottilissimi', new THREE.Vector3(0.45, 1.25, -0.75), '#b8f0c8', 0.4);
    // Striscia di carta assorbente e zolletta di zucchero (a sinistra): si bagnano dal basso verso l'alto
    this._supporto(-0.4, 1.065, -0.72, 0.16, 0.03, 0.07);
    this.assorbenti = [
      this._assorbente('carta', 0.04, 0.2, 0.003, 0xf4f4f0, 0x7fa9d6, 0.08, new THREE.Vector3(-0.44, 1.08, -0.72)),
      this._assorbente('zolletta', 0.035, 0.035, 0.035, 0xfbfbf7, 0x9cc8ee, 0.35, new THREE.Vector3(-0.36, 1.08, -0.72)),
    ];
    this._scritta('carta', new THREE.Vector3(-0.44, 1.33, -0.72), '#7dffc0', 0.1);
    this._scritta('zucchero', new THREE.Vector3(-0.36, 1.15, -0.72), '#7dffc0', 0.13);
  }

  /** Oggetto che assorbe l'acqua (origine in basso): la parte bagnata cresce dal basso. velocita' = frazione al secondo. */
  _assorbente(nome, lx, ly, lz, coloreAsciutto, coloreBagnato, velocita, pos) {
    const g = new THREE.Group();
    const asciutto = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), new THREE.MeshStandardMaterial({ color: coloreAsciutto, roughness: 0.9 }));
    asciutto.position.y = ly / 2; g.add(asciutto);
    const geoB = new THREE.BoxGeometry(lx * 1.04, 1, lz * 1.15); geoB.translate(0, 0.5, 0);
    const bagnato = new THREE.Mesh(geoB, new THREE.MeshStandardMaterial({ color: coloreBagnato, roughness: 0.4, transparent: true, opacity: 0.9 }));
    bagnato.scale.y = 0.0001; bagnato.visible = false; g.add(bagnato);
    const presa = new THREE.Mesh(new THREE.BoxGeometry(Math.max(lx, 0.06), Math.max(ly, 0.06), Math.max(lz, 0.06)), this.matPresa); presa.position.y = ly / 2; g.add(presa);
    g.position.copy(pos);
    g.userData = { nome, ly, bagnato, velocita, quanto: 0, inizio: pos.clone(), avvisato: false };
    this.scena.add(g); this.oggetti.push(g);
    return g;
  }

  /** Alone giallo attorno alle molecole evidenziate (tensione superficiale). */
  _aloni() {
    for (const m of this.molecole) if (m.g.userData.alone) { m.g.remove(m.g.userData.alone); m.g.userData.alone = null; }
    for (const m of this.evidenziate) {
      const a = new THREE.Mesh(this.geoSfera, this.matAlone); a.scale.setScalar(0.04); a.raycast = () => {};
      m.g.add(a); m.g.userData.alone = a;
    }
  }

  // ---------- Interazione ----------

  alAfferra(o) {
    this.suoni?.suono('prendi');
    const m = this.molecole.find((x) => x.g === o);
    if (m) {
      m.tenuta = true; m.libera = false;
      if (this.vista === 'tensione') { this.evidenziate = [m]; this._aloni(); this._messaggio('Portala in superficie e poi in profondità: guarda la freccia gialla.'); }
      else if (this.vista !== 'paradosso' && this.legamiH) this._messaggio('Tirala lontano: i legami a idrogeno si allungano (arancioni) e la trattengono.');
      return;
    }
    if (o === this.graffetta) { o.userData.stato = 'tenuta'; o.userData.caduta = null; o.userData.conca.visible = false; this._messaggio('Appoggiala piano, quasi a contatto con l\'acqua. Se la lasci cadere dall\'alto...'); }
    if (this.tuboMobile && o === this.tuboMobile.g) this._messaggio('Immergi la parte bassa del tubicino nella vaschetta e aspetta.');
    if (this.par && o === this.par.pomello) { o.userData.tenuto = true; this._prevedi('scalda'); }
    if (o === this.contagocce) o.userData.tenuto = true;
    if (o === this.contagocce) this._pannelloMoneta({ testo: 'Tieni la punta del contagocce sopra la moneta: le gocce cadono da sole.', colore: GIALLO });
    if (this.assorbenti?.includes(o)) this._messaggio(`Immergi la parte bassa della ${o.userData.nome === 'carta' ? 'carta assorbente' : 'zolletta'} nella vaschetta e aspetta.`);
  }

  alRilascio(o) {
    const m = this.molecole.find((x) => x.g === o);
    if (m) {
      m.tenuta = false;
      if (this.vista === 'tensione' || !m.legami || !this.legamiH) { m.libera = false; return; }
      // Torna al suo posto se e' ancora vicina ad altre molecole (i legami a idrogeno la richiamano)
      const p = o.getWorldPosition(new THREE.Vector3());
      const vicina = this.molecole.some((x) => x !== m && x.legami && x.g.position.distanceTo(p) < D_TORNA);
      m.libera = !vicina;
      if (this.vista === 'paradosso') return;
      if (vicina) { this.suoni?.suono('legame'); this._messaggio('I legami a idrogeno l\'hanno riportata tra le altre: è la coesione.', VERDE); }
      else { this.suoni?.suono('errore'); this._messaggio('Troppo lontana: i legami a idrogeno si sono rotti. Riavvicinala alle altre e lasciala.', ROSSO); }
      return;
    }
    if (o === this.graffetta) this._rilasciaGraffetta(o);
    if (this.tuboMobile && o === this.tuboMobile.g) {
      if (this._livelloMobile() > 0) { this.suoni?.suono('aggancio'); this._messaggio('L\'acqua sale da sola: adesione alle pareti, coesione e tensione del menisco.', VERDE); }
      else this._torna(o);
    }
    if (this.par && o === this.par.pomello) { o.userData.tenuto = false; this._posaPomello(); }
    if (o === this.contagocce) { o.userData.tenuto = false; this._torna(o); }
    if (this.assorbenti?.includes(o) && !this._immerso(o)) this._torna(o);
  }

  /** Riporta un oggetto al suo posto di partenza, dritto. */
  _torna(o) { o.position.copy(o.userData.inizio); o.quaternion.identity(); }

  _dentroVasca(p, margine = 0) {
    const v = this.vasca; return v && Math.abs(p.x - v.centro.x) < v.lx / 2 - margine && Math.abs(p.z - v.centro.z) < v.lz / 2 - margine;
  }

  /** true se la base dell'oggetto e' sott'acqua nella vaschetta. */
  _immerso(o) {
    const base = o.getWorldPosition(new THREE.Vector3()), sup = this.vasca?.centro.y;
    return this.vasca && this._dentroVasca(base, 0.01) && base.y < sup - 0.003 && base.y > sup - this.vasca.prof - 0.02;
  }

  _rilasciaGraffetta(g) {
    const p = g.getWorldPosition(new THREE.Vector3()), sup = this.vasca.centro.y;
    g.userData.caduta = { da: p.clone(), t0: performance.now() };
    if (this._dentroVasca(p, 0.03) && p.y - sup < 0.05 && p.y > sup - 0.01 && !this.sapone) {
      g.userData.stato = 'galleggia'; g.userData.arrivo = new THREE.Vector3(p.x, sup + 0.002, p.z);
      this.suoni?.suono('successo');
      this._messaggio('Galleggia! L\'acciaio è più denso dell\'acqua, ma la "pelle" della superficie la sostiene: guarda la conca.', VERDE);
    } else if (this._dentroVasca(p, 0.02)) {
      this._affondaGraffetta(g, p);
      this.suoni?.suono('errore');
      this._messaggio(this.sapone ? 'Con il sapone la superficie non regge più: la graffetta affonda. Premi "Acqua pulita".'
        : 'È caduta dall\'alto: ha rotto la superficie ed è affondata. Riprendila e appoggiala piano.', ROSSO);
    } else {
      g.userData.stato = 'torna'; g.userData.arrivo = g.userData.inizio.clone();
    }
  }

  _affondaGraffetta(g, da = g.position.clone()) {
    g.userData.stato = 'affonda'; g.userData.caduta = { da: da.clone(), t0: performance.now() };
    g.userData.arrivo = new THREE.Vector3(da.x, this.vasca.centro.y - this.vasca.prof + 0.004, da.z);
    g.userData.conca.visible = false;
  }

  _livelloMobile() {
    const t = this.tuboMobile; if (!t) return 0;
    if (!this._immerso(t.g)) return 0;
    const base = t.g.getWorldPosition(new THREE.Vector3());
    return Math.min(t.lung - 0.005, this.vasca.centro.y - base.y + t.altezza);
  }

  /** Pomello della temperatura: lasciato, torna sul binario nella posizione della temperatura attuale. */
  _posaPomello() {
    const p = this.par, b = p.binario;
    p.pomello.quaternion.identity();
    p.pomello.position.set(b.xc - b.L / 2 + (p.T - T_MIN) / (T_MAX - T_MIN) * b.L, b.yc + 0.02, b.zc);
  }

  // ---------- Sfida ----------

  /** Domande sul paradosso (dati dal documento di Riccardo e dalla tavola periodica). */
  _domandeParadosso() {
    const eb = this.dati.ebollizione, en = this.en;
    const piu = en.O.elettronegativita > en.H.elettronegativita ? 0 : 1;
    return [
      { intestazione: 'Paradosso', testo: 'A temperatura ambiente l\'acido solfidrico (H₂S) è...', opzioni: ['Un gas', 'Un liquido', 'Un solido'], giusta: 0, spiegazione: `H₂S bolle a ${gradi(eb.H2S)}.` },
      { intestazione: 'Paradosso', testo: 'A che temperatura bolle l\'acqua?', opzioni: [gradi(eb.H2S), '0 °C', gradi(eb.H2O)], giusta: 2, spiegazione: 'Lo zolfo farebbe prevedere un gas, invece...' },
      { intestazione: 'Paradosso', testo: 'Che forma ha la molecola d\'acqua?', opzioni: ['Lineare (180°)', `Piegata (${virg(this.dati.angolo_H2O)}°)`], giusta: 1, spiegazione: 'La forma piegata la rende una piccola calamita.' },
      { intestazione: 'Paradosso', testo: 'Cosa tiene unite le molecole d\'acqua?', opzioni: ['Legami a idrogeno', 'Legami ionici', 'Niente'], giusta: 0, spiegazione: 'Una rete dinamica di legami a idrogeno.' },
      { intestazione: 'Paradosso', testo: 'Nella molecola d\'acqua, quale atomo è più elettronegativo?', opzioni: ['Ossigeno', 'Idrogeno', 'Sono uguali'], giusta: piu, spiegazione: `O ${virg(en.O.elettronegativita)}, H ${virg(en.H.elettronegativita)}.` },
    ];
  }

  /** n domande: una per proprieta' (esempi e ruoli della tabella) + domande sul paradosso, in ordine casuale. */
  avviaSfida(n = 6) {
    this._pulisci(); this.vista = null;
    this.radice.visible = true; this.linee.visible = false;
    const mescola = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const chiavi = Object.keys(this.dati.proprieta), nomi = chiavi.map((k) => this.dati.proprieta[k].nome);
    const pool = [];
    for (const [i, k] of chiavi.entries()) {
      const p = this.dati.proprieta[k];
      for (const e of [...p.esempi, p.ruolo]) pool.push({ k, intestazione: 'Quale proprietà dell\'acqua spiega questo?', testo: `«${e}»`, opzioni: nomi, giusta: i, spiegazione: `${p.nome}: ${p.origine}` });
    }
    mescola(pool);
    const scelte = chiavi.map((k) => pool.find((d) => d.k === k));   // una domanda per ogni proprieta'
    const domande = mescola([...scelte, ...mescola(this._domandeParadosso()).slice(0, Math.max(0, n - scelte.length))]);
    this.sfida = { domande, i: 0, punti: 0, tentativi: 0, attesa: false, esiti: [] };
    this.gruppoRisposte.visible = true;
    this._domanda();
  }

  fermaSfida() { this.sfida = null; this.gruppoRisposte.visible = false; this._pallini(); }

  _domanda(esito = null) {
    const s = this.sfida, d = s.domande[s.i];
    if (!esito) this.risposte.forEach((p, i) => { p.mesh.visible = i < d.opzioni.length; if (i < d.opzioni.length) p.imposta('normale', d.opzioni[i]); });
    const righe = [
      { testo: `Sfida: domanda ${s.i + 1} di ${s.domande.length}   ·   punti ${s.punti}`, dimensione: 40, grassetto: true, colore: GIALLO },
      { testo: d.intestazione, dimensione: 38, colore: '#9ecbff' },
      { testo: d.testo, dimensione: 46, grassetto: true },
    ];
    if (esito) righe.push(esito);
    this._scrivi(righe, esito?.tinta || null);
    this._pallini();
  }

  _rispondi(i, pulsante) {
    const s = this.sfida; if (!s || s.attesa) return;
    const d = s.domande[s.i];
    if (i === d.giusta) {
      const guadagno = s.tentativi === 0 ? 2 : 1; s.punti += guadagno;
      pulsante.imposta('selezionato'); this.suoni?.suono('successo');
      s.esiti[s.i] = s.tentativi === 0 ? 'ok' : 'quasi';
      this._prossima({ testo: `Giusto! ${d.spiegazione} (+${guadagno})`, dimensione: 38, colore: VERDE, tinta: TINTA_OK });
    } else {
      s.tentativi++; pulsante.imposta('spento'); this.suoni?.suono('errore');
      if (s.tentativi >= 2 || d.opzioni.length <= 2) {
        this.risposte[d.giusta].imposta('selezionato');
        s.esiti[s.i] = 'no';
        this._prossima({ testo: `Era: ${d.opzioni[d.giusta]}. ${d.spiegazione}`, dimensione: 38, colore: ROSSO, tinta: TINTA_NO });
      } else this._domanda({ testo: 'Non è questa: riprova (vale 1 punto).', dimensione: 38, colore: ROSSO, tinta: TINTA_NO });
    }
  }

  _prossima(esito) {
    const s = this.sfida; s.attesa = true;
    this._domanda(esito);
    setTimeout(() => {
      if (this.sfida !== s) return;
      s.i++; s.tentativi = 0; s.attesa = false;
      if (s.i < s.domande.length) { this._domanda(); return; }
      const max = s.domande.length * 2;
      this._scrivi([
        { testo: 'Sfida finita!', dimensione: 60, grassetto: true, colore: GIALLO },
        { testo: `Punti: ${s.punti} su ${max}`, dimensione: 48, grassetto: true },
        { testo: 'Premi Sfida per riprovare, o scegli una proprietà.', dimensione: 36, colore: '#9ecbff' },
      ]);
      this.gruppoRisposte.visible = false; this.sfida = null; this._pallini();
      this.suoni?.suono('successo');
      this.alFineSfida?.(s.punti, max);
    }, 2600);
  }

  // ---------- Animazione ----------

  aggiorna(t) {
    if (!this.attivo) return;
    const dt = this._tPrec == null ? 0.016 : Math.min(0.1, t - this._tPrec); this._tPrec = t;
    const k = 1 - Math.exp(-dt * 3);
    const bersaglio = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const caldo = this.par ? (this.par.T - T_MIN) / (T_MAX - T_MIN) : 0.5;
    for (const m of this.molecole) {
      if (m.tenuta || m.libera) continue;
      const f = m.fase;
      if (m.gas && m.inGas) {   // gas: le molecole vagano lontane tra loro (piu' veloci se fa piu' caldo)
        const v = m.gas.largo ? 0.5 : 0.5 + caldo, a = m.gas.largo ? 1.8 : 1;
        bersaglio.set(m.gas.cx + Math.sin(t * 0.7 * v + f) * 0.14 * a, m.gas.cy + Math.sin(t * 0.9 * v + f * 1.7) * 0.09 * a, m.gas.cz + Math.sin(t * 0.6 * v + f * 2.3) * 0.08 * a);
      } else {                  // unite: piccola "danza" attorno alla posizione di riposo
        const a = m.ampiezza;
        bersaglio.set(m.casa.x + Math.sin(t * 2.1 + f) * a, m.casa.y + Math.sin(t * 2.7 + f * 1.3) * a, m.casa.z + Math.sin(t * 1.9 + f * 0.7) * a);
      }
      m.g.position.lerp(bersaglio, m.gas && m.inGas ? k * 0.5 : k);
      e.set(m.r0.x + Math.sin(t * 1.1 + f) * 0.35, m.r0.y + Math.sin(t * 0.8 + f * 2) * (m.mobile ? 0.5 : 1.2) + (m.mobile ? 0 : t * 0.4), m.r0.z + Math.sin(t * 1.4 + f) * 0.3);
      m.g.quaternion.slerp(q.setFromEuler(e), k);
    }
    this._aggiornaLegami(t);
    this._aggiornaForze();
    this._aggiornaOggetti(t, dt);
  }

  /** Ricalcola i legami a idrogeno (molecola-molecola) e di adesione (molecola-vetro). Fa vibrare se una molecola tenuta tira. */
  _aggiornaLegami(t) {
    const pos = this.lineeGeo.attributes.position.array, col = this.lineeGeo.attributes.color.array, dis = this.lineeGeo.attributes.lineDistance.array;
    let n = 0;
    const seg = (a, b, c) => {
      if (n >= this.maxLinee) return;
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6); col.set([c.r, c.g, c.b, c.r, c.g, c.b], n * 6);
      dis[n * 2] = 0; dis[n * 2 + 1] = a.distanceTo(b); n++;
    };
    const mol = this.legamiH ? this.molecole.filter((m) => m.legami && m.g.visible && !m.inGas) : [];
    const P = mol.map((m) => m.g.getWorldPosition(new THREE.Vector3()));
    const atomi = mol.map((m) => ({ O: m.g.userData.centro.getWorldPosition(new THREE.Vector3()), H: m.g.userData.H.map((h) => h.getWorldPosition(new THREE.Vector3())) }));
    const conta = mol.map(() => 0), teso = mol.map(() => 0);
    const c = new THREE.Color();
    for (let i = 0; i < mol.length; i++) for (let j = i + 1; j < mol.length; j++) {
      const d = P[i].distanceTo(P[j]); if (d > D_LEGAME) continue;
      // Il legame va dall'ossigeno di una all'idrogeno (piu' vicino) dell'altra
      let best = null, bd = Infinity;
      for (const [A, B] of [[atomi[i], atomi[j]], [atomi[j], atomi[i]]]) for (const h of B.H) { const dd = A.O.distanceTo(h); if (dd < bd) { bd = dd; best = [A.O, h]; } }
      c.copy(AZZURRO).lerp(ARANCIO, THREE.MathUtils.clamp((d - 0.1) / 0.03, 0, 1));
      seg(best[0], best[1], c);
      conta[i]++; conta[j]++;
      if (d > D_TESO) { teso[i]++; teso[j]++; }
    }
    for (const s of this.siti) for (let i = 0; i < mol.length; i++) {
      if (P[i].distanceTo(s) > D_SITO) continue;
      const h = atomi[i].H[0].distanceTo(s) < atomi[i].H[1].distanceTo(s) ? atomi[i].H[0] : atomi[i].H[1];
      seg(s, h, CIANO); conta[i]++;
    }
    this.lineeGeo.setDrawRange(0, n * 2);
    for (const a of ['position', 'color', 'lineDistance']) this.lineeGeo.attributes[a].needsUpdate = true;
    // Vibrazione: legame rotto = colpo deciso; legami tesi = piccoli impulsi
    mol.forEach((m, i) => {
      if (!m.tenuta) { m.nLegami = conta[i]; return; }
      if (conta[i] < m.nLegami) { this.vibra?.(m.g, 0.7, 60); this.suoni?.suono('tick'); }
      else if (teso[i] && t - (m.ultimaVibra || 0) > 0.25) { m.ultimaVibra = t; this.vibra?.(m.g, 0.12 + 0.08 * teso[i], 25); }
      m.nLegami = conta[i];
    });
  }

  /** Tensione superficiale: frecce verso le molecole vicine e risultante. */
  _aggiornaForze() {
    const usa = this.vista === 'tensione' && !this.sfida;
    this.frecce.forEach((F, i) => {
      const m = usa ? this.evidenziate[i] : null;
      if (!m) { for (const a of F.vicine) a.visible = false; F.ris.visible = false; if (F.etichetta) F.etichetta.visible = false; return; }
      const p = m.g.getWorldPosition(new THREE.Vector3()), somma = new THREE.Vector3();
      let k = 0;
      for (const o of this.molecole) {
        if (o === m || !o.g.visible) continue;
        const d = o.g.getWorldPosition(new THREE.Vector3()).sub(p); const len = d.length();
        if (len > R_VICINE || len < 1e-4 || k >= F.vicine.length) continue;
        d.divideScalar(len); somma.add(d);
        const a = F.vicine[k++]; a.position.copy(p); a.setDirection(d); a.setLength(0.05, 0.012, 0.008); a.visible = true;
      }
      for (; k < F.vicine.length; k++) F.vicine[k].visible = false;
      const forte = somma.length() > 0.6;
      F.ris.visible = forte;
      if (forte) { F.ris.position.copy(p); F.ris.setDirection(somma.clone().normalize()); F.ris.setLength(Math.min(0.14, 0.035 * somma.length()), 0.022, 0.016); }
      const testo = forte ? (somma.y < -0.3 ? 'risultante verso l\'interno' : 'risultante non nulla') : 'risultante ≈ 0';
      if (testo !== F.testo || !F.etichetta) {
        if (F.etichetta) { this.radice.remove(F.etichetta); F.etichetta.material.map.dispose(); }
        F.etichetta = this._etichetta(testo, forte ? '#ffd23f' : '#9fd8ff', 0.3); this.radice.add(F.etichetta); F.testo = testo;
      }
      F.etichetta.visible = true;
      F.etichetta.position.set(p.x, p.y + 0.055, p.z + 0.03);
    });
  }

  /** Graffetta, insetto, gocce, onda del sapone, cupola, acqua nei tubi e negli oggetti assorbenti, pomello. */
  _aggiornaOggetti(t, dt) {
    const ora = performance.now();
    const g = this.graffetta;
    if (g && g.userData.caduta && g.parent === this.scena) {
      const c = g.userData.caduta, s = Math.min(1, (ora - c.t0) / (g.userData.stato === 'galleggia' ? 400 : 900));
      g.position.lerpVectors(c.da, g.userData.arrivo, s * s);
      g.quaternion.slerp(new THREE.Quaternion(), 0.2);
      if (s >= 1) { g.userData.caduta = null; g.userData.conca.visible = g.userData.stato === 'galleggia'; }
    }
    if (g && g.userData.stato === 'galleggia' && !g.userData.caduta && g.parent === this.scena) g.position.y = this.vasca.centro.y + 0.002 + Math.sin(t * 2) * 0.0008;
    if (this.insetto) {
      const ins = this.insetto, v = this.vasca;
      if (ins.userData.affonda) {   // con il sapone l'insetto sprofonda e si inclina
        const s = Math.min(1, (ora - ins.userData.affonda) / 1500);
        ins.position.y = v.centro.y - s * 0.045; ins.rotation.z = s * 0.5;
      } else {                       // pattina in cerchio sulla superficie
        const a = t * 0.35;
        ins.position.set(v.centro.x - 0.03 + Math.cos(a) * 0.06, v.centro.y, v.centro.z + Math.sin(a) * 0.05);
        ins.rotation.y = -a;
      }
    }
    // Gocce che cadono (accelerano verso il basso)
    for (const d of [...this.gocce]) {
      d.v += 2.5 * dt; d.mesh.position.y -= d.v * dt;
      if (d.mesh.position.y <= d.fino) {
        this.scena.remove(d.mesh); this.gocce.splice(this.gocce.indexOf(d), 1);
        d.arrivo?.();
      }
    }
    if (this.onda) {
      const s = Math.min(1, (ora - this.onda.t0) / 1200);
      this.onda.mesh.scale.setScalar(0.01 + s * 0.12); this.onda.mesh.material.opacity = 0.8 * (1 - s);
      if (s >= 1) { this.radice.remove(this.onda.mesh); this.onda = null; }
    }
    if (this.btnSapone && this.btnSapone.stato === 'disattivo' && !this.gocce.length && !this.sapone) this.btnSapone.imposta('normale', 'Goccia di sapone');
    // Moneta: gocce dal contagocce tenuto sopra la moneta; cupola che si abbassa e pozza che si allarga quando trabocca
    const m = this.mon;
    if (m) {
      const cg = this.contagocce;
      if (cg && cg.userData.tenuto && ora - m.ultimaGoccia > 600 && !this.prev) {
        const punta = cg.getWorldPosition(new THREE.Vector3());
        if (Math.hypot(punta.x - m.c.x, punta.z - m.c.z) < m.R + 0.03 && punta.y > m.c.y + 0.03 && punta.y < m.c.y + 0.35) {
          m.ultimaGoccia = ora; this._gocciaMoneta(punta);
        }
      }
      if (m.traboccata) m.cupola.scale.y += (0.012 - m.cupola.scale.y) * Math.min(1, dt * 4);
      if (m.pozzaR > 0) { m.pozza.visible = true; const r = m.pozza.scale.x + (m.pozzaR - m.pozza.scale.x) * Math.min(1, dt * 3); m.pozza.scale.setScalar(r); }
    }
    // Tubi fissi della capillarita': si riempiono dopo la previsione
    if (this.tubiVia) {
      let pieni = true;
      for (const tb of this.tubiFissi) {
        if (tb.livello < tb.meta) { this._livelloTubo(tb, Math.min(tb.meta, tb.livello + dt * 0.04)); pieni = false; }
      }
      if (pieni && this.etTubi && !this.etTubi.visible) {
        this.etTubi.visible = true;
        this._messaggio('Nel tubo sottile l\'acqua sale di più: l\'adesione alle pareti tira su una colonna d\'acqua più leggera. Ora prova tu con tubicino, carta e zucchero.', VERDE);
      }
    }
    const tm = this.tuboMobile;
    if (tm) {
      const meta = this._livelloMobile();
      const v = meta > tm.livello ? Math.min(meta, tm.livello + dt * 0.06) : Math.max(meta, tm.livello - dt * 0.2);   // sale piano, scende in fretta
      if (Math.abs(v - tm.livello) > 1e-5) this._livelloTubo(tm, v);
    }
    // Carta assorbente e zolletta: la parte bagnata sale finche' l'oggetto resta immerso (e resta bagnata)
    for (const a of this.assorbenti || []) {
      const u = a.userData;
      if (this._immerso(a) && u.quanto < 1) {
        u.quanto = Math.min(1, u.quanto + u.velocita * dt);
        u.bagnato.visible = true; u.bagnato.scale.y = u.ly * u.quanto;
        if (!u.avvisato) {
          u.avvisato = true; this.suoni?.suono('goccia');
          this._messaggio(u.nome === 'carta' ? 'L\'acqua sale nella carta: tra le fibre ci sono tanti canali sottilissimi, come tubicini.'
            : 'L\'acqua sale nella zolletta passando negli spazi sottili tra i granelli di zucchero.', VERDE);
        }
      }
    }
    // Temperatura dal pomello tenuto in mano (solo dopo la previsione)
    const p = this.par;
    if (p && p.pomello.userData.tenuto && this.previsti.has('scalda')) {
      const b = p.binario, x = p.pomello.getWorldPosition(new THREE.Vector3()).x;
      const T = Math.round(THREE.MathUtils.clamp(T_MIN + (x - (b.xc - b.L / 2)) / b.L * (T_MAX - T_MIN), T_MIN, T_MAX) / 5) * 5;
      if (T !== p.T) { p.T = T; this._aggiornaTemperatura(); if (T % 20 === 0) this.vibra?.(p.pomello, 0.1, 15); }
    }
  }
}
