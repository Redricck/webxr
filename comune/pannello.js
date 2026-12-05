// Pannello di testo 3D (disegnato su un canvas), utile in VR dove non c'e' HTML.
import * as THREE from 'three';
import { FONT } from './menu.js';

export class PannelloTesto {
  /**
   * @param larghezza,altezza  dimensioni in metri nella scena
   * @param px                 risoluzione del canvas (larghezza in pixel)
   */
  constructor(larghezza = 0.9, altezza = 0.5, px = 1024) {
    this.canvas = document.createElement('canvas');
    // Il canvas ha K volte i pixel "logici" (px): il testo resta nitido nel visore. Si disegna sempre in pixel logici (ctx.scale).
    this.K = 1.5;
    this.L = px; this.H = Math.round(px * altezza / larghezza);   // dimensioni logiche
    this.canvas.width = Math.round(px * this.K);
    this.canvas.height = Math.round(this.H * this.K);
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.anisotropy = 8;   // meno sfocato quando il pannello e' visto di sbieco (il motore limita al massimo della scheda)
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(larghezza, altezza),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true })
    );
  }

  /**
   * Riscrive il pannello. righe = [{ testo, colore?, dimensione? , grassetto? }]
   * Le righe troppo lunghe vanno a capo da sole.
   */
  imposta(righe, sfondo = null) {
    const { ctx } = this;
    const canvas = { width: this.L, height: this.H };   // da qui in poi si lavora in pixel logici
    ctx.setTransform(this.K, 0, 0, this.K, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Sfondo: sfumatura blu notte con bordo azzurro e una sottile riga di accento in alto
    const gr = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gr.addColorStop(0, 'rgba(22,34,64,0.92)'); gr.addColorStop(1, 'rgba(10,17,36,0.92)');
    ctx.fillStyle = sfondo || gr;
    ctx.beginPath(); ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 36); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(110,180,255,0.55)'; ctx.stroke();
    ctx.fillStyle = 'rgba(74,168,255,0.9)'; ctx.beginPath(); ctx.roundRect(36, 10, canvas.width * 0.18, 7, 4); ctx.fill();
    ctx.textBaseline = 'top';
    let y = 40;
    const margine = 40;
    for (const r of righe) {
      const dim = r.dimensione || 44;
      ctx.font = `${r.grassetto ? 'bold ' : ''}${dim}px ${FONT}`;
      ctx.fillStyle = r.colore || '#ffffff';
      for (const linea of this._vaACapo(r.testo, canvas.width - 2 * margine)) {
        ctx.fillText(linea, margine, y);
        y += dim * 1.25;
      }
      y += dim * 0.2;
    }
    this.texture.needsUpdate = true;
  }

  _vaACapo(testo, larghezzaMax) {
    const parole = testo.split(' ');
    const linee = [];
    let corrente = '';
    for (const p of parole) {
      const prova = corrente ? corrente + ' ' + p : p;
      if (this.ctx.measureText(prova).width > larghezzaMax && corrente) { linee.push(corrente); corrente = p; }
      else corrente = prova;
    }
    linee.push(corrente);
    return linee;
  }
}

// ---------------------------------------------------------------------------------------------
// Scritte brevi sempre rivolte verso chi guarda (sprite): simboli degli atomi, etichette, valori.
// Prima ogni lezione aveva la sua copia di questo codice e creava una texture nuova per ogni scritta, anche uguale:
// qui scritte identiche (stesso testo e stesso stile) condividono texture e materiale (meno memoria video).
// ATTENZIONE: per questo la texture di una scritta NON va liberata con dispose() (puo' servire ad altre scritte uguali).
// ---------------------------------------------------------------------------------------------
const cacheScritte = new Map();
const MAX_SCRITTE = 300;

/**
 * @param testo    il testo
 * @param opz.colore        colore del testo (default bianco)
 * @param opz.contorno      spessore del bordo scuro in pixel (0 = senza)
 * @param opz.coloreContorno
 * @param opz.px            dimensione del carattere in pixel del canvas
 * @param opz.w, opz.h      dimensioni del canvas in pixel
 * @param opz.yTesto        altezza della riga di base, in frazione dell'altezza del canvas
 * @param opz.larghezza     larghezza dello sprite in metri (l'altezza segue le proporzioni del canvas), oppure opz.scala [x, y]
 * @param opz.sopraTutto    true = sempre visibile anche dietro gli oggetti (depthTest spento, disegnata per ultima)
 */
export function scrittaSprite(testo, opz = {}) {
  const { colore = '#ffffff', contorno = 10, coloreContorno = 'rgba(0,0,0,0.85)', px = 56, w = 512, h = 112, yTesto = 0.53,
    larghezza = 0.2, scala = null, sopraTutto = false } = opz;
  const chiave = [testo, colore, contorno, coloreContorno, px, w, h, yTesto, sopraTutto].join('|');
  let mat = cacheScritte.get(chiave);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.font = `bold ${px}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lt = x.measureText(testo).width, max = w * 0.96;
    if (lt > max) x.font = `bold ${Math.floor(px * max / lt)}px sans-serif`;   // testo lungo: carattere piu' piccolo
    if (contorno) { x.lineWidth = contorno; x.strokeStyle = coloreContorno; x.strokeText(testo, w / 2, h * yTesto); }
    x.fillStyle = colore; x.fillText(testo, w / 2, h * yTesto);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: t, depthTest: !sopraTutto, depthWrite: false });
    cacheScritte.set(chiave, mat);
    // Scritte che cambiano spesso (es. valori numerici): si tengono al massimo MAX_SCRITTE, le piu' vecchie si liberano
    // (se una fosse ancora in scena, il renderer la ricarica da solo al fotogramma dopo).
    if (cacheScritte.size > MAX_SCRITTE) { const [k, m] = cacheScritte.entries().next().value; cacheScritte.delete(k); m.map.dispose(); m.dispose(); }
  }
  const s = new THREE.Sprite(mat);
  if (scala) s.scale.set(scala[0], scala[1], 1); else s.scale.set(larghezza, larghezza * h / w, 1);
  if (sopraTutto) s.renderOrder = 10;
  s.raycast = () => {};   // le scritte non si puntano (in VR il raycaster non ha camera: gli Sprite darebbero errore)
  return s;
}
