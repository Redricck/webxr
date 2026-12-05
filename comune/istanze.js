// Istanziatore automatico: molti oggetti uguali (stessa geometria e stesso materiale, es. gli atomi delle molecole)
// vengono disegnati con UN solo disegno per occhio invece di uno ciascuno. Sul Pico 4 il costo di ogni disegno
// (draw call) pesa piu' dei triangoli: 80 atomi = 80 disegni per occhio senza istanze, 2-3 con le istanze.
//
// Come funziona (le lezioni non devono fare nulla):
//  - prima di ogni fotogramma `prepara(scena)` cerca le mesh visibili e opache che condividono geometria e
//    materiale con almeno altre MINIMO-1 mesh; per ognuna crea (o riusa) una InstancedMesh;
//  - le mesh originali vengono nascoste SOLO durante il disegno e rimesse visibili subito dopo (`ripristina()`):
//    per il resto del codice (raggio del controller, prese, test) sono oggetti normali, visibili e cliccabili;
//  - le matrici delle istanze si copiano dalle `matrixWorld` delle originali (aggiornate qui, prima del disegno):
//    posizione, rotazione e scala sono sempre quelle del fotogramma corrente, anche per gli oggetti tenuti in mano.
// Esclusi: materiali trasparenti (l'ordine di disegno conterebbe), mesh gia' istanziate, con skin o morph,
// con un proprio onBeforeRender, e chi ha `userData.nonIstanziare = true`.
import * as THREE from 'three';

const MINIMO = 4;           // sotto questo numero di copie non conviene
const CAPIENZA_INIZIALE = 64;

export class Istanziatore {
  constructor(scena) {
    this.scena = scena;
    this.gruppi = new Map();   // chiave "geo|mat" -> { im: InstancedMesh, mesh: [] }
    this.nascoste = [];
    this.radice = new THREE.Group(); this.radice.name = 'istanze';
    this.radice.matrixAutoUpdate = false; this.radice.userData.nonIstanziare = true;
    scena.add(this.radice);
    this.attivo = true;
    this._fotogramma = 0;
  }

  _idoneo(o) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.morphTargetInfluences || o.userData.nonIstanziare) return false;
    const m = o.material;
    if (!m || Array.isArray(m) || !m.visible || m.transparent) return false;
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false;
    return true;
  }

  /** Da chiamare prima di renderer.render: raccoglie e nasconde le copie. */
  prepara() {
    if (!this.attivo) return;
    this._fotogramma++;
    const conteggio = new Map();
    const candidati = [];
    this.scena.traverseVisible((o) => {
      if (o === this.radice || !this._idoneo(o)) return;
      const k = o.geometry.id + '|' + o.material.id;
      conteggio.set(k, (conteggio.get(k) || 0) + 1);
      candidati.push(o);
    });
    for (const g of this.gruppi.values()) g.mesh.length = 0;
    for (const o of candidati) {
      const k = o.geometry.id + '|' + o.material.id;
      if (conteggio.get(k) < MINIMO) continue;
      let g = this.gruppi.get(k);
      if (!g || g.im.geometry !== o.geometry) g = this._nuovoGruppo(k, o.geometry, o.material, conteggio.get(k));
      else if (g.capienza < conteggio.get(k)) g = this._nuovoGruppo(k, o.geometry, o.material, conteggio.get(k));
      g.mesh.push(o);
      o.visible = false; this.nascoste.push(o);
    }
    for (const [k, g] of this.gruppi) {
      g.im.count = g.mesh.length;
      if (g.mesh.length) {
        const arr = g.im.instanceMatrix.array;
        for (let i = 0; i < g.mesh.length; i++) { const o = g.mesh[i]; o.updateWorldMatrix(true, false); arr.set(o.matrixWorld.elements, i * 16); }
        g.im.instanceMatrix.clearUpdateRanges(); g.im.instanceMatrix.addUpdateRange(0, g.mesh.length * 16);
        g.im.instanceMatrix.needsUpdate = true;
      }
      g.im.visible = g.mesh.length > 0;
      // gruppi non usati da un po' (es. lezione chiusa): si liberano
      if (g.mesh.length) g.ultimo = this._fotogramma;
      else if (this._fotogramma - g.ultimo > 120) { this.radice.remove(g.im); g.im.dispose(); this.gruppi.delete(k); }
    }
  }

  /** Da chiamare subito dopo renderer.render: le originali tornano visibili per tutto il resto del codice. */
  ripristina() {
    for (const o of this.nascoste) o.visible = true;
    this.nascoste.length = 0;
  }

  _nuovoGruppo(k, geo, mat, n) {
    const vecchio = this.gruppi.get(k);
    if (vecchio) { this.radice.remove(vecchio.im); vecchio.im.dispose(); }
    let capienza = CAPIENZA_INIZIALE; while (capienza < n) capienza *= 2;
    const im = new THREE.InstancedMesh(geo, mat, capienza);
    im.frustumCulled = false;           // le copie sono sparse: il controllo lo fa la GPU
    im.matrixAutoUpdate = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.raycast = () => {};              // si puntano le originali, non le istanze
    im.userData.nonIstanziare = true;
    const g = { im, mesh: [], capienza, ultimo: this._fotogramma };
    this.radice.add(im);
    this.gruppi.set(k, g);
    return g;
  }
}
