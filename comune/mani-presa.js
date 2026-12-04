// Hand tracking (mani nude): calcola, a ogni fotogramma, i dati utili a controller.js e al menu del polso.
// Per ogni mano vista dal visore (input con `hand`) ricava dai giunti WebXR:
//   - punta dell'indice, punta del pollice, punto di pizzico (meta' tra le due punte);
//   - posizione e rotazione del polso (le usa l'ancora a cui si attaccano gli oggetti afferrati);
//   - normale del palmo e se il palmo e' rivolto verso gli occhi (gesto "menu del polso");
//   - un raggio di riserva (dalla spalla attraverso le nocche dell'indice) per quando il browser non da' il raggio.
// E' solo calcolo sui dati del fotogramma: non crea nulla in scena tranne le "ancore" degli oggetti tenuti.
import * as THREE from 'three';

const GIUNTI = ['wrist', 'thumb-tip', 'index-finger-tip', 'index-finger-metacarpal', 'index-finger-phalanx-proximal',
  'pinky-finger-metacarpal', 'middle-finger-metacarpal'];

export class PresaMani {
  /** @param renderer, scena */
  constructor(renderer, scena) {
    this.renderer = renderer; this.scena = scena;
    this.ancore = [new THREE.Object3D(), new THREE.Object3D()];   // una per mano: seguono il pizzico, a esse si attaccano gli oggetti afferrati
    for (const a of this.ancore) { a.name = 'ancora-mano'; scena.add(a); }
    this._v = new THREE.Vector3(); this._testa = new THREE.Vector3(); this._q = new THREE.Quaternion();
  }

  /**
   * Aggiorna i dati di `controller[i].userData.mano` (null se quel controller non e' una mano tracciata).
   * Restituisce quante mani sono state lette.
   */
  aggiorna(frame, controller) {
    const rif = this.renderer.xr.getReferenceSpace && this.renderer.xr.getReferenceSpace();
    let n = 0;
    const posaTesta = frame && rif ? frame.getViewerPose(rif) : null;
    if (posaTesta) { const p = posaTesta.transform.position; this._testa.set(p.x, p.y, p.z); }
    const qTesta = posaTesta ? posaTesta.transform.orientation : null;
    controller.forEach((c, i) => {
      const src = c.userData.sorgente;
      c.userData.mano = null;
      if (!src || !src.hand || !frame || !rif) return;
      const p = {};
      for (const nome of GIUNTI) {
        const g = src.hand.get(nome), pose = g && frame.getJointPose(g, rif);
        if (!pose) { if (nome === 'wrist' || nome === 'index-finger-tip' || nome === 'thumb-tip') return; continue; }
        p[nome] = new THREE.Vector3(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
        if (nome === 'wrist') { const o = pose.transform.orientation; p.qPolso = new THREE.Quaternion(o.x, o.y, o.z, o.w); }
      }
      const sinistra = src.handedness === 'left';
      const m = {
        sinistra, polso: p.wrist, qPolso: p.qPolso,
        punta: p['index-finger-tip'], pollice: p['thumb-tip'],
        pinza: p['thumb-tip'].clone().add(p['index-finger-tip']).multiplyScalar(0.5),
        distPizzico: p['thumb-tip'].distanceTo(p['index-finger-tip']),
        palmo: null, normale: null, versoTesta: 0, raggio: null,
      };
      // Palmo: centro tra polso e nocca del medio; normale dal prodotto vettoriale (segno corretto per la mano sinistra)
      if (p['index-finger-metacarpal'] && p['pinky-finger-metacarpal']) {
        const a = p['index-finger-metacarpal'].clone().sub(p.wrist), b = p['pinky-finger-metacarpal'].clone().sub(p.wrist);
        const nrm = a.cross(b).normalize(); if (sinistra) nrm.negate();
        m.normale = nrm;
        m.palmo = (p['middle-finger-metacarpal'] || p['index-finger-metacarpal']).clone().add(p.wrist).multiplyScalar(0.5);
        if (posaTesta) m.versoTesta = nrm.dot(this._v.copy(this._testa).sub(m.palmo).normalize());
      }
      // Raggio di riserva: dalla spalla (sotto e di lato rispetto alla testa) attraverso la nocca dell'indice
      if (posaTesta && p['index-finger-phalanx-proximal']) {
        const q = this._q.set(qTesta.x, qTesta.y, qTesta.z, qTesta.w);
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(q); dir.y = 0;
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
        const dx = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(-1);   // "destra" della testa, in orizzontale
        const spalla = this._testa.clone().addScaledVector(dx, sinistra ? -0.17 : 0.17).add(new THREE.Vector3(0, -0.2, 0)).addScaledVector(dir, -0.03);
        const o = p['index-finger-phalanx-proximal'].clone();
        m.raggio = { o, d: o.clone().sub(spalla).normalize() };
      }
      c.userData.mano = m;
      // Ancora dell'oggetto tenuto: sul punto di pizzico, orientata come il polso
      const a = this.ancore[i];
      a.position.copy(m.pinza); a.quaternion.copy(m.qPolso || a.quaternion); a.updateMatrixWorld(true);
      n++;
    });
    return n;
  }
}
