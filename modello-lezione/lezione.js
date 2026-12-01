// MODELLO DI LEZIONE: copia questa cartella, cambia nome e codice (vedi GUIDA-AUTORI.md) e modifica questo file.
// Una lezione esporta un oggetto con tre funzioni: avvia(ctx), aggiorna(t), chiudi().
// Non crei mai il renderer, i controller, le impostazioni, il pulsante Menu o la rotellina: li mette la piattaforma.
import { PannelloTesto } from 'comune/pannello.js';   // pannelli di testo condivisi

let sfera = null;   // gli oggetti della lezione si tengono in variabili del file, cosi' chiudi() li puo' togliere

export default {
  /** Viene chiamata quando lo studente sceglie la lezione. `ctx` e' il "contesto" con tutto quello che serve. */
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;                 // three.js e il gruppo della lezione: metti qui TUTTI i tuoi oggetti
    const testi = await ctx.leggiJson('testi.json');   // i testi stanno in un JSON, non nel codice

    // 1) Un pannello di testo
    const pannello = new PannelloTesto(1.0, 0.45, 1024);
    pannello.mesh.position.set(0, 1.75, -1.0);
    pannello.imposta([
      { testo: testi.titolo, dimensione: 64, grassetto: true },
      { testo: testi.istruzioni, dimensione: 36, colore: '#9ecbff' },
    ]);
    gruppo.add(pannello.mesh);

    // 2) Una zona e una sfera afferrabile (la sfera e' un oggetto 3D normale di three.js)
    const zona = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshBasicMaterial({ color: 0x3fbf7f }));
    zona.rotation.x = -Math.PI / 2; zona.position.set(0.4, 0.9, -0.7); gruppo.add(zona);
    sfera = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshStandardMaterial({ color: 0x4aa8ff }));
    const casa = new THREE.Vector3(-0.4, 1.1, -0.7);
    sfera.position.copy(casa); gruppo.add(sfera);

    // 3) Un pulsante (ctx.pulsante: testo, larghezza, altezza, posizione, azione)
    ctx.pulsante('Ricomincia', 0.28, 0.12, new THREE.Vector3(0, 0.85, -0.55), () => {
      sfera.position.copy(casa); pannello.imposta([{ testo: testi.titolo, dimensione: 64, grassetto: true }, { testo: testi.istruzioni, dimensione: 36, colore: '#9ecbff' }]);
    }, gruppo, -0.6);

    // 4) Cosa si puo' prendere e cosa succede quando lo si lascia
    ctx.interazione = {
      afferrabili: () => [sfera],
      alAfferra: () => ctx.audio.suono('prendi'),
      alRilascio: (o) => {
        const dentro = o.position.distanceTo(new THREE.Vector3(zona.position.x, o.position.y, zona.position.z)) < 0.2 && Math.abs(o.position.y - zona.position.y) < 0.25;
        pannello.imposta([{ testo: dentro ? testi.giusto : testi.sbagliato, dimensione: 48, grassetto: true, colore: dentro ? '#6fe38a' : '#ff6b6b' }]);
        ctx.audio.suono(dentro ? 'successo' : 'errore');
        if (dentro) ctx.registraStelle(3);   // salva le stelle (0-3) nel browser: compaiono nel menu
        else o.position.copy(casa);
      },
      schede: [pannello.mesh],             // il pannello si puo' spostare con la presa laterale
    };

    // 5) Aiuto per il desktop (in alto) e punto di vista del mouse
    ctx.guida(`<b>${testi.titolo}.</b> Trascina la sfera con il mouse fino alla zona verde.`);
    ctx.vista(new THREE.Vector3(0, 1.2, -0.8), 1.5, 0, 0.15);
  },

  /** Chiamata a ogni fotogramma (t = secondi). Serve solo per animazioni e fisica; puo' essere omessa. */
  aggiorna(t) {
    if (sfera && !sfera.parent) return;
  },

  /** Chiamata quando si torna al menu. Il gruppo della lezione viene tolto dalla piattaforma; qui si azzerano le variabili. */
  chiudi() { sfera = null; },
};
