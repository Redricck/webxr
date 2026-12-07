// Mostra in VR i controller oppure le mani, se il visore sta usando l'hand tracking.
//  - Controller: modello 3D reale del dispositivo (es. Pico 4), preso dai profili WebXR copiati in comune/profili
//    (nessun download da Internet). Se il modello non si carica resta un controller stilizzato fatto a mano.
//  - Mani: 25 sfere, una per ogni articolazione. Condiviso da tutte le app.
import * as THREE from 'three';
import { XRControllerModelFactory } from './lib/three/jsm/webxr/XRControllerModelFactory.js';

/**
 * Mano "senza giunti" (v2.24): alcuni browser (es. Wolvic sul Pico 4) seguono le mani ma le passano alla pagina come se
 * fossero controller (posizione, raggio e pizzico = grilletto), senza le articolazioni. La si riconosce dal profilo
 * (un nome con "hand") oppure, con l'impostazione "Input: solo mani", da ogni input senza giunti.
 */
export function manoSenzaGiunti(src, modo = 'auto') {
  if (!src || src.hand || modo === 'controller') return false;
  return (src.profiles || []).some((p) => /hand/i.test(p)) || modo === 'mani';
}

/**
 * Mano stilizzata per le mani senza giunti: palmo e cinque dita (cilindri), le dita verso -z dell'impugnatura.
 * Con il pizzico (grilletto) indice e pollice si avvicinano. `sinistra` la specchia.
 */
function creaManoSemplice(sinistra) {
  const g = new THREE.Group();
  const pelle = new THREE.MeshStandardMaterial({ color: 0xf1c9a5, roughness: 0.55, emissive: 0x3a2a1c });
  const palmo = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.08), pelle); palmo.position.z = 0.01; g.add(palmo);
  const dito = (x, z, lung, r, rotY = 0) => {
    const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = rotY;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, lung, 8), pelle); m.rotation.x = Math.PI / 2; m.position.z = -lung / 2; d.add(m);
    const punta = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), pelle); punta.position.z = -lung; d.add(punta);
    g.add(d); return d;
  };
  dito(-0.012, -0.03, 0.08, 0.0085); dito(0.009, -0.03, 0.075, 0.008); dito(0.027, -0.028, 0.065, 0.0072);   // medio, anulare, mignolo
  const indice = dito(-0.03, -0.03, 0.075, 0.0085);
  const pollice = dito(-0.042, 0.02, 0.06, 0.0095, 0.9);
  g.userData = { indice, pollice };
  if (sinistra) g.scale.x = -1;
  g.visible = false;
  return g;
}

/** Controller stilizzato: impugnatura, anello superiore e grilletto. Il suo "davanti" e' -z. */
function creaModelloController() {
  const g = new THREE.Group();
  const grigio = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.5 });
  const accento = new THREE.MeshStandardMaterial({ color: 0x66ccff, emissive: 0x1a5f80, roughness: 0.4 });
  const impugnatura = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 14), grigio);
  impugnatura.rotation.x = Math.PI / 2 - 0.5;          // inclinata come nei controller reali
  impugnatura.position.set(0, -0.005, 0.02);
  const anello = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 8, 20), accento);
  anello.position.set(0, 0.015, -0.045);
  anello.rotation.x = Math.PI / 2 - 0.4;
  const grilletto = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.012), accento);
  grilletto.position.set(0, -0.02, -0.025);
  g.add(impugnatura, anello, grilletto);
  return g;
}

/**
 * Aggiunge alla scena i modelli di controller e mani.
 * Restituisce { aggiorna() }: da chiamare a ogni fotogramma per muovere le sfere delle mani.
 */
export function creaVisualiInput(renderer, scena) {
  const mani = [], modelliVeri = [];
  const fabbrica = new XRControllerModelFactory();
  fabbrica.setPath(new URL('./profili', import.meta.url).href);   // profili e modelli copiati nel progetto
  const geoSfera = new THREE.SphereGeometry(1, 8, 6);
  const matMano = new THREE.MeshStandardMaterial({ color: 0xffd9b8, roughness: 0.7 });
  for (let i = 0; i < 2; i++) {
    // Controller: il "grip" e' la posizione dell'impugnatura (non esiste se l'utente usa le mani)
    const grip = renderer.xr.getControllerGrip(i);
    const semplice = creaModelloController();          // di ripiego, finche' (o se) il modello vero non arriva
    grip.add(semplice);
    const modello = fabbrica.createControllerModel(grip);   // scarica il profilo giusto (pico-4...) dalla cartella locale
    grip.add(modello);
    // Mano senza giunti (vedi manoSenzaGiunti): sostituisce il modello del controller quando l'input e' una mano
    const manoS = { dx: creaManoSemplice(false), sx: creaManoSemplice(true) }; grip.add(manoS.dx, manoS.sx);
    const ctrl = renderer.xr.getController(i);
    ctrl.addEventListener('selectstart', () => { grip.userData.pizzico = true; });
    ctrl.addEventListener('selectend', () => { grip.userData.pizzico = false; });
    grip.addEventListener('connected', (e) => { grip.userData.sorgente = e.data; });
    grip.addEventListener('disconnected', () => { grip.userData.sorgente = null; grip.userData.pizzico = false; });
    modelliVeri.push({ modello, semplice, grip, manoS });
    scena.add(grip);
    // Mani: una sfera per articolazione (25), aggiornate da aggiorna()
    const mano = renderer.xr.getHand(i);
    const sfere = new THREE.InstancedMesh(geoSfera, matMano, 25);   // (non piu' usate: vedi sotto)
    sfere.frustumCulled = false;
    sfere.count = 0;
    mano.add(sfere);
    scena.add(mano);
    mani.push({ mano, sfere });
  }
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  // Mani disegnate direttamente dai giunti del fotogramma (cosi' funzionano anche se il tipo di input
  // cambia a sessione gia' avviata, es. si posano i controller). Ogni mano: sfere sui giunti, ossa (cilindri),
  // palmo (un ventaglio di triangoli tra polso e nocche) e unghie. Colori e forme semplici: pochi disegni per fotogramma.
  const DITA = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
  const CATENA = (d) => (d === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']
    : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map((n) => d + '-' + n);
  const OSSA = [];   // coppie di giunti collegati: [da, a, spessore relativo]
  for (const d of DITA) { const c = CATENA(d); OSSA.push(['wrist', c[0], 1.7]); for (let i = 0; i < c.length - 1; i++) OSSA.push([c[i], c[i + 1], i === 0 ? 1.5 : 1]); }
  const matPelle = new THREE.MeshStandardMaterial({ color: 0xf1c9a5, roughness: 0.55, emissive: 0x3a2a1c, side: THREE.DoubleSide });
  const matUnghia = new THREE.MeshStandardMaterial({ color: 0xfbe9dc, roughness: 0.25, emissive: 0x2a2020 });
  const sfereMani = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), matPelle, 60);
  const geoOsso = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); geoOsso.rotateX(Math.PI / 2);   // lungo z, lunghezza 1
  const ossaMani = new THREE.InstancedMesh(geoOsso, matPelle, 2 * OSSA.length);
  const unghie = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), matUnghia, 10);
  // Palmo: per mano 7 vertici (centro, polso, 5 nocche) e 5 triangoli + chiusura = 6 triangoli
  const geoPalmo = new THREE.BufferGeometry();
  geoPalmo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 8 * 3), 3));
  geoPalmo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7, 0, 7, 1].flatMap((v, k, a) => [v]));   // ventaglio attorno al centro
  const palmo = new THREE.Mesh(geoPalmo, matPelle);
  { // un secondo palmo per l'altra mano: indici spostati di 8
    const idx = Array.from(geoPalmo.index.array); geoPalmo.setIndex([...idx, ...idx.map((v) => v + 8)]);
  }
  for (const im of [sfereMani, ossaMani, unghie, palmo]) { im.frustumCulled = false; if (im.isInstancedMesh) im.count = 0; scena.add(im); }
  // Indicatore del pizzico: pallino tra pollice e indice (azzurro = vicino, verde = pizzicato)
  const indicatori = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.9 })); m.visible = false; scena.add(m); return m; });
  const stato = { mani: 0, giunti: 0 };   // per la diagnosi nelle impostazioni
  const z = new THREE.Vector3(0, 0, 1), qo = new THREE.Quaternion(), un = new THREE.Vector3();
  const pose = new Map();
  const NOCCHE = DITA.map((d) => d + '-' + (d === 'thumb' ? 'metacarpal' : 'phalanx-proximal'));
  const posPalmo = geoPalmo.attributes.position;
  const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), mb = new THREE.Matrix4();
  return {
    stato, visibili: true, modoInput: 'auto',
    aggiorna(frame) {
      // Quando il modello vero e' pronto si nasconde quello stilizzato; se l'input e' una mano senza giunti si disegna una mano
      stato.maniSemplici = 0;
      for (const { modello, semplice, grip, manoS } of modelliVeri) {
        const src = grip.userData.sorgente, eMano = manoSenzaGiunti(src, this.modoInput);
        if (eMano) stato.maniSemplici++;
        const pronto = modello.motionController && modello.children.length > 0;
        modello.visible = !eMano; semplice.visible = !eMano && !pronto;
        const m = src?.handedness === 'left' ? manoS.sx : manoS.dx;
        manoS.dx.visible = manoS.sx.visible = false; m.visible = eMano && this.visibili;
        if (eMano) {   // pizzico: indice e pollice si chiudono un po'
          const k = grip.userData.pizzico ? 1 : 0;
          m.userData.indice.rotation.y = THREE.MathUtils.lerp(m.userData.indice.rotation.y, -0.35 * k, 0.3);
          m.userData.indice.rotation.x = THREE.MathUtils.lerp(m.userData.indice.rotation.x, -0.6 * k, 0.3);
          m.userData.pollice.rotation.y = THREE.MathUtils.lerp(m.userData.pollice.rotation.y, 0.9 - 0.6 * k, 0.3);
        }
      }
      const sess = renderer.xr.getSession && renderer.xr.getSession();
      const rif = renderer.xr.getReferenceSpace && renderer.xr.getReferenceSpace();
      let ns = 0, no = 0, nu = 0, h = 0, np = 0; stato.mani = 0;
      indicatori.forEach((i) => { i.visible = false; });
      posPalmo.array.fill(0);
      if (frame && sess && rif) {
        for (const src of sess.inputSources) {
          if (!src.hand) continue;
          stato.mani++;
          pose.clear();
          for (const [nome, giunto] of src.hand.entries()) {
            const p = frame.getJointPose(giunto, rif);
            if (!p) continue;
            const t = p.transform.position;
            pose.set(nome, { pos: new THREE.Vector3(t.x, t.y, t.z), r: Math.max(p.radius || 0.008, 0.006) });
          }
          // Pizzico: pallino tra la punta del pollice e dell'indice
          const pt = pose.get('thumb-tip'), pi = pose.get('index-finger-tip');
          if (pt && pi && h < 2) {
            const ind = indicatori[h++];
            ind.position.copy(pt.pos).add(pi.pos).multiplyScalar(0.5);
            ind.material.color.setHex(pt.pos.distanceTo(pi.pos) < 0.025 ? 0x44ff88 : 0x66ccff);
            ind.visible = true;
          }
          if (!this.visibili) continue;
          for (const [nome, { pos: pp, r }] of pose) if (ns < 60) sfereMani.setMatrixAt(ns++, m.compose(pp, q.identity(), sc.setScalar(r * (nome.endsWith('metacarpal') ? 1.5 : 1))));
          for (const [a, b, k] of OSSA) {
            const pa = pose.get(a), pb = pose.get(b);
            if (!pa || !pb || no >= ossaMani.instanceMatrix.count) continue;
            const lung = pa.pos.distanceTo(pb.pos);
            if (lung < 1e-4) continue;
            un.subVectors(pb.pos, pa.pos).normalize();
            qo.setFromUnitVectors(z, un);
            const r = Math.min(pa.r, pb.r) * 0.95 * k;
            ossaMani.setMatrixAt(no++, m.compose(pos.copy(pa.pos).add(pb.pos).multiplyScalar(0.5), qo, sc.set(r, r, lung)));
          }
          // Palmo (ventaglio): vertice 0 = centro, poi polso e le 5 nocche
          const w = pose.get('wrist');
          if (w && np < 2) {
            const v = [w.pos, ...NOCCHE.map((n) => pose.get(n)?.pos)];
            if (v.every(Boolean)) {
              const base = np * 8, c0 = new THREE.Vector3();
              v.forEach((x) => c0.add(x)); c0.multiplyScalar(1 / v.length);
              posPalmo.setXYZ(base, c0.x, c0.y, c0.z);
              // ordine attorno al centro: polso, pollice, indice, medio, anulare, mignolo, e di nuovo il polso
              [0, 1, 2, 3, 4, 5].forEach((j, k) => posPalmo.setXYZ(base + 1 + k, v[j].x, v[j].y, v[j].z));
              posPalmo.setXYZ(base + 7, v[0].x, v[0].y, v[0].z);
              np++;
            }
          }
          // Unghie: piccoli ellissoidi sul dorso della punta, orientati lungo il dito
          for (const d of DITA) {
            const pa = pose.get(d + (d === 'thumb' ? '-phalanx-distal' : '-phalanx-distal')), pb = pose.get(d + '-tip');
            if (!pa || !pb || nu >= 10) continue;
            const dir = un.subVectors(pb.pos, pa.pos); const lung = dir.length(); if (lung < 1e-4) continue; dir.normalize();
            const wr = pose.get('wrist'), mc = pose.get('middle-finger-metacarpal') || pose.get('index-finger-metacarpal'), ip = pose.get('index-finger-metacarpal'), pm = pose.get('pinky-finger-metacarpal');
            if (!wr || !ip || !pm) continue;
            // dorso della mano = opposto alla normale del palmo (segno secondo la mano)
            bz.copy(dir); by.subVectors(ip.pos, wr.pos).cross(bx.subVectors(pm.pos, wr.pos)).normalize();
            if (src.handedness !== 'left') by.negate();   // dorso
            bx.crossVectors(by, bz).normalize(); by.crossVectors(bz, bx).normalize();
            mb.makeBasis(bx, by, bz); qo.setFromRotationMatrix(mb);
            const r = pb.r;
            pos.copy(pb.pos).addScaledVector(dir, -lung * 0.35).addScaledVector(by, r * 0.55);
            unghie.setMatrixAt(nu++, m.compose(pos, qo, sc.set(r * 0.85, r * 0.3, lung * 0.5)));
          }
        }
      }
      sfereMani.count = ns; ossaMani.count = no; unghie.count = nu; stato.giunti = ns;
      // Il palmo di una mano non vista resta a zero (triangoli vuoti)
      posPalmo.needsUpdate = true;
      palmo.visible = this.visibili && np > 0;
      for (const im of [sfereMani, ossaMani, unghie]) im.instanceMatrix.needsUpdate = true;
    },
  };
}
