// MODELLO DI LEZIONE: copia questa cartella, cambia nome e codice (vedi GUIDA-AUTORI.md) e modifica questo file.
// Una lezione esporta un oggetto con tre funzioni: avvia(ctx), aggiorna(t), chiudi().
// Non crei mai il renderer, i controller, le impostazioni, il pulsante Menu o la rotellina: li mette la piattaforma.
import { scrittaSprite } from 'comune/pannello.js';   // scritte brevi sempre rivolte verso chi guarda

let sfera = null;   // gli oggetti della lezione si tengono in variabili del file, cosi' chiudi() li puo' togliere

export default {
  /** Viene chiamata quando lo studente sceglie la lezione. `ctx` e' il "contesto" con tutto quello che serve. */
  async avvia(ctx) {
    const { THREE, gruppo } = ctx;                 // three.js e il gruppo della lezione: metti qui TUTTI gli oggetti dell'esperimento
    const testi = await ctx.leggiJson('testi.json');   // i testi stanno in un JSON, non nel codice

    // 0) Il banco da laboratorio: lo studente e' seduto e l'esperimento sta a portata di mano (vedi GUIDA-AUTORI.md)
    await ctx.banco({ scala: 1, pivot: [0, 0.9, -0.7], sopra: 0.02, zCentro: -0.5 });

    // 1) Il pannello di testo: sta sempre in alto a sinistra del banco, girato verso gli occhi
    const pannello = ctx.pannello({ larghezza: 1.0, altezza: 0.45, px: 1024 });
    const iniziale = () => pannello.imposta([
      { testo: testi.titolo, dimensione: 64, grassetto: true },
      { testo: testi.istruzioni, dimensione: 36, colore: '#9ecbff' },
    ]);
    iniziale();

    // 2) Una zona e una sfera afferrabile (oggetti 3D normali di three.js). Oggetti uguali: stessa geometria e stesso
    //    materiale, cosi' la piattaforma li disegna insieme (vedi comune/istanze.js).
    const zona = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), new THREE.MeshBasicMaterial({ color: 0x3fbf7f }));
    zona.rotation.x = -Math.PI / 2; zona.position.set(0.2, 0.9, -0.7); gruppo.add(zona);
    const scritta = scrittaSprite('qui', { colore: '#3fbf7f', larghezza: 0.12 }); scritta.position.set(0.2, 0.98, -0.7); gruppo.add(scritta);
    sfera = new THREE.Mesh(new THREE.SphereGeometry(0.04, 24, 16), new THREE.MeshStandardMaterial({ color: 0x4aa8ff }));
    const casa = new THREE.Vector3(-0.2, 0.94, -0.7);
    sfera.position.copy(casa); gruppo.add(sfera);

    // 3) I pulsanti: in colonna a destra del banco (pochi! meglio far fare le cose con gli oggetti)
    const col = ctx.colonna();
    col.aggiungi('Ricomincia', () => { sfera.position.copy(casa); iniziale(); });

    // 4) Cosa si puo' prendere e cosa succede quando lo si lascia
    ctx.interazione = {
      afferrabili: () => [sfera],
      alAfferra: () => ctx.audio.suono('prendi'),
      alRilascio: (o) => {
        const dentro = o.position.distanceTo(new THREE.Vector3(zona.position.x, o.position.y, zona.position.z)) < 0.12 && Math.abs(o.position.y - zona.position.y) < 0.15;
        pannello.imposta([{ testo: dentro ? testi.giusto : testi.sbagliato, dimensione: 48, grassetto: true, colore: dentro ? '#6fe38a' : '#ff6b6b' }]);
        ctx.audio.suono(dentro ? 'successo' : 'errore');
        if (dentro) ctx.registraStelle(3);   // salva le stelle (0-3) nel browser: compaiono nel menu
        else o.position.copy(casa);
      },
      schede: [pannello.mesh],             // il pannello si puo' spostare con la presa laterale
    };

    // 5) Aiuto per il desktop (in alto) e punto di vista del mouse
    ctx.guida(`<b>${testi.titolo}.</b> Trascina la sfera con il mouse fino alla zona verde.`);
    ctx.vista(new THREE.Vector3(0, 1.45, -0.55), 1.0, 0, 0.45);   // vista desktop: dall'alto, sul banco
  },

  /** Chiamata a ogni fotogramma (t = secondi). Serve solo per animazioni e fisica; puo' essere omessa. */
  aggiorna(t) {
    if (sfera && !sfera.parent) return;
  },

  /** Chiamata quando si torna al menu. Il gruppo della lezione viene tolto dalla piattaforma; qui si azzerano le variabili. */
  chiudi() { sfera = null; },
};
