// Lezione "Tavola periodica" con la vista "Legami" (ex modulo 2 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). tavola.js = tavola e atomo, legami.js = legami covalenti e ionici, dati in tavola.json.
let tavola = null, legami = null;
const dentro = (o, radice) => { for (let x = o; x; x = x.parent) if (x === radice) return true; return false; };

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    const { ModuloTavola } = await ctx.importa('./tavola.js');
    const { ModuloLegami, CASI } = await ctx.importa('./legami.js');
    const dati = await ctx.leggiJson('tavola.json');
    // Al banco da seduti (come le altre lezioni di scienze). Scala 1 e nessuno spostamento: la tavola e' un grande cartellone
    // appeso dietro il banco; il modello dell'atomo, il pannello e gli atomi dei Legami stanno sul piano, a portata di mano.
    const banco = await ctx.banco({ scala: 1, pivot: [0, 1.36, -0.6], sopra: 0, zCentro: -0.6 });
    const piano = banco.BANCO.y;
    // I moduli usano il gruppo della lezione come "scena": a fine lezione basta togliere il gruppo
    tavola = new ModuloTavola(gruppo, dati); tavola.suoni = ctx.audio;
    legami = new ModuloLegami(gruppo, dati); legami.suoni = ctx.audio;
    legami.yAtomi = piano + 0.2; legami.zAtomi = -0.6;
    tavola.tabella.position.y = 2.05;                                     // cartellone alzato: il banco non ne copre la parte bassa
    tavola.atomo.position.set(0.22, piano + 0.2, -0.58); tavola.atomo.rotation.x = -0.2; tavola.atomo.scale.setScalar(0.6);
    ctx.pannello({ esistente: tavola.pannello, scala: 0.55, pos: [-0.52, piano + 0.3, -0.66] });   // informazioni: a sinistra, sul banco
    ctx.pannello({ esistente: legami.pannello, scala: 0.8 });

    // Pulsanti nella colonna a destra del banco, come nelle altre lezioni (Ricentra, Menu e rotellina sono nella barra della piattaforma)
    const colTavola = ctx.colonna({ x: 0.66, y: 1.76, z: -0.7, larghezza: 0.26 });
    const btnFamiglie = colTavola.aggiungi('Famiglie', () => {
      if (tavola.sfida) return;
      const cat = tavola.prossimaFamiglia(); btnFamiglie.imposta(cat ? 'selezionato' : 'normale', 'Famiglie');
    });
    const btnSfida = colTavola.aggiungi('Sfida', () => {
      if (tavola.sfida) { tavola.fermaSfida(); btnSfida.imposta('normale', 'Sfida'); }
      else { tavola.avviaSfida(5); btnSfida.imposta('selezionato', 'Esci'); btnFamiglie.imposta('normale', 'Famiglie'); }
    });
    tavola.alFineSfida = (punti, max) => { ctx.registraPunti(punti, max); btnSfida.imposta('normale', 'Sfida'); };
    colTavola.aggiungi('Legami', () => apriLegami('H2'));
    // Vista "Legami": i casi, Ricomincia e il ritorno alla tavola, nella stessa colonna (al posto dei pulsanti della tavola)
    const colLegami = ctx.colonna({ x: 0.56, y: 1.8, z: -0.7, colonne: 2, larghezza: 0.2, passoX: 0.21 });
    const bottoniCasi = {};
    Object.entries(CASI).forEach(([k, c]) => { bottoniCasi[k] = colLegami.aggiungi(c.formula, () => apriLegami(k)); });
    colLegami.aggiungi('Ricomincia', () => legami.avvia(legami.caso));
    colLegami.aggiungi('◀ Tavola', () => chiudiLegami());
    const mostraColonna = (col, si) => { for (const b of col.pulsanti) b.mesh.visible = si; };
    mostraColonna(colLegami, false);

    function apriLegami(caso) {
      tavola.mostra(true);
      for (const o of [tavola.tabella, tavola.atomo, tavola.pannello.mesh]) o.visible = false;
      mostraColonna(colTavola, false); mostraColonna(colLegami, true);
      colLegami.scegli(bottoniCasi[caso], Object.values(bottoniCasi));
      legami.mostra(true); legami.avvia(caso);
      ctx.vista(new THREE.Vector3(0, piano + 0.15, -0.6), 1.0, 0, 0.4);
      ctx.guida('<b>Legami.</b> Prendi gli atomi (nucleo e elettroni esterni arancioni), avvicinali e lasciali: guarda cosa fanno gli elettroni. Scegli il caso con i pulsanti a destra.');
    }
    function chiudiLegami() {
      legami.mostra(false);
      for (const o of [tavola.tabella, tavola.atomo, tavola.pannello.mesh]) o.visible = true;
      mostraColonna(colTavola, true); mostraColonna(colLegami, false);
      apriTavola();
    }
    function apriTavola() {
      ctx.vista(new THREE.Vector3(0, 1.85, -0.9), 1.6, 0, 0.1);
      ctx.guida('<b>Tavola periodica.</b> Clicca un elemento per vedere le informazioni e il modello dell\'atomo (gli elettroni esterni sono arancioni). Visore: punta e premi il grilletto.');
    }

    ctx.interazione = {
      afferrabili: () => (legami.attivo ? legami.afferrabili : [tavola.atomo]),   // Legami: gli atomi; tavola: il modello dell'atomo (anche col grilletto)
      alAfferra: (o) => legami.alAfferra(o),
      alRilascio: (o) => legami.alRilascio(o),
      premibili: () => tavola.celle,                   // anche le caselle si premono col raggio
      schede: [tavola.pannello.mesh],
      blocchi: [tavola.tabella, tavola.atomo],         // tutta la tavola e il modello dell'atomo si spostano con la presa laterale
      grandi: () => [tavola.atomo],
      blocco: (colpito) => (dentro(colpito, tavola.atomo) ? { oggetto: tavola.atomo, scalabile: true, avvicina: 0.35 } : null),   // l'atomo si avvicina alla mano
    };
    tavola.mostra(true);
    btnSfida.imposta('normale', 'Sfida'); btnFamiglie.imposta('normale', 'Famiglie');
    apriTavola();
  },

  aggiorna(t) { tavola?.aggiorna(t); legami?.aggiorna(t); },

  chiudi() { tavola?.mostra(false); legami?.mostra(false); tavola = null; legami = null; },
};
