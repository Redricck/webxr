// Modulo 4 di scienze-vr: "L'acqua e le sue proprietà".
// Contenuti dalla bozza di lezione di Riccardo ("Bozza Lezione Proprietà Acqua", file .odt), testi in dati/acqua.json.
// Cinque viste, scelte con i pulsanti:
//   - Paradosso: H2S e H2O a confronto. Stesso gruppo 16, ma H2S a temperatura ambiente e' un gas e l'acqua e' liquida.
//   - Coesione: una goccia di molecole d'acqua tenute insieme da legami a idrogeno (linee tratteggiate) che "danzano".
//               Lo studente tira via una molecola: i legami si allungano (diventano arancioni) e la riportano indietro.
//   - Adesione: le molecole d'acqua vicino a una parete di vetro (superficie polare) si aggrappano alla parete
//               (legami azzurri) e salgono lungo il vetro: si forma il menisco concavo.
//   - Tensione superficiale: per la molecola evidenziata si vedono le forze verso le vicine e la risultante (gialla).
//               Dentro l'acqua le forze si bilanciano, in superficie la risultante punta verso l'interno.
//               Accanto, una vaschetta con una graffetta da appoggiare piano sull'acqua (galleggia) e un insetto.
//   - Capillarita': tubicini di diverso diametro in una vaschetta; l'acqua sale di piu' in quelli sottili.
//               Un tubicino si puo' prendere e immergere: l'acqua sale.
// Piu' la "Sfida": 5 domande, si sceglie quale proprieta' spiega un esempio (2 punti al primo tentativo, 1 al secondo).
// Geometrie leggere (sfere a pochi segmenti, materiali condivisi) per il visore.
import * as THREE from 'three';
import { PannelloTesto } from 'comune/pannello.js';
import { Pulsante3D } from 'comune/menu.js';

/** Viste del modulo, nell'ordine dei pulsanti. */
export const VISTE_ACQUA = ['paradosso', 'coesione', 'adesione', 'tensione', 'capillarita'];
export const NOMI_VISTE_ACQUA = { paradosso: 'Paradosso', coesione: 'Coesione', adesione: 'Adesione', tensione: 'Tensione', capillarita: 'Capillarità' };

// Misure del modello (metri nella scena: le molecole sono enormemente ingrandite)
const R_O = 0.02, R_H = 0.013, D_OH = 0.03;   // raggi di O e H, distanza O-H
const PASSO = 0.085;          // distanza tra le molecole nella goccia
const D_LEGAME = 0.13;        // distanza massima tra due molecole per disegnare un legame a idrogeno
const D_SITO = 0.075;         // distanza massima molecola-parete per disegnare l'adesione
const D_TORNA = 0.16;         // se rilasciata entro questa distanza da un'altra molecola, la molecola torna al suo posto
const R_VICINE = 0.125;       // tensione superficiale: raggio entro cui una molecola "sente" le vicine
const ANGOLO_H2S = 92;        // solo per il disegno di H2S (valore indicativo, non usato in nessun calcolo)

const COLORI = { O: 0xe0453a, H: 0xf2f2f2, S: 0xf2d24e };
const AZZURRO = new THREE.Color(0x8fd3ff), ARANCIO = new THREE.Color(0xffa040), CIANO = new THREE.Color(0x3ff0d0);
const virg = (v) => String(v).replace('.', ',');
const gradi = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' °C';

export class ModuloAcqua {
  /** @param scena, dati = dati/acqua.json, tavola = dati/tavola.json (per le elettronegativita') */
  constructor(scena, dati, tavola) {
    this.scena = scena; this.dati = dati;
    this.en = Object.fromEntries(tavola.filter((e) => ['H', 'O', 'S'].includes(e.simbolo)).map((e) => [e.simbolo, e]));
    this.attivo = false; this.vista = null; this.sfida = null;
    this.suoni = null;            // oggetto Audio, assegnato dall'app
    this.alFineSfida = null;      // (punti, max) a fine sfida
    this.radice = new THREE.Group(); scena.add(this.radice);   // oggetti fissi della vista corrente
    this.molecole = [];           // { g, casa, fase, libera, tenuta, mobile, legami, gas }
    this.oggetti = [];            // altri oggetti afferrabili (graffetta, tubicino)
    this.siti = [];               // punti polari della parete di vetro (adesione)
    this.evidenziate = [];        // tensione: molecole di cui si mostrano le forze
    this._tPrec = null;

    // Materiali e geometrie condivisi
    this.geoSfera = new THREE.SphereGeometry(1, 14, 10);
    this.geoCil = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
    this.geoCilPieno = new THREE.CylinderGeometry(1, 1, 1, 16); this.geoCilPieno.translate(0, 0.5, 0);   // base in y=0
    this.mat = Object.fromEntries(Object.entries(COLORI).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })]));
    this.matPresa = new THREE.MeshBasicMaterial({ visible: false });
    this.matAcqua = new THREE.MeshStandardMaterial({ color: 0x3f8fe0, transparent: true, opacity: 0.55, roughness: 0.15 });
    this.matMenisco = new THREE.MeshStandardMaterial({ color: 0x6fb4ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    this.matVetro = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    this.matAlone = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.25, depthWrite: false });
    this.matMetallo = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.8, roughness: 0.3 });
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

    // Pannello del modulo e pulsanti propri (Avanti, risposte della sfida)
    this.pannello = new PannelloTesto(1.1, 0.55, 1280);
    this.pannello.mesh.position.set(0, 1.8, -1.0);
    scena.add(this.pannello.mesh);
    this.premibili = [];
    this.btnAvanti = new Pulsante3D('Perché? ▸', 0.26, 0.09, () => this._paginaParadosso(this.pagina + 1));
    this.btnAvanti.mesh.position.set(0.72, 1.62, -0.97); scena.add(this.btnAvanti.mesh); this.premibili.push(this.btnAvanti.mesh);
    this.gruppoRisposte = new THREE.Group(); scena.add(this.gruppoRisposte);
    this.risposte = Object.keys(dati.proprieta).map((k, i) => {
      const p = new Pulsante3D(dati.proprieta[k].nome, 0.42, 0.12, () => this._rispondi(k, p));
      p.mesh.position.set(i % 2 ? 0.23 : -0.23, i < 2 ? 1.34 : 1.18, -0.85);
      p.mesh.userData.nessunSuono = true;   // il suono lo decide la risposta (giusta/sbagliata)
      this.gruppoRisposte.add(p.mesh); this.premibili.push(p.mesh);
      return p;
    });
    this.mostra(false);
  }

  // ---------- Stato generale ----------

  get afferrabili() { return this.attivo && !this.sfida ? [...this.molecole.filter((m) => m.mobile).map((m) => m.g), ...this.oggetti] : []; }

  /** true se l'oggetto afferrato appartiene a questo modulo */
  possiede(o) { return this.molecole.some((m) => m.g === o) || this.oggetti.includes(o); }

  mostra(si) {
    this.attivo = si;
    for (const o of [this.pannello.mesh, this.linee, this.radice]) o.visible = si;
    this.btnAvanti.mesh.visible = false; this.gruppoRisposte.visible = false;
    if (!si) { this._pulisci(); this.vista = null; this.sfida = null; this._nascondiFrecce(); }
  }

  _nascondiFrecce() { for (const F of this.frecce) { for (const a of F.vicine) a.visible = false; F.ris.visible = false; } }

  _pulisci() {
    for (const m of this.molecole) m.g.parent?.remove(m.g);
    for (const o of this.oggetti) o.parent?.remove(o);
    this.radice.traverse((o) => { if (o.isSprite) o.material.map.dispose(); });
    this.radice.clear();
    for (const f of this.frecce) { f.etichetta = null; f.testo = ''; }
    this.molecole = []; this.oggetti = []; this.siti = []; this.evidenziate = []; this._nascondiFrecce?.();
    this.graffetta = null; this.tuboMobile = null; this.insetto = null;
    this.lineeGeo.setDrawRange(0, 0);
    this.btnAvanti.mesh.visible = false;
  }

  /** Apre una vista: 'paradosso', 'coesione', 'adesione', 'tensione', 'capillarita'. */
  avvia(vista) {
    this._pulisci();
    this.sfida = null; this.gruppoRisposte.visible = false; this.radice.visible = true; this.linee.visible = true;
    this.vista = vista;
    ({ paradosso: () => this._creaParadosso(), coesione: () => this._creaCoesione(), adesione: () => this._creaAdesione(),
       tensione: () => this._creaTensione(), capillarita: () => this._creaCapillarita() })[vista]();
    if (vista === 'paradosso') this._paginaParadosso(0); else this._pannelloProprieta(vista);
  }

  // ---------- Pannello ----------

  /** Paradosso: tre pagine con il testo della lezione; il pulsante "Perché?" va avanti. */
  _paginaParadosso(n) {
    const d = this.dati, en = (s) => virg(this.en[s].elettronegativita);
    this.pagina = n % 3;
    const righe = [{ testo: `${d.titolo}: ${d.sottotitolo.toLowerCase()}`, dimensione: 50, grassetto: true, colore: '#ffd166' }];
    if (this.pagina === 0) {
      righe.push({ testo: d.paradosso[0], dimensione: 36 });
      righe.push({ testo: `Ossigeno e zolfo sono nel gruppo ${this.en.O.gruppo}. Guarda le scale delle temperature: la linea verde è la temperatura ambiente.`, dimensione: 32, colore: '#9ecbff' });
    } else if (this.pagina === 1) {
      righe.push({ testo: d.paradosso[1], dimensione: 36 });
      righe.push({ testo: `Elettronegatività (tavola periodica): O ${en('O')} · S ${en('S')} · H ${en('H')}. Le linee tratteggiate tra le molecole d'acqua sono i legami a idrogeno.`, dimensione: 32, colore: '#9ecbff' });
    } else {
      righe.push({ testo: d.paradosso[2], dimensione: 40, grassetto: true, colore: '#6fe38a' });
      righe.push({ testo: d.obiettivo, dimensione: 36 });
      righe.push({ testo: 'Scegli una proprietà con i pulsanti in basso, oppure prova la Sfida.', dimensione: 32, colore: '#9ecbff' });
    }
    this.pannello.imposta(righe);
    this.btnAvanti.imposta('normale', ['Perché? ▸', 'Avanti ▸', 'Dall\'inizio ↺'][this.pagina]);
    this.btnAvanti.mesh.visible = true;
  }

  /** Scheda di una proprieta': origine molecolare, esempi, ruolo biologico + istruzione o messaggio. */
  _pannelloProprieta(chiave, messaggio = null) {
    const p = this.dati.proprieta[chiave];
    const istruzioni = {
      coesione: 'Prendi una molecola della goccia e tirala via: guarda i legami a idrogeno allungarsi, poi lasciala.',
      adesione: 'Le molecole vicino al vetro si aggrappano alla parete (legami azzurri) e salgono: menisco concavo. Prova a spostarne una.',
      tensione: 'Frecce: forze verso le molecole vicine; freccia gialla: risultante. Sposta una molecola dentro l\'acqua e in superficie. Nella vaschetta: appoggia piano la graffetta.',
      capillarita: 'Più il tubo è sottile, più l\'acqua sale. Prendi il tubicino a destra e immergilo nella vaschetta.',
    };
    this.pannello.imposta([
      { testo: p.titolo, dimensione: 50, grassetto: true, colore: '#ffd166' },
      { testo: `Origine molecolare: ${p.origine}`, dimensione: 34 },
      { testo: `Esempi: ${p.esempi.join('; ')}.`, dimensione: 33, colore: '#cfe2ff' },
      { testo: `Ruolo biologico: ${p.ruolo}`, dimensione: 33, colore: '#b8f0c8' },
      messaggio ? { testo: messaggio.testo, dimensione: 34, grassetto: true, colore: messaggio.colore } : { testo: istruzioni[chiave], dimensione: 31, colore: '#9ecbff' },
    ]);
  }
  _messaggio(testo, colore = '#ffd166') { if (this.vista && this.vista !== 'paradosso') this._pannelloProprieta(this.vista, { testo, colore }); }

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
    const m = { g, casa: casa.clone(), r0, fase: Math.random() * 100, libera: false, tenuta: false,
      mobile: opz.mobile !== false, legami: opz.legami !== false, gas: opz.gas || null, ampiezza: opz.ampiezza ?? 0.006 };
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
  _scritta(testo, pos, colore, larghezza) { const s = this._etichetta(testo, colore, larghezza); s.position.copy(pos); this.radice.add(s); return s; }

  _freccia(colore, testa, larghezzaTesta) {
    const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.05, colore, testa, larghezzaTesta);
    a.visible = false; a.line.raycast = () => {}; a.cone.raycast = () => {};
    this.scena.add(a);
    return a;
  }

  /** Vaschetta d'acqua: vetro + acqua. centro = centro della superficie dell'acqua. */
  _vaschetta(centro, lx, lz, prof) {
    const vetro = new THREE.Mesh(new THREE.BoxGeometry(lx, prof + 0.03, lz), this.matVetro);
    vetro.position.set(centro.x, centro.y - prof / 2 + 0.015, centro.z); this.radice.add(vetro);
    const acqua = new THREE.Mesh(new THREE.BoxGeometry(lx - 0.006, prof, lz - 0.006), this.matAcqua);
    acqua.position.set(centro.x, centro.y - prof / 2, centro.z); this.radice.add(acqua);
    const supporto = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.04, 0.02, lz + 0.04), new THREE.MeshStandardMaterial({ color: 0x5d6b80, roughness: 0.8 }));
    supporto.position.set(centro.x, centro.y - prof - 0.01, centro.z); this.radice.add(supporto);
    return { centro: centro.clone(), lx, lz, prof };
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

  // ---------- Viste ----------

  _creaParadosso() {
    const T_MIN = -80, T_MAX = 120, Y0 = 1.0, ALT = 0.46;   // scala delle temperature
    const yT = (T) => Y0 + (T - T_MIN) / (T_MAX - T_MIN) * ALT;
    const ambiente = 20;
    [['H2S', -1], ['H2O', 1]].forEach(([tipo, lato]) => {
      const eb = this.dati.ebollizione[tipo];
      // Modello grande (non afferrabile) che ruota piano
      const grande = this._aggiungi(new THREE.Vector3(lato * 0.3, 1.38, -0.82), { tipo, scala: 1.8, mobile: false, legami: false, ampiezza: 0.003 });
      grande.g.rotation.set(0, 0, 0); grande.r0 = new THREE.Euler(0, 0, 0);
      const liquida = eb > ambiente;
      this._scritta(tipo === 'H2O' ? 'H₂O · acqua' : 'H₂S · acido solfidrico', new THREE.Vector3(lato * 0.3, 1.47, -0.82), '#ffffff', 0.3);
      this._scritta(liquida ? 'a 20 °C: LIQUIDA' : 'a 20 °C: GAS', new THREE.Vector3(lato * 0.3, 1.03, -0.78), liquida ? '#7dc8ff' : '#ffd37d', 0.24);
      // Piccolo gruppo di molecole: gas = sparse e veloci; liquido = vicine e legate
      const cx = lato * 0.3, cy = 1.15;
      if (liquida) {
        [[0, 0, 0], [PASSO, 0, 0], [-PASSO, 0, 0], [PASSO / 2, PASSO * 0.85, 0], [-PASSO / 2, PASSO * 0.85, 0], [0, 0, PASSO], [0, PASSO * 0.4, -PASSO]]
          .forEach(([x, y, z]) => this._aggiungi(new THREE.Vector3(cx + x, cy - 0.03 + y, -0.8 + z * 0.6), { ampiezza: 0.005 }));
      } else {
        for (let i = 0; i < 5; i++) this._aggiungi(new THREE.Vector3(cx, cy, -0.8), { tipo, scala: 0.8, legami: false, gas: { cx, cy, cz: -0.8 } });
      }
      // Scala delle temperature: zona "gas" (sopra l'ebollizione) colorata, linea dell'ambiente
      const xs = lato * 0.58, zs = -0.85;
      const asta = new THREE.Mesh(this.geoCilPieno, new THREE.MeshStandardMaterial({ color: 0x3a4766 })); asta.scale.set(0.006, ALT, 0.006); asta.position.set(xs, Y0, zs); this.radice.add(asta);
      const gas = new THREE.Mesh(this.geoCilPieno, new THREE.MeshStandardMaterial({ color: 0xffd37d, transparent: true, opacity: 0.55 }));
      gas.scale.set(0.014, yT(T_MAX) - yT(eb), 0.014); gas.position.set(xs, yT(eb), zs); this.radice.add(gas);
      const tacca = (T, colore, testo, dx) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: colore }));
        m.position.set(xs, yT(T), zs); this.radice.add(m);
        this._scritta(testo, new THREE.Vector3(xs + dx, yT(T), zs), '#' + colore.toString(16).padStart(6, '0'), 0.2);
      };
      tacca(eb, 0xff7b6b, `bolle a ${gradi(eb)}`, lato * 0.13);
      tacca(ambiente, 0x6fe38a, 'ambiente 20 °C', -lato * 0.13);
      tacca(0, 0x9fb4d8, '0 °C', lato * 0.08);
      this._scritta('gas', new THREE.Vector3(xs, yT(T_MAX) + 0.03, zs), '#ffd37d', 0.08);
    });
  }

  _creaCoesione() {
    // Goccia: molecole ai nodi di una griglia entro una sfera
    const c = new THREE.Vector3(0, 1.28, -0.8);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      if (i * i + j * j + k * k > 2) continue;   // niente angoli: forma quasi sferica (19 molecole)
      this._aggiungi(new THREE.Vector3(c.x + i * 0.1, c.y + j * 0.1, c.z + k * 0.1));   // passo 0.1: legami solo tra vicine dirette
    }
    this._scritta('goccia d\'acqua (molecole ingrandite)', new THREE.Vector3(0, 1.45, -0.8), '#cfe2ff', 0.36);
    this._scritta('- - -  legame a idrogeno', new THREE.Vector3(0.36, 1.08, -0.8), '#8fd3ff', 0.26);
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
    // Vaschetta con graffetta e insetto
    const v = this._vaschetta(new THREE.Vector3(0.45, 1.12, -0.82), 0.3, 0.22, 0.07); this.vasca = v;
    this._scritta('vaschetta: appoggia qui la graffetta', new THREE.Vector3(0.45, 1.25, -0.93), '#cfe2ff', 0.32);
    const supporto = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: 0x8a6e52 }));
    supporto.position.set(0.68, 1.095, -0.66); this.radice.add(supporto);
    this.graffetta = this._creaGraffetta(); this.graffetta.userData.inizio = new THREE.Vector3(0.68, 1.125, -0.66);
    this.graffetta.position.copy(this.graffetta.userData.inizio); this.scena.add(this.graffetta); this.oggetti.push(this.graffetta);
    this.graffetta.userData.stato = 'appoggiata';
    this.insetto = this._creaInsetto(); this.insetto.position.set(0.4, v.centro.y, -0.82); this.radice.add(this.insetto);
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
    g.scale.setScalar(0.9);
    return g;
  }

  _creaCapillarita() {
    const v = this._vaschetta(new THREE.Vector3(0, 1.1, -0.85), 0.5, 0.2, 0.08); this.vasca = v;
    // Tre tubi fissi: l'altezza raggiunta e' inversamente proporzionale al raggio (legge di Jurin, solo qualitativa)
    const K = 0.0016;
    [[-0.15, 0.03, 'largo'], [-0.03, 0.017, 'medio'], [0.09, 0.009, 'sottile']].forEach(([x, r, nome]) => {
      const t = this._tubo(r, 0.34); t.g.position.set(x, v.centro.y - 0.06, v.centro.z); this.radice.add(t.g);
      this._livelloTubo(t, 0.06 + K / r);
      this._scritta(nome, new THREE.Vector3(x, v.centro.y + 0.31, v.centro.z), '#cfe2ff', 0.16);
    });
    this._scritta('più sottile = più in alto', new THREE.Vector3(-0.03, 1.47, -0.85), '#ffd166', 0.34);
    // Tubicino da prendere, in piedi su un supporto a destra della vaschetta
    const supporto = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), new THREE.MeshStandardMaterial({ color: 0x8a6e52 }));
    supporto.position.set(0.38, 1.065, -0.75); this.radice.add(supporto);
    const t = this._tubo(0.012, 0.26);
    const presa = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), this.matPresa); presa.position.y = 0.13; t.g.add(presa);
    t.g.position.set(0.38, 1.08, -0.75); t.g.userData.inizio = t.g.position.clone(); t.altezza = K / 0.012;
    this.scena.add(t.g); this.oggetti.push(t.g); this.tuboMobile = t;
    this._scritta('prendimi', new THREE.Vector3(0.38, 1.38, -0.75), '#7dffc0', 0.18);
    this._scritta('Nelle piante: lo xilema è fatto di tubicini sottilissimi', new THREE.Vector3(0.45, 1.25, -0.75), '#b8f0c8', 0.4);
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
      else if (this.vista !== 'paradosso') this._messaggio('Tirala lontano: i legami a idrogeno si allungano (arancioni) e la trattengono.');
      return;
    }
    if (o === this.graffetta) { o.userData.stato = 'tenuta'; o.userData.conca.visible = false; this._messaggio('Appoggiala piano, quasi a contatto con l\'acqua. Se la lasci cadere dall\'alto...'); }
    if (this.tuboMobile && o === this.tuboMobile.g) this._messaggio('Immergi la parte bassa del tubicino nella vaschetta e aspetta.');
  }

  alRilascio(o) {
    const m = this.molecole.find((x) => x.g === o);
    if (m) {
      m.tenuta = false;
      if (this.vista === 'tensione' || !m.legami) { m.libera = false; return; }
      // Torna al suo posto se e' ancora vicina ad altre molecole (i legami a idrogeno la richiamano)
      const p = o.getWorldPosition(new THREE.Vector3());
      const vicina = this.molecole.some((x) => x !== m && x.legami && x.g.position.distanceTo(p) < D_TORNA);
      m.libera = !vicina;
      if (vicina) { this.suoni?.suono('legame'); this._messaggio('I legami a idrogeno l\'hanno riportata tra le altre: è la coesione.', '#6fe38a'); }
      else { this.suoni?.suono('errore'); this._messaggio('Troppo lontana: i legami a idrogeno si sono rotti. Riavvicinala alle altre e lasciala.', '#ff9c7a'); }
      return;
    }
    if (o === this.graffetta) this._rilasciaGraffetta(o);
    if (this.tuboMobile && o === this.tuboMobile.g) {
      if (this._livelloMobile() > 0) { this.suoni?.suono('aggancio'); this._messaggio('L\'acqua sale da sola: adesione alle pareti, coesione e tensione del menisco.', '#6fe38a'); }
      else { this.tuboMobile.g.position.copy(this.tuboMobile.g.userData.inizio); this.tuboMobile.g.quaternion.identity(); }
    }
  }

  _dentroVasca(p, margine = 0) {
    const v = this.vasca; return v && Math.abs(p.x - v.centro.x) < v.lx / 2 - margine && Math.abs(p.z - v.centro.z) < v.lz / 2 - margine;
  }

  _rilasciaGraffetta(g) {
    const p = g.getWorldPosition(new THREE.Vector3()), sup = this.vasca.centro.y;
    g.userData.caduta = { da: p.clone(), t0: performance.now() };
    if (this._dentroVasca(p, 0.03) && p.y - sup < 0.05 && p.y > sup - 0.01) {
      g.userData.stato = 'galleggia'; g.userData.arrivo = new THREE.Vector3(p.x, sup + 0.002, p.z);
      this.suoni?.suono('successo');
      this._messaggio('Galleggia! L\'acciaio è più denso dell\'acqua, ma la "pelle" della superficie la sostiene: guarda la conca.', '#6fe38a');
    } else if (this._dentroVasca(p, 0.02)) {
      g.userData.stato = 'affonda'; g.userData.arrivo = new THREE.Vector3(p.x, sup - this.vasca.prof + 0.004, p.z);
      this.suoni?.suono('errore');
      this._messaggio('È caduta dall\'alto: ha rotto la superficie ed è affondata. Riprendila e appoggiala piano.', '#ff9c7a');
    } else {
      g.userData.stato = 'torna'; g.userData.arrivo = g.userData.inizio.clone();
    }
  }

  _livelloMobile() {
    const t = this.tuboMobile; if (!t) return 0;
    const base = t.g.getWorldPosition(new THREE.Vector3()), sup = this.vasca.centro.y;
    if (!this._dentroVasca(base, 0.01) || base.y > sup - 0.005 || base.y < sup - this.vasca.prof - 0.02) return 0;
    return Math.min(t.lung - 0.005, sup - base.y + t.altezza);
  }

  // ---------- Sfida ----------

  /** n domande a caso: "quale proprieta' spiega...?" (esempi e ruoli biologici della tabella). */
  avviaSfida(n = 5) {
    this._pulisci(); this.vista = null;
    this.radice.visible = true; this.linee.visible = false;
    const pool = [];
    for (const [k, p] of Object.entries(this.dati.proprieta)) {
      for (const e of p.esempi) pool.push({ k, testo: e });
      pool.push({ k, testo: p.ruolo });
    }
    const mescola = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    mescola(pool);
    // Prima una domanda per ogni proprieta', poi le altre a caso: tutte e quattro compaiono almeno una volta
    const scelte = Object.keys(this.dati.proprieta).map((k) => pool.find((d) => d.k === k));
    const domande = mescola([...scelte, ...pool.filter((d) => !scelte.includes(d)).slice(0, Math.max(0, n - scelte.length))]);
    this.sfida = { domande, i: 0, punti: 0, tentativi: 0, attesa: false };
    this.gruppoRisposte.visible = true;
    this._domanda();
  }

  fermaSfida() { this.sfida = null; this.gruppoRisposte.visible = false; }

  _domanda(esito = null) {
    const s = this.sfida, d = s.domande[s.i];
    for (const p of this.risposte) p.imposta('normale');
    const righe = [
      { testo: `Sfida: domanda ${s.i + 1} di ${s.domande.length}   ·   punti ${s.punti}`, dimensione: 40, grassetto: true, colore: '#ffd166' },
      { testo: 'Quale proprietà dell\'acqua spiega questo?', dimensione: 38, colore: '#9ecbff' },
      { testo: `«${d.testo}»`, dimensione: 46, grassetto: true },
    ];
    if (esito) righe.push(esito);
    this.pannello.imposta(righe);
  }

  _rispondi(k, pulsante) {
    const s = this.sfida; if (!s || s.attesa) return;
    const d = s.domande[s.i];
    if (k === d.k) {
      const guadagno = s.tentativi === 0 ? 2 : 1; s.punti += guadagno;
      pulsante.imposta('selezionato'); this.suoni?.suono('successo');
      this._prossima({ testo: `Giusto! ${this.dati.proprieta[k].nome}: ${this.dati.proprieta[k].origine} (+${guadagno})`, dimensione: 34, colore: '#6fe38a' });
    } else {
      s.tentativi++; pulsante.imposta('spento'); this.suoni?.suono('errore');
      if (s.tentativi >= 2) {
        this.risposte.find((p) => p.testo === this.dati.proprieta[d.k].nome)?.imposta('selezionato');
        this._prossima({ testo: `Era: ${this.dati.proprieta[d.k].nome}. ${this.dati.proprieta[d.k].origine}`, dimensione: 34, colore: '#ff9c7a' });
      } else this._domanda({ testo: 'Non è questa: riprova (vale 1 punto).', dimensione: 36, colore: '#ff9c7a' });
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
      this.pannello.imposta([
        { testo: 'Sfida finita!', dimensione: 60, grassetto: true, colore: '#ffd166' },
        { testo: `Punti: ${s.punti} su ${max}`, dimensione: 48, grassetto: true },
        { testo: 'Premi Sfida per riprovare, o scegli una proprietà.', dimensione: 36, colore: '#9ecbff' },
      ]);
      this.gruppoRisposte.visible = false; this.sfida = null;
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
    for (const m of this.molecole) {
      if (m.tenuta || m.libera) continue;
      const f = m.fase;
      if (m.gas) {   // gas: le molecole vagano lontane tra loro
        bersaglio.set(m.gas.cx + Math.sin(t * 0.7 + f) * 0.14, m.gas.cy + Math.sin(t * 0.9 + f * 1.7) * 0.09, m.gas.cz + Math.sin(t * 0.6 + f * 2.3) * 0.08);
      } else {        // liquido: piccola "danza" attorno alla posizione di riposo
        const a = m.ampiezza;
        bersaglio.set(m.casa.x + Math.sin(t * 2.1 + f) * a, m.casa.y + Math.sin(t * 2.7 + f * 1.3) * a, m.casa.z + Math.sin(t * 1.9 + f * 0.7) * a);
      }
      m.g.position.lerp(bersaglio, m.gas ? k * 0.5 : k);
      e.set(m.r0.x + Math.sin(t * 1.1 + f) * 0.35, m.r0.y + Math.sin(t * 0.8 + f * 2) * (m.mobile ? 0.5 : 1.2) + (m.mobile ? 0 : t * 0.4), m.r0.z + Math.sin(t * 1.4 + f) * 0.3);
      m.g.quaternion.slerp(q.setFromEuler(e), k);
    }
    this._aggiornaLegami();
    this._aggiornaForze();
    this._aggiornaOggetti(t, dt);
  }

  /** Ricalcola i legami a idrogeno (molecola-molecola) e di adesione (molecola-vetro). */
  _aggiornaLegami() {
    const pos = this.lineeGeo.attributes.position.array, col = this.lineeGeo.attributes.color.array, dis = this.lineeGeo.attributes.lineDistance.array;
    let n = 0;
    const seg = (a, b, c) => {
      if (n >= this.maxLinee) return;
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6); col.set([c.r, c.g, c.b, c.r, c.g, c.b], n * 6);
      dis[n * 2] = 0; dis[n * 2 + 1] = a.distanceTo(b); n++;
    };
    const mol = this.molecole.filter((m) => m.legami && m.g.visible);
    const P = mol.map((m) => m.g.getWorldPosition(new THREE.Vector3()));
    const atomi = mol.map((m) => ({ O: m.g.userData.centro.getWorldPosition(new THREE.Vector3()), H: m.g.userData.H.map((h) => h.getWorldPosition(new THREE.Vector3())) }));
    const c = new THREE.Color();
    for (let i = 0; i < mol.length; i++) for (let j = i + 1; j < mol.length; j++) {
      const d = P[i].distanceTo(P[j]); if (d > D_LEGAME) continue;
      // Il legame va dall'ossigeno di una all'idrogeno (piu' vicino) dell'altra
      let best = null, bd = Infinity;
      for (const [A, B] of [[atomi[i], atomi[j]], [atomi[j], atomi[i]]]) for (const h of B.H) { const dd = A.O.distanceTo(h); if (dd < bd) { bd = dd; best = [A.O, h]; } }
      c.copy(AZZURRO).lerp(ARANCIO, THREE.MathUtils.clamp((d - 0.1) / 0.03, 0, 1));
      seg(best[0], best[1], c);
    }
    for (const s of this.siti) for (let i = 0; i < mol.length; i++) {
      if (P[i].distanceTo(s) > D_SITO) continue;
      const h = atomi[i].H[0].distanceTo(s) < atomi[i].H[1].distanceTo(s) ? atomi[i].H[0] : atomi[i].H[1];
      seg(s, h, CIANO);
    }
    this.lineeGeo.setDrawRange(0, n * 2);
    for (const a of ['position', 'color', 'lineDistance']) this.lineeGeo.attributes[a].needsUpdate = true;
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

  /** Graffetta (caduta / galleggiamento), insetto, acqua nel tubicino mobile. */
  _aggiornaOggetti(t, dt) {
    const g = this.graffetta;
    if (g && g.userData.caduta && g.parent === this.scena) {
      const c = g.userData.caduta, s = Math.min(1, (performance.now() - c.t0) / (g.userData.stato === 'galleggia' ? 400 : 700));
      g.position.lerpVectors(c.da, g.userData.arrivo, s * s);
      g.quaternion.slerp(new THREE.Quaternion(), 0.2);
      if (s >= 1) { g.userData.caduta = null; g.userData.conca.visible = g.userData.stato === 'galleggia'; }
    }
    if (g && g.userData.stato === 'galleggia' && !g.userData.caduta) g.position.y = this.vasca.centro.y + 0.002 + Math.sin(t * 2) * 0.0008;
    if (this.insetto) {   // l'insetto pattina in cerchio sulla superficie
      const a = t * 0.35;
      this.insetto.position.set(this.vasca.centro.x - 0.03 + Math.cos(a) * 0.06, this.vasca.centro.y, this.vasca.centro.z + Math.sin(a) * 0.05);
      this.insetto.rotation.y = -a;
    }
    const tm = this.tuboMobile;
    if (tm) {
      const meta = this._livelloMobile();
      const v = meta > tm.livello ? Math.min(meta, tm.livello + dt * 0.06) : Math.max(meta, tm.livello - dt * 0.2);   // sale piano, scende in fretta
      if (Math.abs(v - tm.livello) > 1e-5) this._livelloTubo(tm, v);
    }
  }
}
