// Il suono dell'orchestra: tutto GENERATO IN CODICE con Web Audio (nessun file audio, nessuna licenza da rispettare).
// Ogni sezione dell'orchestra ha un timbro semplice (archi, flauto, corno, contrabbasso) fatto con oscillatori e filtri:
// non imita gli strumenti veri, ma si capisce chi suona cosa. La dinamica (piano/forte) cambia volume E luminosita' del suono.
// Il suono passa dall'Audio condiviso della piattaforma (comune/audio.js): il pulsante Audio e il volume Musica valgono anche qui.

const nomi = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
/** "E4" -> frequenza in Hz (La4 = 440 Hz). */
export function frequenza(nota) {
  const m = /^([A-G]#?)(-?\d)$/.exec(nota);
  if (!m) return 440;
  const midi = 12 * (Number(m[2]) + 1) + nomi[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Timbri: attacco e rilascio (secondi), luminosita' (il filtro taglia sopra `freq * moltiplicatore`: piano = scuro, forte = brillante)
const TIMBRI = {
  archi:  { att: 0.08, rel: 0.16, lum: [2.2, 7.0], vibrato: 7 },
  flauto: { att: 0.06, rel: 0.14, lum: [3.0, 6.0], vibrato: 5 },
  corno:  { att: 0.15, rel: 0.30, lum: [1.4, 4.5], vibrato: 0 },
  basso:  { att: 0.06, rel: 0.14, lum: [2.0, 4.5], vibrato: 0 },
};

export class Sintetizzatore {
  /** `audio` = l'oggetto Audio condiviso (ctx.audio); `sezioni` = brano.sezioni (id, tipo, livello). */
  constructor(audio, sezioni) {
    this.audio = audio;
    this.sezioni = new Map(sezioni.map((s) => [s.id, s]));
    this.ac = null;
    this.vive = new Set();         // note in corso: servono per fermarle o rilasciarle
    this.dinamica = 0.5;
    this.ambienteSilenziato = false;
  }

  /** Crea i nodi audio quando l'audio e' stato sbloccato da un gesto. Si puo' chiamare tutte le volte che si vuole. */
  prepara() {
    if (this.ac) return true;
    const a = this.audio;
    if (!a?.ctx || !a.gMusica) return false;
    const ac = this.ac = a.ctx;
    // Catena: note -> bus della dinamica -> (diretto + riverbero) -> compressore -> volume Musica della piattaforma
    this.comp = ac.createDynamicsCompressor();
    this.comp.threshold.value = -20; this.comp.ratio.value = 4; this.comp.attack.value = 0.01; this.comp.release.value = 0.25;
    this.comp.connect(a.gMusica);
    this.din = ac.createGain(); this.din.gain.value = this._curva(this.dinamica);
    this.din.connect(this.comp);
    // Riverbero da sala: rumore che decade in 1,1 secondi (breve, per non pesare sul visore)
    const conv = ac.createConvolver();
    const n = Math.floor(ac.sampleRate * 1.1), imp = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    conv.buffer = imp;
    this.umido = ac.createGain(); this.umido.gain.value = 0.28;
    this.din.connect(conv); conv.connect(this.umido); this.umido.connect(this.comp);
    // Bus di ogni sezione (il livello relativo e' in brano.json)
    this.bus = new Map();
    for (const s of this.sezioni.values()) { const g = ac.createGain(); g.gain.value = s.livello ?? 0.5; g.connect(this.din); this.bus.set(s.id, g); }
    // Vibrato condiviso: una sola oscillazione lenta che muove l'intonazione di archi e flauti
    this.lfo = ac.createOscillator(); this.lfo.frequency.value = 5.4;
    this.vib = ac.createGain(); this.vib.gain.value = 1;     // il guadagno (in centesimi) e' dato dal timbro, vedi _nota
    this.lfo.connect(this.vib); this.lfo.start();
    this.silenziaAmbiente(true);
    return true;
  }

  /** Spegne (o riaccende) la musica di sottofondo della piattaforma: qui suona l'orchestra. */
  silenziaAmbiente(si) {
    const m = this.audio?.musica;
    if (!m || !this.ac) return;
    m.gain.setTargetAtTime(si ? 0 : 0.22, this.ac.currentTime, 0.1);
    this.ambienteSilenziato = si;
  }

  _curva(d) { return 0.05 + 0.95 * Math.pow(d, 1.7); }

  /** Dinamica 0..1 del direttore: cambia subito anche il volume delle note che stanno suonando. */
  impostaDinamica(d) {
    this.dinamica = d;
    if (this.ac && this.din) this.din.gain.setTargetAtTime(this._curva(d), this.ac.currentTime, 0.08);
  }

  /** Fa suonare una nota. `ritardo` = secondi da adesso, `durata` = secondi, `opz.corona` = nota tenuta fino al colpo di stacco. */
  suona(sezioneId, nota, ritardo, durata, opz = {}) {
    if (!this.prepara() || this.ac.state !== 'running' || !this.audio.musicaAttiva) return;
    const sez = this.sezioni.get(sezioneId), uscita = this.bus.get(sezioneId);
    if (!sez || !uscita || this.vive.size > 36) return;                 // troppe note insieme: meglio saltarne una che far scattare il visore
    const ac = this.ac, T = TIMBRI[sez.tipo] || TIMBRI.archi;
    const f = frequenza(nota), t0 = ac.currentTime + 0.03 + ritardo;
    const att = Math.min(T.att, durata * 0.5), fine = t0 + durata;
    const lum = T.lum[0] + (T.lum[1] - T.lum[0]) * this.dinamica;       // piu' forte = suono piu' brillante
    const filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = Math.min(9000, Math.max(300, f * lum)); filtro.Q.value = 0.6;
    const inv = ac.createGain();
    inv.gain.setValueAtTime(0.0001, t0);
    const vol = opz.volume ?? 1;                                          // < 1: entrata non chiamata
    inv.gain.linearRampToValueAtTime(0.22 * vol, t0 + att);
    inv.gain.setValueAtTime(0.2 * vol, Math.max(t0 + att, fine - 0.02));
    inv.gain.setTargetAtTime(0, fine, T.rel / 3);
    filtro.connect(inv); inv.connect(uscita);

    const oscillatori = [];
    const osc = (tipo, fr, vol, detune = 0) => {
      const o = ac.createOscillator(); o.type = tipo; o.frequency.value = fr; o.detune.value = detune;
      const g = ac.createGain(); g.gain.value = vol;
      o.connect(g); g.connect(filtro);
      if (T.vibrato) { const v = ac.createGain(); v.gain.value = T.vibrato; this.vib.connect(v); v.connect(o.detune); }
      o.start(t0); o.stop(fine + T.rel * 2 + 0.1);
      oscillatori.push(o);
    };
    switch (sez.tipo) {
      case 'flauto': osc('sine', f, 0.8); osc('sine', f * 2, 0.22); osc('triangle', f * 3, 0.06); break;
      case 'corno':  osc('sawtooth', f, 0.45); osc('sine', f, 0.5); break;
      case 'basso':  osc('triangle', f, 0.7); osc('sine', f * 0.5, 0.35); break;
      default:       osc('sawtooth', f, 0.32, -6); osc('sawtooth', f, 0.32, 6); osc('triangle', f * 2, 0.1); break;   // archi: due corde leggermente stonate
    }
    const nota_ = { inv, fine, corona: !!opz.corona, oscillatori };
    this.vive.add(nota_);
    oscillatori[0].onended = () => this.vive.delete(nota_);
  }

  /** Fine della fermata (corona): le note tenute si spengono in un attimo. */
  rilascia() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    for (const n of this.vive) if (n.corona) this._spegni(n, t, 0.06);
  }

  /** Ferma subito tutto (si ricomincia o si esce dalla lezione). */
  fermaTutto() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    for (const n of this.vive) this._spegni(n, t, 0.03);
  }

  /** Spegne una nota in pochi istanti e ferma i suoi oscillatori (non devono restare accesi a pesare sul visore). */
  _spegni(n, t, costante) {
    n.inv.gain.cancelScheduledValues(t); n.inv.gain.setTargetAtTime(0, t, costante);
    for (const o of n.oscillatori) { try { o.stop(t + costante * 8 + 0.05); } catch (e) { /* gia' fermo */ } }
  }

  /** Applauso del pubblico: rumore filtrato con battiti irregolari. `forza` 0..1 (quanto e' piaciuto il concerto). */
  applauso(forza = 0.7, durata = 4.5) {
    if (!this.prepara() || this.ac.state !== 'running' || !this.audio.musicaAttiva) return;
    const ac = this.ac, n = ac.sampleRate, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 0.5;
    const g = ac.createGain(); const t0 = ac.currentTime + 0.05;
    g.gain.setValueAtTime(0, t0);
    for (let t = 0; t < durata; t += 0.045) {      // intensita' a scatti: tanti battimani diversi
      const inviluppo = Math.min(1, t / 0.5) * Math.min(1, (durata - t) / 1.2);
      g.gain.setValueAtTime(forza * 0.5 * inviluppo * (0.3 + 0.7 * Math.random()), t0 + t);
    }
    g.gain.setValueAtTime(0, t0 + durata);
    s.connect(f); f.connect(g); g.connect(this.comp);
    s.start(t0); s.stop(t0 + durata + 0.1);
  }

  /** Alla chiusura della lezione: silenzio e musica di sottofondo della piattaforma di nuovo accesa. */
  chiudi() {
    this.fermaTutto();
    try { this.lfo?.stop(); } catch (e) { /* gia' fermo */ }
    try { this.din?.disconnect(); this.comp?.disconnect(); this.umido?.disconnect(); } catch (e) { /* gia' scollegato */ }
    this.silenziaAmbiente(false);
    this.ac = null;
  }
}
