// Lezione "Costruisci la molecola" (ex modulo 1 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). La simulazione e' in molecole.js, i dati in elementi.json e molecole.json.
import { PannelloTesto } from 'comune/pannello.js';

let modulo = null;
const stelleDa = (punti, max) => (punti >= max * 0.9 ? 3 : punti >= max * 0.6 ? 2 : punti >= max * 0.3 ? 1 : 0);

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    const { ModuloMolecole } = await ctx.importa('./molecole.js');
    const elementi = await ctx.leggiJson('elementi.json');
    const note = await ctx.leggiJson('molecole.json');

    // Pannello del riscontro (davanti e sopra gli atomi). Il modulo usa il gruppo della lezione come "scena".
    const pannello = new PannelloTesto(1.0, 0.5, 1280);
    pannello.mesh.position.set(0, 1.8, -1.0);
    gruppo.add(pannello.mesh);
    modulo = new ModuloMolecole(gruppo, elementi, note, pannello);
    modulo.suoni = ctx.audio;

    // Pulsanti: una scelta di molecole su due file, Ricomincia, Sfida (Ricentra, Menu e rotellina sono nella barra della piattaforma)
    const inclina = -0.6, bottoni = {};
    Object.keys(note).filter((k) => !k.startsWith('_')).forEach((formula, i) => {
      const riga = i < 5 ? 0 : 1, col = i % 5;   // due file di 5 pulsanti
      bottoni[formula] = ctx.pulsante(formula.replace(/\d/g, (c) => '₀₁₂₃₄₅₆₇₈₉'[c]), 0.18, 0.12,
        new THREE.Vector3(-0.55 + col * 0.2, 0.85 + riga * 0.14, -0.55 - riga * 0.05), () => apri(formula), gruppo, inclina);
    });
    ctx.pulsante('Ricomincia', 0.28, 0.12, new THREE.Vector3(0.5, 0.85, -0.55), () => modulo.avvia(null), gruppo, inclina);
    const btnSfida = ctx.pulsante('Sfida', 0.24, 0.12, new THREE.Vector3(0.52, 0.99, -0.6), () => {
      if (modulo.sfida) { modulo.fermaSfida(); btnSfida.imposta('normale', 'Sfida'); }
      else { modulo.avviaSfida(5); btnSfida.imposta('selezionato', 'Sfida: esci'); for (const b of Object.values(bottoni)) b.imposta('normale'); }
    }, gruppo, inclina);
    modulo.alFineSfida = (punti, max) => { ctx.registraStelle(stelleDa(punti, max)); btnSfida.imposta('normale', 'Sfida'); };

    function apri(formula) {
      for (const [f, b] of Object.entries(bottoni)) b.imposta(f === formula ? 'selezionato' : 'normale');
      modulo.sfida = null; btnSfida.imposta('normale', 'Sfida');
      modulo.avvia(null, undefined, formula);
    }

    ctx.interazione = {
      afferrabili: () => modulo.afferrabili,
      alAfferra: (o) => modulo.alAfferra(o),
      alRilascio: (o) => modulo.alRilascio(o),
      schede: [pannello.mesh],
      blocco: (colpito) => modulo.blocco(colpito),   // la molecola intera si prende con la presa laterale
    };
    ctx.vista(new THREE.Vector3(0, 1.3, -0.7), 1.35, 0, 0.23);
    ctx.guida('<b>Costruisci la molecola.</b> Trascina un atomo e avvicinalo a un altro per legarli; trascina lo sfondo per ruotare, rotella per lo zoom. Visore: grilletto o presa per afferrare.');
    apri('H2O');
  },

  aggiorna() { modulo?.aggiorna(); },

  chiudi() { modulo?.pulisci(); modulo = null; },
};
