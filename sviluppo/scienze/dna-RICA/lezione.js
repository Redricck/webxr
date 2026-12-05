// Lezione "DNA: appaia le basi" (ex modulo 3 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). Il codice della simulazione e' in dna.js, i dati in dna.json.
let dna = null, pannello = null;

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    // Banco da laboratorio: i pezzi (scritti per stare a 80 cm di altezza) si alzano sul piano del banco, l'elica sta all'altezza degli occhi
    await ctx.banco({ scala: 1, pivot: [0, 0.8, -0.5], sopra: 0.025, zCentro: -0.45 });   // pezzi 2,5 cm sopra il piano
    const { ModuloDna } = await ctx.importa('./dna.js');
    const dati = await ctx.leggiJson('dna.json');

    // Pannello del riscontro, a sinistra e girato verso lo studente
    pannello = ctx.pannello({ larghezza: 0.75, altezza: 0.7, px: 1024, scala: 1, pos: [-0.5, 1.9, -0.8] });

    dna = new ModuloDna(gruppo, dati, pannello);
    dna.suoni = ctx.audio;
    dna.alCompleta = (modo, stelle) => ctx.registraStelle(stelle);

    // Pulsanti della lezione (Ricentra, Menu e rotellina sono gia' nella barra della piattaforma)
    // A destra del banco, girati verso gli occhi (non coprono i pezzi)
    const col = ctx.colonna({ y: 1.98, z: -0.84, passo: 0.09, larghezza: 0.34 });
    col.aggiungi('Nuova sequenza', () => dna.avvia());
    const btnModo = col.aggiungi('Replicazione', () => {
      const nuovo = dna.modo === 'replicazione' ? 'trascrizione' : 'replicazione';
      btnModo.imposta('normale', nuovo === 'replicazione' ? 'Replicazione' : 'Trascrizione RNA');
      dna.avvia(nuovo);
    });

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

  chiudi() {
    if (!dna) return;
    dna.pulisci();
    dna.helice.parent?.remove(dna.helice);
    dna = null; pannello = null;
  },
};
