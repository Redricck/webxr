// Musicisti e sala modellati in Blender (sorgenti in sorgenti-3d/orchestra/).
// Per il visore: ogni PARTE (busto del violino, testa, braccio...) e' disegnata UNA volta sola per tutti i musicisti
// che la usano (InstancedMesh). Ogni musicista ha uno "scheletro" invisibile di Object3D: lo si anima e poi si copiano
// le posizioni nelle copie. Se i file non si caricano, orchestra.js tiene l'orchestra stilizzata costruita a codice.
import * as THREE from 'three';
import { GLTFLoader } from 'comune/lib/three/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'comune/lib/three/jsm/utils/BufferGeometryUtils.js';

const GIU = new THREE.Vector3(0, -1, 0);          // braccio e avambraccio sono modellati verso il basso
const vet = (a) => new THREE.Vector3().fromArray(a);

/** Un materiale solo per tutto: colori nei vertici; l'attributo "lucido" distingue legno e metallo dalla stoffa. */
function materialeUnico() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float lucido;\nvarying float vLucido;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLucido = lucido;');
    s.fragmentShader = 'varying float vLucido;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.82, 0.32, vLucido);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(0.0, 0.12, vLucido);');
  };
  m.customProgramCacheKey = () => 'orchestra-lucido';
  return m;
}

/** Fonde i pezzi (opaco e lucido) di ogni parte in una sola geometria. Restituisce Map nome -> geometria. */
function geometrie(scena) {
  const out = new Map();
  for (const nodo of scena.children) {
    const pezzi = [];
    nodo.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone(), n = g.attributes.position.count;
      g.setAttribute('lucido', new THREE.BufferAttribute(new Float32Array(n).fill(o.material.name === 'lucido' ? 1 : 0), 1));
      pezzi.push(g);
    });
    if (pezzi.length) out.set(nodo.name, pezzi.length === 1 ? pezzi[0] : mergeGeometries(pezzi, false));
  }
  return out;
}

/** Carica modelli e dati. L'URL porta lo stesso ?v= della lezione: il visore non usa copie vecchie. */
export async function caricaModelli() {
  const indirizzo = (nome) => { const u = new URL(`./modelli/${nome}`, import.meta.url); u.search = new URL(import.meta.url).search; return u.href; };
  const loader = new GLTFLoader();
  const [dati, orchestra, sala] = await Promise.all([
    fetch(indirizzo('orchestra.json')).then((r) => { if (!r.ok) throw new Error(`orchestra.json: ${r.status}`); return r.json(); }),
    loader.loadAsync(indirizzo('orchestra.glb')),
    loader.loadAsync(indirizzo('sala.glb')),
  ]);
  return { dati, parti: geometrie(orchestra.scene), sala: geometrie(sala.scene), materiale: materialeUnico() };
}

/** Le copie istanziate: un InstancedMesh per ogni parte, alimentato dai nodi degli scheletri. */
export class Banco {
  constructor(gruppo, modelli) { this.gruppo = gruppo; this.modelli = modelli; this.nodi = new Map(); this.mesh = []; this.radici = []; }
  usa(nome, nodo) { if (!this.nodi.has(nome)) this.nodi.set(nome, []); this.nodi.get(nome).push(nodo); return nodo; }
  chiudiElenco() {
    for (const [nome, nodi] of this.nodi) {
      const g = this.modelli.parti.get(nome);
      if (!g) throw new Error(`orchestra.glb: manca la parte ${nome}`);
      const m = new THREE.InstancedMesh(g, this.modelli.materiale, nodi.length);
      m.name = nome; m.frustumCulled = false;                       // l'orchestra circonda il direttore: sempre disegnata
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.push([m, nodi]); this.gruppo.add(m);
    }
    this.aggiorna();
  }
  aggiorna() {
    for (const r of this.radici) r.updateMatrixWorld(true);       // le radici sono fuori dalla scena: coordinate del gruppo
    for (const [m, nodi] of this.mesh) {
      for (let i = 0; i < nodi.length; i++) m.setMatrixAt(i, nodi[i].matrixWorld);
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Un musicista: lo scheletro e le sue animazioni. */
export class Musicista3D {
  constructor(banco, tipo, seq, posizione, rotazioneY) {
    const dati = banco.modelli.dati, T = dati.tipi[tipo];
    if (!T) throw new Error(`orchestra.json: manca lo strumento ${tipo}`);
    this.fase = seq * 1.7; this.ritardo = (seq % 5) * 0.09;
    this.radice = new THREE.Object3D(); this.radice.position.copy(posizione); this.radice.rotation.y = rotazioneY;
    banco.radici.push(this.radice);
    const nodo = (nome, genitore, pos) => { const o = new THREE.Object3D(); if (pos) o.position.fromArray(pos); genitore.add(o); return banco.usa(nome, o); };
    nodo(T.base, this.radice);
    const leggio = nodo(T.leggio.nome, this.radice, T.leggio.pos); leggio.rotation.y = (seq % 3 - 1) * 0.07;
    this.busto = nodo(T.busto, this.radice, T.perno);
    this.testa = nodo(`testa_${(seq * 3 + 1) % dati.teste}`, this.busto, T.testa.pos);
    this.testaFerma = new THREE.Quaternion().fromArray(T.testa.rot);
    this.testa.quaternion.copy(this.testaFerma);
    this.giro = new THREE.Euler().setFromQuaternion(this.testaFerma, 'YXZ').y;   // di quanto la testa e' girata verso lo strumento
    const a = T.arco;
    if (a) {
      this.A = { spalla: vet(a.spalla), tallone: vet(a.tallone), verso: vet(a.verso).normalize(), polso: vet(a.polso), polo: vet(a.polo),
        L1: a.L1, L2: a.L2, s0: a.s0, sMin: a.sMin, sMax: a.sMax, corsa: Math.min(a.s0 - a.sMin, a.sMax - a.s0) };
      this.sup = nodo('braccio_sup', this.busto); this.avam = nodo('avambraccio', this.busto); this.arco = nodo(a.nome, this.busto);
      this.s = a.s0;                                                      // quanto arco e' passato sulle corde (m dal tallone)
      this._H = new THREE.Vector3(); this._E = new THREE.Vector3(); this._n = new THREE.Vector3(); this._q = new THREE.Vector3(); this._d = new THREE.Vector3();
      this._braccio(this.s);
    }
    this._e = new THREE.Euler(); this._r = new THREE.Quaternion();
    this.ampiezza = 0; this.sguardo = 0; this.attesa = 0;
  }

  /** Il direttore e' andato fuori tempo: poco dopo, il musicista alza gli occhi e lo guarda. */
  richiama() { if (this.sguardo <= 0) { this.attesa = this.ritardo; this.sguardo = 1.6; } }

  /** t = tempo (s); pos = battiti del brano; att = quanto suona la sezione (0..1); din = dinamica 0..1; suona = orchestra in marcia */
  anima(t, dt, pos, att, din, suona) {
    const forza = suona ? att * (0.35 + 0.65 * din) : 0;
    this.ampiezza += (forza - this.ampiezza) * Math.min(1, dt * 5);
    const respiro = Math.sin(t * 1.3 + this.fase);
    const moto = suona && att > 0.05 ? (0.4 + din) : 0;
    let k = 0;                                                           // 0..1: quanto sta guardando il direttore
    if (this.sguardo > 0) {
      if (this.attesa > 0) this.attesa -= dt;
      else { this.sguardo -= dt; k = Math.max(0, Math.min(1, this.sguardo * 2.5, (1.6 - this.sguardo) * 4)); }
    }
    this.busto.rotation.z = respiro * 0.006 + Math.sin(Math.PI * pos) * 0.028 * moto;
    this.busto.rotation.x = Math.sin(t * 0.9 + this.fase) * 0.006 + Math.max(0, -Math.cos(2 * Math.PI * pos)) * 0.022 * din * (suona ? 1 : 0);
    if (this.A) {
      // Archetto: una arcata per battito (giu' e su), piu' lunga quando si suona forte
      const obiettivo = this.A.s0 - Math.cos(Math.PI * pos) * this.A.corsa * this.ampiezza;
      this.s += (obiettivo - this.s) * Math.min(1, dt * 18);
      this._braccio(this.s);
      const cenno = suona ? Math.sin(2 * Math.PI * pos) * 0.022 * (0.3 + din) : 0;
      this._e.set(cenno - 0.13 * k, -this.giro * 0.8 * k, 0);
      this.testa.quaternion.copy(this._r.setFromEuler(this._e)).multiply(this.testaFerma);
    } else {
      // Fiati: lo strumento e' alla bocca, quindi si muove tutto il busto; si alza sui battiti forti e dopo un errore
      this.busto.rotation.x -= Math.max(0, Math.cos(Math.PI * pos)) * 0.065 * this.ampiezza + 0.07 * k;
      this.busto.rotation.y = Math.sin(Math.PI * pos * 0.5 + this.fase) * 0.05 * this.ampiezza;
    }
  }

  /** Mette l'arco a distanza s e calcola spalla -> gomito -> polso. */
  _braccio(s) {
    const A = this.A;
    this.arco.position.copy(A.tallone).addScaledVector(A.verso, s - A.s0);
    const H = this._H.copy(this.arco.position).add(A.polso);                     // polso
    const n = this._n.subVectors(H, A.spalla);
    const L = Math.min(n.length(), A.L1 + A.L2 - 0.002); n.normalize();
    const a = (A.L1 * A.L1 - A.L2 * A.L2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, A.L1 * A.L1 - a * a));
    const q = this._q.copy(A.polo).addScaledVector(n, -A.polo.dot(n)).normalize();
    const E = this._E.copy(A.spalla).addScaledVector(n, a).addScaledVector(q, h);  // gomito
    this.sup.position.copy(A.spalla); this.sup.quaternion.setFromUnitVectors(GIU, this._d.subVectors(E, A.spalla).normalize());
    this.avam.position.copy(E); this.avam.quaternion.setFromUnitVectors(GIU, this._d.subVectors(H, E).normalize());
  }
}

/** La sala: due oggetti (sala e lampade) piu' il pubblico istanziato. Restituisce { gruppo, posa(applauso, t) }. */
export function costruisciSala(modelli) {
  const gruppo = new THREE.Group(); gruppo.name = 'sala';
  // Pareti, palchi e platea: materiale opaco semplice (Lambert). Occupano quasi tutto lo schermo: con il materiale "fisico"
  // (Standard) il Pico 4 calcolerebbe riflessi per milioni di pixel che sulla stoffa e sul legno scuro non si vedono.
  gruppo.add(new THREE.Mesh(modelli.sala.get('sala'), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  gruppo.add(new THREE.Mesh(modelli.sala.get('luci'), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const posti = modelli.dati.pubblico, n = posti.length;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });   // pubblico lontano e in ombra: basta il materiale semplice
  const corpi = new THREE.InstancedMesh(modelli.sala.get('spettatore_corpo'), mat, n);
  const teste = new THREE.InstancedMesh(modelli.sala.get('spettatore_testa'), mat, n);
  const col = new THREE.Color(), PELLI = [0xf1c9a5, 0xd9a07a, 0xb97a55, 0x8a5a3c];
  posti.forEach((p, i) => {
    corpi.setColorAt(i, col.setHSL((i * 0.137) % 1, 0.32, 0.2 + ((i * 7) % 5) * 0.045));
    teste.setColorAt(i, col.setHex(PELLI[(i * 5 + 2) % PELLI.length]));
  });
  corpi.frustumCulled = teste.frustumCulled = false;
  gruppo.add(corpi, teste);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), su = new THREE.Vector3(0, 1, 0);
  /** forza 0 = seduti e fermi; 1 = applauso pieno */
  function posa(forza, t) {
    posti.forEach((p, i) => {
      const salto = forza * (0.5 + 0.5 * Math.sin(t * (7 + (i % 5)) + i)) * 0.06;
      q.setFromAxisAngle(su, p[3]);
      corpi.setMatrixAt(i, m4.compose(v.set(p[0], p[1] + salto, p[2]), q, uno));
      teste.setMatrixAt(i, m4.compose(v.set(p[0], p[1] + salto * 1.3, p[2]), q, uno));
    });
    corpi.instanceMatrix.needsUpdate = teste.instanceMatrix.needsUpdate = true;
  }
  posa(0, 0);
  return { gruppo, posa };
}
