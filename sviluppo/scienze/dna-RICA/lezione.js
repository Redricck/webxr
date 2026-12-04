// Lezione "DNA: appaia le basi" (ex modulo 3 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). Il codice della simulazione e' in dna.js, i dati in dna.json.
import { PannelloTesto } from 'comune/pannello.js';

let dna = null, pannello = null, btnModoRef = null;

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    // Banco da laboratorio: i pezzi (scritti per stare a 80 cm di altezza) si alzano sul piano del banco, l'elica sta all'altezza degli occhi
    await ctx.banco({ scala: 1, pivot: [0, 0.8, -0.5], sopra: 0.025, zCentro: -0.45 });   // pezzi 2,5 cm sopra il piano
    const { ModuloDna } = await ctx.importa('./dna.js');
    const dati = await ctx.leggiJson('dna.json');

    // Pannello del riscontro, a sinistra e girato verso lo studente
    pannello = new PannelloTesto(0.75, 0.7, 1024);
    ctx.ambiente.add(pannello.mesh);   // in alto a sinistra, girato verso lo studente
    pannello.mesh.position.set(-0.5, 1.9, -0.8); pannello.mesh.lookAt(0, 1.8, 0);

    dna = new ModuloDna(gruppo, dati, pannello);
    dna.suoni = ctx.audio;
    dna.alCompleta = (modo, stelle) => ctx.registraStelle(stelle);

    // Pulsanti della lezione (Ricentra, Menu e rotellina sono gia' nella barra della piattaforma)
    // A destra del banco, girati verso gli occhi (non coprono i pezzi)
    const colonna = (b, i) => { b.mesh.position.set(0.6, 1.98 - i * 0.09, -0.84); b.mesh.lookAt(0, 1.8, 0); return b; };
    colonna(ctx.pulsante('Nuova sequenza', 0.34, 0.078, new THREE.Vector3(), () => dna.avvia(), ctx.ambiente), 0);
    const btnModo = colonna(ctx.pulsante('Replicazione', 0.34, 0.078, new THREE.Vector3(), () => {
      const nuovo = dna.modo === 'replicazione' ? 'trascrizione' : 'replicazione';
      btnModo.imposta('normale', nuovo === 'replicazione' ? 'Replicazione' : 'Trascrizione RNA');
      dna.avvia(nuovo);
    }, ctx.ambiente), 1);
    btnModoRef = btnModo;

    ctx.interazione = {
      afferrabili: () => dna.pezzi,
      alAfferra: (o) => dna.alAfferra(o),
      alRilascio: (o) => dna.alRilascio(o),
      schede: [pannello.mesh],
      grandi: () => [dna.helice],
      blocco: (colpito) => dna.blocco(colpito),
      riporta: () => dna.riportaElica(),
    };

    ctx.vista(new THREE.Vector3(0, 1.6, -0.7), 1.3, 0, 0.3);
    ctx.guida('<b>DNA.</b> Trascina i pezzi sulla base giusta: A con T, C con G. Puoi riprenderli per staccarli. Trascina lo sfondo per ruotare. Visore: grilletto o presa per afferrare.');
    dna.avvia('replicazione');
  },

  aggiorna(t) { dna?.aggiorna(t); },

  // Modalita' classe (comune/classe.js): sezione = replicazione oppure trascrizione
  statoClasse() { return dna ? { sezione: dna.modo, sezioneNome: dna.modo === 'replicazione' ? 'Replicazione' : 'Trascrizione RNA', passo: null, totale: null } : null; },
  vaiClasse({ sezione }) {
    if (!dna || !['replicazione', 'trascrizione'].includes(sezione) || dna.modo === sezione) return;
    btnModoRef?.imposta('normale', sezione === 'replicazione' ? 'Replicazione' : 'Trascrizione RNA');
    dna.avvia(sezione);
  },

  chiudi() {
    if (!dna) return;
    dna.pulisci();
    dna.helice.parent?.remove(dna.helice);
    dna = null; pannello = null; btnModoRef = null;
  },
};
