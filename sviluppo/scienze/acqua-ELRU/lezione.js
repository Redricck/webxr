// Lezione "L'acqua e le sue proprieta'" (ex modulo 4 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). La simulazione e' in acqua.js, i testi in acqua.json (dalla bozza di lezione),
// i dati delle elettronegativita' in tavola.json, i modelli 3D (fatti in Blender) in modelli/.
// Nel banco niente pulsanti: ogni esperimento si fa afferrando oggetti, e la guida passo-passo e' nel pannello.
// In basso restano solo i pulsanti per passare da un esperimento all'altro (Ricentra, Menu e Impostazioni sono nella barra della piattaforma).
let acqua = null, apriVista = null;
const stelleDa = (punti, max) => (punti >= max * 0.9 ? 3 : punti >= max * 0.6 ? 2 : punti >= max * 0.3 ? 1 : 0);

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    // Banco da laboratorio: l'esperimento (scritto per stare a 1 m) si porta a distanza di braccio, sul piano del banco.
    // v1.3 (2026-12-04): scala 0,85 (prima 0,65: oggetti troppo piccoli) e piu' vicino (centro a 50 cm dagli occhi, prima 62).
    // Gli oggetti di uso comune (sapone, brocca, moneta...) hanno misure reali, indipendenti da questa scala (REALE in acqua.js).
    const banco = await ctx.banco({ scala: 0.85, pivot: [0, 1.02, -0.8], zCentro: -0.5 });
    const { ModuloAcqua, VISTE_ACQUA, NOMI_VISTE_ACQUA } = await ctx.importa('./acqua.js');
    const dati = await ctx.leggiJson('acqua.json');
    const tavola = await ctx.leggiJson('tavola.json');
    // Il modulo usa il gruppo della lezione come "scena": a fine lezione basta togliere il gruppo
    acqua = new ModuloAcqua(gruppo, dati, tavola);
    acqua.scalaMondo = banco.scala;   // per dare agli oggetti comuni le loro misure reali
    // Pannello della guida: in alto a sinistra, girato verso lo studente, cosi' non copre il banco
    const pm = acqua.pannello.mesh; ctx.ambiente.add(pm);
    pm.position.set(-0.34, 1.96, -0.9); pm.scale.setScalar(0.7); pm.lookAt(0, 1.8, 0);
    window.__acqua = acqua;   // solo per i test automatici
    await acqua.caricaModelli();   // modelli 3D di Blender (se mancano, resta il disegno semplice)
    acqua.suoni = ctx.audio;
    acqua.vibra = (o, intensita, ms) => ctx.vibra(o, intensita, ms);   // vibrazione del controller che tiene l'oggetto

    // Pulsanti degli esperimenti + Sfida: una colonna a destra del banco, girata verso gli occhi (non copre nulla e non si preme per sbaglio)
    const bottoni = {};
    const colonna = (b, i) => { b.mesh.position.set(0.74, 2.0 - i * 0.085, -0.8); b.mesh.lookAt(0, 1.8, 0); return b; };
    VISTE_ACQUA.forEach((v, i) => {
      bottoni[v] = colonna(ctx.pulsante(NOMI_VISTE_ACQUA[v], 0.32, 0.078, new THREE.Vector3(), () => apri(v), ctx.ambiente), i);
    });
    const btnSfida = colonna(ctx.pulsante('Sfida', 0.32, 0.078, new THREE.Vector3(), () => {
      if (acqua.sfida) { apri(acqua.vistaPrima || 'paradosso'); return; }
      acqua.vistaPrima = acqua.vista; acqua.avviaSfida(6);
      btnSfida.imposta('selezionato', 'Esci'); for (const b of Object.values(bottoni)) b.imposta('normale');
      ctx.guida('<b>L\'acqua · Sfida.</b> Rispondi alle domande: i pallini sopra le risposte mostrano a che punto sei.');
    }, ctx.ambiente), VISTE_ACQUA.length);
    acqua.alFineSfida = (punti, max) => { ctx.registraStelle(stelleDa(punti, max)); btnSfida.imposta('normale', 'Sfida'); };

    // La riga di aiuto del desktop ripete il passo corrente della guida
    let vistaCorrente = 'paradosso';
    acqua.alGuida = (testo, n, tot) => ctx.guida(`<b>L'acqua · ${NOMI_VISTE_ACQUA[vistaCorrente]} (${Math.min(n, tot)}/${tot}).</b> ${testo} Visore: grilletto per prendere gli oggetti.`);

    function apri(vista) {
      vistaCorrente = vista; apriVista = apri;
      acqua.mostra(true); acqua.avvia(vista);
      for (const [v, b] of Object.entries(bottoni)) b.imposta(v === vista ? 'selezionato' : 'normale');
      btnSfida.imposta('normale', 'Sfida');
      ctx.vista(new THREE.Vector3(0, 1.45, -0.62), 1.0, 0, 0.45);   // vista desktop: dall'alto, sul banco
    }

    ctx.interazione = {
      afferrabili: () => acqua.afferrabili,
      alAfferra: (o) => acqua.alAfferra(o),
      alRilascio: (o) => acqua.alRilascio(o),
      premibili: () => acqua.premibili,    // solo le risposte della Sfida
      schede: [acqua.pannello.mesh],
    };
    apri('paradosso');
  },

  aggiorna(t) { acqua?.aggiorna(t); },

  // Modalita' classe (comune/classe.js): il docente sceglie l'esperimento (sezione) e il passo; qui si dice e si porta lo studente li'.
  statoClasse() {
    if (!acqua) return null;
    if (acqua.sfida) return { sezione: 'sfida', sezioneNome: 'Sfida', passo: null, totale: null };
    const passi = acqua._passi(acqua.vista);
    return { sezione: acqua.vista, sezioneNome: acqua.vista, passo: acqua.passoIdx, totale: passi ? passi.length : null };
  },
  vaiClasse({ sezione, passo }) {
    if (!acqua || !apriVista || !['paradosso', 'coesione', 'adesione', 'tensione', 'moneta', 'capillarita'].includes(sezione)) return;
    if (acqua.sfida || acqua.vista !== sezione) apriVista(sezione);   // un'altra vista o la sfida in corso: si apre l'esperimento
    const n = acqua._passi(sezione).length;
    if (passo != null && passo !== acqua.passoIdx) { acqua.passoIdx = Math.max(0, Math.min(n, passo)); acqua._pannello(); }   // passo n = esperimento completato
  },

  chiudi() { if (acqua?.attivo) acqua.mostra(false); acqua = null; apriVista = null; window.__acqua = null; },
};
