// Lezione "Costruisci la molecola" (ex modulo 1 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). La simulazione e' in molecole.js, i dati in elementi.json e molecole.json.
import { PannelloTesto } from 'comune/pannello.js';

let modulo = null, apriMolecola = null;
const stelleDa = (punti, max) => (punti >= max * 0.9 ? 3 : punti >= max * 0.6 ? 2 : punti >= max * 0.3 ? 1 : 0);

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
    const pannello = new PannelloTesto(1.0, 0.5, 1280);
    ctx.ambiente.add(pannello.mesh);   // in alto a sinistra, girato verso lo studente: non copre il banco
    pannello.mesh.position.set(-0.34, 1.96, -0.9); pannello.mesh.scale.setScalar(0.9); pannello.mesh.lookAt(0, 1.8, 0);
    modulo = new ModuloMolecole(gruppo, elementi, note, pannello);
    modulo.suoni = ctx.audio;

    // Pulsanti: una scelta di molecole su due file, Ricomincia, Sfida (Ricentra, Menu e rotellina sono nella barra della piattaforma)
    // Pulsanti in una griglia a destra del banco (2 colonne), girati verso gli occhi: non coprono gli atomi
    const bottoni = {};
    const cella = (b, i) => { b.mesh.position.set(0.6 + (i % 2) * 0.2, 2.0 - Math.floor(i / 2) * 0.085, -0.8); b.mesh.lookAt(0, 1.8, 0); return b; };
    Object.keys(note).filter((k) => !k.startsWith('_')).forEach((formula, i) => {
      bottoni[formula] = cella(ctx.pulsante(formula.replace(/\d/g, (c) => '₀₁₂₃₄₅₆₇₈₉'[c]), 0.19, 0.078, new THREE.Vector3(), () => apri(formula), ctx.ambiente), i);
    });
    const nF = Object.keys(bottoni).length;
    cella(ctx.pulsante('Ricomincia', 0.19, 0.078, new THREE.Vector3(), () => modulo.avvia(null), ctx.ambiente), nF);
    const btnSfida = cella(ctx.pulsante('Sfida', 0.19, 0.078, new THREE.Vector3(), () => {
      if (modulo.sfida) { modulo.fermaSfida(); btnSfida.imposta('normale', 'Sfida'); }
      else { modulo.avviaSfida(5); btnSfida.imposta('selezionato', 'Sfida: esci'); for (const b of Object.values(bottoni)) b.imposta('normale'); }
    }, ctx.ambiente), nF + 1);
    modulo.alFineSfida = (punti, max) => { ctx.registraStelle(stelleDa(punti, max)); btnSfida.imposta('normale', 'Sfida'); };

    function apri(formula) {
      for (const [f, b] of Object.entries(bottoni)) b.imposta(f === formula ? 'selezionato' : 'normale');
      modulo.sfida = null; btnSfida.imposta('normale', 'Sfida');
      modulo.avvia(null, undefined, formula);
    }

    apriMolecola = apri;
    ctx.interazione = {
      afferrabili: () => modulo.afferrabili,
      alAfferra: (o) => modulo.alAfferra(o),
      alRilascio: (o) => modulo.alRilascio(o),
      schede: [pannello.mesh],
      blocco: (colpito) => modulo.blocco(colpito),   // la molecola intera si prende con la presa laterale
    };
    ctx.vista(new THREE.Vector3(0, 1.5, -0.5), 1.0, 0, 0.4);   // vista desktop: sul banco
    ctx.guida('<b>Costruisci la molecola.</b> Trascina un atomo e avvicinalo a un altro per legarli; trascina lo sfondo per ruotare, rotella per lo zoom. Visore: grilletto o presa per afferrare.');
    apri('H2O');
  },

  aggiorna() { modulo?.aggiorna(); },

  // Modalita' classe (comune/classe.js): sezione = molecola da costruire (formula, es. H2O)
  statoClasse() { return modulo && !modulo.sfida ? { sezione: modulo.obiettivo ?? null, passo: null, totale: null } : null; },
  vaiClasse({ sezione }) { if (modulo && apriMolecola && sezione && (modulo.sfida || modulo.obiettivo !== sezione)) apriMolecola(sezione); },

  chiudi() { modulo?.pulisci(); modulo = null; apriMolecola = null; },
};
