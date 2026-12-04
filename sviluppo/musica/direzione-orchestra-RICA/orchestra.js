// L'orchestra e la sala in 3D. Di norma si usano i modelli fatti in Blender (musicisti.js + cartella modelli/);
// quello che segue costruisce a codice un'orchestra stilizzata "low poly", usata finche' i modelli non arrivano o se mancano.
// Pochi oggetti, per il visore: ogni musicista e' fatto di 4-5 pezzi (le parti ferme sono fuse in una sola geometria
// con i colori nei vertici), il pubblico e' disegnato con due soli oggetti "istanziati".
import * as THREE from 'three';
import { mergeGeometries } from 'comune/lib/three/jsm/utils/BufferGeometryUtils.js';

const PELLI = [0xf1c9a5, 0xd9a07a, 0xb97a55, 0x8a5a3c];
const CAPELLI = [0x2a1a10, 0x4a3020, 0x1a1a1a, 0x8a6a3a, 0xbdbdbd];
const NERO = 0x17171f, BIANCO = 0xf3f3f0, LEGNO = 0x9a5a22, LEGNO_SCURO = 0x4a2a12, OTTONE = 0xe0b040;

// ---------- Utilita' per costruire geometrie colorate e fonderle ----------
/** Colora una geometria (colori nei vertici) e la mette dove serve. rot in radianti (x,y,z). */
function pezzo(geom, colore, pos = [0, 0, 0], rot = [0, 0, 0], scala = [1, 1, 1]) {
  const g = geom.clone();
  g.scale(scala[0], scala[1], scala[2]);
  if (rot[0] || rot[1] || rot[2]) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])));
  g.translate(pos[0], pos[1], pos[2]);
  const c = new THREE.Color(colore), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
/** Un segmento (cilindro) tra due punti: serve per braccia, colli degli strumenti, ecc. */
function segmento(a, b, raggio, colore) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const g = new THREE.CylinderGeometry(raggio, raggio, L, 6, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.clone().add(B).multiplyScalar(0.5);
  return pezzo(g, colore, [m.x, m.y, m.z]);
}
const unisci = (lista) => mergeGeometries(lista, false);
const BOX = new THREE.BoxGeometry(1, 1, 1), SFERA = new THREE.SphereGeometry(1, 10, 7), CIL = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
const scatola = (colore, pos, dim, rot) => pezzo(BOX, colore, pos, rot, dim);
const ellissoide = (colore, pos, raggi, rot) => pezzo(SFERA, colore, pos, rot, raggi);

// ---------- I quattro "tipi" di musicista (la geometria si costruisce una volta sola e si riusa) ----------
const ALTEZZA_BUSTO = 0.56;     // le parti mobili girano attorno a questo punto (i fianchi)
const spalla = [0.2, 1.0 - ALTEZZA_BUSTO, 0];

/** Parti ferme comuni: sgabello, gambe (base) e busto con giacca nera e camicia bianca. */
function baseSeduto(alto) {
  const h = 0.45 + alto;
  return unisci([
    pezzo(CIL, 0x3a2a20, [0, h / 2, 0], [0, 0, 0], [0.17, h, 0.17]),
    scatola(NERO, [0, h + 0.05, 0.12], [0.34, 0.13, 0.42]),
    scatola(NERO, [-0.11, h - 0.2, 0.34], [0.12, h + 0.05, 0.12], [0.0, 0, 0]),
    scatola(NERO, [0.11, h - 0.2, 0.34], [0.12, h + 0.05, 0.12]),
  ]);
}
function busto(extra = [], alto = 0) {
  const y0 = ALTEZZA_BUSTO + alto;       // coordinate "del mondo del musicista"; poi si traslano di -ALTEZZA_BUSTO - alto
  const parti = [
    pezzo(CIL, NERO, [0, y0 + 0.26, 0], [0, 0, 0], [0.17, 0.52, 0.13]),
    scatola(BIANCO, [0, y0 + 0.32, 0.12], [0.1, 0.3, 0.02]),
    scatola(NERO, [0, y0 + 0.5, 0.125], [0.06, 0.03, 0.02]),
    pezzo(CIL, PELLI[1], [0, y0 + 0.57, 0.01], [0, 0, 0], [0.04, 0.1, 0.04]),
    ...extra.map((e) => e.translate(0, alto, 0)),      // strumento e braccio sinistro salgono con lo sgabello alto
  ];
  const g = unisci(parti); g.translate(0, -y0, 0); return g;
}

/** Costruisce la geometria di un tipo: { base, busto, braccio|null, strumento|null, quotaTesta, posBraccio, posStrumento } */
function costruisciTipo(tipo) {
  const alto = tipo === 'contrabbasso' ? 0.3 : 0;
  const y0 = ALTEZZA_BUSTO + alto, ya = (y) => y - y0;      // coordinate dei pezzi relative al busto
  const t = { base: baseSeduto(alto), alto, braccio: null, strumento: null, posSpalla: [0.2, 1.0 - 0.56, 0], testa: [0, 0.69, 0.01] };
  const braccioLegno = (lung = 0.7, quota = -0.12, avanti = 0.38) => unisci([     // braccio destro con l'archetto, centrato sulla spalla
    segmento([0, 0, 0], [0.07, -0.22, 0.12], 0.04, NERO),
    segmento([0.07, -0.22, 0.12], [-0.02, quota, avanti], 0.035, NERO),
    pezzo(CIL, 0xe8dcc0, [-0.02, quota, avanti], [0, 0, Math.PI / 2], [0.006, lung, 0.006]),
  ]);
  switch (tipo) {
    case 'violino': case 'viola': {
      const k = tipo === 'viola' ? 1.12 : 1;
      t.busto = busto([
        segmento([-0.2, 1.0, 0.0], [-0.12, 1.12, 0.3], 0.04, NERO),               // braccio sinistro che regge lo strumento
        pezzo(BOX, LEGNO, [-0.1, 1.1, 0.3], [0.1, 0.45, 0], [0.19 * k, 0.04, 0.3 * k]),
        segmento([-0.16, 1.12, 0.42], [-0.28, 1.15, 0.72], 0.012 * k, LEGNO_SCURO),
      ], alto);
      t.busto.translate(0, 0, 0);
      t.braccio = braccioLegno(0.66 * k, -0.1, 0.38);
      break;
    }
    case 'violoncello':
      t.busto = busto([
        segmento([-0.2, 1.0, 0.0], [-0.12, 1.25, 0.3], 0.04, NERO),
        ellissoide(LEGNO, [0.0, 0.62, 0.34], [0.2, 0.34, 0.12], [-0.25, 0, 0]),
        segmento([0.0, 0.9, 0.35], [-0.1, 1.38, 0.3], 0.02, LEGNO_SCURO),
        segmento([0.0, 0.3, 0.3], [0.0, 0.0, 0.34], 0.01, 0x888888),
      ], alto);
      t.braccio = braccioLegno(0.7, -0.38, 0.4);
      break;
    case 'contrabbasso':
      t.busto = busto([
        segmento([-0.2, 1.0, 0.0], [-0.14, 1.3, 0.3], 0.04, NERO),
        ellissoide(LEGNO, [0.02, 0.72, 0.36], [0.26, 0.45, 0.14]),
        segmento([0.02, 1.1, 0.36], [-0.04, 1.75, 0.32], 0.025, LEGNO_SCURO),
        segmento([0.02, 0.28, 0.34], [0.02, -0.3, 0.38], 0.012, 0x888888),
      ], alto);
      t.braccio = braccioLegno(0.7, -0.35, 0.42);
      break;
    case 'flauto':
      t.base = unisci([t.base, scatola(0x3a2a20, [0, -0.09, 0.15], [0.85, 0.18, 0.9])]);   // piccola pedana sotto i fiati
      t.busto = busto([], alto);
      t.strumento = unisci([                                                       // braccia + flauto orizzontale, ruotano insieme
        segmento([-0.2, 1.0, 0], [0.0, 1.1, 0.18], 0.04, NERO),
        segmento([0.2, 1.0, 0], [0.42, 1.12, 0.14], 0.04, NERO),
        pezzo(CIL, 0xcfd3d8, [0.2, 1.14, 0.17], [0, 0, Math.PI / 2], [0.011, 0.58, 0.011]),
      ]);
      break;
    case 'corno':
      t.base = unisci([t.base, scatola(0x3a2a20, [0, -0.09, 0.15], [0.85, 0.18, 0.9])]);
      t.busto = busto([], alto);
      t.strumento = unisci([
        segmento([-0.2, 1.0, 0], [-0.06, 0.92, 0.24], 0.04, NERO),
        segmento([0.2, 1.0, 0], [0.16, 0.9, 0.26], 0.04, NERO),
        pezzo(new THREE.TorusGeometry(1, 0.14, 6, 14), OTTONE, [0.02, 0.92, 0.3], [Math.PI / 2, 0, 0], [0.14, 0.14, 0.14]),
        pezzo(new THREE.ConeGeometry(1, 1, 10, 1, true), OTTONE, [-0.06, 0.95, 0.62], [Math.PI / 2 + 0.2, 0, 0], [0.17, 0.5, 0.17]),
      ]);
      break;
    default: t.busto = busto([], alto);
  }
  t.busto.computeBoundingSphere();
  return t;
}

// Tutti gli strumenti nello stesso materiale (colori nei vertici): meno cambi di stato per il visore
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
const MAT_TESTA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const testeCache = [];
function geometriaTesta(i) {
  if (!testeCache[i]) {
    const p = PELLI[i % PELLI.length], c = CAPELLI[(i * 3 + 1) % CAPELLI.length];
    testeCache[i] = unisci([ellissoide(p, [0, 0, 0], [0.095, 0.115, 0.1]), ellissoide(c, [0, 0.04, -0.015], [0.1, 0.095, 0.1])]);
  }
  return testeCache[i];
}
const tipiCache = {};

/** Un musicista. `seq` serve a variare pelle e capelli. */
class Musicista {
  constructor(tipo, seq) {
    const T = tipiCache[tipo] ||= costruisciTipo(tipo);
    this.tipo = tipo; this.fase = seq * 1.7;
    this.gruppo = new THREE.Group();
    this.gruppo.add(new THREE.Mesh(T.base, MAT));
    this.perno = new THREE.Group(); this.perno.position.y = ALTEZZA_BUSTO + T.alto;     // il busto oscilla attorno ai fianchi
    this.gruppo.add(this.perno);
    this.perno.add(new THREE.Mesh(T.busto, MAT));
    this.testa = new THREE.Mesh(geometriaTesta(seq), MAT_TESTA);
    this.testa.position.set(0, 0.68 + 0.0, 0.01); this.perno.add(this.testa);
    this.braccio = null; this.strumento = null;
    if (T.braccio) { this.braccio = new THREE.Group(); this.braccio.position.set(0.2, 1.0 - ALTEZZA_BUSTO, 0); this.braccio.add(new THREE.Mesh(T.braccio, MAT)); this.perno.add(this.braccio); }
    if (T.strumento) { this.strumento = new THREE.Group(); const m = new THREE.Mesh(T.strumento, MAT); m.position.y = -(ALTEZZA_BUSTO + 0.44); this.strumento.add(m); this.strumento.position.y = 0.44; this.perno.add(this.strumento); }
  }
  /** t = tempo in secondi; pos = battiti del brano; att = quanto la sezione sta suonando (0..1); din = dinamica 0..1; suona = orchestra in marcia */
  anima(t, pos, att, din, suona) {
    const respiro = Math.sin(t * 1.3 + this.fase) * 0.012;
    const forza = suona ? att * (0.25 + 0.75 * din) : 0;
    const battuta = Math.sin(Math.PI * pos + this.fase * 0.0);                  // un'oscillazione per ogni due battiti
    this.perno.rotation.z = respiro + (suona ? Math.sin(Math.PI * pos) * 0.045 * (0.4 + din) * (att > 0.05 ? 1 : 0.4) : 0);
    this.perno.rotation.x = Math.sin(t * 0.9 + this.fase) * 0.01 + (suona ? Math.max(0, -Math.cos(2 * Math.PI * pos)) * 0.04 * din : 0);
    this.testa.rotation.x = suona ? Math.sin(2 * Math.PI * pos) * 0.05 * (0.3 + din) : 0;
    if (this.braccio) {                                                         // l'archetto va su e giu': una direzione per battito
      this.braccio.rotation.y = 0.15 + battuta * 0.5 * forza;
      this.braccio.rotation.x = Math.sin(2 * Math.PI * pos + 0.5) * 0.08 * forza;
    }
    if (this.strumento) {                                                       // fiati: lo strumento si alza sui battiti forti
      this.strumento.rotation.x = -Math.max(0, Math.cos(Math.PI * pos)) * 0.18 * forza;
      this.strumento.rotation.z = battuta * 0.05 * forza;
    }
  }
}

// ---------- Disposizione dell'orchestra (vista dal direttore: sinistra -> destra) ----------
// theta = angolo dal "davanti" del direttore (0 = di fronte; positivo = a destra); r = distanza in metri
const POSTI = {
  violini1:     { tipo: 'violino',     r: 2.0, theta: [-66, -48, -30, -12] },
  violini2:     { tipo: 'violino',     r: 2.0, theta: [6, 24, 42] },
  viole:        { tipo: 'viola',       r: 3.0, theta: [12, 28] },
  violoncelli:  { tipo: 'violoncello', r: 3.0, theta: [44, 58, 72] },
  contrabbassi: { tipo: 'contrabbasso', r: 3.85, theta: [52, 66] },
  flauti:       { tipo: 'flauto',      r: 3.95, theta: [-24, -8] },
  corni:        { tipo: 'corno',       r: 3.95, theta: [8, 24] },
};

export class Orchestra {
  /** `gruppo` = dove mettere tutto; `sezioni` = brano.sezioni */
  constructor(padre, sezioni) {
    this.padre = padre;
    this.gruppo = new THREE.Group();     // tutto l'orchestra e la sala stanno qui dentro: smonta() li toglie in un colpo solo
    padre.add(this.gruppo);
    const gruppo = this.gruppo;
    this.sezioni = [];               // { id, musicisti: [Musicista], attivita }
    let seq = 0;
    for (const s of sezioni) {
      const p = POSTI[s.id]; if (!p) continue;
      const sez = { id: s.id, nome: s.nome, musicisti: [], attivita: 0 };
      for (const th of p.theta) {
        const m = new Musicista(p.tipo, seq++);
        const a = th * Math.PI / 180;
        m.gruppo.position.set(Math.sin(a) * p.r, p.tipo === 'flauto' || p.tipo === 'corno' ? 0.18 : 0, -Math.cos(a) * p.r);
        m.gruppo.rotation.y = Math.atan2(-m.gruppo.position.x, -m.gruppo.position.z);     // guarda il direttore
        gruppo.add(m.gruppo);
        sez.musicisti.push(m);
      }
      this.sezioni.push(sez);
    }
    this.nMusicisti = seq;
    this._costruisciTeatro();
  }

  /** Toglie dalla scena orchestra, sala e pubblico (si cambia brano: l'organico puo' cambiare). Le geometrie condivise restano. */
  smonta() { this.padre.remove(this.gruppo); this.banco = null; }

  /** Centro della sezione (nelle coordinate della lezione): ci si appoggia il segnale dell'entrata. */
  centro(id) {
    const s = this.sezioni.find((x) => x.id === id);
    const c = new THREE.Vector3();
    if (!s?.musicisti.length) return c;
    for (const m of s.musicisti) c.add(m.gruppo.position);
    return c.multiplyScalar(1 / s.musicisti.length);
  }

  /**
   * Quale sezione indica un raggio (origine e direzione nelle coordinate della lezione)? Misura quanto ogni musicista
   * (all'altezza del busto) sta lontano dal raggio e restituisce { id, distanza } del piu' vicino.
   */
  sezioneIndicata(origine, direzione) {
    let meglio = null;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (const s of this.sezioni) for (const m of s.musicisti) {
      p.copy(m.gruppo.position); p.y += 0.9;
      const t = Math.max(0, q.copy(p).sub(origine).dot(direzione));
      const d = q.copy(direzione).multiplyScalar(t).add(origine).distanceTo(p);
      if (!meglio || d < meglio.distanza) meglio = { id: s.id, distanza: d };
    }
    return meglio;
  }

  /** I musicisti di una sezione alzano lo sguardo sul direttore (aspettano l'entrata). */
  richiamaSezione(id) { for (const m of this.sezioni.find((x) => x.id === id)?.musicisti || []) m.modello?.richiama(); }

  /** Una nota e' partita in questa sezione: i musicisti si "accendono" e suonano con piu' energia. */
  nota(sezioneId, durata = 0.4) {
    const s = this.sezioni.find((x) => x.id === sezioneId);
    if (s) s.attivita = Math.min(1, Math.max(s.attivita, 0.6 + Math.min(durata, 2) * 0.2));
  }

  /**
   * Mette musicisti e sala fatti in Blender al posto di quelli a codice. `mod` e' il modulo musicisti.js,
   * `modelli` quello che restituisce caricaModelli(). Si prepara tutto prima di togliere il vecchio: se qualcosa
   * manca, parte un errore e resta l'orchestra stilizzata.
   */
  usaModelli(mod, modelli) {
    const nuovo = new THREE.Group(), banco = new mod.Banco(nuovo, modelli), coppie = [];
    let seq = 0;
    for (const s of this.sezioni) for (const m of s.musicisti) coppie.push([m, new mod.Musicista3D(banco, m.tipo, seq++, m.gruppo.position, m.gruppo.rotation.y)]);
    banco.chiudiElenco();
    const sala = mod.costruisciSala(modelli);
    for (const [m, modello] of coppie) { this.gruppo.remove(m.gruppo); m.modello = modello; }
    this.gruppo.remove(this.teatro);
    this.gruppo.add(sala.gruppo, nuovo);
    this.banco = banco; this.sala = sala;
  }

  /** Il direttore e' andato fuori tempo: i musicisti modellati alzano lo sguardo. */
  richiamo() {
    for (const s of this.sezioni) for (const m of s.musicisti) m.modello?.richiama();
  }

  /** Quanti musicisti usano un modello di Blender (per i test). */
  get nModelli() { return this.sezioni.reduce((n, s) => n + s.musicisti.filter((m) => m.modello).length, 0); }

  anima(t, dt, pos, din, suona) {
    for (const s of this.sezioni) {
      s.attivita = Math.max(0, s.attivita - dt * 0.45);
      for (const m of s.musicisti) {
        if (m.modello) m.modello.anima(t, dt, pos, s.attivita, din, suona);
        else m.anima(t, pos, s.attivita, din, suona);
      }
    }
    this.banco?.aggiorna();
    this._animaPubblico(t, dt);
  }

  // ---------- Teatro: palcoscenico, tenda, podio, pubblico ----------
  _costruisciTeatro() {
    const g = this.teatro = new THREE.Group(); this.gruppo.add(g);     // tutto insieme: la sala di Blender lo sostituisce
    // Pavimento di legno (texture piccola che si ripete)
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d'); x.fillStyle = '#7a5230'; x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)'; x.fillRect(i * 8, 0, 8, 64); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(i * 8, 0, 1, 64); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 8); tex.colorSpace = THREE.SRGBColorSpace;
    const pav = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    pav.rotation.x = -Math.PI / 2; pav.position.set(0, 0, -3); g.add(pav);
    // Tenda rossa sul fondo (pieghe verticali disegnate in una texture)
    const c2 = document.createElement('canvas'); c2.width = 128; c2.height = 4;
    const y = c2.getContext('2d');
    for (let i = 0; i < 128; i++) { const v = 0.55 + 0.45 * Math.sin(i / 128 * Math.PI * 2 * 14); y.fillStyle = `rgb(${Math.round(120 * v + 20)},${Math.round(14 * v + 6)},${Math.round(30 * v + 10)})`; y.fillRect(i, 0, 1, 4); }
    const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace;
    const tenda = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.MeshBasicMaterial({ map: t2 }));
    tenda.position.set(0, 2.5, -7.2); g.add(tenda);
    // Pedana dell'orchestra a gradini (fiati e ottoni un po' piu' in alto) e podio del direttore
    const pedana = new THREE.Mesh(new THREE.CircleGeometry(5.0, 40, 0.05 * Math.PI, 0.9 * Math.PI), new THREE.MeshStandardMaterial({ map: tex, color: 0xb88a5e, roughness: 0.9 }));
    pedana.rotation.x = -Math.PI / 2; pedana.position.set(0, 0.012, 0); g.add(pedana);
    const podio = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.14, 24), new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.8 }));
    podio.position.set(0, 0.07, 0.05); g.add(podio);
    const bordoP = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.55, 28), new THREE.MeshBasicMaterial({ color: 0xe0b040, side: THREE.DoubleSide }));
    bordoP.rotation.x = -Math.PI / 2; bordoP.position.set(0, 0.145, 0.05); g.add(bordoP);

    // Pubblico: due gradinate laterali con persone fatte di due oggetti istanziati (corpo + testa)
    const posizioni = [];
    for (const lato of [-1, 1]) for (let fila = 0; fila < 3; fila++) {
      const x0 = lato * (4.4 + fila * 0.85), alt = 0.18 + fila * 0.3;
      const gr = new THREE.Mesh(new THREE.BoxGeometry(0.85, alt, 7.5), new THREE.MeshStandardMaterial({ color: 0x3a2f2a, roughness: 0.9 }));
      gr.position.set(x0, alt / 2, -2.4); g.add(gr);
      for (let k = 0; k < 11; k++) posizioni.push([x0, alt, -2.4 + (k - 5) * 0.64 + (fila % 2) * 0.2, lato]);
    }
    this.pubblico = posizioni;
    const n = posizioni.length, corpi = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.5, 0.3), new THREE.MeshStandardMaterial({ roughness: 0.9 }), n);
    const teste = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.9 }), n);
    const col = new THREE.Color(), m4 = new THREE.Matrix4();
    posizioni.forEach((p, i) => {
      col.setHSL(((i * 0.137) % 1), 0.35, 0.28 + ((i * 7) % 5) * 0.04); corpi.setColorAt(i, col);
      col.setHex(PELLI[i % PELLI.length]); teste.setColorAt(i, col);
      m4.makeTranslation(p[0], p[1] + 0.25, p[2]); corpi.setMatrixAt(i, m4);
      m4.makeTranslation(p[0], p[1] + 0.62, p[2]); teste.setMatrixAt(i, m4);
    });
    g.add(corpi, teste);
    this._pubCorpi = corpi; this._pubTeste = teste; this.applauso = 0;
  }

  /** Il pubblico applaude (0 = fermo, 1 = tutti in piedi a battere le mani). */
  impostaApplauso(forza) { this.applauso = forza; }
  _animaPubblico(t, dt) {
    if (this.applauso <= 0.001) { if (this._pubMosso) { this._posaPubblico(0, t); this._pubMosso = false; } return; }
    this._posaPubblico(this.applauso, t); this._pubMosso = true;
  }
  _posaPubblico(forza, t) {
    if (this.sala) { this.sala.posa(forza, t); return; }
    const m4 = new THREE.Matrix4();
    this.pubblico.forEach((p, i) => {
      const salto = forza * (0.5 + 0.5 * Math.sin(t * (7 + (i % 5)) + i)) * 0.07;     // chi applaude si muove un po' su e giu'
      m4.makeTranslation(p[0], p[1] + 0.25 + salto, p[2]); this._pubCorpi.setMatrixAt(i, m4);
      m4.makeTranslation(p[0], p[1] + 0.62 + salto * 1.3, p[2]); this._pubTeste.setMatrixAt(i, m4);
    });
    this._pubCorpi.instanceMatrix.needsUpdate = true; this._pubTeste.instanceMatrix.needsUpdate = true;
  }
}
