// Cursore (leva a scorrimento) condiviso: una maniglia che scorre lungo un binario dritto e NON si stacca mai.
//
// Come funziona: lo studente afferra una "presa" invisibile (e' lei l'oggetto afferrabile, che segue la mano o il mouse);
// a ogni fotogramma la maniglia visibile si mette nel punto del binario piu' vicino alla presa (proiezione sull'asse, limitata
// agli estremi). Il valore (da 0 a 1) dipende solo dalla posizione della maniglia sul binario. Quando si lascia, la presa torna
// sulla maniglia; con `scatti` la maniglia va alla tacca piu' vicina (es. un interruttore NO/SI').
// Funziona con controller, mani nude e mouse, senza cambiare comune/controller.js.
//
// Uso nella lezione:
//   const c = new Cursore(THREE, { genitore, da, a, valore: 0, maniglia, alCambio: (v, finale) => ... });
//   afferrabili: [... , c.presa]     alAfferra(o): c.afferra(o)     alRilascio(o): c.rilascia(o)     aggiorna(): c.aggiorna()
import * as THREE from 'three';

/** Leva standard: asta verticale con un pomello in cima (il modello di Blender, o una sfera), da mettere come `maniglia`. */
export function creaLevetta({ altezza = 0.06, raggio = 0.022, colore = 0xe8483a, modello = null } = {}) {
  const g = new THREE.Group();
  const asta = new THREE.Mesh(new THREE.CylinderGeometry(raggio * 0.22, raggio * 0.3, altezza, 10),
    new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 0.7, roughness: 0.35 }));
  asta.position.y = altezza / 2; g.add(asta);
  let pomello = modello;
  if (pomello) { pomello.scale.multiplyScalar(raggio / 0.022); }
  else { pomello = new THREE.Mesh(new THREE.SphereGeometry(raggio, 14, 10), new THREE.MeshStandardMaterial({ color: colore, roughness: 0.4 })); }
  pomello.position.y = altezza; g.add(pomello);
  const piede = new THREE.Mesh(new THREE.CylinderGeometry(raggio * 0.7, raggio * 0.7, raggio * 0.35, 14), new THREE.MeshStandardMaterial({ color: 0x2b3448, roughness: 0.6 }));
  piede.position.y = raggio * 0.17; g.add(piede);
  g.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });   // si afferra la presa, non la maniglia
  return g;
}

/**
 * Binario con fessura (dove scorre la leva), da `da` a `a` (coordinate del genitore), con tacche colorate facoltative.
 * Restituisce il gruppo (non si punta).
 */
export function creaBinario(da, a, { larghezza = 0.03, spessore = 0.012, colore = 0x3a4766, tacche = [] } = {}) {
  const g = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(a, da), L = dir.length();
  const base = new THREE.Mesh(new THREE.BoxGeometry(L + larghezza, spessore, larghezza), new THREE.MeshStandardMaterial({ color: colore, roughness: 0.55 }));
  const fessura = new THREE.Mesh(new THREE.BoxGeometry(L, spessore * 0.2, larghezza * 0.28), new THREE.MeshBasicMaterial({ color: 0x0b0f18 }));
  fessura.position.y = spessore / 2 + 0.0004;
  g.add(base, fessura);
  for (const { t, colore: c } of tacche) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(spessore * 0.5, spessore * 0.3, larghezza * 1.06), new THREE.MeshBasicMaterial({ color: c }));
    m.position.set((t - 0.5) * L, spessore / 2 + 0.001, 0); g.add(m);
  }
  g.position.copy(da).add(a).multiplyScalar(0.5);
  g.rotation.y = -Math.atan2(dir.z, dir.x);
  g.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
  return g;
}

export class Cursore {
  /**
   * @param opz.genitore  gruppo in cui stanno binario, maniglia e presa (coordinate locali)
   * @param opz.da, opz.a estremi del binario (Vector3, coordinate del genitore): valore 0 in `da`, 1 in `a`
   * @param opz.maniglia  oggetto visibile che scorre (es. creaLevetta()); la sua origine sta sul binario
   * @param opz.raggioPresa raggio della presa invisibile (coordinate del genitore)
   * @param opz.scatti    valori a cui la maniglia scatta quando si lascia (es. [0, 1]); null = libera
   * @param opz.alCambio  (valore, finale) chiamata quando il valore cambia; finale = true al rilascio
   */
  constructor({ genitore, da, a, valore = 0, maniglia, raggioPresa = 0.05, scatti = null, alCambio = () => {} }) {
    Object.assign(this, { genitore, da: da.clone(), a: a.clone(), valore, maniglia, scatti, alCambio, tenuto: false });
    genitore.add(maniglia);
    this.presa = new THREE.Group();
    const sfera = new THREE.Mesh(new THREE.SphereGeometry(raggioPresa, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    sfera.position.y = raggioPresa * 0.6;
    this.presa.add(sfera);
    this.presa.userData.cursore = this;
    genitore.add(this.presa);
    this._metti(valore);
  }

  /** Punto del binario per un valore 0..1. */
  punto(v, fuori = new THREE.Vector3()) { return fuori.lerpVectors(this.da, this.a, v); }

  _metti(v) {
    this.valore = v;
    this.punto(v, this.maniglia.position);
    if (!this.tenuto) { this.presa.position.copy(this.maniglia.position); this.presa.quaternion.identity(); }
  }

  /** Imposta il valore da codice (senza chiamare alCambio). */
  imposta(v) { this._metti(THREE.MathUtils.clamp(v, 0, 1)); }

  afferra(o) { if (o !== this.presa) return false; this.tenuto = true; return true; }

  rilascia(o) {
    if (o !== this.presa) return false;
    this.tenuto = false;
    let v = this.valore;
    if (this.scatti) v = this.scatti.reduce((m, s) => (Math.abs(s - v) < Math.abs(m - v) ? s : m), this.scatti[0]);
    this._metti(v);
    this.alCambio(v, true);
    return true;
  }

  /** Da chiamare a ogni fotogramma: se la presa e' in mano, la maniglia segue la sua proiezione sul binario. */
  aggiorna() {
    if (!this.tenuto) return;
    const p = this.genitore.worldToLocal(this.presa.getWorldPosition(_v));
    const ab = _ab.subVectors(this.a, this.da);
    const v = THREE.MathUtils.clamp(_w.subVectors(p, this.da).dot(ab) / ab.lengthSq(), 0, 1);
    if (Math.abs(v - this.valore) > 1e-4) { this._metti(v); this.alCambio(v, false); }
  }
}
const _v = new THREE.Vector3(), _ab = new THREE.Vector3(), _w = new THREE.Vector3();
