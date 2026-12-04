// Lezione "Tavola periodica" con la vista "Legami" (ex modulo 2 di scienze-vr), nel formato delle lezioni della piattaforma.
// Interfaccia standard: avvia(ctx), aggiorna(t), chiudi(). tavola.js = tavola e atomo, legami.js = legami covalenti e ionici, dati in tavola.json.
let tavola = null, legami = null, apriLegamiRef = null, chiudiLegamiRef = null;
const stelleDa = (punti, max) => (punti >= max * 0.9 ? 3 : punti >= max * 0.6 ? 2 : punti >= max * 0.3 ? 1 : 0);
const dentro = (o, radice) => { for (let x = o; x; x = x.parent) if (x === radice) return true; return false; };

export default {
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;
    const { ModuloTavola } = await ctx.importa('./tavola.js');
    const { ModuloLegami, CASI } = await ctx.importa('./legami.js');
    const dati = await ctx.leggiJson('tavola.json');
    // I moduli usano il gruppo della lezione come "scena": a fine lezione basta togliere il gruppo
    tavola = new ModuloTavola(gruppo, dati); tavola.suoni = ctx.audio;
    legami = new ModuloLegami(gruppo, dati); legami.suoni = ctx.audio;

    // Pulsanti (Ricentra, Menu e rotellina sono nella barra della piattaforma)
    const inclina = -0.6;
    const btnFamiglie = ctx.pulsante('Famiglie', 0.3, 0.12, new THREE.Vector3(-0.1, 0.85, -0.55), () => {
      if (tavola.sfida) return;
      const cat = tavola.prossimaFamiglia(); btnFamiglie.imposta(cat ? 'selezionato' : 'normale', 'Famiglie');
    }, gruppo, inclina);
    const btnSfida = ctx.pulsante('Sfida', 0.22, 0.12, new THREE.Vector3(0.2, 0.85, -0.55), () => {
      if (tavola.sfida) { tavola.fermaSfida(); btnSfida.imposta('normale', 'Sfida'); }
      else { tavola.avviaSfida(5); btnSfida.imposta('selezionato', 'Esci'); btnFamiglie.imposta('normale', 'Famiglie'); }
    }, gruppo, inclina);
    tavola.alFineSfida = (punti, max) => { ctx.registraStelle(stelleDa(punti, max)); btnSfida.imposta('normale', 'Sfida'); };
    // Vista "Legami": pulsante nella barra + riga di casi sopra la barra
    const btnLegami = ctx.pulsante('Legami', 0.26, 0.12, new THREE.Vector3(-0.42, 0.85, -0.55), () => { if (legami.attivo) chiudiLegami(); else apriLegami('H2'); }, gruppo, inclina);
    const gruppoCasi = new THREE.Group(); gruppo.add(gruppoCasi); gruppoCasi.visible = false;
    const bottoniCasi = {};
    Object.entries(CASI).forEach(([k, c], i) => {
      bottoniCasi[k] = ctx.pulsante(c.formula, 0.19, 0.12, new THREE.Vector3(-0.5 + i * 0.21, 0.99, -0.6), () => apriLegami(k), gruppoCasi, inclina);
    });
    ctx.pulsante('Ricomincia', 0.26, 0.12, new THREE.Vector3(0.62, 0.99, -0.6), () => legami.avvia(legami.caso), gruppoCasi, inclina);

    function apriLegami(caso) {
      tavola.mostra(true);
      for (const o of [tavola.tabella, tavola.atomo, tavola.pannello.mesh]) o.visible = false;
      btnFamiglie.mesh.visible = false; btnSfida.mesh.visible = false; gruppoCasi.visible = true;
      btnLegami.imposta('selezionato', 'Tavola');
      for (const [k, b] of Object.entries(bottoniCasi)) b.imposta(k === caso ? 'selezionato' : 'normale');
      legami.mostra(true); legami.avvia(caso);
      ctx.vista(new THREE.Vector3(0, 1.3, -0.8), 1.2, 0, 0.1);
      ctx.guida('<b>Legami.</b> Prendi gli atomi (nucleo e elettroni esterni arancioni), avvicinali e lasciali: guarda cosa fanno gli elettroni. Scegli il caso con i pulsanti in basso.');
    }
    function chiudiLegami() {
      legami.mostra(false);
      for (const o of [tavola.tabella, tavola.atomo, tavola.pannello.mesh]) o.visible = true;
      btnFamiglie.mesh.visible = true; btnSfida.mesh.visible = true; gruppoCasi.visible = false;
      btnLegami.imposta('normale', 'Legami');
      apriTavola();
    }
    function apriTavola() {
      ctx.vista(new THREE.Vector3(0, 1.55, -1.0), 1.9, 0, 0.1);
      ctx.guida('<b>Tavola periodica.</b> Clicca un elemento per vedere le informazioni e il modello dell\'atomo (gli elettroni esterni sono arancioni). Visore: punta e premi il grilletto.');
    }

    apriLegamiRef = apriLegami; chiudiLegamiRef = chiudiLegami;
    ctx.interazione = {
      afferrabili: () => legami.afferrabili,           // si prendono solo gli atomi della vista Legami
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

  // Modalita' classe (comune/classe.js): sezione = 'tavola' oppure il caso dei Legami (H2, HCl, H2O, NaCl, MgO)
  statoClasse() { return tavola ? { sezione: legami?.attivo ? legami.caso : 'tavola', passo: null, totale: null } : null; },
  vaiClasse({ sezione }) {
    if (!tavola || !apriLegamiRef) return;
    if (sezione === 'tavola') { if (legami.attivo) chiudiLegamiRef(); }
    else if (['H2', 'HCl', 'H2O', 'NaCl', 'MgO'].includes(sezione) && (!legami.attivo || legami.caso !== sezione)) apriLegamiRef(sezione);
  },

  chiudi() { tavola?.mostra(false); legami?.mostra(false); tavola = null; legami = null; apriLegamiRef = chiudiLegamiRef = null; },
};
