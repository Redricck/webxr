// Banco da laboratorio per le lezioni di scienze (condiviso). Una lezione lo chiede con `ctx.banco({...})`.
//
// Idea: lo studente e' SEDUTO a un banco, come in un laboratorio vero. Il piano del banco sta circa 50 cm sotto gli occhi
// (occhi "virtuali" a 1,8 m, vedi impostazioni) e a circa 25 cm davanti a lui: gli oggetti sul piano sono a distanza di braccio,
// si afferrano con la mano e si guardano da vicino (parallasse, ben diversa dall'effetto "cartolina" di un oggetto a un metro e mezzo).
// Il banco e' a scala reale (1:1); gli esperimenti delle lezioni, scritti a suo tempo per stare a circa 1 m, vengono
// rimpiccioliti e avvicinati (vedi `scala` e `pivot` in ctx.banco) senza riscrivere le coordinate dentro la lezione.
//
// Il modello 3D e' fatto in Blender (comune/modelli/banco.glb, sorgente in sorgenti-3d/); se non si carica resta il banco disegnato in codice qui sotto.
import * as THREE from 'three';

/** Misure del banco, in metri, nel sistema di coordinate della scena (occhi dello studente a circa (0, 1.8, 0)). */
export const BANCO = {
  y: 1.30,            // altezza del piano
  xMax: 0.85,         // mezza larghezza
  zFronte: -0.22,     // bordo verso lo studente
  zFondo: -1.02,      // bordo in fondo
};

/** Banco disegnato in codice (riserva se il GLB manca): piano scuro, fianchi e gambe. Pochi oggetti, nessuna texture. */
export function creaBancoSemplice() {
  const g = new THREE.Group(); g.name = 'banco';
  const mat = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const prof = BANCO.zFronte - BANCO.zFondo, zc = (BANCO.zFronte + BANCO.zFondo) / 2, largo = BANCO.xMax * 2;
  const piano = new THREE.Mesh(new THREE.BoxGeometry(largo + 0.06, 0.04, prof + 0.04), mat(0x4a5a66, 0.45)); piano.position.set(0, BANCO.y - 0.02, zc);
  const grembiule = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.14, prof - 0.04), mat(0x8996a3)); grembiule.position.set(0, BANCO.y - 0.11, zc);
  g.add(piano, grembiule);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const gamba = new THREE.Mesh(new THREE.BoxGeometry(0.07, BANCO.y - 0.04, 0.07), mat(0x5d6b79));
    gamba.position.set(sx * (BANCO.xMax - 0.05), (BANCO.y - 0.04) / 2, zc + sz * (prof / 2 - 0.06)); g.add(gamba);
  }
  const ripiano = new THREE.Mesh(new THREE.BoxGeometry(largo - 0.1, 0.03, prof - 0.1), mat(0x6f7c89)); ripiano.position.set(0, 0.3, zc); g.add(ripiano);
  return g;
}

/** Carica il banco di Blender; in caso di errore o se manca il file usa quello in codice. */
export async function caricaBanco(loaderGLTF, url) {
  try {
    const gltf = await loaderGLTF.loadAsync(url);
    gltf.scene.name = 'banco';
    return gltf.scene;
  } catch (e) {
    console.warn('banco.glb non caricato, uso il banco semplice:', e.message || e);
    return creaBancoSemplice();
  }
}
