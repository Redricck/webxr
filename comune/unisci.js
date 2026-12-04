// Alleggerimento degli oggetti FISSI (stanza, arredi, banco, sedia) per il visore: condiviso.
//
// Perche': il visore (Pico 4) disegna una scena "pezzo per pezzo" e ogni pezzo (mesh) costa un comando alla scheda grafica
// ("draw call"). La stanza di laboratorio con gli arredi di Blender ne usava circa 140, il banco una quarantina: molto per un
// visore mobile, che deve disegnare tutto due volte (un occhio alla volta) almeno 72 volte al secondo.
// Qui le mesh che non si muovono e non si toccano vengono FUSE: una sola mesh per ogni materiale, con le stesse forme e
// gli stessi colori (l'aspetto non cambia). In piu', i materiali "fisici" (MeshStandardMaterial) non metallici diventano
// MeshLambertMaterial, molto piu' leggeri da calcolare per ogni pixel e visivamente quasi uguali per pareti, mobili e plastica.
import * as THREE from 'three';
import { mergeGeometries } from 'comune/lib/three/jsm/utils/BufferGeometryUtils.js';

/**
 * Il colore del materiale si puo' "cuocere" nei vertici (attributo color) quando il materiale non ha texture e non e' metallico:
 * cosi' pezzi di colori diversi (muri, mobili, maniglie, vetri colorati) finiscono nella STESSA mesh.
 */
const cuocibile = (m, leggero) => leggero && !m.map && !m.vertexColors && !(m.isMeshStandardMaterial && m.metalness > 0.4)
  && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial);

/** Chiave che riunisce materiali "uguali" anche se sono oggetti diversi (gli arredi disegnati in codice ne creano uno per pezzo). */
function chiaveMateriale(m, cotto) {
  const tipo = m.isMeshBasicMaterial ? 'base' : cotto ? 'lambert' : m.type;
  return [tipo, cotto ? '' : m.color?.getHexString(), m.emissive?.getHexString(), cotto ? '' : m.roughness?.toFixed(2), cotto ? '' : m.metalness?.toFixed(2),
    m.transparent, m.transparent ? m.opacity?.toFixed(2) : '', m.side, m.vertexColors || cotto, m.map?.uuid, m.depthWrite].join('|');
}

/** Materiale piu' leggero con lo stesso aspetto (solo per i materiali non metallici). */
function alleggerisci(m) {
  if (!m.isMeshStandardMaterial || m.metalness > 0.4) return m;
  const l = new THREE.MeshLambertMaterial({
    color: m.color, emissive: m.emissive, map: m.map, transparent: m.transparent, opacity: m.opacity,
    side: m.side, vertexColors: m.vertexColors, depthWrite: m.depthWrite,
  });
  l.name = m.name;
  return l;
}

/** True se l'oggetto e tutti i suoi genitori fino a `radice` sono visibili. */
function visibileFino(o, radice) { for (let x = o; x && x !== radice; x = x.parent) if (!x.visible) return false; return true; }

/**
 * Fonde le mesh visibili e ferme dentro `radice` in poche mesh (una per materiale), figlie di `radice`.
 * Le mesh originali vengono tolte. Le mesh nascoste restano dove sono (per esempio gli arredi in codice sostituiti da Blender).
 * Opzioni: { leggero: true } converte i materiali in Lambert; { escludi: (mesh) => bool } lascia stare alcune mesh.
 * Restituisce il numero di mesh prima e dopo.
 */
export function unisciStatici(radice, { leggero = true, escludi = () => false } = {}) {
  radice.updateMatrixWorld(true);
  const inversa = new THREE.Matrix4().copy(radice.matrixWorld).invert();
  const gruppi = new Map();   // chiave materiale -> { materiale, geometrie[] }
  const daTogliere = [];
  radice.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || escludi(o)) return;
    if (!visibileFino(o, radice) || o.material.visible === false) return;
    const g = o.geometry.clone();
    const cotto = cuocibile(o.material, leggero);
    // Si tengono solo gli attributi che servono al disegno (cosi' tutte le geometrie dello stesso gruppo sono compatibili)
    const serve = new Set(['position', 'normal']);
    if (o.material.map) serve.add('uv');
    if (o.material.vertexColors) serve.add('color');
    for (const nome of Object.keys(g.attributes)) if (!serve.has(nome)) g.deleteAttribute(nome);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.material.map && !g.attributes.uv) return;   // non si puo' fondere: la lascio com'e'
    if (cotto) {   // colore del materiale in ogni vertice (spazio lineare, come THREE.Color)
      const n = g.attributes.position.count, col = new Float32Array(n * 3), c = o.material.color;
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    g.morphAttributes = {};
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inversa, o.matrixWorld));
    const k = chiaveMateriale(o.material, cotto);
    if (!gruppi.has(k)) gruppi.set(k, { materiale: o.material, cotto, geometrie: [] });
    gruppi.get(k).geometrie.push(g);
    daTogliere.push(o);
  });
  for (const o of daTogliere) o.parent.remove(o);
  // Gli oggetti rimasti vuoti (gruppi senza piu' mesh) si tolgono anche loro: meno lavoro a ogni fotogramma
  const vuoti = [];
  radice.traverse((o) => { if (o !== radice && !o.isMesh && o.children.length === 0 && !o.isLight && !o.isSprite) vuoti.push(o); });
  for (const o of vuoti) o.parent?.remove(o);
  for (const { materiale, cotto, geometrie } of gruppi.values()) {
    const unita = mergeGeometries(geometrie, false);
    if (!unita) continue;
    let mat = leggero ? alleggerisci(materiale) : materiale;
    if (cotto) { mat = mat === materiale ? materiale.clone() : mat; mat.color = new THREE.Color(0xffffff); mat.vertexColors = true; }
    const m = new THREE.Mesh(unita, mat);
    m.name = 'unito:' + (materiale.name || materiale.type);
    m.matrixAutoUpdate = false; m.updateMatrix();   // non si muove: niente calcoli a ogni fotogramma
    m.raycast = () => {};                            // non si punta e non si afferra
    if (materiale.transparent) m.renderOrder = 1;    // il vetro dopo i solidi
    radice.add(m);
  }
  return { prima: daTogliere.length, dopo: gruppi.size };
}
