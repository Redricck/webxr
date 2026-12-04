#!/usr/bin/env python3
"""Legge un pezzo di partitura LilyPond (edizioni Mutopia di pubblico dominio) e ne ricava le note.

Serve a costruire i file dei brani della lezione "Dirigi l'orchestra" partendo da una partitura VERIFICABILE
invece che dalla memoria. Capisce il sottoinsieme di LilyPond usato da quelle edizioni: \\relative, durate, pause,
legature di valore, accordi, \\times, abbellimenti (\\grace, \\appoggiatura, \\acciaccatura: senza durata),
\\repeat unfold/tremolo, \\pitchedTrill e il costrutto \\ifemidi (si prende la versione "da suonare").

Uso (da Python): from lily2note import estrai_voce
  eventi, info = estrai_voce(testo, "violinOne")
  eventi = [(inizio_in_battiti, durata_in_battiti, midi, [accordo?]) ...]
  info   = {"durata": battiti totali, "dinamiche": [(battito, 'p')...], "forcelle": [...], "tempi": [...], "corone": [...]}
Controlli di coerenza: la durata di una voce deve essere un multiplo di 4 battiti (misure in 4/4) e le voci di uno
stesso brano devono durare uguale; chi chiama (costruisci_k525.py ecc.) lo verifica.
"""
import re
from fractions import Fraction as F

LETTERA = {'c': 0, 'd': 1, 'e': 2, 'f': 3, 'g': 4, 'a': 5, 'b': 6}
SEMITONO = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
DINAMICHE = {'ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fp', 'rfz'}
IGNORA = {'trill', 'startTrillSpan', 'stopTrillSpan', 'sustainOn', 'sustainOff', 'break', 'pageBreak', 'stemUp', 'stemDown',
          'stemNeutral', 'global', 'voiceOne', 'voiceTwo', 'default', 'noBreak', 'fermataMarkup', 'staccato', 'accent', 'tenuto',
          'portato', 'marcato', 'unfoldRepeats', 'cresc', 'decresc', 'dim', 'espressivo', 'arpeggio'}
# \comando seguito da N argomenti che si saltano (parola, stringa, blocco o numero)
ARG_SALTA = {'clef': 1, 'key': 2, 'time': 1, 'set': 2, 'override': 2, 'revert': 1, 'bar': 1, 'ottava': 1, 'tempo_': 0,
             'mark': 1, 'markup': 1, 'partial': 1, 'once': 0, 'omit': 0, 'transpose': 0}

TOKEN = re.compile(r'''
    (?P<str>"[^"]*")
  | (?P<cmd>\\[A-Za-z]+)
  | (?P<forc>\\[<>!])
  | (?P<parola>unfold|tremolo|volta|percent)
  | (?P<nota>[a-g](?:isis|eses|is|es|s){0,1}[',]*[!?]?)
  | (?P<pausa>[rRs](?![a-z]))
  | (?P<frac>\d+/\d+)
  | (?P<dur>\d+\.*)
  | (?P<molt>\*\d+(?:/\d+)?)
  | (?P<num>\#?-?\d+/\d+|\#-?\d+|\#'?\([^)]*\)|\#'?[A-Za-z-]+)
  | (?P<sim>[{}<>~()\[\]|=])
  | (?P<art>[-^_][.>\-+!_^]?)
  | (?P<altro>\S)
''', re.X)


def trova_blocco(testo, nome):
    """Il contenuto (tra graffe) della definizione `nome = ...` di primo livello."""
    m = re.search(r'(?m)^\s*' + re.escape(nome) + r'\s*=\s*', testo)
    if not m:
        raise KeyError(nome)
    i = testo.index('{', m.end())
    # si tiene anche il prefisso (\relative c'') e si arriva alla graffa che chiude il blocco
    return testo[m.end():i] + '{' + blocco_da(testo, i) + '}'


def blocco_da(testo, i):
    prof = 0
    for j in range(i, len(testo)):
        c = testo[j]
        if c == '{':
            prof += 1
        elif c == '}':
            prof -= 1
            if prof == 0:
                return testo[i + 1:j]
    raise ValueError('graffe non bilanciate')


def pulisci(t):
    t = re.sub(r'%\{.*?%\}', ' ', t, flags=re.S)
    t = re.sub(r'%[^\n]*', ' ', t)
    t = re.sub(r'\\(?:set|override|revert)\s[^\n]*', ' ', t)             # impostazioni grafiche: una per riga
    t = re.sub(r'\\clef\s+\w+|\\key\s+\w+\s+\\\w+|\\time\s+\d+/\d+', ' ', t)
    t = re.sub(r'\\markup\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', ' ', t)   # testi sotto il rigo
    t = re.sub(r'\\mark\s+\\default', ' ', t)
    t = re.sub(r'\\new\s+\w+', ' ', t)
    t = re.sub(r'\\bar\s+"[^"]*"', ' ', t)
    return t


class Lettore:
    def __init__(self, testo, ref=None, dur=F(4)):
        self.tok = [(m.lastgroup, m.group()) for m in TOKEN.finditer(pulisci(testo)) if m.lastgroup]
        self.i = 0
        self.t = F(0)                       # tempo in battiti
        self.ev = []                        # (inizio, durata, [midi...])
        self.din = []                       # (battito, nome)
        self.forc = []                      # (battito, '<' | '>' | '!')
        self.tempi = []                     # (battito, bpm)
        self.corone = []                    # (battito)
        self.ref = ref                      # (passo assoluto diatonico, ottava)
        self.dur = (4, 0)                   # (valore, punti)
        self.scala = F(1)
        self.grazia = 0                     # >0 dentro un abbellimento: nessun tempo
        self.legato = None                  # nota ancora legata dalla precedente
        self.relativo = False

    # ---- utilita'
    def peek(self):
        return self.tok[self.i] if self.i < len(self.tok) else (None, None)

    def prendi(self):
        v = self.tok[self.i]
        self.i += 1
        return v

    def salta_blocco(self):
        """Salta un blocco { } o un solo token."""
        k, v = self.peek()
        if v == '{':
            prof = 0
            while True:
                _, x = self.prendi()
                if x == '{':
                    prof += 1
                elif x == '}':
                    prof -= 1
                    if prof == 0:
                        return
        else:
            self.prendi()

    @staticmethod
    def beat(val, punti):
        d = F(4, val)
        tot = d
        for k in range(punti):
            d /= 2
            tot += d
        return tot

    def leggi_dur(self, molt=True):
        k, v = self.peek()
        if k == 'dur':
            self.prendi()
            m = re.match(r'(\d+)(\.*)', v)
            self.dur = (int(m.group(1)), len(m.group(2)))
        d = self.beat(*self.dur)
        k, v = self.peek()
        while k == 'molt':
            self.prendi()
            a = v[1:].split('/')
            d = d * int(a[0]) / (int(a[1]) if len(a) > 1 else 1)
            k, v = self.peek()
        return d

    def altezza(self, v, ref):
        m = re.match(r'([a-g])((?:isis|eses|is|es|s)?)([\',]*)', v)
        lettera, alt, ott = m.group(1), m.group(2), m.group(3)
        diesis = {'': 0, 'is': 1, 'isis': 2, 'es': -1, 's': -1, 'eses': -2}[alt]
        if lettera in 'ae' and alt == 's':     # as, es
            diesis = -1
        passo = LETTERA[lettera]
        if ref is None:                        # assoluto
            o = 3 + ott.count("'") - ott.count(',')
        else:
            rp = ref[0]
            # ottava piu' vicina a ref (al massimo una quarta)
            base = (rp // 7) * 7 + passo
            cand = [base - 7, base, base + 7]
            best = min(cand, key=lambda c: abs(c - rp))
            o = best // 7 + 3 + ott.count("'") - ott.count(',')
        midi = 12 * (o + 1) + SEMITONO[lettera] + diesis
        return midi, (o - 3) * 7 + passo

    # ---- lettura
    def musica(self, fino_a=None):
        """Legge elementi finche' finiscono i token o si incontra `}` (non consumata)."""
        while self.i < len(self.tok):
            k, v = self.peek()
            if v == '}':
                return
            self.elemento()

    def gruppo(self):
        """Legge `{ ... }`."""
        k, v = self.prendi()
        assert v == '{', f'atteso {{, trovato {v}'
        self.musica()
        self.prendi()

    def elemento(self):
        k, v = self.peek()
        if k == 'cmd':
            self.comando()
        elif k == 'nota':
            self.nota()
        elif v == '<':
            self.accordo()
        elif k == 'pausa':
            self.prendi()
            d = self.leggi_dur() * self.scala
            if not self.grazia:
                self.t += d
            self.dopo()
        elif v == '{':
            self.gruppo()
        else:
            self.prendi()
            self.dopo_simbolo(k, v)

    def dopo_simbolo(self, k, v):
        if k == 'forc':
            self.forc.append((self.t, v[1]))
        elif v == '~' and self.ultima is not None:
            self.legato = self.ultima

    ultima = None

    def dopo(self):
        """Segni dopo una nota: dinamiche, articolazioni, legature, forcelle."""
        while True:
            k, v = self.peek()
            if k == 'cmd' and v[1:] in DINAMICHE:
                self.prendi()
                self.din.append((self.t_inizio, v[1:]))
            elif k == 'forc':
                self.prendi()
                self.forc.append((self.t_inizio, v[1]))
            elif k == 'cmd' and v[1:] in IGNORA:
                self.prendi()
            elif k == 'cmd' and v == '\\fermata':
                self.prendi()
                self.corone.append(self.t_inizio)
            elif k == 'cmd' and v in ('\\markup',):
                self.prendi()
                self.salta_blocco()
            elif k == 'art':
                self.prendi()
                k2, v2 = self.peek()
                if k2 == 'str':
                    self.prendi()
                elif v2 == '\\markup':
                    self.prendi()
                    self.salta_blocco()
            elif v in ('(', ')', '[', ']', '|'):
                self.prendi()
            elif v == '~':
                self.prendi()
                self.legato = self.ultima
            else:
                return

    t_inizio = F(0)

    def emetti(self, midis, d):
        if self.grazia:
            return
        self.t_inizio = self.t
        if self.legato is not None and self.ultima is not None and sorted(self.ultima[2]) == sorted(midis) \
                and self.ultima[0] + self.ultima[1] == self.t:
            self.ultima[1] += d          # nota legata: si allunga la precedente
        else:
            e = [self.t, d, list(midis)]
            self.ev.append(e)
            self.ultima = e
        self.legato = None
        self.t += d

    def nota(self):
        _, v = self.prendi()
        midi, passo = self.altezza(v, self.ref if self.relativo else None)
        self.ref = (passo, 0)
        d = self.leggi_dur() * self.scala
        if self.grazia:
            self.t_inizio = self.t
        self.emetti([midi], d)
        if self.grazia:
            self.t_inizio = self.t
        self.dopo()

    def accordo(self):
        self.prendi()  # <
        midis = []
        primo = None
        while self.peek()[1] != '>':
            k, v = self.peek()
            if k == 'nota':
                self.prendi()
                midi, passo = self.altezza(v, self.ref if self.relativo else None)
                self.ref = (passo, 0)
                if primo is None:
                    primo = self.ref
                midis.append(midi)
            else:
                self.prendi()
        self.prendi()  # >
        self.ref = primo
        d = self.leggi_dur() * self.scala
        self.emetti(midis, d)
        self.dopo()

    def comando(self):
        _, v = self.prendi()
        nome = v[1:]
        if nome == 'relative':
            k, x = self.peek()
            if k == 'nota':
                self.prendi()
                _, passo = self.altezza(x, None)
                self.ref = (passo, 0)
            self.relativo = True
            self.gruppo()
            self.relativo = False
        elif nome in ('times',):
            _, frac = self.prendi()
            a, b = [int(z) for z in frac.split('/')]
            vecchio = self.scala
            self.scala = self.scala * F(a, b)
            self.elemento()
            self.scala = vecchio
        elif nome in ('grace', 'appoggiatura', 'acciaccatura'):
            self.grazia += 1
            self.elemento()
            self.grazia -= 1
        elif nome == 'repeat':
            _, tipo = self.prendi()
            _, n = self.prendi()
            n = int(n)
            inizio = self.i
            for r in range(n):
                self.i = inizio
                self.elemento()
        elif nome == 'ifemidi':
            # versione scritta (con il segno del trillo): non si suona, ma la sua nota fa da riferimento d'ottava
            # per la versione "da suonare" che la segue (come in LilyPond, che legge le note una dopo l'altra)
            self.grazia += 1
            self.elemento()
            self.grazia -= 1
            self.elemento()         # versione "da suonare"
        elif nome == 'pitchedTrill':
            k, x = self.peek()
            self.prendi()
            midi, passo = self.altezza(x, self.ref if self.relativo else None)
            self.ref = (passo, 0)
            d = self.leggi_dur() * self.scala
            ini = self.t
            self.dopo_trillo = True
            self.dopo_senza_emetti(midi)
            # nota di arrivo del trillo: la lettera successiva, la piu' vicina SOPRA
            k2, y = self.peek()
            self.prendi()
            m2, _ = self.altezza(y, (passo, 0))
            while m2 <= midi:
                m2 += 12
            while m2 - midi > 4:
                m2 -= 12
            terzo = d / 3
            for mm in (() if self.grazia else (midi, m2, midi)):
                self.t_inizio = self.t
                self.ev.append([self.t, terzo, [mm]])
                self.ultima = self.ev[-1]
                self.t += terzo
        elif nome == 'tempo':
            # \tempo "testo" 4=138   oppure   \tempo 4 = 144
            while self.peek()[0] == 'str':
                self.prendi()
            bpm = None
            while True:
                k, x = self.peek()
                if k == 'dur':
                    self.prendi()
                    k, x = self.peek()
                    if x == '=':
                        self.prendi()
                        k, x = self.peek()
                        if k == 'dur':
                            self.prendi()
                            bpm = int(x)
                    break
                if k == 'num' and x.startswith('4='):
                    break
                break
            if bpm is not None:
                self.tempi.append((self.t, bpm))
        elif nome in DINAMICHE:
            self.din.append((self.t_inizio if self.ultima is not None else self.t, nome))
        elif nome in ARG_SALTA:
            for _ in range(ARG_SALTA[nome]):
                self.salta_blocco()
        elif nome in IGNORA:
            pass
        elif nome == 'fermata':
            self.corone.append(self.t_inizio)
        else:
            # comando sconosciuto: si ignora ma lo segnaliamo
            self.sconosciuti = getattr(self, 'sconosciuti', set()) | {nome}

    def dopo_senza_emetti(self, midi):
        """Segni dopo la nota principale di un trillo (\\trill( ...)."""
        while True:
            k, v = self.peek()
            if (k == 'cmd' and v[1:] in IGNORA) or v in ('(', ')', '~'):
                self.prendi()
            else:
                return


def estrai_voce(testo, nome, relativo_gia_nel_blocco=True):
    corpo = trova_blocco(testo, nome)
    L = Lettore(corpo)
    L.musica()
    info = {'durata': L.t, 'dinamiche': L.din, 'forcelle': L.forc, 'tempi': L.tempi, 'corone': L.corone,
            'sconosciuti': getattr(L, 'sconosciuti', set())}
    return [tuple(e) for e in L.ev], info


NOMI = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def nome_nota(midi):
    return f'{NOMI[midi % 12]}{midi // 12 - 1}'
