// Lezione "L'acqua e le sue proprieta'" (ex modulo 4 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). La simulazione e' in acqua.js, i testi in acqua.json (dalla bozza di lezione),
// i dati di H, O e S (elettronegativita') in elementi-acqua.json (estratto di tavola.json della tavola periodica, stessa fonte), i modelli 3D (fatti in Blender) in modelli/.
// Nel banco niente pulsanti: ogni esperimento si fa afferrando oggetti, e la guida passo-passo e' nel pannello.
// In basso restano solo i pulsanti per passare da un esperimento all'altro (Ricentra, Menu e Impostazioni sono nella barra della piattaforma).
let acqua = null;

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    // Banco da laboratorio: l'esperimento (scritto per stare a 1 m) si porta a distanza di braccio, sul piano del banco.
    // v1.3 (2026-12-04): scala 0,85 (prima 0,65: oggetti troppo piccoli) e piu' vicino (centro a 50 cm dagli occhi, prima 62).
    // Gli oggetti di uso comune (sapone, brocca, moneta...) hanno misure reali, indipendenti da questa scala (REALE in acqua.js).
    const banco = await ctx.banco({ scala: 0.85, pivot: [0, 1.02, -0.8], zCentro: -0.5 });
    const { ModuloAcqua, VISTE_ACQUA, NOMI_VISTE_ACQUA } = await ctx.importa('./acqua.js');
    const dati = await ctx.leggiJson('acqua.json');
    const tavola = await ctx.leggiJson('elementi-acqua.json');   // solo H, O, S: 1 KB invece di 31
    // Il modulo usa il gruppo della lezione come "scena": a fine lezione basta togliere il gruppo
    acqua = new ModuloAcqua(gruppo, dati, tavola);
    acqua.scalaMondo = banco.scala;   // per dare agli oggetti comuni le loro misure reali
    // Pannello della guida: in alto a sinistra, girato verso lo studente, cosi' non copre il banco
    ctx.pannello({ esistente: acqua.pannello, scala: 0.7 });
    window.__acqua = acqua;   // solo per i test automatici
    await acqua.caricaModelli();   // modelli 3D di Blender (se mancano, resta il disegno semplice)
    acqua.suoni = ctx.audio;
    acqua.vibra = (o, intensita, ms) => ctx.vibra(o, intensita, ms);   // vibrazione del controller che tiene l'oggetto

    // Pulsanti degli esperimenti + Sfida: una colonna a destra del banco, girata verso gli occhi (non copre nulla e non si preme per sbaglio)
    const bottoni = {};
    const col = ctx.colonna({ x: 0.74 });
    VISTE_ACQUA.forEach((v) => { bottoni[v] = col.aggiungi(NOMI_VISTE_ACQUA[v], () => apri(v)); });
    const btnSfida = col.aggiungi('Sfida', () => {
      if (acqua.sfida) { apri(acqua.vistaPrima || 'paradosso'); return; }
      acqua.vistaPrima = acqua.vista; acqua.avviaSfida(6);
      col.scegli(null); btnSfida.imposta('selezionato', 'Esci');
      ctx.guida('<b>L\'acqua · Sfida.</b> Rispondi alle domande: i pallini sopra le risposte mostrano a che punto sei.');
    });
    acqua.alFineSfida = (punti, max) => { ctx.registraPunti(punti, max); btnSfida.imposta('normale', 'Sfida'); };

    // La riga di aiuto del desktop ripete il passo corrente della guida
    let vistaCorrente = 'paradosso';
    acqua.alGuida = (testo, n, tot) => ctx.guida(`<b>L'acqua · ${NOMI_VISTE_ACQUA[vistaCorrente]} (${Math.min(n, tot)}/${tot}).</b> ${testo} Visore: grilletto per prendere gli oggetti.`);

    function apri(vista) {
      vistaCorrente = vista;
      acqua.mostra(true); acqua.avvia(vista);
      col.scegli(bottoni[vista]); btnSfida.imposta('normale', 'Sfida');
      ctx.vista(new THREE.Vector3(0, 1.45, -0.62), 1.0, 0, 0.45);   // vista desktop: dall'alto, sul banco
    }

    ctx.interazione = {
      afferrabili: () => acqua.afferrabili,
      alAfferra: (o) => acqua.alAfferra(o),
      alRilascio: (o) => acqua.alRilascio(o),
      alUsa: (o) => acqua.alUsa(o),        // tasto della presa: goccia dal contagocce, spruzzo di sapone
      premibili: () => acqua.premibili,    // solo le risposte della Sfida
      schede: [acqua.pannello.mesh],
    };
    apri('paradosso');
  },

  aggiorna(t) { acqua?.aggiorna(t); },

  chiudi() { if (acqua?.attivo) acqua.mostra(false); acqua = null; window.__acqua = null; },
};
