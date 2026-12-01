// Stile grafico comune a tutte le app e lezioni: "Pastello morbido" (scelto da Riccardo il 2026-12-01), con due palette: pastello e classica.
// Tinte tenui, forme tonde, niente contorni, materiali Lambert (economici), nessuna ombra dinamica.
// Regole d'uso e esempi: GUIDA-STILE.md. Non scrivere colori o luci a mano nelle lezioni: usa questo file.
import * as THREE from 'three';

// Le palette sono due, scambiabili con un solo parametro: 'pastello' e 'classica'. Forme, materiali e luci restano identici.
// Nomi SEMANTICI (principale, secondario...): le lezioni usano i ruoli, mai i colori letterali.
const DEFINIZIONI = {
  pastello: {
    paletta: { principale: 0xff8fa3, secondario: 0xa8d8f0, evidenza: 0xffd6a5, legame: 0xe3d1f0, natura: 0xb8e6c9, chiaro: 0xfff8ef, pavimento: 0xf6e3c8, inchiostro: 0x6b5b73 },
    elementi: { H: 0xa8d8f0, O: 0xff8fa3, C: 0xc7b8d6, N: 0xa9c4f5, S: 0xffe29a, Na: 0xe3b8f0, Cl: 0xb8e6c9 },
    cielo: ['#ffe9f0', '#fff1de', '#e6f6ff'], nebbia: 0xfff1de,
    testo: { titolo: '#6b5b73', corpo: '#7a6885', fondoScheda: '#fffaf3', ombraScheda: 'rgba(120,90,130,.18)' },
  },
  classica: {   // sobria e tradizionale: rosso mattone, blu, ocra, grigio-blu, verde salvia; molecole in stile "modellini di chimica"
    paletta: { principale: 0xd6584f, secondario: 0x4a86c5, evidenza: 0xf2b84b, legame: 0x9aa5b4, natura: 0x5fa879, chiaro: 0xf6f3ec, pavimento: 0xd8d0bf, inchiostro: 0x2f3a4a },
    elementi: { H: 0xe9eef5, O: 0xd6584f, C: 0x6b7280, N: 0x3f6fd1, S: 0xe6c229, Na: 0x8a5fc4, Cl: 0x5fa879 },
    cielo: ['#cfe0f1', '#e6eef6', '#f6f3ec'], nebbia: 0xe6eef6,
    testo: { titolo: '#2f3a4a', corpo: '#4d5b6e', fondoScheda: '#fbfaf6', ombraScheda: 'rgba(30,45,70,.22)' },
  },
};
export const NOMI_PALETTE = Object.keys(DEFINIZIONI);

/** Ruoli dei colori (valori cambiati da impostaPalette). Le lezioni usano SOLO questi. */
export const PALETTA = {};
/** Colori dei riscontri nel testo (uguali nelle due palette: leggibili su sfondo chiaro). */
export const RISCONTRO = { ok: '#3f9d6b', avviso: '#c98a2b', errore: '#d4586a', info: '#6b5b73' };
/** Colori degli elementi chimici (cambiano con la palette). */
export const ELEMENTI = {};

/** Misure comuni: forme sempre tonde e proporzioni coerenti. Uguali in entrambe le palette. */
export const STILE = {
  font: '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif',
  testo: {}, cielo: [], nebbia: { colore: 0, vicino: 6, lontano: 22 },   // riempiti da impostaPalette
  raggioScheda: 90,        // angoli arrotondati delle schede (in pixel del canvas da 1024 px)
  atomo: { grande: 0.2, medio: 0.13, piccolo: 0.045 },  // raggi tipici in metri
  legame: 0.035,           // raggio dei legami
  pulsante: { raggio: 0.16, altezza: 0.07 },
  paletteAttuale: '',
  interfaccia: false,      // true dopo applicaStile(): pulsanti e pannelli (menu.js, pannello.js) usano la palette. Le app vecchie non lo chiamano e restano com'erano.
};

/** Sceglie la palette ('pastello' o 'classica'). Va chiamata PRIMA di creare gli oggetti (i colori si fissano alla creazione). */
export function impostaPalette(nome = 'classica') {
  const d = DEFINIZIONI[nome] || DEFINIZIONI.classica;
  Object.assign(PALETTA, d.paletta); Object.assign(ELEMENTI, d.elementi);
  STILE.cielo = d.cielo; STILE.testo = d.testo; STILE.nebbia.colore = d.nebbia; STILE.paletteAttuale = DEFINIZIONI[nome] ? nome : 'classica';
}
impostaPalette('classica');   // predefinita (scelta da Riccardo il 2026-12-01)

/** Colore numerico (0xrrggbb) -> stringa CSS '#rrggbb' (per testi e canvas). */
export function css(colore) { return '#' + colore.toString(16).padStart(6, '0'); }

/** Testo leggibile sopra un colore: inchiostro su sfondi chiari, bianco su sfondi scuri. */
export function testoSu(colore) {
  const r = (colore >> 16) & 255, g = (colore >> 8) & 255, b = colore & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? css(PALETTA.inchiostro) : '#ffffff';
}

/** Texture a sfumatura verticale (colori da stringhe CSS, il primo in alto). */
export function texturaGradiente(colori = STILE.cielo) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  colori.forEach((col, i) => gr.addColorStop(i / (colori.length - 1), col));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Cielo a sfumatura + nebbia leggera + luci (1 emisferica + 1 direzionale). Da chiamare UNA volta per scena. */
export function applicaStile(scena, { nebbia = true, palette } = {}) {
  if (palette) impostaPalette(palette);
  STILE.interfaccia = true;
  scena.background = texturaGradiente();                 // texture 2D come sfondo: si adatta allo schermo (in VR e' fisso, va bene)
  if (nebbia) scena.fog = new THREE.Fog(STILE.nebbia.colore, STILE.nebbia.vicino, STILE.nebbia.lontano);
  scena.add(new THREE.HemisphereLight(0xffffff, 0x8a8aa0, 1.6));
  const sole = new THREE.DirectionalLight(0xffffff, 1.6); sole.position.set(1.5, 3, 2); scena.add(sole);   // niente ombre dinamiche
}

/** Materiale standard dello stile: Lambert, opaco, senza lucentezza. */
export function materiale(colore) { return new THREE.MeshLambertMaterial({ color: colore }); }

/** Sfera morbida. Geometria da 20x14 segmenti: sufficiente anche con molti atomi. */
export function sfera(raggio, colore) { return new THREE.Mesh(new THREE.SphereGeometry(raggio, 20, 14), materiale(colore)); }

/** Cilindro (legame, asta, tubo) tra due punti. */
export function cilindroTra(a, b, raggio = STILE.legame, colore = PALETTA.legame) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(raggio, raggio, len, 10, 1), materiale(colore));
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/** Ombra finta (cerchio scuro trasparente sotto un oggetto): costo quasi nullo, al posto delle ombre vere. */
export function ombraFinta(raggio = 0.4) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(raggio, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}

/** Pavimento tondo (colore "pavimento") (raggio in metri). */
export function pavimento(raggio = 3) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(raggio, 48), materiale(PALETTA.pavimento));
  m.rotation.x = -Math.PI / 2; return m;
}

/** Piedistallo (colore "chiaro") (cilindro leggermente svasato). */
export function piedistallo(raggio = 0.65, altezza = 0.7) {
  return new THREE.Mesh(new THREE.CylinderGeometry(raggio * 0.9, raggio, altezza, 28), materiale(PALETTA.chiaro));
}

function rettArrotondato(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/**
 * Scheda 3D con titolo e testo (angoli tondi, ombra morbida). Dimensioni in metri.
 * @param opz { titolo, testo, colorTitolo, colorTesto }  -> restituisce una Mesh (MeshBasicMaterial: non dipende dalle luci)
 */
export function scheda(larghezza, altezza, opz = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * altezza / larghezza);
  const g = c.getContext('2d'), s = 14, r = STILE.raggioScheda;
  g.fillStyle = STILE.testo.ombraScheda; rettArrotondato(g, s + 10, s + 14, c.width - 2 * s - 10, c.height - 2 * s - 10, r); g.fill();
  rettArrotondato(g, s, s, c.width - 2 * s - 10, c.height - 2 * s - 10, r); g.fillStyle = STILE.testo.fondoScheda; g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${c.height * 0.30}px ${STILE.font}`; g.fillStyle = opz.colorTitolo || STILE.testo.titolo; g.fillText(opz.titolo || '', c.width / 2 - 5, c.height * 0.36);
  g.font = `${c.height * 0.17}px ${STILE.font}`; g.fillStyle = opz.colorTesto || STILE.testo.corpo; g.fillText(opz.testo || '', c.width / 2 - 5, c.height * 0.70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(larghezza, altezza), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}

/** Pulsante 3D tondo (colore "principale"). Restituisce un Group; per animarlo basta scalare il Group. */
export function pulsante3D(colore = PALETTA.principale) {
  const g = new THREE.Group(), { raggio, altezza } = STILE.pulsante;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(raggio, raggio * 1.06, altezza, 28), materiale(colore)));
  return g;
}

/** Nuvoletta decorativa (sfera schiacciata, bianca): al massimo 6-8 per scena. */
export function nuvoletta(raggio = 0.12) {
  const m = sfera(raggio, 0xffffff); m.scale.set(1.8, 0.8, 0.6); return m;
}
