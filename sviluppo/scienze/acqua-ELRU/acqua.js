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
import { PannelloTesto, scrittaSprite } from 'comune/pannello.js';
import { Pulsante3D } from 'comune/menu.js';
import { GLTFLoader } from 'comune/lib/three/jsm/loaders/GLTFLoader.js';
import { Cursore, creaLevetta, creaBinario } from 'comune/cursore.js';
import { BANCO } from 'comune/banco.js';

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
const PROF_MENISCO = 0.3;     // profondita' del menisco concavo, in raggi del tubo (solo disegno)
const Y_PIANO = 1.02;          // piano del banco nelle coordinate della lezione (pivot di ctx.banco in lezione.js)
const AMBIENTE = 20;          // temperatura ambiente usata nelle scritte (°C)

// Misure REALI (metri nel mondo) degli oggetti di uso comune, per proporzioni credibili tra loro (richiesta di Riccardo,
// 2026-12-04: "il sapone e' troppo piccolo"). Le molecole invece restano modelli ingranditi. Valori tipici di oggetti comuni:
// flacone di sapone liquido da 250-300 mL, brocca da 1 L, contagocce (pipetta Pasteur con tettarella), spugna da cucina,
// graffetta n. 2 (33 mm), moneta da 2 euro (25,75 mm), zolletta di zucchero, striscia di carta da filtro.
const REALE = {
  flacone: 0.17, brocca: 0.19, contagocce: 0.12, spugna: 0.10, graffetta: 0.033, insetto: 0.05,
  moneta: 0.02575, zolletta: 0.016, carta: [0.025, 0.15], provetta: [0.025, 0.16], tubicino: [0.008, 0.16], goccia: 0.0045,
};

const COLORI = { O: 0xe0453a, H: 0xf2f2f2, S: 0xf2d24e };
const AZZURRO = new THREE.Color(0x8fd3ff), ARANCIO = new THREE.Color(0xffa040), CIANO = new THREE.Color(0x3ff0d0);
const virg = (v) => String(v).replace('.', ',');
const gradi = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' °C';
const TINTA_OK = 'rgba(22,86,50,0.94)', TINTA_NO = 'rgba(100,32,32,0.94)';   // sfondo del pannello nel feedback della Sfida
const VERDE = '#6fe38a', ROSSO = '#ff9c7a', GIALLO = '#ffd166';

/** Frase finale di ogni esperimento: cosa si puo' fare a banco libero. */
const FINE = {
  paradosso: 'scalda, raffredda e spegni i legami a idrogeno quante volte vuoi.',
  coesione: 'prendi e lascia le molecole, prova la leva dei legami.',
  adesione: 'sposta le molecole vicino e lontano dal vetro, riprendi la provetta.',
  tensione: 'riprova con la graffetta e il sapone. Per ricominciare versa acqua pulita con la brocca.',
  moneta: 'riprova a contare le gocce. Per ricominciare asciuga la moneta con la spugna.',
  capillarita: 'immergi tubicino, carta e zolletta quante volte vuoi.',
};

const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _S2 = new THREE.Vector3();

export class ModuloAcqua {
  /** @param scena, dati = dati/acqua.json, tavola = elementi-acqua.json (H, O, S con le elettronegativita') */
  constructor(scena, dati, tavola) {
    this.scena = scena; this.dati = dati;
    this.en = Object.fromEntries(tavola.filter((e) => ['H', 'O', 'S'].includes(e.simbolo)).map((e) => [e.simbolo, e]));
    this.attivo = false; this.vista = null; this.sfida = null;
    this.suoni = null;            // oggetto Audio, assegnato dall'app
    this.vibra = null;            // (oggetto, intensita', ms): vibrazione del controller che tiene l'oggetto (assegnata dall'app)
    this.alFineSfida = null;      // (punti, max) a fine sfida
    this.alGuida = null;          // (testo del passo, numero passo, totale): la lezione lo mostra anche nella riga di aiuto del desktop
    this.radice = new THREE.Group(); scena.add(this.radice);   // oggetti fissi della vista corrente
    this.molecole = [];           // { g, casa, fase, libera, tenuta, mobile, legami, gas, sost }
    this.oggetti = [];            // altri oggetti afferrabili (graffetta, tubicino, contagocce, ...)
    this.siti = [];               // punti polari della parete di vetro (adesione)
    this.evidenziate = [];        // tensione: molecole di cui si mostrano le forze
    this.gocce = [];              // gocce che cadono (moneta, sapone)
    this.tubi = [];               // tubi e provette con l'acqua (vedi _tubo)
    this.premibiliVista = [];     // pulsanti creati dalla vista corrente
    this._tPrec = null;
    this.scalaMondo = 1;          // scala del gruppo della lezione nel mondo (la lezione la imposta dopo ctx.banco): serve per le misure reali

    // Materiali e geometrie condivisi
    this.geoSfera = new THREE.SphereGeometry(1, 14, 10);
    this.geoCil = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    this.geoCilPieno = new THREE.CylinderGeometry(1, 1, 1, 16); this.geoCilPieno.translate(0, 0.5, 0);   // base in y=0
    this.geoCupola = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);                // mezza sfera, base in y=0
    this.mat = Object.fromEntries(Object.entries(COLORI).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })]));
    this.matPresa = new THREE.MeshBasicMaterial({ visible: false });
    // Acqua (v2.21): azzurro chiaro e trasparente, senza scrivere la profondita' (si vede attraverso senza "fette" scure)
    this.matAcqua = new THREE.MeshStandardMaterial({ color: 0x55b2ff, emissive: 0x0b3a66, transparent: true, opacity: 0.45, roughness: 0.08, depthWrite: false });
    this.matPelo = new THREE.MeshStandardMaterial({ color: 0x9ad6ff, emissive: 0x123f66, transparent: true, opacity: 0.6, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    this.matGoccia = new THREE.MeshStandardMaterial({ color: 0x4fa8ff, transparent: true, opacity: 0.8, roughness: 0.1 });
    this.matSapone = new THREE.MeshStandardMaterial({ color: 0x7dff9b, transparent: true, opacity: 0.85, roughness: 0.2 });
    this.matMenisco = this.matPelo;   // il menisco e' il pelo dell'acqua nel tubo
    this.matVetro = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    this.matAlone = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.25, depthWrite: false });
    this.matMetallo = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.8, roughness: 0.3 });
    this.matLegno = new THREE.MeshStandardMaterial({ color: 0x8a6e52, roughness: 0.8 });
    // Menisco concavo di raggio 1 (si scala sul raggio del tubo): conca profonda mezzo raggio
    // Menisco concavo: quasi piatto al centro, sale solo vicino al vetro (profondita' 0,3 raggi)
    this.geoMenisco = new THREE.LatheGeometry([0, 0.2, 0.4, 0.55, 0.7, 0.8, 0.88, 0.94, 0.98, 1].map((x) => new THREE.Vector2(x, -PROF_MENISCO + PROF_MENISCO * x ** 4)), 24);
    // Colonna d'acqua nei tubi: cilindro liscio con il fondo (24 lati), base in y = 0; la cima la taglia un piano orizzontale
    this.geoColonna = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false); this.geoColonna.translate(0, 0.5, 0);
    this.geoDisco = new THREE.CircleGeometry(1, 28);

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
      vicine: Array.from({ length: 16 }, () => this._freccia(0x9fd8ff, 0.012, 0.008)),   // in 3D una molecola interna ha fino a 12-14 vicine
      ris: this._freccia(0xffd23f, 0.022, 0.016),
      etichetta: null, testo: '',
    }));

    // Pannello del modulo e pulsanti propri (Avanti, previsioni, risposte della sfida)
    this.pannello = new PannelloTesto(1.2, 0.66, 1280);
    this.pannello.mesh.position.set(0, 1.86, -1.0);
    this.pannello.mesh.rotation.x = 0.28;   // inclinato verso chi guarda dal basso: si legge senza alzare troppo la testa
    scena.add(this.pannello.mesh);
    this.premibiliFissi = [];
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
    await Promise.all(['insetto', 'contagocce', 'flacone', 'manopola', 'brocca', 'spugna', 'graffetta', 'zolletta', 'tubo', 'vaschetta'].map(async (nome) => {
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

  /** Metri nel mondo -> unita' della lezione (il gruppo della lezione e' scalato di `scalaMondo`). */
  _m(metri) { return metri / this.scalaMondo; }

  /** Scala `oggetto` (in modo uniforme) perche' la sua misura piu' grande lungo `asse` ('x', 'y', 'z' o 'max') sia `metri` nel mondo. */
  _dimensiona(oggetto, metri, asse = 'max') {
    oggetto.updateMatrixWorld(true);
    const b = new THREE.Box3(), inv = new THREE.Matrix4().copy(oggetto.matrixWorld).invert(), tmp = new THREE.Box3();
    oggetto.traverse((o) => { if (o.isMesh && o.visible && o.material?.visible !== false) { o.geometry.computeBoundingBox(); tmp.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); b.union(tmp); } });
    const d = b.getSize(new THREE.Vector3()), misura = asse === 'max' ? Math.max(d.x, d.y, d.z) : d[asse];
    if (misura > 0) oggetto.scale.multiplyScalar(this._m(metri) / misura);
    return oggetto;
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
    this.gruppoRisposte.visible = false;
    if (!si) { this._pulisci(); this.vista = null; this.sfida = null; }
  }

  _nascondiFrecce() { for (const F of this.frecce) { for (const a of F.vicine) a.visible = false; F.ris.visible = false; } }

  _pulisci() {
    for (const m of this.molecole) m.g.parent?.remove(m.g);
    for (const o of this.oggetti) o.parent?.remove(o);
    for (const d of this.gocce) d.mesh.parent?.remove(d.mesh);
    // (le scritte non si liberano: sono condivise e le gestisce scrittaSprite in comune/pannello.js)
    this.radice.clear();
    for (const f of this.frecce) { f.etichetta = null; f.testo = ''; }
    this.molecole = []; this.oggetti = []; this.siti = []; this.evidenziate = []; this.gocce = []; this.premibiliVista = []; this.tubi = []; this.chiazze = [];
    this._nascondiFrecce();
    this.graffetta = null; this.tuboMobile = null; this.insetto = null; this.vasca = null;
    this.par = null; this.mon = null; this.tubiFissi = []; this.assorbenti = []; this.sapone = false;
    this.legamiH = true; this.tubiVia = false; this.etTubi = null; this.onda = null; this.contagocce = null;
    this.leva = null; this.provetta = null; this.tuboProvetta = null; this.flacone = null; this.brocca = null; this.spugna = null; this._saponeInCorso = false; this._tubiDopo = 0; this.passoIdx = 0; this.getto?.parent?.remove(this.getto); this.getto = null;
    this.lineeGeo.setDrawRange(0, 0);
    this.sfida = null; this._pallini();
  }

  /** Apre una vista: 'paradosso', 'coesione', 'adesione', 'tensione', 'moneta', 'capillarita'. */
  avvia(vista) {
    this._pulisci();
    this.sfida = null; this.gruppoRisposte.visible = false; this.radice.visible = true; this.linee.visible = true;
    this.vista = vista; this.passoIdx = 0;
    ({ paradosso: () => this._creaParadosso(), coesione: () => this._creaCoesione(), adesione: () => this._creaAdesione(),
       tensione: () => this._creaTensione(), moneta: () => this._creaMoneta(), capillarita: () => this._creaCapillarita() })[vista]();
    if (vista === 'capillarita') this._tubiDopo = performance.now() + 1500;   // i tre tubi si riempiono da soli poco dopo l'apertura
    this._pannello();
  }

  // ---------- Pannello ----------

  /** Scrive sul pannello: nessuna riga sotto i 36 px (leggibilita' nel visore); `sfondo` colora il pannello per il feedback. */
  _scrivi(righe, sfondo = null) {
    this.pannello.imposta(righe.map((r) => ({ ...r, dimensione: Math.max(r.dimensione || 44, 36) })), sfondo);
  }

  // ---------- Guida passo-passo ----------

  /**
   * Passi dell'esperimento corrente. k = evento che lo completa (vedi _evento), fai = cosa fare, perche = spiegazione mostrata dopo averlo fatto.
   * Testi scritti da Claude a partire dalla bozza di lezione: da far controllare alla docente.
   */
  _passi(vista) {
    const d = this.dati;
    return ({
      paradosso: [
        { k: 'h2s', fai: 'Afferra la leva rossa e falla scorrere verso destra: scalda le due sostanze fino a −60 °C.', perche: `A ${gradi(d.ebollizione.H2S)} H₂S bolle e diventa gas: è ciò che il chimico extraterrestre prevedeva anche per l'acqua.` },
        { k: 'h2o', fai: `Continua a scaldare: l'acqua resta unita! Porta la leva rossa fino a ${gradi(d.ebollizione.H2O)}.`, perche: d.paradosso[1] },
        { k: 'legami_no', fai: 'Afferra la leva verde «Legami H» e portala su NO: guarda cosa fa l\'acqua.', perche: 'Senza legami a idrogeno l\'acqua si comporta come H₂S: sono loro a tenerla liquida.' },
        { k: 'legami_si', fai: 'Riporta la leva verde su SÌ e raffredda con la leva rossa: l\'acqua torna unita.', perche: 'I legami a idrogeno tornano e le molecole si tengono di nuovo per mano.' },
      ],
      coesione: [
        { k: 'tira', fai: 'Afferra una molecola della goccia e tirala piano, senza lasciarla.', perche: 'I legami a idrogeno si allungano (diventano arancioni) e la trattengono: senti la vibrazione.' },
        { k: 'ritorna', fai: 'Lasciala vicino alle altre molecole.', perche: 'I legami la riportano al suo posto: è la coesione.' },
        { k: 'rompi', fai: 'Afferrala di nuovo e lasciala lontano dalla goccia.', perche: 'Troppo lontana: i legami si sono rotti. Riavvicinala per ricomporre la goccia.' },
        { k: 'legami_no', fai: 'Afferra la leva «Legami H» e portala su NO.', perche: 'Senza legami a idrogeno nulla tiene unite le molecole: la goccia si sfalda!' },
      ],
      adesione: [
        { k: 'adesione', fai: 'Afferra una molecola e avvicinala al vetro, vicino ai puntini rossi.', perche: 'Compare un legame azzurro: è l\'adesione, attrazione tra acqua e vetro.' },
        { k: 'coesione', fai: 'Ora portala tra le altre molecole d\'acqua.', perche: 'Qui i legami sono tra molecole uguali: è la coesione. Vicino al vetro vince l\'adesione, per questo il bordo sale.' },
        { k: 'provetta', fai: 'Afferra la provetta a destra e guarda da vicino il pelo dell\'acqua. Poi inclinala piano: se esageri, l\'acqua esce.', perche: 'Il menisco è concavo: l\'acqua si aggrappa alle pareti e sale lungo i bordi. Inclinando la provetta il pelo dell\'acqua resta orizzontale.' },
      ],
      tensione: [
        { k: 'interna', fai: 'Afferra una molecola dall\'interno del blocco d\'acqua e guarda le frecce.', perche: 'Dentro il liquido le forze delle vicine si bilanciano: risultante ≈ 0.' },
        { k: 'superficie', fai: 'Portala in superficie, sotto la scritta ARIA.', perche: 'In superficie nessuna molecola tira da sopra: la risultante (freccia gialla) punta verso l\'interno.' },
        { k: 'galleggia', fai: 'Afferra la graffetta e appoggiala piano sull\'acqua della vaschetta.', perche: 'Galleggia! L\'acciaio è più denso dell\'acqua, ma la «pelle» della superficie la sostiene.' },
        { k: 'sapone', fai: 'Afferra il flacone di sapone, punta l\'insetto e premi il tasto della presa (dito medio) per spruzzare. Sul computer: tienilo sopra l\'insetto e premi la barra spaziatrice.', perche: 'Il sapone è un tensioattivo: abbassa la tensione superficiale e la «pelle» non regge più graffetta e insetto.' },
      ],
      moneta: [
        { k: 'prendi', fai: 'Afferra il contagocce con il grilletto.', perche: 'Ogni volta che premi il tasto della presa (dito medio) cade una goccia. Sul computer: barra spaziatrice.' },
        { k: 'goccia', fai: 'Tieni la punta sopra la moneta e premi il tasto della presa: una goccia alla volta.', perche: 'Guarda di lato: la cupola d\'acqua supera il bordo della moneta ma non trabocca.' },
        { k: 'trabocca', fai: 'Continua finché l\'acqua trabocca: conta le gocce!', perche: 'La «pelle» ha retto fino a un certo punto, poi si è rotta. La coesione tiene unite le gocce.' },
        { k: 'asciuga', fai: 'Afferra la spugna e passala sopra la moneta per asciugarla, poi riprova.', perche: 'Moneta asciutta: puoi rifare la prova e confrontare il numero di gocce.' },
      ],
      capillarita: [
        { k: 'tubi', fai: 'Osserva i tre tubi mentre l\'acqua sale. In quale arriva più in alto?', perche: 'Nel tubo più sottile l\'acqua sale di più: l\'adesione alle pareti tira su una colonna più leggera.' },
        { k: 'tubo', fai: 'Afferra il tubicino e immergi la punta nella vaschetta.', perche: 'L\'acqua sale da sola: adesione alle pareti, coesione e tensione del menisco.' },
        { k: 'carta', fai: 'Immergi un\'estremità della carta assorbente nella vaschetta.', perche: 'Tra le fibre ci sono canali sottilissimi, come tubicini: l\'acqua sale lungo la carta.' },
        { k: 'zolletta', fai: 'Immergi la zolletta di zucchero nella vaschetta.', perche: 'L\'acqua sale negli spazi sottili tra i granelli. Nelle piante lo xilema funziona così.' },
      ],
    })[vista];
  }

  /** Frase iniziale dell'esperimento (prima del primo passo). */
  _intro() {
    return ({
      paradosso: this.dati.paradosso[0],
      coesione: 'Le molecole d\'acqua si «tengono per mano» con i legami a idrogeno (le linee tratteggiate).',
      adesione: 'Il vetro ha cariche negative in superficie (i puntini rossi) e attira le molecole d\'acqua.',
      tensione: 'In superficie le molecole d\'acqua hanno vicine solo sotto e di lato: è come una pelle invisibile.',
      moneta: 'Quante gocce d\'acqua riesce a sostenere una moneta prima di traboccare?',
      capillarita: 'Tre tubi di vetro di diametro diverso sono immersi nell\'acqua: guarda dove sale di più.',
    })[this.vista];
  }

  /** Segnala che l'utente ha fatto qualcosa: se e' il passo atteso si passa al successivo. Restituisce true se il passo e' avanzato. */
  _evento(k) {
    if (this.sfida || !this.vista) return false;
    const passi = this._passi(this.vista), s = passi?.[this.passoIdx];
    if (!s || s.k !== k) return false;
    this.passoIdx++;
    this.suoni?.suono(this.passoIdx >= passi.length ? 'successo' : 'tick');
    this._pannello();
    return true;
  }

  /** Disegna la guida: passo corrente, spiegazione del passo precedente, e a fine esperimento il riepilogo (il banco resta libero). */
  _pannello(messaggio = null) {
    if (this.sfida || !this.vista) return;
    const passi = this._passi(this.vista); if (!passi) return;
    const d = this.dati, chiave = this.vista === 'moneta' ? 'tensione' : this.vista;
    const titolo = this.vista === 'paradosso' ? 'L\'acqua: il paradosso' : this.vista === 'moneta' ? 'Cupola d\'acqua sulla moneta' : d.proprieta[this.vista].titolo;
    const i = this.passoIdx, fin = i >= passi.length;
    const righe = [{ testo: titolo, dimensione: 48, grassetto: true, colore: GIALLO }];
    if (fin) {
      righe.push({ testo: 'Esperimento completato!', dimensione: 44, grassetto: true, colore: VERDE });
      if (this.vista === 'paradosso') righe.push({ testo: d.paradosso[2], dimensione: 38, colore: '#cfe2ff' });
      else {
        const pr = d.proprieta[chiave];
        righe.push({ testo: `Origine: ${pr.origine}`, dimensione: 36, colore: '#cfe2ff' });
        righe.push({ testo: `Ruolo biologico: ${pr.ruolo}`, dimensione: 36, colore: '#b8f0c8' });
      }
      righe.push({ testo: `Il banco è libero: ${FINE[this.vista]}`, dimensione: 38, grassetto: true, colore: GIALLO });
    } else {
      righe.push(i === 0 ? { testo: this._intro(), dimensione: 36, colore: '#cfe2ff' } : { testo: passi[i - 1].perche, dimensione: 36, colore: VERDE });
      righe.push({ testo: `Passo ${i + 1} di ${passi.length}`, dimensione: 36, colore: '#9ecbff' });
      righe.push({ testo: passi[i].fai, dimensione: 44, grassetto: true });
    }
    if (messaggio) righe.push({ testo: messaggio.testo, dimensione: 38, grassetto: true, colore: messaggio.colore });
    this._scrivi(righe);
    this.alGuida?.(fin ? 'Esperimento completato: il banco è libero.' : passi[i].fai, fin ? passi.length : i + 1, passi.length);
  }

  _messaggio(testo, colore = GIALLO) { if (this.vista && !this.sfida) this._pannello({ testo, colore }); }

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
  /**
   * Nuvola di `n` molecole attorno a `c` (v2.22: nuvole in 3D, piu' grandi): punti di un reticolo compatto (cubico a facce
   * centrate) con le vicine a distanza `passo`, presi dal centro verso l'esterno, con un po' di disordine (e' un liquido).
   */
  _nuvola(n, c, passo = PASSO, schiaccia = 1) {
    const k = passo / Math.SQRT2, punti = [];
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (let l = -4; l <= 4; l++) {
      if ((i + j + l) % 2) continue;
      punti.push(new THREE.Vector3(i * k, j * k * schiaccia, l * k));
    }
    punti.sort((a, b) => a.lengthSq() - b.lengthSq() || a.y - b.y);
    return punti.slice(0, n).map((p) => p.add(new THREE.Vector3((Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012, (Math.random() - 0.5) * 0.012)).add(c));
  }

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

  /** Scritta sempre leggibile (sprite, condivisa tra scritte uguali: vedi scrittaSprite in comune/pannello.js). */
  _etichetta(testo, colore = '#ffffff', larghezza = 0.22) {
    return scrittaSprite(testo, { colore, larghezza, px: 56, w: 512, h: 112, yTesto: 58 / 112, contorno: 10 });
  }
  // (v2.23: renderOrder 10 = le scritte si disegnano dopo vetri e oggetti trasparenti dietro di loro, che prima le coprivano;
  //  restano nascoste dagli oggetti solidi che stanno davanti)
  _scritta(testo, pos, colore, larghezza) { const s = this._etichetta(testo, colore, larghezza * 1.35); s.position.copy(pos); s.renderOrder = 10; this.radice.add(s); return s; }
  /** Sostituisce una scritta con un nuovo testo (stessa posizione). */
  _riscrivi(vecchia, testo, colore, larghezza) {
    const n = this._scritta(testo, vecchia.position, colore, larghezza);
    this.radice.remove(vecchia);   // la texture non si libera: e' condivisa con le scritte uguali
    return n;
  }

  _freccia(colore, testa, larghezzaTesta) {
    const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.05, colore, testa, larghezzaTesta);
    a.visible = false; a.line.raycast = () => {}; a.cone.raycast = () => {};
    // Punte con materiale condiviso per colore: la piattaforma le disegna insieme (comune/istanze.js)
    this._matPunte ??= {};
    const mp = (this._matPunte[colore] ??= new THREE.MeshBasicMaterial({ color: colore, toneMapped: false }));
    a.cone.material.dispose(); a.cone.material = mp;
    this.scena.add(a);
    return a;
  }

  _supporto(x, y, z, lx = 0.07, ly = 0.03, lz = 0.07) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), this.matLegno); s.position.set(x, y, z); this.radice.add(s); return s;
  }

  /** Vaschetta d'acqua: vetro + acqua. centro = centro della superficie dell'acqua. */
  _vaschetta(centro, lx, lz, prof) {
    // Vetro: modello di Blender (vaschetta.glb, 1x1x1 con base al centro) scalato; se manca, scatola semplice
    const mv = this._modello('vetro_vaschetta') || this._modello('vaschetta');
    let vetro;
    if (mv) { vetro = mv; vetro.scale.set(lx, prof + 0.03, lz); vetro.position.set(centro.x, centro.y - prof - 0.0, centro.z); }
    else { vetro = new THREE.Mesh(new THREE.BoxGeometry(lx, prof + 0.03, lz), this.matVetro); vetro.position.set(centro.x, centro.y - prof / 2 + 0.015, centro.z); }
    // v2.22: ordine di disegno fisso (acqua, pelo, poi vetro senza profondita'): prima l'acqua e il vetro si scambiavano a ogni
    // movimento della testa e "sfarfallavano"; l'acqua e' un po' piu' stretta del vetro, cosi' non esce dalle pareti
    vetro.traverse((o) => { if (o.isMesh) { o.material.depthWrite = false; o.renderOrder = 3; } });
    this.radice.add(vetro);
    const acqua = new THREE.Mesh(new THREE.BoxGeometry(lx * 0.93, prof * 0.97, lz * 0.9), this.matAcqua);
    acqua.position.set(centro.x, centro.y - prof * 0.97 / 2, centro.z); acqua.renderOrder = 1; this.radice.add(acqua);
    // Pelo dell'acqua: un velo piu' chiaro e lucido in superficie, cosi' si capisce dov'e' l'acqua (v2.21)
    const pelo = new THREE.Mesh(new THREE.PlaneGeometry(lx * 0.93, lz * 0.9), this.matPelo.clone());
    pelo.rotation.x = -Math.PI / 2; pelo.position.copy(centro); pelo.position.y += 0.001; pelo.renderOrder = 2; this.radice.add(pelo);
    const supporto = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.04, 0.02, lz + 0.04), new THREE.MeshStandardMaterial({ color: 0x5d6b80, roughness: 0.8 }));
    // v2.23: il supporto sta 3 mm sotto il fondo del vetro. Prima il fondo del vetro e il piano del supporto erano sullo
    // stesso piano e "combattevano" nel disegno: la base dell'acqua lampeggiava (Tensione e Capillarita').
    supporto.position.set(centro.x, centro.y - prof - 0.013, centro.z); this.radice.add(supporto);
    return { centro: centro.clone(), lx, lz, prof, acqua, pelo };
  }

  /**
   * Tubo di vetro (origine alla base) con l'acqua dentro. Restituisce { g, colonna, menisco, pelo, r, lung, livello }.
   * L'acqua (v2.21) resta ORIZZONTALE anche se il tubo si inclina: la colonna e' tagliata da un piano orizzontale (piano di taglio
   * del materiale) e il pelo diventa un'ellisse; da dritto si vede il menisco concavo. Con `versa` l'acqua esce se si inclina troppo.
   * `fondo`: fondo arrotondato di vetro (provetta).
   */
  _tubo(r, lung, { versa = false, fondo = false } = {}) {
    const g = new THREE.Group();
    // Vetro: modello di Blender (tubo.glb, raggio 1 e altezza 1, base nell'origine) scalato; se manca, cilindro semplice
    const mt = this._modello('tubo');
    // Il vetro si disegna DOPO l'acqua e non nasconde cio' che ha dietro (altrimenti l'acqua dentro il tubo sparisce)
    if (mt) { mt.scale.set(r, lung, r); g.add(mt); mt.traverse((o) => { if (o.isMesh) { o.material.depthWrite = false; o.material.transparent = true; o.material.opacity = Math.min(o.material.opacity, 0.16); o.renderOrder = 3; } }); }   // vetro sottile: si vede bene l'acqua
    else {
      const vetro = new THREE.Mesh(this.geoCil, this.matVetro); vetro.scale.set(r, lung, r); vetro.position.y = lung / 2; vetro.renderOrder = 3; g.add(vetro);
      const bordo = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0015, 6, 20), this.matVetro); bordo.rotation.x = Math.PI / 2; bordo.position.y = lung; g.add(bordo);
    }
    if (fondo) { const f = new THREE.Mesh(this.geoCupola, this.matVetro); f.scale.set(r, r, r); f.rotation.x = Math.PI; g.add(f); }
    const ri = r * 0.92;
    // acqua nel tubo un po' piu' piena di colore che nella vaschetta: e' sottile e va vista bene da lontano
    const mat = new THREE.MeshLambertMaterial({ color: 0x2f8cff, emissive: 0x0f4a90, transparent: true, opacity: 0.8, depthWrite: false,
      clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)] });
    const colonna = new THREE.Mesh(this.geoColonna, mat); colonna.scale.set(ri, lung * 0.99, ri); g.add(colonna);
    colonna.renderOrder = 2;
    if (fondo) { const fa = new THREE.Mesh(this.geoCupola, mat); fa.scale.set(ri, ri, ri); fa.rotation.x = Math.PI; g.add(fa); colonna.userData.fondo = fa; }
    const menisco = new THREE.Mesh(this.geoMenisco, this.matMenisco); menisco.scale.set(ri, ri, ri); menisco.renderOrder = 2; g.add(menisco);
    // Pelo dell'acqua quando il tubo e' inclinato: un'ellisse orizzontale (sta nella radice, non nel tubo)
    const pelo = new THREE.Group(), disco = new THREE.Mesh(this.geoDisco, this.matPelo);
    disco.rotation.x = -Math.PI / 2; pelo.add(disco); pelo.visible = false; this.radice.add(pelo);
    const t = { g, colonna, menisco, pelo, disco, r, ri, lung, livello: 0, versa, piano: mat.clippingPlanes[0] };
    this.tubi.push(t);
    this._livelloTubo(t, 0);
    return t;
  }
  /** Altezza dell'acqua nel tubo (lungo l'asse, dalla base): il disegno si aggiorna in _acquaNeiTubi. */
  _livelloTubo(t, h) { t.livello = h; this._acquaTubo(t); }

  /** Disegna l'acqua di un tubo com'e' adesso (posizione e inclinazione del tubo nel mondo). */
  _acquaTubo(t, dt = 0) {
    const g = t.g, vis = t.livello > 0.002;
    t.colonna.visible = vis; if (t.colonna.userData.fondo) t.colonna.userData.fondo.visible = vis;
    if (!vis) { t.menisco.visible = t.pelo.visible = false; return; }
    g.updateWorldMatrix(true, false);
    const asse = _A.set(0, 1, 0).transformDirection(g.matrixWorld), cos = asse.y;
    const scala = g.getWorldScale(_S).x;                       // unita' del tubo -> metri del mondo
    const dritto = cos > 0.985;
    // Pelo dell'acqua: da dritto il bordo del menisco sta a `livello`; la colonna si taglia sul fondo del menisco
    const hTaglio = dritto ? t.livello - PROF_MENISCO * t.ri : t.livello;
    const cima = _P.set(0, hTaglio, 0).applyMatrix4(g.matrixWorld);
    t.piano.constant = cima.y;                                 // si tiene l'acqua sotto questo piano orizzontale (mondo)
    t.menisco.visible = dritto; t.menisco.position.y = t.livello;
    t.pelo.visible = !dritto && cos > 0.08;
    if (t.pelo.visible) {
      const sr = this.radice.getWorldScale(_S2).x;
      this.radice.worldToLocal(t.pelo.position.copy(_P.set(0, t.livello, 0).applyMatrix4(g.matrixWorld)));
      t.pelo.rotation.set(0, Math.atan2(asse.x, asse.z), 0);
      const rr = t.ri * scala / sr;
      t.disco.scale.set(rr, rr / Math.max(cos, 0.08), 1);     // ellisse: il tubo inclinato taglia il piano piu' in lungo
    }
    // Versare: se il pelo arriva al bordo della bocca (lato piu' basso), l'acqua esce a gocce fino a vuotarsi
    if (t.versa && dt > 0) {
      const bocca = _B.set(0, t.lung, 0).applyMatrix4(g.matrixWorld);
      const latoBasso = bocca.y - t.r * scala * Math.sqrt(Math.max(0, 1 - cos * cos));
      const pelo = _P.set(0, t.livello, 0).applyMatrix4(g.matrixWorld).y;
      if (pelo > latoBasso || cos < 0) {
        t.livello = Math.max(0, t.livello - dt * t.lung * (0.4 + 1.2 * (1 - cos)));
        t.tGoccia = (t.tGoccia || 0) - dt;
        if (t.tGoccia <= 0) {
          t.tGoccia = 0.07;
          // le gocce partono dal punto piu' basso del bordo
          const fuori = _C.set(asse.x, 0, asse.z); if (fuori.lengthSq() > 1e-6) fuori.normalize();
          const p = this.scena.worldToLocal(bocca.clone().addScaledVector(fuori, t.r * scala).setY(latoBasso));
          this._lanciaGoccia(p, this.matGoccia, Y_PIANO + 0.003, () => this._chiazza(p));
        }
        if (!t.versando) { t.versando = true; this.suoni?.suono('splash'); }
        if (t.livello <= 0.002 && !t.vuoto) { t.vuoto = true; this._messaggio('Provetta vuota! Lasciala: torna al suo posto, di nuovo piena.', VERDE); }
      } else t.versando = false;
    }
  }

  /** Piccola chiazza d'acqua sul banco dove cade una goccia (sparisce piano). */
  _chiazza(p) {
    const c = new THREE.Mesh(this.geoDisco, this.matPelo); c.rotation.x = -Math.PI / 2;
    c.position.set(p.x, Y_PIANO + 0.002, p.z); c.scale.setScalar(this._m(0.006)); c.userData.t0 = performance.now();
    this.radice.add(c); (this.chiazze ??= []).push(c);
    if (this.chiazze.length > 30) this.radice.remove(this.chiazze.shift());
  }

  /**
   * Leva «Legami H» (paradosso e coesione): una levetta verde che scorre in un binario (comune/cursore.js), a sinistra NO, a destra SÌ.
   * I legami si spengono/accendono appena la leva supera la meta' del binario; al rilascio la leva scatta sulla tacca piu' vicina.
   * La leva non si stacca mai dal binario: si afferra una presa invisibile e la leva segue la sua proiezione sull'asse.
   */
  _creaLeva(pos) {
    const L = 0.2;
    const da = new THREE.Vector3(pos.x - L / 2, pos.y, pos.z), a = new THREE.Vector3(pos.x + L / 2, pos.y, pos.z);
    this.radice.add(creaBinario(da, a, { larghezza: 0.03, spessore: 0.014, tacche: [{ t: 0, colore: 0xff9c7a }, { t: 1, colore: 0x6fe38a }] }));
    for (const [dx, t, col] of [[-L / 2, 'NO', '#ff9c7a'], [L / 2, 'SÌ', '#6fe38a']]) this._scritta(t, new THREE.Vector3(pos.x + dx, pos.y + 0.03, pos.z + 0.045), col, 0.1);
    this._scritta('Legami H', new THREE.Vector3(pos.x, pos.y + 0.1, pos.z), '#ffffff', 0.17);
    const m = this._modello('manopola');
    m?.traverse((o) => { if (o.isMesh && o.material?.name === 'manopola_rossa') { o.material = o.material.clone(); o.material.color.set(0x37d39a); } });
    const maniglia = creaLevetta({ altezza: 0.055, raggio: 0.022, modello: m, colore: 0x37d39a });
    this.leva = new Cursore({ genitore: this.radice, da, a, valore: this.legamiH ? 1 : 0, maniglia, raggioPresa: 0.045, scatti: [0, 1],
      alCambio: (v) => this._impostaLegami(v > 0.5) });
    this.oggetti.push(this.leva.presa);
  }

  /** Accende o spegne i legami a idrogeno (dalla leva). */
  _impostaLegami(v) {
    if (v === this.legamiH) return;
    this.legamiH = v;
    this.suoni?.suono(v ? 'legame' : 'bolle');
    if (this.vista === 'coesione') {
      for (const m of this.molecole) { m.inGas = !v; m.libera = false; }
      this._messaggio(v ? 'Legami a idrogeno accesi: le molecole tornano a «tenersi per mano» e la goccia si riforma.'
        : 'Senza legami a idrogeno nulla tiene unite le molecole: la goccia si sfalda.', v ? VERDE : ROSSO);
    } else {
      this._aggiornaTemperatura(true);
      this._messaggio(v ? 'Con i legami a idrogeno l\'acqua resta unita fino a +100 °C.'
        : 'Senza legami a idrogeno l\'acqua farebbe come H₂S: è la previsione (sbagliata) del chimico extraterrestre.', v ? VERDE : ROSSO);
    }
    this._evento(v ? 'legami_si' : 'legami_no');
  }

  // ---------- Viste ----------

  _creaParadosso() {
    const Y0 = 1.03, ALT = 0.46;   // scala delle temperature (parte dal piano del banco)
    const yT = (T) => Y0 + (T - T_MIN) / (T_MAX - T_MIN) * ALT;
    this.par = { T: T_INIZIO, yT, lati: {}, gasPrima: { H2S: false, H2O: false } };
    [['H2S', -1], ['H2O', 1]].forEach(([tipo, lato]) => {
      const eb = this.dati.ebollizione[tipo];
      // Modello grande (non afferrabile) che ruota piano
      const grande = this._aggiungi(new THREE.Vector3(lato * 0.3, 1.5, -0.84), { tipo, scala: 1.8, mobile: false, legami: false, ampiezza: 0.003 });
      grande.g.rotation.set(0, 0, 0); grande.r0 = new THREE.Euler(0, 0, 0);
      this._scritta(tipo === 'H2O' ? 'H₂O · acqua' : 'H₂S · acido solfidrico', new THREE.Vector3(lato * 0.3, 1.6, -0.84), '#ffffff', 0.3);
      const etStato = this._scritta('molecole unite', new THREE.Vector3(lato * 0.3, 1.03, -0.78), '#7dc8ff', 0.24);
      // Nuvola di molecole (v2.22: 3D e piu' grande, richiesta di Riccardo): unite (vicine) sotto l'ebollizione, gas (sparse e veloci) sopra
      const cx = lato * 0.3, cy = 1.2, cz = -0.8;
      for (const p of this._nuvola(19, new THREE.Vector3(cx, cy, cz), 0.095))   // passo 0,095: legami H solo tra vicine dirette
        this._aggiungi(p, { tipo, scala: tipo === 'H2S' ? 0.8 : 1, ampiezza: 0.004, legami: tipo === 'H2O', gas: { cx, cy: cy + 0.04, cz } });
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
    // Leva della temperatura: una levetta rossa che scorre in un binario (non si stacca mai), da −70 a +120 °C.
    // v2.21: binario APPOGGIATO sul banco (il piano del banco, nelle coordinate della lezione, e' a y = 1,02)
    const xc = 0, yc = Y_PIANO + 0.008, zc = -0.68, L = 0.3;
    const da = new THREE.Vector3(xc - L / 2, yc, zc), a = new THREE.Vector3(xc + L / 2, yc, zc);
    this.radice.add(creaBinario(da, a, { larghezza: 0.034, spessore: 0.014 }));
    const sfumatura = new THREE.Mesh(new THREE.BoxGeometry(L, 0.004, 0.006), new THREE.MeshBasicMaterial({ color: 0xff7b4b }));   // striscia calda sul bordo davanti
    sfumatura.position.set(xc, yc + 0.004, zc + 0.0195); this.radice.add(sfumatura);   // davanti al binario, non sulla sua faccia (sfarfallava)
    const maniglia = creaLevetta({ altezza: 0.065, raggio: 0.024, modello: this._modello('manopola') });
    const cursore = new Cursore({ genitore: this.radice, da, a, valore: (T_INIZIO - T_MIN) / (T_MAX - T_MIN), maniglia, raggioPresa: 0.05,
      alCambio: (v) => {
        const p = this.par; if (!p) return;
        const T = Math.round((T_MIN + v * (T_MAX - T_MIN)) / 5) * 5;
        if (T !== p.T) { p.T = T; this._aggiornaTemperatura(); if (T % 20 === 0) this.vibra?.(cursore.presa, 0.1, 15); }
      } });
    this.oggetti.push(cursore.presa);
    Object.assign(this.par, { cursore, binario: { xc, yc, zc, L } });
    this.par.etT = this._scritta(gradi(T_INIZIO), new THREE.Vector3(xc, yc + 0.12, zc), GIALLO, 0.16);
    this._scritta(`${gradi(T_MIN)}`, new THREE.Vector3(xc - L / 2 - 0.05, yc + 0.02, zc + 0.03), '#9fd8ff', 0.1);
    this._scritta(`${gradi(T_MAX)}`, new THREE.Vector3(xc + L / 2 + 0.05, yc + 0.02, zc + 0.03), '#ff9c7a', 0.1);
    this._creaLeva(new THREE.Vector3(0, Y_PIANO + 0.008, -0.54));
    this._aggiornaTemperatura(true);
  }

  /** Temperatura di ebollizione dell'acqua: senza legami a idrogeno si usa quella di H2S (previsione dell'"extraterrestre"). */
  _ebAcqua() { return this.legamiH ? this.dati.ebollizione.H2O : this.dati.ebollizione.H2S; }

  /** Aggiorna scale, scritte, stato delle molecole e pannello dopo un cambio di temperatura. */
  _aggiornaTemperatura(forza = false) {
    const p = this.par; if (!p) return;
    const ebs = { H2S: this.dati.ebollizione.H2S, H2O: this._ebAcqua() };
    let msg = null; const eventi = [];
    for (const [tipo, L] of Object.entries(p.lati)) {
      const eb = ebs[tipo], gas = p.T >= eb;
      L.cursore.position.y = p.yT(p.T);
      L.gas.scale.set(0.014, Math.max(0.001, p.yT(T_MAX) - p.yT(eb)), 0.014); L.gas.position.y = p.yT(eb);
      L.ebT.m.position.y = p.yT(eb);
      if (gas !== p.gasPrima[tipo] || forza) {
        if (gas && !p.gasPrima[tipo] && !forza) {
          this.suoni?.suono('bolle');
          eventi.push(tipo === 'H2S' ? 'h2s' : (this.legamiH ? 'h2o' : null));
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
    let avanzato = false;
    for (const k of eventi) if (k && this._evento(k)) avanzato = true;
    if (!avanzato && msg) this._pannello(msg);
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
    this._creaLeva(new THREE.Vector3(-0.36, Y_PIANO + 0.008, -0.6));   // appoggiata sul banco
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
    // (v2.22: la legenda sta davanti alle molecole, appena sopra il banco: prima finiva sotto il piano)
    this._scritta('- - -  adesione (acqua-vetro)', new THREE.Vector3(-0.14, Y_PIANO + 0.03, z + 0.14), '#3ff0d0', 0.25);
    this._scritta('- - -  coesione (acqua-acqua)', new THREE.Vector3(0.24, Y_PIANO + 0.03, z + 0.14), '#8fd3ff', 0.25);
    // A destra: provetta "vera" con il menisco concavo
    const [dP, lP] = REALE.provetta.map((x) => this._m(x));   // provetta vera (25 x 160 mm)
    const t = this._tubo(dP / 2, lP, { versa: true, fondo: true }); t.g.position.set(0.48, 1.02 + dP / 2, -0.72); this._livelloTubo(t, lP * 0.55);
    t.pieno = lP * 0.55; this.tuboProvetta = t;
    this._supporto(0.48, 1.02 + 0.006, -0.72, dP * 1.6, 0.012, dP * 1.6);   // piedino su cui sta in piedi
    const presaP = new THREE.Mesh(new THREE.CylinderGeometry(this._m(0.035), this._m(0.035), lP, 8), this.matPresa); presaP.position.y = lP / 2; t.g.add(presaP);
    t.g.userData.inizio = t.g.position.clone(); this.scena.add(t.g); this.oggetti.push(t.g); this.provetta = t.g;
    this._scritta('provetta: prendimi e inclinala', new THREE.Vector3(0.48, 1.02 + lP + 0.06, -0.72), '#7dffc0', 0.3);
  }

  _creaTensione() {
    // Blocco d'acqua in 3D: 5 colonne x 3 righe x 3 strati (v2.23: 45 molecole; le 84 della v2.22 facevano confusione),
    // lo strato in alto e' la superficie. Una molecola interna ha vicine in tutte le direzioni e la risultante si annulla davvero.
    const NC = 5, NR = 3, NS = 3, DY = 0.075, DZ = 0.08, x0 = -0.42, y0 = 1.1, z = -0.82;
    const mol = [];
    for (let st = 0; st < NS; st++) for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
      mol.push(this._aggiungi(new THREE.Vector3(x0 + c * 0.08 + (r % 2 ? 0.04 : 0) + (st % 2 ? 0.02 : 0), y0 + r * DY, z + (st - 1) * DZ), { ampiezza: 0.003, legami: false }));
    }
    const ySup = y0 + (NR - 1) * DY;
    const sfondo = new THREE.Mesh(new THREE.BoxGeometry(NC * 0.08 + 0.08, ySup - y0 + 0.07, NS * DZ + 0.04), new THREE.MeshBasicMaterial({ color: 0x2a6fc0, transparent: true, opacity: 0.16, depthWrite: false }));
    sfondo.position.set(x0 + (NC - 1) * 0.04 + 0.03, (ySup + y0) / 2, z); this.radice.add(sfondo);
    this._scritta('ARIA', new THREE.Vector3(x0 + (NC - 1) * 0.04 + 0.03, ySup + 0.1, z), '#cfe2ff', 0.16);
    this._scritta('ACQUA', new THREE.Vector3(x0 - 0.02, y0 - 0.04, z + 0.16), '#8fd3ff', 0.16);   // davanti al blocco (che ora e' in 3D)
    const i = (st, r, c) => st * NR * NC + r * NC + c;
    this.evidenziate = [mol[i(1, NR - 1, 2)], mol[i(1, 1, 2)]];   // strato di mezzo: una in superficie e una all'interno
    this._aloni();
    // Vaschetta con graffetta, insetto e flacone di sapone
    const v = this._vaschetta(new THREE.Vector3(0.45, 1.12, -0.82), 0.3, 0.22, 0.07); this.vasca = v;
    this._scritta('vaschetta: appoggia qui la graffetta', new THREE.Vector3(0.45, 1.25, -0.93), '#cfe2ff', 0.42);
    this._supporto(0.68, 1.07, -0.66, 0.08, 0.1, 0.06);   // blocchetto su cui aspetta la graffetta
    this.graffetta = this._creaGraffetta(); this.graffetta.userData.inizio = new THREE.Vector3(0.68, 1.125, -0.66);
    this.graffetta.position.copy(this.graffetta.userData.inizio); this.scena.add(this.graffetta); this.oggetti.push(this.graffetta);
    this.graffetta.userData.stato = 'appoggiata';
    this.insetto = this._creaInsetto(); this.insetto.position.set(0.4, v.centro.y, -0.82); this.radice.add(this.insetto);
    // Flacone di sapone (da afferrare: tenuto sopra la vaschetta fa cadere una goccia) e brocca d'acqua pulita (per ricominciare)
    // (oggetti a misura reale, appoggiati sul piano del banco: y = 1.02 nelle coordinate della lezione)
    this.flacone = this._oggettoPresa('flacone', new THREE.Vector3(0.18, 1.02, -0.66), REALE.flacone, () => {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.07, 12), this.matSapone); f.position.y = 0.035; return f;
    });
    this.flacone.userData.scritta = this._scritta('sapone: prendimi', new THREE.Vector3(0.18, 1.02 + this.flacone.userData.alto + 0.04, -0.66), '#7dffc0', 0.24);
    this.brocca = this._oggettoPresa('brocca', new THREE.Vector3(0.8, 1.02, -0.8), REALE.brocca, () => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 14), this.matVetro); b.position.y = 0.055; return b;
    });
    // bocca della brocca (da dove esce l'acqua): il lato del beccuccio (x minima) in cima, nelle coordinate dell'oggetto
    this.brocca.userData.bocca = new THREE.Vector3(this.brocca.userData.box.min.x * 0.85, this.brocca.userData.alto * 0.95, 0);
    this.brocca.userData.scritta = this._scritta('acqua pulita: prendimi', new THREE.Vector3(0.8, 1.02 + this.brocca.userData.alto + 0.04, -0.8), '#7dffc0', 0.3);
  }

  /**
   * Oggetto da afferrare: modello Blender `nome` (o il disegno di riserva) a misura REALE (`metri` = altezza, o lato piu' lungo
   * se `asse` = 'max'), con un'area di presa invisibile un po' piu' grande (almeno 7 cm: si prende senza fatica anche se e' piccolo).
   * Torna al suo posto quando si lascia. In userData.alto c'e' l'altezza dell'oggetto (unita' della lezione).
   */
  _oggettoPresa(nome, pos, metri, riserva, asse = 'y') {
    const g = new THREE.Group();
    const vis = this._modello(nome) || riserva();
    const v = new THREE.Group(); v.add(vis); this._dimensiona(v, metri, asse); g.add(v);
    v.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(v), d = b.getSize(new THREE.Vector3());
    const r = Math.max(Math.max(d.x, d.z) * 0.6, this._m(0.035)), h = Math.max(d.y * 1.05, this._m(0.07));
    const presa = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), this.matPresa); presa.position.y = (b.min.y + b.max.y) / 2; g.add(presa);
    g.position.copy(pos); g.userData.inizio = pos.clone(); g.userData.alto = b.max.y; g.userData.box = b;
    this.scena.add(g); this.oggetti.push(g);
    return g;
  }

  /**
   * Spruzzo di sapone (tasto della presa col flacone in mano, v2.21): tre goccioline partono dall'erogatore. In VR vanno dove
   * punta il controller (si mira all'insetto); sul computer cadono dritte dall'erogatore.
   */
  _spruzzaSapone() {
    const f = this.flacone; if (!f || this._saponeInCorso) return;
    f.updateWorldMatrix(true, false);
    const ugello = this.scena.worldToLocal(f.localToWorld(new THREE.Vector3(0, f.userData.alto, 0)));
    const inMano = f.parent && f.parent !== this.scena && f.parent !== this.radice;
    const dir = inMano ? new THREE.Vector3(0, 0, -1).transformDirection(f.parent.matrixWorld) : new THREE.Vector3(0, -1, 0);
    const vel = dir.multiplyScalar(inMano ? 1.1 : 0.2);
    this.suoni?.suono('tick'); this.vibra?.(f, 0.3, 40);
    this._saponeInCorso = true; this._colpiSapone = 0;
    for (let i = 0; i < 3; i++) {
      const p = ugello.clone().addScaledVector(vel, -i * 0.03);
      this._lanciaGoccia(p, this.matSapone, (q) => (this._dentroVasca(q, 0) ? this.vasca.centro.y : Y_PIANO + 0.003), (q) => this._arrivaSapone(q, i === 2), vel.clone(), 0.6);
    }
  }

  /** Dove arriva una goccia di sapone: nell'acqua la «pelle» si rompe a partire da li', sul banco resta una chiazza. */
  _arrivaSapone(q, ultima) {
    const v = this.vasca;
    if (v && this._dentroVasca(q, 0)) {
      this._colpiSapone++;
      if (!this.sapone) this._sapone(q);
    } else this._chiazza(q);
    if (ultima) {
      this._saponeInCorso = false;
      if (!this._colpiSapone && !this.sapone) this._messaggio('Mancato! Avvicinati alla vaschetta, punta l\'insetto e riprova.', ROSSO);
    }
  }

  /** Il sapone tocca l'acqua nel punto q: un'onda si allarga e la superficie perde la sua «pelle». */
  _sapone(q) {
    const v = this.vasca;
    this.sapone = true;
    this.suoni?.suono('splash');
    // Onda che si allarga sulla superficie, dal punto colpito
    const onda = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), new THREE.MeshBasicMaterial({ color: 0x9dffb0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    onda.rotation.x = -Math.PI / 2; onda.position.set(q.x, v.centro.y + 0.002, q.z); onda.scale.setScalar(0.01);
    this.radice.add(onda); this.onda = { mesh: onda, t0: performance.now() };
    v.acqua.material = v.acqua.material.clone(); v.acqua.material.color.setHex(0x5fb0c8);   // acqua saponata
    v.pelo.material.color.setHex(0xb6f0d8);
    const g = this.graffetta;
    if (g && g.userData.stato === 'galleggia' && g.parent === this.scena) this._affondaGraffetta(g);
    // L'insetto affonda quando l'onda lo raggiunge (subito se colpito in pieno)
    if (this.insetto) {
      const d = Math.hypot(this.insetto.position.x - q.x, this.insetto.position.z - q.z);
      this.insetto.userData.affonda = performance.now() + Math.max(0, d - 0.03) / 0.12 * 1000;
      this._messaggio(d < 0.04 ? 'Colpito in pieno! Senza la «pelle» della superficie l\'insetto affonda. Anche il surfactante degli alveoli polmonari è un tensioattivo. Versa acqua pulita con la brocca per ricominciare.'
        : 'Il sapone si allarga sulla superficie: quando arriva all\'insetto, l\'insetto affonda. Versa acqua pulita con la brocca per ricominciare.', VERDE);
    }
    this._evento('sapone');
  }

  /**
   * Brocca (v2.21): l'acqua esce solo se la brocca e' inclinata con il beccuccio in giu', come una brocca vera.
   * Il getto e' una fila di goccioline che scorre lungo una parabola (una sola InstancedMesh) fino all'acqua o al banco.
   * Versata nella vaschetta per quasi un secondo, la pulisce dal sapone.
   */
  _versaBrocca(br, v, t, dt) {
    const N = 22;
    br.updateWorldMatrix(true, false);
    const verso = _A.set(-1, 0, 0).transformDirection(br.matrixWorld);   // dove guarda il beccuccio (lato x minimo del modello)
    const su = _B.set(0, 1, 0).transformDirection(br.matrixWorld);
    const versa = br.userData.tenuto && verso.y < -0.2 && su.y < 0.85;
    if (!this.getto) {
      this.getto = new THREE.InstancedMesh(this.geoSfera, this.matGoccia, N); this.getto.frustumCulled = false;
      this.getto.raycast = () => {}; this.getto.visible = false; this.scena.add(this.getto);
    }
    if (!versa) { this.getto.visible = false; br.userData.verso = 0; return; }
    const p0 = this.scena.worldToLocal(br.localToWorld(_C.copy(br.userData.bocca)));
    const v0 = new THREE.Vector3(verso.x, 0, verso.z).multiplyScalar(0.35 * (1 - su.y));   // piu' si inclina, piu' l'acqua esce in fretta
    const G = 6, r = this._m(0.0035);
    // Fine del getto: il pelo della vaschetta se ci cade dentro, altrimenti il banco
    const yFine = (q) => (this._dentroVasca(q, 0) ? v.centro.y : Y_PIANO + 0.002);
    let T = Math.sqrt(2 * Math.max(0.01, p0.y - Y_PIANO) / G);
    const fine = p0.clone().addScaledVector(v0, T);
    const yf = yFine(fine); T = Math.sqrt(2 * Math.max(0.005, p0.y - yf) / G); fine.copy(p0).addScaledVector(v0, T).setY(yf);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const tau = (((i / N) + t * 2.2) % 1) * T;
      pos.copy(p0).addScaledVector(v0, tau); pos.y -= 0.5 * G * tau * tau;
      sc.set(r, r * (1.6 + 2.5 * tau / T), r);   // le gocce si allungano mentre accelerano
      this.getto.setMatrixAt(i, m.compose(pos, q, sc));
    }
    this.getto.instanceMatrix.needsUpdate = true; this.getto.visible = true;
    if (this._dentroVasca(fine, 0)) {
      br.userData.verso = (br.userData.verso || 0) + dt;
      if (br.userData.verso > 0.8) { br.userData.verso = 0; this._pulisciVasca(); }
    } else if ((br.userData.tChiazza = (br.userData.tChiazza || 0) - dt) <= 0) { br.userData.tChiazza = 0.25; this._chiazza(fine); }
  }

  /** Acqua pulita (brocca versata sulla vaschetta): la superficie torna a sostenere graffetta e insetto. */
  _pulisciVasca() {
    const v = this.vasca; if (!v || !this.sapone) return;
    this.sapone = false;
    v.acqua.material.color.copy(this.matAcqua.color); v.pelo.material.color.copy(this.matPelo.color);
    if (this.insetto) { this.insetto.userData.affonda = null; this.insetto.rotation.z = 0; }
    const g = this.graffetta;
    if (g && g.userData.stato !== 'tenuta') { g.userData.stato = 'torna'; g.userData.caduta = { da: g.position.clone(), t0: performance.now() }; g.userData.arrivo = g.userData.inizio.clone(); }
    this.suoni?.suono('splash');
    this._messaggio('Acqua pulita: la superficie ha ritrovato la sua «pelle». Riprova con la graffetta.', VERDE);
  }

  _creaGraffetta() {
    const p = [[0.026, -0.004], [-0.024, -0.004], [-0.03, 0.0015], [-0.024, 0.007], [0.032, 0.007], [0.037, 0.001], [0.032, -0.006], [-0.016, -0.006]]
      .map(([x, y]) => new THREE.Vector3(x, 0, y * 1.4));
    const g = new THREE.Group();
    const filo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, 0.0016, 6), this.matMetallo); g.add(filo);
    const mGr = this._modello('graffetta');
    if (mGr) { filo.visible = false; mGr.position.y = -0.0016; g.add(mGr); }   // modello di Blender: il filo poggia sul piano
    const conca = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.05, 24), new THREE.MeshBasicMaterial({ color: 0x1d4f8f, transparent: true, opacity: 0.6, depthWrite: false }));
    conca.rotation.x = -Math.PI / 2; conca.scale.set(1, 0.5, 1); conca.position.y = -0.001; conca.visible = false; g.add(conca);
    // Misura reale (graffetta da 33 mm): si scala tutto il disegno (filo, modello, fossetta), non la presa
    const k = this._m(REALE.graffetta) / 0.067;
    for (const o of g.children) { o.scale.multiplyScalar(k); o.position.multiplyScalar(k); }
    const presa = new THREE.Mesh(new THREE.BoxGeometry(this._m(0.07), this._m(0.035), this._m(0.045)), this.matPresa); g.add(presa);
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
    g.scale.setScalar(this._m(REALE.insetto) / 0.12);   // gerride vero: zampe aperte su circa 5 cm
    return g;
  }

  _creaMoneta() {
    const c = new THREE.Vector3(0, 1.13, -0.72), R = this._m(REALE.moneta) / 2;   // moneta da 2 euro, a misura reale
    const H = this._m(0.0022);   // spessore vero: 2,2 mm
    this._supporto(c.x, (1.02 + c.y - H) / 2, c.z, 0.1, c.y - H - 1.02, 0.08);   // piedistallo: la moneta sta piu' vicina agli occhi
    // v2.23 (richiesta di Riccardo): moneta da 2 euro vera, bimetallica (anello argentato e cuore dorato), con la faccia
    // comune: il "2", la scritta EURO e le 12 stelle sull'anello. Faccia superiore disegnata su una texture (vedi _facciaEuro).
    const lato = new THREE.MeshStandardMaterial({ color: 0xc4c8cc, metalness: 0.75, roughness: 0.35, map: this._zigrinatura() });
    const faccia = new THREE.MeshStandardMaterial({ map: this._facciaEuro(), metalness: 0.55, roughness: 0.38 });
    const moneta = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48), [lato, faccia, faccia]);
    moneta.position.set(c.x, c.y - H / 2, c.z); this.radice.add(moneta);
    const cupola = new THREE.Mesh(this.geoCupola, new THREE.MeshStandardMaterial({ color: 0x5aaeff, transparent: true, opacity: 0.6, roughness: 0.05 }));
    cupola.position.copy(c); cupola.scale.set(R * 0.98, 0.0005, R * 0.98); cupola.visible = false; this.radice.add(cupola);
    const pozza = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x5aaeff, transparent: true, opacity: 0.5, depthWrite: false }));
    pozza.rotation.x = -Math.PI / 2; pozza.position.set(c.x, c.y - H + 0.0004, c.z); pozza.scale.setScalar(0.001); pozza.visible = false; this.radice.add(pozza);
    // Quante gocce ci stanno: un po' diverso a ogni prova (dipende da moneta e gocce)
    this.mon = { c, R, kR: R / 0.07, n: 0, cap: 22 + Math.floor(Math.random() * 9), cupola, pozza, traboccata: false, sopraBordo: false, ultimaGoccia: 0, pozzaR: 0 };
    this.mon.et = this._scritta('Gocce: 0', new THREE.Vector3(c.x, c.y + 0.2, c.z), '#ffffff', 0.24);
    this._scritta('moneta da 2 euro', new THREE.Vector3(c.x, c.y + 0.035, c.z + 0.06), '#ffe7a0', 0.16);
    // Contagocce: si prende; tenuto sopra la moneta fa cadere una goccia ogni 0,6 s
    const cg = new THREE.Group();
    const vetro = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.003, 0.11, 12), this.matVetro); vetro.position.y = 0.055; cg.add(vetro);
    const dentro = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.07, 10), this.matAcqua); dentro.position.y = 0.04; cg.add(dentro);
    const pera = new THREE.Mesh(this.geoSfera, new THREE.MeshStandardMaterial({ color: 0xd63b3b, roughness: 0.6 })); pera.scale.set(0.014, 0.022, 0.014); pera.position.y = 0.125; cg.add(pera);
    const mCg = this._modello('contagocce');
    if (mCg) { vetro.visible = dentro.visible = pera.visible = false; cg.add(mCg); }
    // Misura reale (pipetta con tettarella, circa 12 cm): si scala il disegno; l'origine resta sulla punta
    const kc = this._m(REALE.contagocce) / (mCg ? 0.152 : 0.136);
    for (const o of [...cg.children]) { o.scale.multiplyScalar(kc); o.position.multiplyScalar(kc); }
    const altoCg = this._m(REALE.contagocce);
    const presa = new THREE.Mesh(new THREE.CylinderGeometry(this._m(0.035), this._m(0.035), altoCg, 8), this.matPresa); presa.position.y = altoCg / 2; cg.add(presa);
    this._supporto(0.22, 1.035, c.z - 0.02, 0.05, 0.03, 0.05);   // portacontagocce
    cg.position.set(0.22, 1.05, c.z - 0.02); cg.userData.inizio = cg.position.clone();
    this.scena.add(cg); this.oggetti.push(cg); this.contagocce = cg;
    this._scritta('contagocce: prendimi', new THREE.Vector3(0.22, 1.05 + altoCg + 0.04, c.z - 0.02), '#7dffc0', 0.24);
    // Spugna da afferrare: passata sopra la moneta la asciuga
    this.spugna = this._oggettoPresa('spugna', new THREE.Vector3(-0.24, 1.035, c.z - 0.02), REALE.spugna, () => {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.04), new THREE.MeshStandardMaterial({ color: 0xf5cc2e })); return sp;
    }, 'max');
    this._scritta('spugna: prendimi', new THREE.Vector3(-0.24, 1.14, c.z - 0.02), '#7dffc0', 0.24);
  }

  /**
   * "Usa" l'oggetto tenuto (tasto della presa col dito medio; sul computer barra spaziatrice o tasto destro), v2.21:
   * contagocce = una goccia per ogni pressione; flacone = spruzzo di sapone.
   */
  alUsa(o) {
    if (o === this.contagocce) {
      const punta = this._pos(o), m = this.mon;
      if (m && Math.hypot(punta.x - m.c.x, punta.z - m.c.z) < m.R + 0.06) this._gocciaMoneta(punta);
      else { this.suoni?.suono('goccia'); this._lanciaGoccia(punta, this.matGoccia, Y_PIANO + 0.003, (q) => this._chiazza(q)); }
    }
    if (o === this.flacone) this._spruzzaSapone();
  }

  /**
   * Faccia comune della moneta da 2 euro (texture 512x512, disegnata una volta sola): anello esterno argentato con le 12
   * stelle, cuore dorato (18,75 mm su 25,75) con un "2" grande, la scritta EURO e le linee dell'Europa stilizzate.
   */
  _facciaEuro() {
    if (this._texEuro) return this._texEuro;
    const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), c = N / 2, R = N / 2, Ri = R * 18.75 / 25.75;
    const sfuma = (r, a, b) => { const gr = g.createRadialGradient(c - r * 0.3, c - r * 0.3, r * 0.1, c, c, r); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
    g.fillStyle = sfuma(R, '#eef0f2', '#9ea4aa'); g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();           // anello (cupronichel)
    g.strokeStyle = '#7e858c'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, R - 5, 0, 7); g.stroke();     // bordo rialzato
    g.fillStyle = sfuma(Ri, '#f6dc8c', '#b98d32'); g.beginPath(); g.arc(c, c, Ri, 0, 7); g.fill();       // cuore (ottone al nichel)
    g.strokeStyle = '#8a6a26'; g.lineWidth = 4; g.stroke();
    const stella = (x, y, r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.42 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.closePath(); g.fill(); };
    g.fillStyle = '#6f767d';
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, rm = (R + Ri) / 2; stella(c + rm * Math.cos(a), c + rm * Math.sin(a), 15); }
    // Righe parallele (a destra) e sagoma stilizzata dell'Europa, poi il "2" e EURO, in rilievo scuro come i segni del conio
    g.strokeStyle = 'rgba(120,88,30,0.75)'; g.lineWidth = 3;
    for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(c + 40 + k * 10, c - Ri * 0.85); g.lineTo(c + 110 + k * 10, c + Ri * 0.85); g.stroke(); }
    g.fillStyle = 'rgba(150,112,40,0.9)';
    g.beginPath(); g.ellipse(c + 70, c - 45, 48, 32, -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(c + 105, c + 10, 26, 40, 0.3, 0, 7); g.fill();
    g.fillStyle = '#5e4515'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 210px sans-serif'; g.fillText('2', c - 55, c - 10);
    g.font = 'bold 50px sans-serif'; g.fillText('EURO', c - 20, c + 118);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (this._texEuro = t);
  }

  /** Bordo della moneta: zigrinatura fine (righe verticali alternate), texture piccola. */
  _zigrinatura() {
    if (this._texZig) return this._texZig;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 8; const g = cv.getContext('2d');
    for (let x = 0; x < 256; x += 4) { g.fillStyle = (x / 4) % 2 ? '#8d939a' : '#e3e6e9'; g.fillRect(x, 0, 4, 8); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return (this._texZig = t);
  }

  /** Una goccia dal contagocce sulla moneta. */
  _gocciaMoneta(da) {
    const m = this.mon; if (!m) return;
    this.suoni?.suono('goccia');
    if (this.contagocce?.userData.tenuto) this.vibra?.(this.contagocce, 0.15, 20);
    const sopra = Math.hypot(da.x - m.c.x, da.z - m.c.z) < m.R;
    const fondo = sopra && !m.traboccata ? m.c.y + m.cupola.scale.y : m.c.y - this._m(0.0022) + 0.0004;
    this._lanciaGoccia(da, this.matGoccia, fondo, () => this._arrivaGoccia(sopra));
  }

  /** Asciuga la moneta (spugna): si puo' rifare la prova. */
  _asciugaMoneta() {
    const m = this.mon; if (!m || (m.n === 0 && !m.traboccata)) return;
    m.n = 0; m.traboccata = false; m.sopraBordo = false; m.pozzaR = 0; m.cap = 22 + Math.floor(Math.random() * 9);
    m.cupola.visible = false; m.cupola.scale.y = 0.0005; m.pozza.visible = false; m.pozza.scale.setScalar(0.001);
    m.et = this._riscrivi(m.et, 'Gocce: 0', '#ffffff', 0.24);
    this.suoni?.suono('splash');
    if (!this._evento('asciuga')) this._messaggio('Moneta asciutta: puoi riprovare.', VERDE);
  }

  _arrivaGoccia(sopra) {
    const m = this.mon; if (!m) return;
    if (!sopra) { this.suoni?.suono('splash'); m.pozzaR = Math.min(0.15, m.pozzaR + 0.01); return; }
    if (m.traboccata) { m.pozzaR = Math.min(0.16, m.pozzaR + 0.006); this.suoni?.suono('goccia'); this._messaggio('È già traboccata: passa la spugna sulla moneta per asciugarla.', ROSSO); return; }
    m.n++;
    m.et = this._riscrivi(m.et, `Gocce: ${m.n}`, '#ffffff', 0.24);
    this._evento('goccia');
    if (m.n > m.cap) {   // la "pelle" non regge piu': trabocca
      m.traboccata = true; m.pozzaR = 0.15;
      this.suoni?.suono('splash');
      this._evento('trabocca');
      this._messaggio(`Traboccata alla goccia ${m.n}! Prova ancora e confronta il numero.`, ROSSO);
      return;
    }
    this.suoni?.suono('goccia');
    const h = 0.055 * m.kR * Math.pow(m.n / m.cap, 0.7);   // altezza della cupola (non e' un dato misurato: solo per il disegno)
    m.cupola.visible = true; m.cupola.scale.y = h;
    if (!m.sopraBordo && h > 0.02 * m.kR) {
      m.sopraBordo = true;
      this._messaggio('Guarda di lato: l\'acqua è già più alta del bordo, ma non trabocca! La «pelle» la tiene come un palloncino.', VERDE);
    } else this._pannello();
  }

  /**
   * Fa cadere una goccia da `da` fino all'altezza `fino` (un numero, o una funzione della posizione), poi chiama `arrivo(posizione)`.
   * Con `vel` (Vector3, unita' della lezione al secondo) la goccia parte con quella velocita' e fa una parabola (spruzzo).
   */
  _lanciaGoccia(da, materiale, fino, arrivo, vel = null, scala = 1) {
    const r = this._m(REALE.goccia) / 2 * scala;   // goccia vera: circa 4-5 mm
    const mesh = new THREE.Mesh(this.geoSfera, materiale); mesh.scale.set(r, r * 1.3, r); mesh.position.copy(da);
    this.scena.add(mesh);
    this.gocce.push({ mesh, v: 0, vel, fino, arrivo });
  }

  _creaCapillarita() {
    const v = this._vaschetta(new THREE.Vector3(0, 1.1, -0.85), 0.5, 0.2, 0.08); this.vasca = v;
    // Tre tubi fissi: l'altezza raggiunta e' inversamente proporzionale al raggio (legge di Jurin, solo qualitativa)
    const K = 0.0016;
    this.tubiVia = false;
    this.tubiFissi = [[-0.15, 0.03, 'largo'], [-0.03, 0.017, 'medio'], [0.09, 0.009, 'sottile']].map(([x, r, nome]) => {
      const t = this._tubo(r, 0.34); t.g.position.set(x, v.centro.y - 0.06, v.centro.z); this.radice.add(t.g);
      t.meta = 0.06 + K / r; this._livelloTubo(t, 0.06);
      this._scritta(nome, new THREE.Vector3(x, v.centro.y + 0.31, v.centro.z), '#cfe2ff', 0.2);
      return t;
    });
    this.etTubi = this._scritta('più sottile = più in alto', new THREE.Vector3(-0.03, 1.47, -0.85), GIALLO, 0.34);
    this.etTubi.visible = false;
    // Tubicino da prendere, in piedi su un supporto a destra della vaschetta
    this._supporto(0.38, 1.035, -0.72, 0.06, 0.03, 0.06);
    const [dT, lT] = REALE.tubicino.map((x) => this._m(x));   // tubicino di vetro sottile (8 x 160 mm)
    const t = this._tubo(dT / 2, lT);
    const presa = new THREE.Mesh(new THREE.CylinderGeometry(this._m(0.03), this._m(0.03), lT, 8), this.matPresa); presa.position.y = lT / 2; t.g.add(presa);
    t.g.position.set(0.38, 1.05, -0.72); t.g.userData.inizio = t.g.position.clone(); t.altezza = Math.min(K / 0.012, lT * 0.75);
    this.scena.add(t.g); this.oggetti.push(t.g); this.tuboMobile = t;
    this._scritta('tubicino: prendimi', new THREE.Vector3(0.38, 1.05 + lT + 0.04, -0.72), '#7dffc0', 0.26);
    this._scritta('Nelle piante: lo xilema è fatto di tubicini sottilissimi', new THREE.Vector3(-0.03, 1.56, -0.92), '#b8f0c8', 0.55);
    // Striscia di carta assorbente e zolletta di zucchero (a sinistra): si bagnano dal basso verso l'alto
    this._supporto(-0.4, 1.035, -0.68, 0.16, 0.03, 0.07);
    const [lc, hc] = REALE.carta.map((x) => this._m(x)), z = this._m(REALE.zolletta);   // striscia di carta da filtro e zolletta vere
    this.assorbenti = [
      this._assorbente('carta', lc, hc, this._m(0.0015), 0xf4f4f0, 0x7fa9d6, 0.08, new THREE.Vector3(-0.44, 1.05, -0.68)),
      this._assorbente('zolletta', z, z, z, 0xfbfbf7, 0x9cc8ee, 0.35, new THREE.Vector3(-0.35, 1.05, -0.68)),
    ];
    this._scritta('carta: prendimi', new THREE.Vector3(-0.44, 1.05 + hc + 0.04, -0.68), '#7dffc0', 0.22);
    this._scritta('zucchero: prendimi', new THREE.Vector3(-0.33, 1.05 + z + 0.05, -0.68), '#7dffc0', 0.26);
  }

  /** Oggetto che assorbe l'acqua (origine in basso): la parte bagnata cresce dal basso. velocita' = frazione al secondo. */
  _assorbente(nome, lx, ly, lz, coloreAsciutto, coloreBagnato, velocita, pos) {
    const g = new THREE.Group();
    const asciutto = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), new THREE.MeshStandardMaterial({ color: coloreAsciutto, roughness: 0.9 }));
    asciutto.position.y = ly / 2; g.add(asciutto);
    const mZo = nome === 'zolletta' ? this._modello('zolletta') : null;
    if (mZo) { asciutto.visible = false; mZo.scale.setScalar(lx / 0.038); g.add(mZo); }   // zolletta di Blender, con la superficie irregolare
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
      if (this.vista === 'tensione') { this.evidenziate = [m]; this._aloni(); }
      if (this.vista === 'coesione') this._evento('tira');
      return;
    }
    if (o === this.graffetta) { o.userData.stato = 'tenuta'; o.userData.caduta = null; o.userData.conca.visible = false; this._messaggio('Appoggiala piano, quasi a contatto con l\'acqua. Se la lasci cadere dall\'alto...'); }
    if (this.par?.cursore.afferra(o) || this.leva?.afferra(o)) return;   // leve a scorrimento (temperatura, legami H)
    if (o === this.provetta) this._evento('provetta');
    if (o === this.contagocce) { o.userData.tenuto = true; this._evento('prendi'); }
    if (o === this.spugna || o === this.flacone || o === this.brocca) o.userData.tenuto = true;
  }

  alRilascio(o) {
    const m = this.molecole.find((x) => x.g === o);
    if (m) {
      m.tenuta = false;
      if (this.vista === 'tensione' || !m.legami || !this.legamiH) { m.libera = false; return; }
      // Torna al suo posto se e' ancora vicina ad altre molecole (i legami a idrogeno la richiamano)
      const p = this._pos(o);
      const vicina = this.molecole.some((x) => x !== m && x.legami && x.g.position.distanceTo(p) < D_TORNA);
      m.libera = !vicina;
      if (this.vista === 'paradosso') return;
      if (vicina) { this.suoni?.suono('legame'); this._messaggio('I legami a idrogeno l\'hanno riportata tra le altre: è la coesione.', VERDE); if (this.vista === 'coesione') this._evento('ritorna'); }
      else { this.suoni?.suono('errore'); this._messaggio('Troppo lontana: i legami a idrogeno si sono rotti. Riavvicinala alle altre e lasciala.', ROSSO); if (this.vista === 'coesione') this._evento('rompi'); }
      return;
    }
    if (o === this.graffetta) this._rilasciaGraffetta(o);
    if (this.tuboMobile && o === this.tuboMobile.g) {
      if (this._livelloMobile() > 0) { this.suoni?.suono('aggancio'); this._messaggio('L\'acqua sale da sola: adesione alle pareti, coesione e tensione del menisco.', VERDE); }
      else this._torna(o);
    }
    if (this.par?.cursore.rilascia(o) || this.leva?.rilascia(o)) return;
    if (o === this.provetta && this.tuboProvetta) {   // torna al suo posto, di nuovo piena
      const t = this.tuboProvetta; t.vuoto = false; t.versando = false;
      if (t.livello < t.pieno - 0.001) { this._livelloTubo(t, t.pieno); this.suoni?.suono('goccia'); }
    }
    if (o === this.flacone || o === this.brocca) { o.userData.tenuto = false; this._appoggia(o); return; }   // v2.23: restano dove li lasci
    if (o === this.contagocce || o === this.provetta || o === this.spugna) { o.userData.tenuto = false; this._torna(o); }
    if (this.assorbenti?.includes(o) && !this._immerso(o)) this._torna(o);
  }

  /** Posizione dell'oggetto nel sistema di coordinate della lezione (la lezione puo' essere spostata in altezza: i confronti con le posizioni di progetto vanno fatti qui). */
  _pos(o) { return this.scena.worldToLocal(o.getWorldPosition(new THREE.Vector3())); }

  /** Riporta un oggetto al suo posto di partenza, dritto. */
  _torna(o) { o.position.copy(o.userData.inizio); o.quaternion.identity(); }

  /**
   * Appoggia un oggetto sul banco dove lo si lascia (v2.23, richiesta di Riccardo: flacone e brocca non tornano all'inizio).
   * Resta dritto (conserva solo la rotazione attorno alla verticale) con la base sul piano. Se lo si lascia fuori dal banco
   * o sopra la vaschetta torna al suo posto. La scritta "prendimi" lo segue.
   */
  _appoggia(o) {
    const w = o.getWorldPosition(new THREE.Vector3()), p = this._pos(o);
    const fuori = Math.abs(w.x) > BANCO.xMax - 0.05 || w.z < BANCO.zFondo + 0.04 || w.z > BANCO.zFronte - 0.04;
    if (fuori || this._dentroVasca(p, -0.04)) this._torna(o);
    else {
      const e = new THREE.Euler().setFromQuaternion(o.quaternion, 'YXZ');
      o.quaternion.setFromEuler(new THREE.Euler(0, e.y, 0, 'YXZ'));
      o.position.set(o.position.x, Y_PIANO, o.position.z);
    }
    const sc = o.userData.scritta;
    if (sc) sc.position.set(o.position.x, o.position.y + o.userData.alto + 0.04, o.position.z);
  }

  _dentroVasca(p, margine = 0) {
    const v = this.vasca; return v && Math.abs(p.x - v.centro.x) < v.lx / 2 - margine && Math.abs(p.z - v.centro.z) < v.lz / 2 - margine;
  }

  /** true se la base dell'oggetto e' sott'acqua nella vaschetta. */
  _immerso(o) {
    const base = this._pos(o), sup = this.vasca?.centro.y;
    return this.vasca && this._dentroVasca(base, 0.01) && base.y < sup - 0.003 && base.y > sup - this.vasca.prof - 0.02;
  }

  _rilasciaGraffetta(g) {
    const p = this._pos(g), sup = this.vasca.centro.y;
    g.userData.caduta = { da: p.clone(), t0: performance.now() };
    if (this._dentroVasca(p, 0.03) && p.y - sup < 0.05 && p.y > sup - 0.01 && !this.sapone) {
      g.userData.stato = 'galleggia'; g.userData.arrivo = new THREE.Vector3(p.x, sup + 0.002, p.z);
      this.suoni?.suono('successo');
      this._evento('galleggia');
    } else if (this._dentroVasca(p, 0.02)) {
      this._affondaGraffetta(g, p);
      this.suoni?.suono('errore');
      this._messaggio(this.sapone ? 'Con il sapone la superficie non regge più: la graffetta affonda. Versa acqua pulita con la brocca.'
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
    const base = this._pos(t.g);
    return Math.min(t.lung - 0.005, this.vasca.centro.y - base.y + t.altezza);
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
        bersaglio.set(m.gas.cx + Math.sin(t * 0.7 * v + f) * 0.17 * a, m.gas.cy + Math.sin(t * 0.9 * v + f * 1.7) * 0.13 * a, m.gas.cz + Math.sin(t * 0.6 * v + f * 2.3) * 0.13 * a);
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
    const P = mol.map((m) => this._pos(m.g));
    const atomi = mol.map((m) => ({ O: this._pos(m.g.userData.centro), H: m.g.userData.H.map((h) => this._pos(h)) }));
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
    if (this.vista === 'adesione') {
      mol.forEach((m, i) => {
        if (!m.tenuta) return;
        const alVetro = this.siti.some((st) => P[i].distanceTo(st) <= D_SITO);
        if (alVetro) this._evento('adesione');
        else if (conta[i] > 0) this._evento('coesione');
      });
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
      const p = this._pos(m.g), somma = new THREE.Vector3();
      let k = 0;
      for (const o of this.molecole) {
        if (o === m || !o.g.visible) continue;
        const d = this._pos(o.g).sub(p); const len = d.length();
        if (len > R_VICINE || len < 1e-4 || k >= F.vicine.length) continue;
        d.divideScalar(len); somma.add(d);
        const a = F.vicine[k++]; a.position.copy(p); a.setDirection(d); a.setLength(0.05, 0.012, 0.008); a.visible = true;
      }
      for (; k < F.vicine.length; k++) F.vicine[k].visible = false;
      const forte = somma.length() > 0.6;
      F.ris.visible = forte;
      if (forte) { F.ris.position.copy(p); F.ris.setDirection(somma.clone().normalize()); F.ris.setLength(Math.min(0.14, 0.035 * somma.length()), 0.022, 0.016); }
      const testo = forte ? (somma.y < -0.3 ? 'risultante verso l\'interno' : 'risultante non nulla') : 'risultante ≈ 0';
      if (m.tenuta) this._evento(forte ? (somma.y < -0.3 ? 'superficie' : null) : 'interna');
      if (testo !== F.testo || !F.etichetta) {
        if (F.etichetta) this.radice.remove(F.etichetta);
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
      if (ins.userData.affonda && ora >= ins.userData.affonda) {   // con il sapone l'insetto sprofonda e si inclina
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
      if (d.vel) { d.vel.y -= 6 * dt; d.mesh.position.addScaledVector(d.vel, dt); }   // spruzzo: parabola
      else { d.v += 2.5 * dt; d.mesh.position.y -= d.v * dt; }                          // goccia: cade dritta
      const fino = typeof d.fino === 'function' ? d.fino(d.mesh.position) : d.fino;
      if (d.mesh.position.y <= fino) {
        this.scena.remove(d.mesh); this.gocce.splice(this.gocce.indexOf(d), 1);
        d.mesh.position.y = fino; d.arrivo?.(d.mesh.position);
      }
    }
    if (this.onda) {
      const s = Math.min(1, (ora - this.onda.t0) / 1200);
      this.onda.mesh.scale.setScalar(0.01 + s * 0.12); this.onda.mesh.material.opacity = 0.8 * (1 - s);
      if (s >= 1) { this.radice.remove(this.onda.mesh); this.onda = null; }
    }
    // Brocca inclinata sopra la vaschetta: l'acqua pulita esce dal beccuccio (il sapone invece si spruzza col tasto: vedi alUsa)
    const v = this.vasca;
    const br = this.brocca;
    if (v && br) this._versaBrocca(br, v, t, dt);
    // Moneta: gocce dal contagocce tenuto sopra la moneta; cupola che si abbassa e pozza che si allarga quando trabocca
    const m = this.mon;
    if (m) {
      const cg = this.contagocce;
      const sp = this.spugna;
      if (sp?.userData.tenuto && (m.n > 0 || m.traboccata)) {   // spugna passata sopra la moneta: la asciuga
        const q = this._pos(sp);
        if (Math.hypot(q.x - m.c.x, q.z - m.c.z) < m.R + 0.04 && Math.abs(q.y - m.c.y) < 0.07) { sp.userData.asciuga = (sp.userData.asciuga || 0) + dt; if (sp.userData.asciuga > 0.5) { sp.userData.asciuga = 0; this._asciugaMoneta(); } }
        else sp.userData.asciuga = 0;
      }
      if (m.traboccata) m.cupola.scale.y += (0.012 * m.kR - m.cupola.scale.y) * Math.min(1, dt * 4);
      const pr = m.pozzaR * Math.max(m.kR, 0.4);   // pozza in proporzione alla moneta
      if (pr > 0) { m.pozza.visible = true; const r = m.pozza.scale.x + (pr - m.pozza.scale.x) * Math.min(1, dt * 3); m.pozza.scale.setScalar(r); }
    }
    // Tubi fissi della capillarita': si riempiono dopo la previsione
    if (this._tubiDopo && ora >= this._tubiDopo) { this._tubiDopo = 0; this.tubiVia = true; }
    if (this.tubiVia) {
      let pieni = true;
      for (const tb of this.tubiFissi) {
        if (tb.livello < tb.meta) { this._livelloTubo(tb, Math.min(tb.meta, tb.livello + dt * 0.04)); pieni = false; }
      }
      if (pieni && this.etTubi && !this.etTubi.visible) {
        this.etTubi.visible = true;
        this._evento('tubi');
      }
    }
    const tm = this.tuboMobile;
    if (tm) {
      const meta = this._livelloMobile();
      const v = meta > tm.livello ? Math.min(meta, tm.livello + dt * 0.06) : Math.max(meta, tm.livello - dt * 0.2);   // sale piano, scende in fretta
      if (Math.abs(v - tm.livello) > 1e-5) this._livelloTubo(tm, v);
      if (meta > 0.03) this._evento('tubo');
    }
    // Carta assorbente e zolletta: la parte bagnata sale finche' l'oggetto resta immerso (e resta bagnata)
    for (const a of this.assorbenti || []) {
      const u = a.userData;
      if (this._immerso(a) && u.quanto < 1) {
        u.quanto = Math.min(1, u.quanto + u.velocita * dt);
        u.bagnato.visible = true; u.bagnato.scale.y = u.ly * u.quanto;
        if (!u.avvisato) { u.avvisato = true; this.suoni?.suono('goccia'); }
        if (u.quanto > 0.25) this._evento(u.nome);
      }
    }
    // Acqua nei tubi: pelo orizzontale anche se il tubo e' inclinato; la provetta si puo' versare
    for (const tb of this.tubi) this._acquaTubo(tb, dt);
    // Chiazze sul banco: spariscono in qualche secondo
    if (this.chiazze?.length) for (const c of [...this.chiazze]) {
      const s = (ora - c.userData.t0) / 4000;
      if (s >= 1) { this.radice.remove(c); this.chiazze.splice(this.chiazze.indexOf(c), 1); } else c.scale.setScalar(this._m(0.006) * (1 + s * 1.5));
    }
    // Leve a scorrimento: la maniglia segue la mano lungo il binario (temperatura e legami H)
    this.par?.cursore.aggiorna();
    this.leva?.aggiorna();
  }
}
