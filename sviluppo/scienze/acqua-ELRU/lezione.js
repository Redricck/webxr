// Lezione "L'acqua e le sue proprieta'" (ex modulo 4 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). La simulazione e' in acqua.js, i testi in acqua.json (dalla bozza di lezione), i dati delle elettronegativita' in tavola.json.
let acqua = null;
const stelleDa = (punti, max) => (punti >= max * 0.9 ? 3 : punti >= max * 0.6 ? 2 : punti >= max * 0.3 ? 1 : 0);

const GUIDA = {
  paradosso: 'Perché l\'acqua è liquida e H₂S no? Trascina la manopola rossa (o premi ◀ ▶) per scaldare; "Legami H" spegne i legami a idrogeno.',
  coesione: 'Trascina una molecola fuori dalla goccia e lasciala: guarda i legami a idrogeno.',
  adesione: 'Le molecole vicino al vetro si aggrappano alla parete (linee azzurre) e salgono: menisco concavo.',
  tensione: 'Trascina una molecola: frecce = forze verso le vicine, gialla = risultante. Nella vaschetta appoggia piano la graffetta, poi prova il sapone.',
  moneta: 'Trascina il contagocce sopra la moneta (o premi "Goccia"): conta le gocce prima che trabocchi.',
  capillarita: 'Prima indovina, poi guarda i tubi. Poi trascina tubicino, carta o zolletta dentro la vaschetta.',
};

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    gruppo.position.y = 0.12;   // tutta la lezione leggermente piu' in alto: meno testa piegata in giu' (il pannello resta alla stessa altezza di prima)
    const { ModuloAcqua, VISTE_ACQUA, NOMI_VISTE_ACQUA } = await ctx.importa('./acqua.js');
    const dati = await ctx.leggiJson('acqua.json');
    const tavola = await ctx.leggiJson('tavola.json');
    // Il modulo usa il gruppo della lezione come "scena": a fine lezione basta togliere il gruppo
    acqua = new ModuloAcqua(gruppo, dati, tavola);
    await acqua.caricaModelli();   // modelli 3D di Blender (se mancano, resta il disegno semplice)
    window.__acqua = acqua;   // solo per i test automatici
    acqua.suoni = ctx.audio;
    acqua.vibra = (o, intensita, ms) => ctx.vibra(o, intensita, ms);   // vibrazione del controller che tiene l'oggetto

    // Pulsanti: una fila di viste + Sfida (Ricentra, Menu e rotellina sono nella barra della piattaforma)
    const inclina = -0.6, bottoni = {};
    VISTE_ACQUA.forEach((v, i) => {
      bottoni[v] = ctx.pulsante(NOMI_VISTE_ACQUA[v], 0.22, 0.12, new THREE.Vector3(-0.6 + i * 0.24, 0.99, -0.6), () => apri(v), gruppo, inclina);
    });
    const btnSfida = ctx.pulsante('Sfida', 0.24, 0.12, new THREE.Vector3(0, 0.85, -0.55), () => {
      if (acqua.sfida) { apri(acqua.vistaPrima || 'paradosso'); return; }
      acqua.vistaPrima = acqua.vista; acqua.avviaSfida(6);
      btnSfida.imposta('selezionato', 'Esci'); for (const b of Object.values(bottoni)) b.imposta('normale');
      passo = PERCORSO.length - 1; aggiornaNav();
    }, gruppo, inclina);
    acqua.alFineSfida = (punti, max) => { ctx.registraStelle(stelleDa(punti, max)); btnSfida.imposta('normale', 'Sfida'); };

    // Percorso guidato: Indietro / Avanti scorrono le sei viste e poi la Sfida (ordine della lezione)
    const PERCORSO = [...VISTE_ACQUA, 'sfida'];
    const nomePasso = (p) => (p === 'sfida' ? 'Sfida' : NOMI_VISTE_ACQUA[p]);
    let passo = 0;
    const vai = (p) => {
      passo = Math.max(0, Math.min(PERCORSO.length - 1, p));
      if (PERCORSO[passo] === 'sfida') {
        if (!acqua.sfida) { acqua.vistaPrima = acqua.vista || 'paradosso'; acqua.avviaSfida(6); btnSfida.imposta('selezionato', 'Esci'); for (const b of Object.values(bottoni)) b.imposta('normale'); }
        ctx.guida(`<b>Passo ${passo + 1} di ${PERCORSO.length} · Sfida.</b> Rispondi alle domande: i pallini sopra le risposte mostrano a che punto sei.`);
      } else apri(PERCORSO[passo]);
      aggiornaNav();
    };
    const btnIndietro = ctx.pulsante('◂ Indietro', 0.24, 0.1, new THREE.Vector3(-0.3, 0.85, -0.55), () => vai(passo - 1), gruppo, inclina);
    const btnAvanti = ctx.pulsante('Avanti ▸', 0.3, 0.1, new THREE.Vector3(0.3, 0.85, -0.55), () => vai(passo + 1), gruppo, inclina);
    function aggiornaNav() {
      btnIndietro.imposta(passo === 0 ? 'disattivo' : 'normale', passo === 0 ? '◂' : `◂ ${nomePasso(passo - 1)}`);
      btnAvanti.imposta(passo === PERCORSO.length - 1 ? 'disattivo' : 'normale', passo === PERCORSO.length - 1 ? 'Fine' : `${nomePasso(passo + 1)} ▸`);
    }

    function apri(vista) {
      passo = Math.max(0, PERCORSO.indexOf(vista)); aggiornaNav();
      acqua.mostra(true); acqua.avvia(vista);
      for (const [v, b] of Object.entries(bottoni)) b.imposta(v === vista ? 'selezionato' : 'normale');
      btnSfida.imposta('normale', 'Sfida');
      ctx.vista(new THREE.Vector3(0, 1.37, -0.85), 1.3, 0, 0.14);
      ctx.guida(`<b>Passo ${passo + 1} di ${PERCORSO.length} · ${NOMI_VISTE_ACQUA[vista]}.</b> ${GUIDA[vista]} Visore: grilletto per prendere e premere.`);
    }

    ctx.interazione = {
      afferrabili: () => acqua.afferrabili,
      alAfferra: (o) => acqua.alAfferra(o),
      alRilascio: (o) => acqua.alRilascio(o),
      premibili: () => acqua.premibili,    // pulsanti propri del modulo (Perche'?, risposte, manopola, contagocce...)
      schede: [acqua.pannello.mesh],
    };
    apri('paradosso');
  },

  aggiorna(t) { acqua?.aggiorna(t); },

  chiudi() { if (acqua?.attivo) acqua.mostra(false); acqua = null; },
};
