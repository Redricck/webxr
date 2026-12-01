// Lezione "DNA: appaia le basi" (ex modulo 3 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). Il codice della simulazione e' in dna.js, i dati in dna.json.
import { PannelloTesto } from 'comune/pannello.js';
import { PALETTA } from 'comune/stile.js';

let dna = null, pannello = null;

export default {
  async avvia(ctx) {
    const { THREE, scena, gruppo } = ctx;
    const { ModuloDna } = await ctx.importa('./dna.js');
    const dati = await ctx.leggiJson('dna.json');
    // Colori delle basi dai ruoli della palette (non dal JSON, cosi' seguono la palette scelta): A verde, T rosso, C ocra, G blu; U (RNA) come la T che sostituisce
    const ruoli = { A: PALETTA.natura, T: PALETTA.principale, C: PALETTA.evidenza, G: PALETTA.secondario, U: PALETTA.principale };
    for (const [b, col] of Object.entries(ruoli)) if (dati.basi[b]) dati.basi[b].colore = col;

    // Pannello del riscontro, a sinistra e girato verso lo studente
    pannello = new PannelloTesto(0.75, 0.7, 1024);
    pannello.mesh.position.set(-0.85, 1.4, -0.85);
    pannello.mesh.rotation.y = 0.6;
    gruppo.add(pannello.mesh);

    dna = new ModuloDna(scena, dati, pannello);
    dna.suoni = ctx.audio;
    dna.alCompleta = (modo, stelle) => ctx.registraStelle(stelle);

    // Pulsanti della lezione (Ricentra, Menu e rotellina sono gia' nella barra della piattaforma)
    const inclina = -0.6;
    ctx.pulsante('Nuova sequenza', 0.36, 0.12, new THREE.Vector3(0.1, 0.6, -0.5), () => dna.avvia(), gruppo, inclina);
    const btnModo = ctx.pulsante('Replicazione', 0.4, 0.12, new THREE.Vector3(-0.32, 0.6, -0.5), () => {
      const nuovo = dna.modo === 'replicazione' ? 'trascrizione' : 'replicazione';
      btnModo.imposta('normale', nuovo === 'replicazione' ? 'Replicazione' : 'Trascrizione RNA');
      dna.avvia(nuovo);
    }, gruppo, inclina);

    ctx.interazione = {
      afferrabili: () => dna.pezzi,
      alAfferra: (o) => dna.alAfferra(o),
      alRilascio: (o) => dna.alRilascio(o),
      schede: [pannello.mesh],
      grandi: () => [dna.helice],
      blocco: (colpito) => dna.blocco(colpito),
      riporta: () => dna.riportaElica(),
    };

    ctx.vista(new THREE.Vector3(0, 1.4, -0.8), 1.4, 0, 0.12);
    ctx.guida('<b>DNA.</b> Trascina i pezzi sulla base giusta: A con T, C con G. Puoi riprenderli per staccarli. Trascina lo sfondo per ruotare. Visore: grilletto o presa per afferrare.');
    dna.avvia('replicazione');
  },

  aggiorna(t) { dna?.aggiorna(t); },

  chiudi() {
    if (!dna) return;
    dna.pulisci();
    dna.helice.parent?.remove(dna.helice);
    dna = null; pannello = null;
  },
};
