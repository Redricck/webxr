// Il suono dell'orchestra con CAMPIONI VERI: una nota registrata ogni tre o quattro semitoni per strumento
// (libreria VSCO 2 Community Edition, licenza CC0), compressa in OGG nella cartella campioni/.
// Le note intermedie si ottengono cambiando di poco la velocita' del campione; le note lunghe (corone) usano un anello.
// Il tempo del direttore non cambia l'intonazione: ogni nota parte quando serve e dura quanto serve.
//
// Il gesto controlla l'ESPRESSIONE di ogni famiglia: oltre al volume generale, archi, legni e ottoni hanno ciascuno
// un proprio volume e una propria brillantezza (gli ottoni "si aprono" nel forte, il flauto resta udibile nel piano).
//
// Se i campioni non si caricano (file mancante, decodifica fallita) suona il Sintetizzatore, da cui questa classe deriva.
import { Sintetizzatore } from './sintetizzatore.js';

// Per ogni famiglia: volume [piano, forte], taglio del filtro in Hz [piano, forte], posizione sinistra/destra delle sezioni
export const FAMIGLIE = {
  archi:  { volume: [0.90, 1.05], taglio: [1600, 14000] },
  legni:  { volume: [1.20, 0.90], taglio: [3200, 15000] },
  ottoni: { volume: [0.50, 1.25], taglio: [800, 9000] },
};
const FAMIGLIA_DI = { archi: 'archi', basso: 'archi', flauto: 'legni', corno: 'ottoni' };
const PANORAMA = { violini1: -0.55, violini2: -0.3, viole: 0.25, violoncelli: 0.5, contrabbassi: 0.65, flauti: -0.05, corni: 0.12 };

const nomi = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
/** "E4" -> numero MIDI (Do centrale C4 = 60). */
export function midi(nota) {
  const m = /^([A-G]#?)(-?\d)$/.exec(nota);
  return m ? 12 * (Number(m[2]) + 1) + nomi[m[1]] : 69;
}

const mescola = (a, b, x) => a + (b - a) * x;
/** Volume e taglio di una famiglia alla dinamica d (0..1). Il taglio varia in modo esponenziale, come l'orecchio. */
export function espressione(famiglia, d) {
  const F = FAMIGLIE[famiglia];
  return { volume: mescola(F.volume[0], F.volume[1], d), taglio: F.taglio[0] * Math.pow(F.taglio[1] / F.taglio[0], d) };
}

export class Orchestrale extends Sintetizzatore {
  /** `base` = indirizzo della cartella dei campioni (finisce con '/'); `versione` = per non usare file vecchi dalla cache. */
  constructor(audio, sezioni, { base, versione = '' } = {}) {
    super(audio, sezioni);
    this.base = base; this.versione = versione;
    this.stato = 'carico';            // carico = sto scaricando/decodificando; campioni = pronti; riserva = suona il sintetizzatore
    this.mappa = null; this.grezzi = null; this.strumenti = null; this.canali = null;
    this.chiuso = false; this.dinEspressa = null;
    this.contaCampioni = 0; this.contaSintesi = 0;
    this.scaricamento = this._scarica();
  }

  /** Scarica la mappa e i file compressi (si puo' fare subito, anche prima che l'audio sia sbloccato). */
  async _scarica() {
    try {
      const url = (f) => `${this.base}${encodeURIComponent(f)}${this.versione ? `?v=${this.versione}` : ''}`;
      const prendi = async (f) => {
        const r = await fetch(url(f));
        if (!r.ok) throw new Error(`${f}: errore ${r.status}`);
        return r;
      };
      const mappa = await (await prendi('campioni.json')).json();
      const file = [...new Set(Object.values(mappa.strumenti).flat().map((c) => c.file))];
      const dati = await Promise.all(file.map(async (f) => [f, await (await prendi(f)).arrayBuffer()]));
      if (this.chiuso) return;
      this.mappa = mappa; this.grezzi = new Map(dati);
    } catch (e) { this._riserva(e); }
  }

  _riserva(errore) {
    if (this.chiuso) return;
    console.warn('Campioni dell\'orchestra non disponibili, suona il sintetizzatore:', errore);
    this.stato = 'riserva'; this.grezzi = null; this.strumenti = null;
  }

  /** Crea i nodi audio (dopo lo sblocco) e, appena i file ci sono, li decodifica. */
  prepara() {
    if (!super.prepara()) return false;
    if (!this.canali) this._creaCanali();
    if (this.grezzi && !this.decodifica) this.decodifica = this._decodifica();
    return true;
  }

  _creaCanali() {
    const ac = this.ac;
    this.famiglie = {};
    for (const nome of Object.keys(FAMIGLIE)) {
      const filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; filtro.Q.value = 0.5;
      const volume = ac.createGain();
      filtro.connect(volume); volume.connect(this.din);                // poi dinamica generale, riverbero e compressore
      this.famiglie[nome] = { filtro, volume };
    }
    this.canali = new Map();
    for (const s of this.sezioni.values()) {
      const g = ac.createGain(); g.gain.value = s.livello ?? 0.5;
      const uscita = this.famiglie[FAMIGLIA_DI[s.tipo] || 'archi'].filtro;
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = PANORAMA[s.id] ?? 0; g.connect(p); p.connect(uscita); }
      else g.connect(uscita);
      this.canali.set(s.id, g);
    }
    this.dinEspressa = null;
    this._esprimi(this.dinamica, true);
  }

  async _decodifica() {
    const ac = this.ac;
    try {
      // Tutti insieme: uno alla volta, a ogni file si aspetterebbe un fotogramma (secondi persi su un visore lento)
      const buffer = new Map(await Promise.all([...this.grezzi].map(async ([f, dati]) => [f, await ac.decodeAudioData(dati.slice(0))])));
      if (this.chiuso) return;
      this.strumenti = new Map(Object.entries(this.mappa.strumenti).map(([nome, lista]) =>
        [nome, lista.map((c) => ({ ...c, buffer: buffer.get(c.file) }))]));
      this.grezzi = null; this.stato = 'campioni';
    } catch (e) { this._riserva(e); }
  }

  impostaDinamica(d) {
    super.impostaDinamica(d);
    this._esprimi(d, false);
  }

  _esprimi(d, subito) {
    if (!this.famiglie || !this.ac) return;
    if (!subito && this.dinEspressa !== null && Math.abs(d - this.dinEspressa) < 0.01) return;   // chiamata a ogni fotogramma
    this.dinEspressa = d;
    const t = this.ac.currentTime;
    for (const [nome, n] of Object.entries(this.famiglie)) {
      const e = espressione(nome, d);
      if (subito) { n.volume.gain.value = e.volume; n.filtro.frequency.value = e.taglio; }
      else { n.volume.gain.setTargetAtTime(e.volume, t, 0.1); n.filtro.frequency.setTargetAtTime(e.taglio, t, 0.1); }
    }
  }

  /** Il campione piu' vicino alla nota chiesta, per lo strumento della sezione. */
  _campione(sezioneId, numero) {
    const lista = this.strumenti?.get(this.mappa.sezioni[sezioneId]);
    if (!lista?.length) return null;
    return lista.reduce((meglio, c) => (Math.abs(c.midi - numero) < Math.abs(meglio.midi - numero) ? c : meglio));
  }

  suona(sezioneId, nota, ritardo, durata, opz = {}) {
    if (!this.prepara() || this.ac.state !== 'running' || !this.audio.musicaAttiva) return;
    const numero = midi(nota), c = this.stato === 'campioni' ? this._campione(sezioneId, numero) : null;
    if (!c) { this.contaSintesi++; super.suona(sezioneId, nota, ritardo, durata, opz); return; }
    const uscita = this.canali.get(sezioneId);
    if (!uscita || this.vive.size > 36) return;
    const ac = this.ac, t0 = ac.currentTime + 0.03 + ritardo, fine = t0 + durata;
    const sorgente = ac.createBufferSource(); sorgente.buffer = c.buffer;
    sorgente.playbackRate.value = Math.pow(2, (numero - c.midi) / 12);
    if (sorgente.detune) sorgente.detune.value = (Math.random() - 0.5) * 8;         // pochi centesimi: due sezioni non suonano identiche
    if (c.fineAnello > c.inizioAnello) { sorgente.loop = true; sorgente.loopStart = c.inizioAnello; sorgente.loopEnd = c.fineAnello; }
    // Inviluppo: attacco piu' secco quando il gesto e' forte, rilascio morbido
    const attacco = Math.min(mescola(0.09, 0.015, this.dinamica), durata * 0.4), rilascio = 0.22;
    const inv = ac.createGain(), v = c.volume ?? 1;
    inv.gain.setValueAtTime(0.0001, t0);
    inv.gain.linearRampToValueAtTime(v, t0 + attacco);
    inv.gain.setValueAtTime(v, Math.max(t0 + attacco, fine - 0.02));
    inv.gain.setTargetAtTime(0, Math.max(t0 + attacco, fine - 0.02) + 0.001, rilascio / 3);
    sorgente.connect(inv); inv.connect(uscita);
    sorgente.start(t0); sorgente.stop(fine + rilascio * 2);
    const voce = { inv, fine, corona: !!opz.corona, oscillatori: [sorgente] };      // stessa forma delle note sintetizzate: rilascia() e fermaTutto() valgono per tutte
    this.vive.add(voce); this.contaCampioni++;
    sorgente.onended = () => { this.vive.delete(voce); inv.disconnect(); };
  }

  /** Per i test: da dove viene il suono. */
  diagnosi() {
    return { suono: this.stato, notePerCampioni: this.contaCampioni, notePerSintesi: this.contaSintesi };
  }

  chiudi() {
    super.chiudi();
    this.chiuso = true;
    if (this.famiglie) for (const n of Object.values(this.famiglie)) n.volume.disconnect();
    this.famiglie = null; this.canali = null; this.strumenti = null; this.grezzi = null; this.mappa = null;     // libera la memoria dei campioni
  }
}
