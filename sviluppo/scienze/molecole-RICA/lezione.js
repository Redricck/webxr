// Lezione "Costruisci la molecola" (ex modulo 1 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). La simulazione e' in molecole.js, i dati in elementi.json e molecole.json.
let modulo = null;

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    // Banco da laboratorio: gli atomi (scritti per stare a 70 cm) si portano a distanza di braccio; stessa scala.
    // La nube di atomi (centro della lezione in [0, 1.2, -0.7]) sta 24 cm sopra il piano e a 45 cm dagli occhi: ha spazio in profondita'.
    await ctx.banco({ scala: 1, pivot: [0, 1.2, -0.7], sopra: 0.24, zCentro: -0.47 });
    const { ModuloMolecole } = await ctx.importa('./molecole.js');
    const elementi = await ctx.leggiJson('elementi.json');
    const note = await ctx.leggiJson('molecole.json');

    // Pannello del riscontro (davanti e sopra gli atomi). Il modulo usa il gruppo della lezione come "scena".
    const pannello = ctx.pannello();   // in alto a sinistra, girato verso lo studente: non copre il banco
    modulo = new ModuloMolecole(gruppo, elementi, note, pannello);
    modulo.suoni = ctx.audio;

    // Pulsanti: una scelta di molecole su due file, Ricomincia, Sfida (Ricentra, Menu e rotellina sono nella barra della piattaforma)
    // Pulsanti in una griglia a destra del banco (2 colonne), girati verso gli occhi: non coprono gli atomi
    // Pochi pulsanti (v2.18): invece di 10 pulsanti, uno per molecola, un solo "Altra molecola" che passa alla successiva.
    // Il pannello dice quale molecola costruire e a che punto si e' dell'elenco.
    const formule = Object.keys(note).filter((k) => !k.startsWith('_'));
    let indice = 0;
    const col = ctx.colonna({ larghezza: 0.3 });
    col.aggiungi('Altra molecola ▶', () => apri((indice + 1) % formule.length));
    col.aggiungi('Ricomincia', () => apri(indice));
    const btnSfida = col.aggiungi('Sfida', () => {
      if (modulo.sfida) { modulo.fermaSfida(); btnSfida.imposta('normale', 'Sfida'); apri(indice); }
      else { modulo.avviaSfida(5); btnSfida.imposta('selezionato', 'Sfida: esci'); }
    });
    modulo.alFineSfida = (punti, max) => { ctx.registraPunti(punti, max); btnSfida.imposta('normale', 'Sfida'); };

    function apri(i) {
      indice = i;
      modulo.sfida = null; btnSfida.imposta('normale', 'Sfida');
      modulo.avvia(null, undefined, formule[i]);
      ctx.guida(`<b>Costruisci la molecola (${i + 1} di ${formule.length}).</b> Trascina un atomo e avvicinalo a un altro per legarli; trascina lo sfondo per ruotare, rotella per lo zoom. Visore: grilletto o presa per afferrare.`);
    }

    ctx.interazione = {
      afferrabili: () => modulo.afferrabili,
      alAfferra: (o) => modulo.alAfferra(o),
      alRilascio: (o) => modulo.alRilascio(o),
      schede: [pannello.mesh],
      blocco: (colpito) => modulo.blocco(colpito),   // la molecola intera si prende con la presa laterale
    };
    ctx.vista(new THREE.Vector3(0, 1.5, -0.5), 1.0, 0, 0.4);   // vista desktop: sul banco
    apri(0);
  },

  aggiorna() { modulo?.aggiorna(); },

  chiudi() { modulo?.pulisci(); modulo = null; },
};
