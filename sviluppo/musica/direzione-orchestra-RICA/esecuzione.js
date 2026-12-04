// L'esecuzione del brano: l'orchestra SEGUE il direttore.
// Qui non c'e' ne' audio ne' grafica: la classe tiene la posizione nel brano (in battiti), la velocita' (il tempo
// dato dal direttore), il punteggio, e dice a chi la usa quali note far suonare (callback `suona`).
// Si puo' provare fuori dal browser (vedi strumenti/test-xr o un piccolo script di prova).
//
// Stati:
//   attesa  = aspetta il primo colpo di bacchetta
//   conta   = ha visto un colpo; il SECONDO colpo da' il tempo e fa partire l'orchestra
//   suona   = l'orchestra suona seguendo i battiti
//   ferma   = il direttore ha smesso di battere: l'orchestra rallenta e aspetta
//   corona  = fermata (corona): l'accordo e' tenuto finche' il direttore non da' il colpo di stacco
//   finale  = brano finito

const limita = (x, a, b) => Math.min(b, Math.max(a, x));
const EPS = 1e-6;

export class Esecuzione {
  /**
   * @param brano  contenuto di brano.json
   * @param cb     { suona(sezione, nota, ritardoSec, durataSec), rilascia(), evento(nome, dati) }
   */
  constructor(brano, cb = {}) {
    this.brano = brano;
    this.cb = Object.assign({ suona() {}, rilascia() {}, evento() {} }, cb);
    this.voci = brano.voci.map((v) => ({ sezione: v.sezione, note: [...v.note].sort((a, b) => a[1] - b[1]), idx: 0 }));
    this.coroni = brano.coroni || [];
    this.lunghezza = brano.lunghezzaBattiti;
    this.legati = brano.legati || {};     // es. { contrabbassi: 'violoncelli' }: chiamare i violoncelli chiama anche i contrabbassi
    this.guida = brano.tempi || null;     // tempo scritto sullo spartito: [[battuta, bpm], ...] con interpolazione lineare
    this.anticipo = 0.12;                 // quanti secondi prima si programma una nota (serve all'audio per partire puntuale)
    this.anticipoEntrata = 1.6;           // la mano chiama la sezione fino a 1,6 battute PRIMA dell'attacco (dopo, e' tardi)
    this.puntiMax = this.lunghezza * (140 + (this.guida ? 20 : 0)) + 200 + (brano.entrate || []).length * 60;
    this.azzera();
  }

  azzera() {
    this.stato = 'attesa';
    this.pos = 0;                         // posizione nel brano, in battiti
    this.bpm = 0;                         // velocita' attuale (battiti/min)
    this.bpmObiettivo = 0;                // il tempo che il direttore sta dando
    this.tConta = 0; this.ultimoBattito = -1e9; this.tCorona = 0; this.coronaIdx = 0;
    this.punti = 0; this.serie = 0; this.serieMax = 0;
    this.sintonia = 0.5;                  // 0..1: quanto l'orchestra e' "con" il direttore (media dei giudizi)
    this.giudizio = null;                 // ultimo giudizio { tempo, dinamica, punti }
    this.conteggi = { perfetto: 0, buono: 0, incerto: 0, fuori: 0 };
    this.nBattiti = 0;
    this.chiusura = null;                 // 'precisa' (stacco finale a tempo) | 'tardiva' | null
    this.stelle = 0;
    this.entrate = (this.brano.entrate || []).map((e) => ({ ...e, stato: 'attesa' }));   // attesa | ok | mancata
    this.nGuida = 0; this.nGuidaOk = 0; this.nDinOk = 0;
    for (const v of this.voci) v.idx = 0;
  }

  // ---------- Tempo scritto sullo spartito ----------
  /** Tempo (battute al minuto) indicato dalla partitura alla posizione `pos`, oppure null se il brano non lo da'. */
  tempoGuida(pos = this.pos) {
    const g = this.guida;
    if (!g || !g.length) return null;
    if (pos <= g[0][0]) return g[0][1];
    for (let i = 1; i < g.length; i++) {
      if (pos <= g[i][0]) { const [x0, y0] = g[i - 1], [x1, y1] = g[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (pos - x0) / (x1 - x0); }
    }
    return g[g.length - 1][1];
  }

  // ---------- Entrate: la mano chiama una sezione ----------
  /** Le entrate vicine: da chiamare (stato 'attesa') entro la finestra. Serve alla lezione per mostrare i segnali. */
  entrateVicine(pos = this.pos, orizzonte = 3.2) {
    return this.entrate.filter((e) => e.stato === 'attesa' && e.battito - pos <= orizzonte && e.battito - pos > 0);
  }

  /** Il direttore indica una sezione con la mano. Restituisce l'entrata risolta (o null se non c'era nulla da chiamare). */
  chiama(sezione) {
    if (this.stato !== 'suona' && this.stato !== 'ferma' && this.stato !== 'corona') return null;
    const bers = this.legati[sezione] || sezione;                         // i contrabbassi indicati valgono come i violoncelli
    const e = this.entrate.find((x) => x.stato === 'attesa' && x.sezione === bers && x.battito - this.pos <= this.anticipoEntrata && x.battito - this.pos > 0);
    if (!e) return null;
    e.stato = 'ok'; this.punti += 60; this.sintonia = limita(this.sintonia + 0.08, 0, 1);
    this.cb.evento('entrata', { ...e, esito: 'ok' });
    return e;
  }

  // ---------- Dinamica richiesta dal brano ----------
  /** Dinamica (0..1) che lo spartito chiede alla posizione `pos` (interpolazione tra i punti di brano.dinamiche). */
  dinamicaRichiesta(pos = this.pos) {
    const d = this.brano.dinamiche || [[0, 0.5]];
    if (pos <= d[0][0]) return d[0][1];
    for (let i = 1; i < d.length; i++) {
      if (pos <= d[i][0]) { const [x0, y0] = d[i - 1], [x1, y1] = d[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (pos - x0) / (x1 - x0); }
    }
    return d[d.length - 1][1];
  }
  /** L'indicazione scritta sullo spartito (p, cresc., ff...) valida a questa posizione. */
  indicazione(pos = this.pos) {
    let r = null;
    for (const i of this.brano.indicazioni || []) if (i.battito <= pos + EPS) r = i;
    return r;
  }

  // ---------- Aggiornamento a ogni fotogramma ----------
  /** dt = secondi dall'ultimo fotogramma; ora = secondi (stesso orologio dei battiti); battito = evento di gesto.js oppure null. */
  aggiorna(dt, ora, battito = null) {
    if (battito) this._battito(ora, battito);
    if (this.stato === 'conta' && ora - this.tConta > 2.2) { this.stato = 'attesa'; this.cb.evento('attesa'); }
    else if (this.stato === 'suona' || this.stato === 'ferma') this._avanza(dt, ora);
    else if (this.stato === 'corona') {
      this._programma(this.pos + EPS);                                   // le note della corona partono subito
      if (ora - this.tCorona > this.coroni[this.coronaIdx].tenutaMax) this._sciogli(ora, false);
    }
  }

  _battito(ora, b) {
    switch (this.stato) {
      case 'attesa':
        this.stato = 'conta'; this.tConta = ora; this.cb.evento('conta'); break;
      case 'conta': {
        const iv = ora - this.tConta;
        if (iv >= 0.3 && iv <= 2.0) {                                   // il secondo colpo: tempo e attacco
          this.bpmObiettivo = limita(60 / iv, 40, 180); this.bpm = this.bpmObiettivo;
          this.pos = 0; this.ultimoBattito = ora; this.stato = 'suona';
          this.cb.evento('parti', { bpm: this.bpm });
        } else this.tConta = ora;                                       // troppo lento o troppo veloce: si ricomincia a contare
        break;
      }
      case 'suona': case 'ferma': {
        const eraFerma = this.stato === 'ferma';
        this._giudica(b, eraFerma);
        this.nBattiti++;
        this.ultimoBattito = ora;
        // La bacchetta e' sul battito: la posizione nel brano deve essere un numero intero. Si corregge un po' alla volta.
        this.pos += (Math.round(this.pos) - this.pos) * (eraFerma ? 1 : 0.4);
        if (b.bpm) this.bpmObiettivo = limita(b.bpm, 40, 180);
        if (eraFerma) { this.bpm = Math.max(this.bpm, this.bpmObiettivo * 0.6); this.stato = 'suona'; this.cb.evento('riparti'); }
        break;
      }
      case 'corona': this._sciogli(ora, true); break;
      default: break;
    }
  }

  _avanza(dt, ora) {
    const periodo = 60 / Math.max(this.bpmObiettivo, 40);
    if (this.stato === 'suona' && ora - this.ultimoBattito > Math.max(1.6 * periodo, 1.3)) { this.stato = 'ferma'; this.cb.evento('ferma'); }
    if (this.stato === 'suona') this.bpm += (this.bpmObiettivo - this.bpm) * Math.min(1, dt * 5);   // il tempo cambia con dolcezza
    else this.bpm *= Math.exp(-dt * 2.2);                                                         // senza battiti l'orchestra rallenta e si ferma
    this.pos += dt * this.bpm / 60;

    const c = this.coroni[this.coronaIdx];
    if (c && this.pos >= c.battito - EPS) {                                   // si arriva a una corona: si ferma qui
      this.pos = c.battito; this._programma(this.pos + EPS);
      this.stato = 'corona'; this.tCorona = ora; this.cb.evento('corona', { fine: !!c.fine });
      return;
    }
    this._programma(this.pos + this.anticipo * this.bpm / 60);
    if (this.pos >= this.lunghezza - EPS) { this.stato = 'finale'; this._chiudi(); }
  }

  /** Programma tutte le note che iniziano prima dell'orizzonte `fino` (in battiti). */
  _programma(fino) {
    const bpm = Math.max(this.bpm, 20);
    for (const v of this.voci) {
      while (v.idx < v.note.length && v.note[v.idx][1] <= fino + EPS) {
        const [nota, inizio, durata, gate = 0.96, vol] = v.note[v.idx++];
        if (inizio < this.pos - 1) continue;                                 // nota gia' passata (dopo un salto)
        const corona = this.coroni.find((c) => Math.abs(c.battito - inizio) < EPS);
        const ritardo = Math.max(0, (inizio - this.pos) * 60 / bpm);
        const sec = corona ? corona.tenutaSec : Math.max(0.1, durata * 60 / bpm * gate);
        // Entrata non chiamata: la sezione attacca, ma piano e insicura per un paio di battute
        let volume = vol ?? 1;
        for (const e of this.entrate) {
          if (e.sezione !== v.sezione && this.legati[v.sezione] !== e.sezione) continue;
          if (inizio < e.battito - EPS || inizio >= e.battito + 2) continue;
          if (e.stato === 'attesa') {
            e.stato = 'mancata'; this.sintonia = limita(this.sintonia - 0.1, 0, 1);
            this.cb.evento('entrata', { ...e, esito: 'mancata' });
          }
          if (e.stato === 'mancata') volume *= 0.45;
        }
        this.cb.suona(v.sezione, nota, ritardo, sec, { corona: !!corona, volume });
      }
    }
  }

  /** Il direttore da' il colpo di stacco (o scade il tempo): finisce la fermata. */
  _sciogli(ora, daGesto) {
    const c = this.coroni[this.coronaIdx++];
    const tenuta = ora - this.tCorona;
    this.cb.rilascia();
    if (daGesto && tenuta >= 1.2) { this.punti += c.fine ? 150 : 50; this.cb.evento('corona-ok', { fine: !!c.fine, tenuta }); }
    if (c.fine) { this.chiusura = daGesto ? 'precisa' : 'tardiva'; this.stato = 'finale'; this.pos = this.lunghezza; this._chiudi(); return; }
    this.pos = c.ripartiDa;
    for (const v of this.voci) while (v.idx < v.note.length && v.note[v.idx][1] < this.pos - EPS) v.idx++;
    if (daGesto) { this.stato = 'suona'; this.ultimoBattito = ora; this.bpm = Math.max(this.bpmObiettivo, 40); }
    else { this.stato = 'ferma'; this.bpm = 0; this.pos -= 0.01; }
  }

  _chiudi() {
    const r = Math.min(1, this.punti / this.puntiMax);
    this.stelle = r >= 0.8 ? 3 : r >= 0.6 ? 2 : r >= 0.35 ? 1 : 0;
    this.cb.evento('fine', { punti: this.punti, stelle: this.stelle, chiusura: this.chiusura });
  }

  // ---------- Punteggio ----------
  /** Giudica un battito: regolarita' del tempo + dinamica rispetto a quella chiesta dallo spartito. */
  _giudica(b, eraFerma) {
    let tempo = 'Ripartenza', pt = 20, serieOk = false;
    if (!eraFerma && b.intervallo != null && this.bpmObiettivo > 0) {
      const attesa = 60 / this.bpmObiettivo;
      const dev = Math.abs(b.intervallo - attesa) / attesa;                      // di quanto si e' sbagliato, in percentuale
      if (dev < 0.08) { tempo = 'Perfetto'; pt = 100; this.conteggi.perfetto++; serieOk = true; }
      else if (dev < 0.18) { tempo = 'Buono'; pt = 60; this.conteggi.buono++; serieOk = true; }
      else if (dev < 0.35) { tempo = 'Incerto'; pt = 20; this.conteggi.incerto++; }
      else { tempo = 'Fuori tempo'; pt = 0; this.conteggi.fuori++; }
    }
    // Tempo scritto sullo spartito (se il brano lo indica): quanto la bacchetta si avvicina ad esso
    let guida = null;
    const tg = this.tempoGuida();
    if (tg && this.bpmObiettivo > 0) {
      const r = this.bpmObiettivo / tg - 1;
      this.nGuida++;
      if (Math.abs(r) < 0.1) { guida = 'giusto'; pt += 20; this.nGuidaOk++; } else guida = r > 0 ? 'veloce' : 'lento';
    }
    const rich = this.dinamicaRichiesta(), diff = b.dinamica - rich;
    let dinamica = 'Giusta', pd = 40;
    if (Math.abs(diff) >= 0.3) { dinamica = diff > 0 ? 'Troppo forte' : 'Troppo piano'; pd = 0; }
    else if (Math.abs(diff) >= 0.15) { dinamica = diff > 0 ? 'Un po\' forte' : 'Un po\' piano'; pd = 15; }
    else this.nDinOk++;
    this.serie = serieOk ? this.serie + 1 : 0;
    this.serieMax = Math.max(this.serieMax, this.serie);
    this.punti += pt + pd;
    const voto = tempo === 'Perfetto' ? 1 : tempo === 'Buono' ? 0.7 : tempo === 'Incerto' || tempo === 'Ripartenza' ? 0.35 : 0;
    this.sintonia = limita(this.sintonia * 0.8 + (voto * 0.7 + (pd / 40) * 0.3) * 0.2, 0, 1);
    this.giudizio = { tempo, dinamica, guida, punti: pt + pd, richiesta: rich, tua: b.dinamica };
    this.cb.evento('giudizio', this.giudizio);
  }
}
