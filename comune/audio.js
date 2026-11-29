// Audio condiviso: musica ambient di sottofondo ed effetti sonori, tutto GENERATO IN CODICE con Web Audio
// (nessun file audio, nessuna licenza da rispettare, niente da scaricare).
// Il browser permette l'audio solo dopo un gesto dell'utente: chiamare `sblocca()` da un clic/pressione.
export class Audio {
  constructor() {
    this.ctx = null;
    this.musicaAttiva = true;        // il pulsante "Audio" accende/spegne musica ed effetti
    this.volMusica = 0.6;            // 0-1, regolabili dalle impostazioni
    this.volEffetti = 0.8;
    this._avviata = false;
  }

  /** Crea/riattiva l'audio (da chiamare dentro un gesto dell'utente). Sicura da chiamare piu' volte. */
  sblocca() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = this.musicaAttiva ? 1 : 0;
        this.master.connect(this.ctx.destination);
        // Catena: musica -> gMusica (volume utente) -> master; effetti -> gEffetti (volume utente) -> master
        this.gMusica = this.ctx.createGain(); this.gMusica.gain.value = this.volMusica; this.gMusica.connect(this.master);
        this.gEffetti = this.ctx.createGain(); this.gEffetti.gain.value = this.volEffetti; this.gEffetti.connect(this.master);
        this.musica = this.ctx.createGain(); this.musica.gain.value = 0.22;   // la musica resta bassa, sotto gli effetti
        // Eco morbido per dare spazio ai suoni (ritardo con retroazione)
        const ritardo = this.ctx.createDelay(1.0); ritardo.delayTime.value = 0.42;
        const retro = this.ctx.createGain(); retro.gain.value = 0.38;
        ritardo.connect(retro); retro.connect(ritardo);
        this.musica.connect(this.gMusica); this.musica.connect(ritardo); ritardo.connect(this.gMusica);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this._avviata) { this._avviata = true; this._avviaMusica(); }
    } catch (e) { /* audio non disponibile: l'app funziona lo stesso */ }
  }

  /** Accende o spegne tutto l'audio. Restituisce il nuovo stato. */
  alterna() { return this.impostaAttivo(!this.musicaAttiva); }

  impostaAttivo(si) {
    this.musicaAttiva = !!si;
    if (this.ctx) {
      this.master.gain.setTargetAtTime(this.musicaAttiva ? 1 : 0, this.ctx.currentTime, 0.15);
      if (this.musicaAttiva && this.ctx.state === 'suspended') this.ctx.resume();
    }
    return this.musicaAttiva;
  }

  /** Volumi da 0 a 1. Si possono impostare anche prima che l'audio sia sbloccato. */
  impostaVolumi(musica, effetti) {
    this.volMusica = musica; this.volEffetti = effetti;
    if (this.ctx) {
      this.gMusica.gain.setTargetAtTime(musica, this.ctx.currentTime, 0.1);
      this.gEffetti.gain.setTargetAtTime(effetti, this.ctx.currentTime, 0.1);
    }
  }

  // ---------- Musica: pad lento che cambia accordo + campanelle casuali ----------

  _avviaMusica() {
    // Accordi (Hz): La minore 9, Fa maggiore 7, Do maggiore, Sol maggiore: calmi, adatti allo studio
    const accordi = [
      [110.0, 164.81, 220.0, 261.63, 329.63],
      [87.31, 130.81, 174.61, 220.0, 329.63],
      [130.81, 196.0, 261.63, 329.63, 392.0],
      [98.0, 146.83, 196.0, 246.94, 392.0],
    ];
    const pentatonica = [440.0, 523.25, 587.33, 659.25, 783.99, 880.0];   // La minore pentatonica
    let i = 0;
    const cambia = () => {
      if (!this.ctx) return;
      this._pad(accordi[i % accordi.length], 14);
      i++;
    };
    cambia();
    this._timerPad = setInterval(cambia, 10000);       // gli accordi si sovrappongono (dissolvenze lunghe)
    const campanella = () => {
      if (this.ctx && this.musicaAttiva) {
        this._nota(pentatonica[Math.floor(Math.random() * pentatonica.length)], 0, 3.2, 'sine', 0.35, this.musica);
      }
      this._timerCamp = setTimeout(campanella, 3000 + Math.random() * 5000);
    };
    this._timerCamp = setTimeout(campanella, 4000);
  }

  /** Un accordo di "pad": onde dolci con attacco e rilascio lenti, filtrate. */
  _pad(freqs, durata) {
    const t = this.ctx.currentTime;
    const filtro = this.ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900;
    filtro.connect(this.musica);
    for (const f of freqs) {
      const o = this.ctx.createOscillator(); o.type = Math.random() < 0.5 ? 'sine' : 'triangle';
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);   // leggerissima stonatura: suono piu' caldo
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + 4);
      g.gain.setValueAtTime(0.07, t + durata - 5);
      g.gain.linearRampToValueAtTime(0, t + durata);
      o.connect(g); g.connect(filtro);
      o.start(t); o.stop(t + durata + 0.1);
    }
  }

  // ---------- Effetti sonori ----------

  /** Una nota con attacco rapido e caduta esponenziale. inizio in secondi da adesso. */
  _nota(freq, inizio, durata, tipo = 'sine', vol = 0.2, uscita = null, freqFine = null) {
    const t = this.ctx.currentTime + inizio;
    const o = this.ctx.createOscillator(); o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    if (freqFine) o.frequency.exponentialRampToValueAtTime(freqFine, t + durata);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durata);
    o.connect(g); g.connect(uscita || this.gEffetti);
    o.start(t); o.stop(t + durata + 0.05);
  }

  /** Riproduce un effetto: 'click', 'prendi', 'legame', 'errore', 'successo', 'tick', 'aggancio', 'goccia', 'splash', 'bolle'. */
  suono(nome) {
    if (!this.ctx || !this.musicaAttiva || this.ctx.state !== 'running') return;
    switch (nome) {
      case 'click':    this._nota(880, 0, 0.08, 'sine', 0.18); break;
      case 'tick':     this._nota(660, 0, 0.06, 'triangle', 0.14); break;
      case 'prendi':   this._nota(330, 0, 0.09, 'triangle', 0.16, null, 440); break;
      case 'legame':   this._nota(523.25, 0, 0.16, 'triangle', 0.2); this._nota(783.99, 0.09, 0.22, 'triangle', 0.2); break;
      case 'aggancio': this._nota(392, 0, 0.12, 'triangle', 0.2); this._nota(587.33, 0.07, 0.2, 'sine', 0.18); break;
      case 'errore':   this._nota(200, 0, 0.28, 'sawtooth', 0.1, null, 120); break;
      case 'goccia':   this._nota(1400, 0, 0.09, 'sine', 0.16, null, 500); break;              // goccia che cade
      case 'splash':   [700, 520, 390, 300].forEach((f, k) => this._nota(f, k * 0.04, 0.18, 'triangle', 0.12, null, f * 0.6)); break;
      case 'bolle':    [500, 760, 620, 900].forEach((f, k) => this._nota(f, k * 0.07, 0.07, 'sine', 0.12, null, f * 1.6)); break;   // bollicine
      case 'successo': [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => this._nota(f, k * 0.12, 0.5, 'triangle', 0.2)); break;
    }
  }
}
