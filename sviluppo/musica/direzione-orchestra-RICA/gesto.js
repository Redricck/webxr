// Riconoscimento del gesto del direttore d'orchestra.
// Dal moto VERTICALE della punta della bacchetta ricava:
//   - i battiti: il punto piu' basso di ogni "colpo" (in musica si chiama "ictus");
//   - il tempo (battiti al minuto) dall'intervallo tra due battiti;
//   - la dinamica (piano / forte) dall'ampiezza del gesto: gesto piccolo = piano, gesto largo = forte.
// E' solo calcolo: niente 3D e niente audio, quindi si puo' provare anche fuori dal browser.

const limita = (x, a, b) => Math.min(b, Math.max(a, x));

export class RiconoscitoreGesto {
  /** Le soglie sono in metri e secondi; si possono cambiare passando un oggetto con le sole voci da modificare. */
  constructor(soglie = {}) {
    this.s = Object.assign({
      discesa: 0.2,          // velocita' di discesa (m/s) oltre la quale inizia un colpo
      risalita: 0.12,        // velocita' di risalita (m/s) che segna il punto piu' basso: li' c'e' il battito
      ampiezzaMin: 0.06,     // un colpo piu' piccolo di 6 cm non conta (tremolio della mano)
      distanzaMin: 0.22,     // due battiti non possono stare a meno di 0,22 s (piu' di 270 al minuto)
      ampPiano: 0.07,        // ampiezza (m) che corrisponde alla dinamica 0 (pianissimo)
      ampForte: 0.38,        // ampiezza (m) che corrisponde alla dinamica 1 (fortissimo)
      tauVelocita: 0.04,     // levigatura della velocita' (s): toglie il tremolio ma non rallenta il battito
      intervalloMin: 0.30,   // tempi validi: da 200 a 30 battiti al minuto
      intervalloMax: 2.0,
    }, soglie);
    this.azzera();
  }

  azzera() {
    this.fase = 'su';        // 'su' = mano che sale (o ferma), 'giu' = mano che scende verso il battito
    this.yPrec = null; this.tPrec = 0; this.vel = 0;
    this.maxY = 0; this.minY = 0; this.tGiu = 0;
    this.ultimo = -Infinity;       // istante dell'ultimo battito
    this.bpm = null;               // tempo stimato (battiti/min), levigato
    this.dinamica = null;          // dinamica stimata 0..1, levigata
  }

  /**
   * Da chiamare a ogni fotogramma con il tempo `t` (secondi) e l'altezza `y` (metri) della punta della bacchetta.
   * Restituisce un battito `{ t, ampiezza, intervallo, bpmIst, bpm, dinamica, dinamicaIst }` oppure null.
   */
  aggiorna(t, y) {
    if (this.yPrec === null || t - this.tPrec > 0.3) {   // primo dato, oppure il tracciamento si e' interrotto
      this.yPrec = y; this.tPrec = t; this.vel = 0; this.maxY = y; this.fase = 'su';
      return null;
    }
    const dt = t - this.tPrec;
    if (dt <= 1e-4) return null;
    const v = (y - this.yPrec) / dt;
    this.vel += (v - this.vel) * Math.min(1, dt / this.s.tauVelocita);
    this.yPrec = y; this.tPrec = t;

    if (this.fase === 'su') {
      if (y > this.maxY) this.maxY = y;                                  // tengo il punto piu' alto raggiunto
      if (this.vel < -this.s.discesa && this.maxY - y > 0.02) { this.fase = 'giu'; this.minY = y; this.tGiu = t; }
    } else {
      if (y < this.minY) this.minY = y;                                  // punto piu' basso
      if (this.vel > this.s.risalita) {                                  // la mano ha ripreso a salire: il battito e' avvenuto
        const ampiezza = this.maxY - this.minY;
        this.fase = 'su';
        if (ampiezza >= this.s.ampiezzaMin && t - this.ultimo >= this.s.distanzaMin) {
          this.maxY = y;
          return this.registraBattito(t, ampiezza);
        }                                                                 // gesto troppo piccolo: ignorato (maxY resta)
      } else if (t - this.tGiu > 1.0) { this.fase = 'su'; this.maxY = y; }   // discesa troppo lenta: non e' un colpo
    }
    return null;
  }

  /** Registra un battito all'istante t con l'ampiezza data (usata anche dalla tastiera, che non ha un gesto). */
  registraBattito(t, ampiezza) {
    const dist = t - this.ultimo;
    const valido = Number.isFinite(dist) && dist >= this.s.intervalloMin && dist <= this.s.intervalloMax;
    const bpmIst = valido ? 60 / dist : null;
    if (valido) this.bpm = this.bpm === null ? bpmIst : this.bpm * 0.4 + bpmIst * 0.6;
    else if (dist > this.s.intervalloMax) this.bpm = null;               // pausa lunga: si riparte da zero
    const dinamicaIst = limita((ampiezza - this.s.ampPiano) / (this.s.ampForte - this.s.ampPiano), 0, 1);
    this.dinamica = this.dinamica === null ? dinamicaIst : this.dinamica * 0.4 + dinamicaIst * 0.6;
    this.ultimo = t;
    return { t, ampiezza, intervallo: valido ? dist : null, bpmIst, bpm: this.bpm, dinamica: this.dinamica, dinamicaIst };
  }
}
