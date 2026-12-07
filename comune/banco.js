// Banco da laboratorio e sedia per le lezioni di scienze (condivisi). Una lezione li chiede con `ctx.banco({...})`.
//
// Idea: lo studente e' SEDUTO a un banco, come in un laboratorio vero, e tutta la scena e' a misura reale per chi sta seduto.
// - Nella scena gli occhi "virtuali" stanno sempre a 1,80 m (vedi `altezzaFissa` nelle impostazioni: cosi' menu e pannelli
//   restano dove sono sempre stati, qualunque sia la sedia vera dello studente).
// - Una persona seduta ha gli occhi a circa 1,20 m dal pavimento: per questo, da seduti, il PAVIMENTO del laboratorio sta a
//   0,60 m nella scena (1,80 - 1,20). Stanza, banco e sedia stanno su quel pavimento, a misura reale.
// - Il piano del banco e' alto 76 cm, cioe' 44 cm sotto gli occhi: la distanza di un tavolo vero da chi ci sta seduto davanti,
//   e le mani reali (appoggiate sul tavolo vero o in grembo) si trovano all'altezza giusta rispetto al banco virtuale.
// - La sedia (fatta in Blender) e' sotto lo studente: guardando in basso la si vede, e l'impostazione "Sedia" la alza o la abbassa
//   (si alza/abbassa lo studente rispetto al banco, non tutta l'app).
// Gli esperimenti delle lezioni, scritti a suo tempo per stare a circa 1 m, vengono scalati e avvicinati (vedi `scala` e `pivot`
// in ctx.banco) senza riscrivere le coordinate dentro la lezione.
//
// Modelli 3D fatti in Blender (comune/modelli/banco.glb e sedia.glb, sorgente in sorgenti-3d/laboratorio/laboratorio_blender.py):
// se non si caricano restano il banco e la sedia disegnati in codice qui sotto.
import * as THREE from 'three';
import { unisciStatici } from './unisci.js';
import { scrittaSprite } from './pannello.js';

/** Occhi virtuali (m) quando si e' seduti: come in `altezzaFissa` della piattaforma. */
export const OCCHI_SEDUTO = 1.8;
/** Altezza reale degli occhi di uno studente seduto (m, dal pavimento). */
export const OCCHI_REALI_SEDUTO = 1.2;
/** Da seduti il pavimento del laboratorio sta qui nella scena (m). */
export const PAVIMENTO_SEDUTO = OCCHI_SEDUTO - OCCHI_REALI_SEDUTO;
/** Altezza reale del piano del banco dal pavimento (m). */
export const ALTEZZA_PIANO = 0.76;

/** Misure del banco, in metri, nel sistema di coordinate della scena (occhi dello studente a circa (0, 1.8, 0)). */
export const BANCO = {
  y: PAVIMENTO_SEDUTO + ALTEZZA_PIANO,   // altezza del piano nella scena (1,36 m: 44 cm sotto gli occhi)
  xMax: 0.85,         // mezza larghezza
  zFronte: -0.20,     // bordo verso lo studente
  zFondo: -1.04,      // bordo in fondo
};

/** Dove sta la sedia (centro della base, sul pavimento): un po' dietro gli occhi, come quando si sta seduti dritti. */
export const SEDIA = { x: 0, z: 0.10 };

const mat = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

/** Banco disegnato in codice (riserva se il GLB manca), a misura reale con il pavimento in y = 0. Pochi oggetti, nessuna texture. */
export function creaBancoSemplice() {
  const g = new THREE.Group(); g.name = 'banco';
  const prof = BANCO.zFronte - BANCO.zFondo, zc = (BANCO.zFronte + BANCO.zFondo) / 2, largo = BANCO.xMax * 2, H = ALTEZZA_PIANO;
  const piano = new THREE.Mesh(new THREE.BoxGeometry(largo + 0.06, 0.04, prof + 0.04), mat(0x4a5a66, 0.45)); piano.position.set(0, H - 0.02, zc);
  const grembiule = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.1, prof - 0.04), mat(0x8996a3)); grembiule.position.set(0, H - 0.09, zc);
  g.add(piano, grembiule);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const gamba = new THREE.Mesh(new THREE.BoxGeometry(0.06, H - 0.04, 0.06), mat(0x5d6b79));
    gamba.position.set(sx * (BANCO.xMax - 0.05), (H - 0.04) / 2, zc + sz * (prof / 2 - 0.06)); g.add(gamba);
  }
  return g;
}

/** Sedia disegnata in codice (riserva se il GLB manca): stesse due parti del modello di Blender. */
export function creaSediaSemplice() {
  const g = new THREE.Group(); g.name = 'sedia';
  const base = new THREE.Group(); base.name = 'sedia_base';
  const nero = mat(0x23272b, 0.6), blu = mat(0x2f5f9e, 0.55), ac = mat(0x9aa3ab, 0.35, 0.8);
  for (let i = 0; i < 5; i++) {
    const a = 2 * Math.PI * i / 5;
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.27), nero);
    r.position.set(Math.sin(a) * 0.15, 0.075, -Math.cos(a) * 0.15); r.rotation.y = -a; base.add(r);
  }
  const guaina = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.2, 12), nero); guaina.position.y = 0.21; base.add(guaina);
  const seduta = new THREE.Group(); seduta.name = 'sedia_seduta';
  const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 10), ac); asta.position.y = 0.27;
  const cuscino = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.42), blu); cuscino.position.y = 0.4375;
  const schienale = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.04), blu); schienale.position.set(0, 0.76, 0.24);
  const supporto = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.02), ac); supporto.position.set(0, 0.58, 0.225);
  seduta.add(asta, cuscino, schienale, supporto);
  g.add(base, seduta);
  return g;
}

/** Carica un modello di Blender e lo alleggerisce (vedi unisci.js); in caso di errore usa `riserva()`. */
async function carica(loaderGLTF, url, nome, riserva) {
  let g;
  try { g = (await loaderGLTF.loadAsync(url)).scene; }
  catch (e) { console.warn(`${nome}.glb non caricato, uso quello semplice:`, e.message || e); g = riserva(); }
  g.name = nome;
  return g;
}

/** Banco: un solo gruppo fermo, fuso in poche mesh (da ~40 disegni a uno per materiale). I cassetti ('cassetto_N') restano a parte. */
export async function caricaBanco(loaderGLTF, url) {
  const g = await carica(loaderGLTF, url, 'banco', creaBancoSemplice);
  const cassetti = [];
  g.traverse((o) => { if (/^cassetto_\d+$/.test(o.name)) cassetti.push(o); });
  const nelCassetto = (m) => { for (let x = m; x; x = x.parent) if (cassetti.includes(x)) return true; return false; };
  unisciStatici(g, { escludi: nelCassetto });
  for (const c of cassetti) {
    // ogni cassetto e' fuso a parte (si muove da solo); l'interno (vaschetta e attrezzi) e' un gruppo separato che si
    // nasconde quando il cassetto e' chiuso: da chiuso costa solo il frontale con la maniglia
    // (il gruppo va messo nel cassetto PRIMA di spostarci le parti: attach conserva la posizione nel mondo)
    const interno = new THREE.Group(); interno.name = 'interno'; c.add(interno); c.updateWorldMatrix(true, true);
    for (const o of [...c.children]) if (o !== interno && !/^(frontale|maniglia)/.test(o.name)) interno.attach(o);
    raggruppaAttrezzi(interno);   // v2.23: gli attrezzi si possono prendere: ognuno e' un gruppo a parte
    const inAttrezzo = (m) => { for (let x = m; x && x !== interno; x = x.parent) if (x.userData.attrezzo) return true; return false; };
    unisciStatici(interno, { escludi: inAttrezzo }); unisciStatici(c, { escludi: (m) => m.parent === interno || inAttrezzo(m) });
    interno.visible = false;
  }
  return g;
}

/** Attrezzi dei cassetti (nomi delle parti in laboratorio_blender.py) -> nome da mostrare quando lo si tiene in mano. */
const ATTREZZI = [
  [/^lente_/, 'lente d\'ingrandimento'], [/^spatola/, 'spatola'], [/^termometro/, 'termometro'], [/^pinzetta/, 'pinzette'],
  [/^(pipetta|pompetta)/, 'pipetta con pompetta'], [/^(provetta_coricata|liquido_coricato)/, 'provetta'],
  [/^guanti/, 'guanti in nitrile'], [/^carta/, 'rotolo di carta'],
];

/**
 * Raggruppa le parti di ogni attrezzo in un gruppo con l'origine al centro (si prende tutto insieme): parti dello stesso
 * tipo che si toccano (meno di 1,2 cm) sono lo stesso attrezzo (la lente ha anello, vetro e manico; le due provette restano due).
 * Ogni gruppo ha una presa invisibile un po' piu' grande (almeno 6 cm), cosi' anche la spatola sottile si prende bene.
 */
function raggruppaAttrezzi(interno) {
  interno.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(interno.matrixWorld).invert();
  const parti = [];
  for (const o of [...interno.children]) {
    const t = ATTREZZI.find(([re]) => re.test(o.name)); if (!t || !o.isMesh) continue;
    o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    parti.push({ o, nome: t[1], box, gruppo: null });
  }
  const gruppi = [];
  for (const p of parti) {
    let g = gruppi.find((x) => x.nome === p.nome && x.parti.some((q) => q.box.clone().expandByScalar(0.006).intersectsBox(p.box.clone().expandByScalar(0.006))));
    if (!g) { g = { nome: p.nome, parti: [] }; gruppi.push(g); }
    g.parti.push(p);
  }
  for (const g of gruppi) {
    const box = new THREE.Box3(); for (const p of g.parti) box.union(p.box);
    const a = new THREE.Group(); a.name = 'attrezzo'; a.userData.attrezzo = g.nome;
    box.getCenter(a.position); interno.add(a); a.updateMatrixWorld(true);
    for (const p of g.parti) a.attach(p.o);
    unisciStatici(a);
    const d = box.getSize(new THREE.Vector3());
    const presa = new THREE.Mesh(new THREE.BoxGeometry(Math.max(d.x, 0.06), Math.max(d.y, 0.05), Math.max(d.z, 0.06)), new THREE.MeshBasicMaterial({ visible: false }));
    presa.name = 'presa'; a.add(presa);
    a.userData.sotto = d.y / 2;   // dall'origine al punto piu' basso (posato com'e' nel cassetto)
  }
}

/** Quanto scorre un cassetto aperto (m) e velocita' dell'animazione (1/s). */
const CORSA_CASSETTO = 0.3, VELOCITA_CASSETTO = 4;

/**
 * Cassetti del banco (v2.21, idea di Riccardo): si aprono e si chiudono premendo il frontale (grilletto, dito o clic);
 * dentro ci sono attrezzi da laboratorio. `banco` e' la copia del banco nella scena. Restituisce { premibili, aggiorna(dt) }.
 */
export function preparaCassetti(banco, suono = () => {}) {
  const lista = [];
  const forma = new THREE.BoxGeometry(0.37, 0.24, 0.04);
  const invisibile = new THREE.MeshBasicMaterial({ visible: false });   // si colpisce col raggio ma non si vede
  banco.traverse((o) => {
    if (!/^cassetto_\d+$/.test(o.name)) return;
    const presa = new THREE.Mesh(forma, invisibile);
    presa.position.z = 0.01; o.add(presa);
    const c = { gruppo: o, interno: o.getObjectByName('interno'), z0: o.position.z, aperto: false, t: 0 };
    presa.userData.nessunSuono = true;
    presa.userData.azione = () => { c.aperto = !c.aperto; suono(c.aperto ? 'apri' : 'chiudi'); };
    lista.push(c); c.presa = presa;
    // attrezzi di questo cassetto: si ricorda dove stanno (per rimetterli a posto)
    c.attrezzi = [];
    c.interno?.traverse((a) => { if (a.userData.attrezzo) { a.userData.cassetto = c; a.userData.casa = { p: a.position.clone(), q: a.quaternion.clone() }; c.attrezzi.push(a); } });
  });
  const attrezzi = lista.flatMap((c) => c.attrezzi);
  const visibile = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  const aCasa = (a) => { const c = a.userData.cassetto; c.interno.add(a); a.position.copy(a.userData.casa.p); a.quaternion.copy(a.userData.casa.q); };
  const _w = new THREE.Vector3(), _l = new THREE.Vector3();
  return {
    premibili: lista.map((c) => c.presa),
    /** Attrezzi che si possono prendere adesso: quelli nei cassetti aperti e quelli lasciati sul banco. */
    attrezzi: () => attrezzi.filter((a) => (a.parent === a.userData.cassetto.interno ? a.userData.cassetto.t > 0.6 : true) && visibile(a.parent)),
    possiede: (o) => attrezzi.includes(o),
    /** Preso in mano: compare il suo nome. */
    afferra(a) {
      a.userData.tenuto = true;
      if (!a.userData.etichetta) { const e = scrittaSprite(a.userData.attrezzo, { colore: '#7dffc0', larghezza: 0.16 }); e.raycast = () => {}; e.position.y = 0.07; a.add(e); a.userData.etichetta = e; }
      a.userData.etichetta.visible = true;
    },
    /**
     * Lasciato: sopra il suo cassetto (aperto) torna al suo posto; sul piano del banco resta li', posato com'era nel cassetto
     * (girato solo attorno alla verticale); fuori dal banco torna nel cassetto.
     */
    rilascia(a) {
      a.userData.tenuto = false; if (a.userData.etichetta) a.userData.etichetta.visible = false;
      const c = a.userData.cassetto;
      a.getWorldPosition(_w);
      c.interno.updateWorldMatrix(true, false); _l.copy(_w); c.interno.worldToLocal(_l);
      const sopraCassetto = c.t > 0.3 && Math.abs(_l.x) < 0.2 && _l.z > -0.45 && _l.z < 0.05 && _l.y < 0.25;
      const sulBanco = Math.abs(_w.x) < BANCO.xMax - 0.02 && _w.z > BANCO.zFondo + 0.02 && _w.z < BANCO.zFronte - 0.02 && _w.y > BANCO.y - 0.05;
      if (sopraCassetto || !sulBanco) { aCasa(a); return; }
      banco.attach(a);
      const e = new THREE.Euler().setFromQuaternion(a.quaternion, 'YXZ');
      a.quaternion.copy(a.userData.casa.q).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.y));
      _w.y = BANCO.y + a.userData.sotto + 0.001; a.position.copy(banco.worldToLocal(_w));
    },
    /** Rimette tutti gli attrezzi nei cassetti (quando si lascia il banco). */
    riordina() { for (const a of attrezzi) if (!a.userData.tenuto) aCasa(a); },
    aggiorna(dt) {
      for (const c of lista) {
        const fine = c.aperto ? 1 : 0;
        if (c.t === fine) continue;
        c.t = c.aperto ? Math.min(1, c.t + dt * VELOCITA_CASSETTO) : Math.max(0, c.t - dt * VELOCITA_CASSETTO);
        const e = c.t * c.t * (3 - 2 * c.t);   // parte e si ferma dolcemente
        c.gruppo.position.z = c.z0 + e * CORSA_CASSETTO;
        if (c.interno) c.interno.visible = c.t > 0;
      }
    },
  };
}

/**
 * Sedia: due parti, base (resta sul pavimento) e seduta (si alza/abbassa con l'impostazione "Sedia"), ognuna fusa a parte.
 * Restituisce il gruppo; la seduta e' `g.userData.seduta`.
 */
export async function caricaSedia(loaderGLTF, url) {
  const g = await carica(loaderGLTF, url, 'sedia', creaSediaSemplice);
  const seduta = g.getObjectByName('sedia_seduta');
  const base = g.getObjectByName('sedia_base');
  for (const parte of [base, seduta]) if (parte) {
    // ogni parte diventa un gruppo con le sue mesh fuse (la seduta si sposta da sola)
    // (il contenitore sta nell'origine della sedia: la sua posizione y e' proprio lo spostamento della seduta)
    const contenitore = new THREE.Group(); contenitore.name = parte.name;
    parte.parent.add(contenitore); contenitore.attach(parte); parte.name += '_parte';
    unisciStatici(contenitore);
  }
  g.userData.seduta = g.getObjectByName('sedia_seduta');
  return g;
}
