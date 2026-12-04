#!/usr/bin/env python3
"""Costruisce i file dei brani della lezione "Dirigi l'orchestra" da partiture di pubblico dominio (Mutopia Project).

Uso:  python3 strumenti/brani/costruisci_brani.py
Legge le partiture LilyPond da strumenti/brani/partiture/ (copie delle edizioni Mutopia, vedi LEGGIMI.md) e scrive
sviluppo/musica/direzione-orchestra-RICA/brani/*.json.

Cosa e' preso dalla partitura (verificabile) e cosa e' scelta nostra:
  - dalla partitura: altezze, durate, misure, dinamiche scritte, forcelle, tempi scritti, corone;
  - scelta nostra: a quali sezioni dell'orchestra affidare le parti (l'edizione e' per pianoforte o per quartetto d'archi),
    le ottave adattate alle estensioni degli strumenti, i valori numerici delle dinamiche (pp...ff -> 0..1),
    l'unita' di battuta (a meta' valore per i tempi veloci) e le "entrate" da chiamare con la mano.
"""
import json
import os
import sys
from fractions import Fraction as F

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, QUI)
from lily2note import estrai_voce, nome_nota  # noqa: E402

USCITA = os.path.join(QUI, '..', '..', 'sviluppo', 'musica', 'direzione-orchestra-RICA', 'brani')
PARTITURE = os.path.join(QUI, 'partiture')

LIVELLO_DIN = {'ppp': 0.08, 'pp': 0.15, 'p': 0.3, 'mp': 0.45, 'mf': 0.6, 'f': 0.8, 'ff': 0.95, 'fff': 1.0}
# estensione (note MIDI reali) di ogni sezione: le note fuori si portano all'ottava piu' vicina dentro
ESTENSIONE = {'violini1': (55, 91), 'violini2': (55, 88), 'viole': (48, 84), 'violoncelli': (36, 76), 'contrabbassi': (28, 55),
              'flauti': (60, 88), 'corni': (41, 77)}
SEZIONI = {
    'violini1': ('Violini primi', 'archi', 0.55), 'violini2': ('Violini secondi', 'archi', 0.45), 'viole': ('Viole', 'archi', 0.55),
    'violoncelli': ('Violoncelli', 'archi', 0.7), 'contrabbassi': ('Contrabbassi', 'basso', 0.7),
    'flauti': ('Flauti', 'flauto', 0.32), 'corni': ('Corni', 'corno', 0.5),
}


def leggi(nome):
    with open(os.path.join(PARTITURE, nome), encoding='utf-8') as f:
        return f.read()


def dentro(m, sez):
    lo, hi = ESTENSIONE[sez]
    while m < lo:
        m += 12
    while m > hi:
        m -= 12
    return m


def arrotonda(x, n=4):
    return round(float(x), n)


class Brano:
    """Raccoglie le note per sezione e ne ricava il file JSON."""

    def __init__(self, unita):
        self.unita = F(unita)          # quarti di nota per battuta di bacchetta (1 = il quarto, 2 = la minima)
        self.note = {}                 # sezione -> lista di [midi, inizio_q, durata_q, gate]

    def aggiungi(self, sez, eventi, trasp=0, scegli='tutte', da=None, a=None, gate=None, vol=None):
        """eventi: (inizio, durata, [midi...]). scegli: 'tutte' | 'alta' | 'bassa' | 'media' (quale nota degli accordi)."""
        for ini, dur, ms in eventi:
            if da is not None and ini < da:
                continue
            if a is not None and ini >= a:
                continue
            ms = sorted(ms)
            if scegli == 'alta':
                ms = [ms[-1]]
            elif scegli == 'bassa':
                ms = [ms[0]]
            elif scegli == 'alte':
                ms = ms[1:] if len(ms) > 1 else []
            elif scegli == 'basse':
                ms = ms[:-1] if len(ms) > 1 else []
            for m in ms:
                g = gate(ini, dur) if callable(gate) else gate
                self.note.setdefault(sez, []).append([dentro(m + trasp, sez), ini, dur, g, vol])

    def voci(self):
        out = []
        for sez, lista in self.note.items():
            note = []
            for m, ini, dur, g, vol in sorted(lista, key=lambda x: (x[1], x[0])):
                riga = [nome_nota(m), arrotonda(ini / self.unita), arrotonda(dur / self.unita)]
                if g is not None or vol is not None:
                    riga.append(g if g is not None else 0.96)
                if vol is not None:
                    riga.append(vol)
                note.append(riga)
            out.append({'sezione': sez, 'note': note})
        return out


def curva_dinamiche(info, unita, durata_q):
    """Dai segni di dinamica e dalle forcelle della partitura alla curva [[battuta, livello 0..1], ...]."""
    segni = sorted([(float(b), 'd', LIVELLO_DIN[n]) for b, n in info['dinamiche'] if n in LIVELLO_DIN] +
                   [(float(b), c, None) for b, c in info['forcelle']], key=lambda x: x[0])
    punti = []
    livello = None
    forcella = None  # (battito, livello di partenza, tipo)
    for b, tipo, val in segni:
        if tipo == 'd':
            if forcella is not None:
                punti.append((b, val))                    # la forcella arriva qui
                forcella = None
            else:
                if livello is not None:
                    punti.append((max(b - 0.5, punti[-1][0] if punti else 0), livello))   # cambio secco: breve rampa
                punti.append((b, val))
            livello = val
        elif tipo in '<>':
            if livello is None:
                livello = 0.5
            punti.append((b, livello))
            forcella = (b, livello, tipo)
        elif tipo == '!':
            if forcella is not None:
                forcella = None
    if not punti:
        punti = [(0.0, 0.5)]
    if punti[0][0] > 0:
        punti.insert(0, (0.0, punti[0][1]))
    punti.append((float(durata_q), punti[-1][1]))
    # in battute di bacchetta, senza punti sulla stessa ascissa
    out = []
    for b, v in punti:
        x = arrotonda(b / float(unita), 3)
        if out and out[-1][0] >= x:
            x = out[-1][0] + 0.001
        out.append([x, round(v, 3)])
    return out


def indicazioni_da(info, unita, nomi):
    out = []
    for b, n in sorted(info['dinamiche'], key=lambda x: x[0]):
        if n in nomi:
            out.append({'battito': arrotonda(float(b) / float(unita), 3), 'testo': n, 'nome': nomi[n]})
    # tolgo i segni troppo vicini (dentro 1 battuta) tenendo l'ultimo
    puliti = []
    for i in out:
        if puliti and abs(i['battito'] - puliti[-1]['battito']) < 1.0:
            puliti[-1] = i
        else:
            puliti.append(i)
    return puliti


NOMI_DIN = {'pp': 'pianissimo (molto piano)', 'p': 'piano', 'mp': 'mezzo piano', 'mf': 'mezzo forte', 'f': 'forte', 'ff': 'fortissimo (molto forte)'}


def entrate(brano, durata_q, intervallo_min=1.0, vuoto_min=4.0, max_n=None):
    """Le entrate di una sezione dopo una pausa di almeno `vuoto_min` quarti. Restituisce [{sezione, battito}] in battute."""
    elenco = []
    for sez, lista in brano.note.items():
        ordinate = sorted(lista, key=lambda x: x[1])
        fine_prec = None
        for m, ini, dur, g, vol in ordinate:
            if fine_prec is None:
                if ini > 0:                       # prima entrata dopo un inizio muto
                    elenco.append((float(ini), sez))
            elif ini - fine_prec >= vuoto_min:
                elenco.append((float(ini), sez))
            fine_prec = max(fine_prec or 0, ini + dur)
    elenco.sort()
    # tengo le entrate distanziate di almeno un battuta di bacchetta dalle altre (si chiama una sezione per volta)
    scelte, ultimo = [], -99
    for b, sez in elenco:
        bb = b / float(brano.unita)
        if abs(bb - round(bb)) > 1e-6:          # solo entrate su un battito della bacchetta
            continue
        if bb - ultimo < intervallo_min and scelte:
            continue
        scelte.append({'sezione': sez, 'battito': arrotonda(bb, 3)})
        ultimo = bb
    if max_n:
        scelte = scelte[:max_n]
    return scelte


def scrivi(nome, dati):
    os.makedirs(USCITA, exist_ok=True)
    with open(os.path.join(USCITA, nome), 'w', encoding='utf-8') as f:
        json.dump(dati, f, ensure_ascii=False, separators=(',', ':'))
    print(f'  {nome}: {os.path.getsize(os.path.join(USCITA, nome)) / 1024:.1f} KB')


def sezioni_json(ids):
    return [{'id': i, 'nome': SEZIONI[i][0], 'tipo': SEZIONI[i][1], 'livello': SEZIONI[i][2]} for i in ids]


# ------------------------------------------------------------------ Mozart: Eine kleine Nachtmusik K. 525, I
def mozart():
    t = leggi('k525.ly')
    v = {n: estrai_voce(t, n) for n in ('violinOne', 'violinTwo', 'viola', 'cello')}
    durate = {n: i['durata'] for n, (e, i) in v.items()}
    assert len(set(durate.values())) == 1 and durate['violinOne'] % 4 == 0, durate
    tot_q = durate['violinOne']
    b = Brano(2)
    b.aggiungi('violini1', v['violinOne'][0])
    b.aggiungi('violini2', v['violinTwo'][0])
    b.aggiungi('viole', v['viola'][0])
    b.aggiungi('violoncelli', v['cello'][0])
    b.aggiungi('contrabbassi', v['cello'][0], trasp=-12)          # "violoncello e contrabbasso" sulla stessa riga: il basso suona all'ottava sotto
    info = v['violinOne'][1]
    return {
        'id': 'mozart-k525', 'etichetta': ['Kleine Nachtmusik', 'Mozart'],
        'titolo': 'Eine kleine Nachtmusik',
        'sottotitolo': 'K. 525, I. Allegro',
        'compositore': 'Wolfgang Amadeus Mozart', 'anno': 1787,
        'durataSec': round(float(tot_q) / 144 * 60), 'difficolta': 2,
        'descrizione': "Serenata per orchestra d'archi. Tema in sol maggiore, forte e piano che si alternano, entrate di viole e violoncelli.",
        'fonte': "Mutopia Project, edizione KV 525 (pubblico dominio), da IMSLP; la partitura e' per soli archi come l'originale. Note, ritmi, dinamiche e tempo (♩ = 144) sono quelli della partitura.",
        'adattamento': "I contrabbassi raddoppiano i violoncelli all'ottava sotto (sulla stessa riga della partitura). Si dirige in 2 (una battuta di bacchetta = una minima, 72 al minuto) perche' a ♩ = 144 il gesto in 4 stanca.",
        'metro': '4/4', 'unitaQuarti': 2, 'tempoBase': 72,
        'lunghezzaBattiti': arrotonda(float(tot_q) / 2),
        'sezioni': sezioni_json(['violini1', 'violini2', 'viole', 'violoncelli', 'contrabbassi']),
        'coroni': [],
        'dinamiche': curva_dinamiche(info, 2, tot_q),
        'indicazioni': indicazioni_da(info, 2, NOMI_DIN),
        'tempi': [[0, 72]],
        'voci': b.voci(),
        'legati': {'contrabbassi': 'violoncelli'},                 # chiamare i violoncelli chiama anche i contrabbassi
        'entrate': [e for e in entrate(b, tot_q, vuoto_min=2, intervallo_min=3) if e['sezione'] != 'contrabbassi'],
    }


# ------------------------------------------------------------------ Grieg: Nell'antro del re della montagna
def grieg():
    t = leggi('mk.ly')
    rh, irh = estrai_voce(t, 'rightOne')
    lh, ilh = estrai_voce(t, 'left')
    assert irh['durata'] == ilh['durata'] and irh['durata'] % 4 == 0
    tot_q = irh['durata']
    b = Brano(2)

    def stacc(ini, dur):                       # marcia staccata: le note brevi suonano meta' del loro valore
        return 0.5 if dur <= 0.5 else 0.7 if dur <= 1 else None

    # Strati dell'orchestrazione (in quarti): chi suona la melodia (mano destra, nota piu' alta) e chi l'accompagnamento
    STRATI = [  # (da, a, melodia, +ottava melodia per sezione, basso, armonia)
        (4, 68, ['violoncelli'], ['contrabbassi'], []),
        (68, 100, ['violoncelli', 'viole'], ['contrabbassi'], []),
        (100, 164, ['viole', 'violini2'], ['violoncelli', 'contrabbassi'], ['violini1']),
        (164, 196, ['violini2', 'violini1', 'flauti'], ['violoncelli', 'contrabbassi'], ['viole']),
        (196, 340, ['violini1', 'violini2', 'flauti', 'corni'], ['violoncelli', 'contrabbassi'], ['viole', 'corni']),
        (340, 1e9, ['violini1', 'violini2', 'flauti', 'corni', 'violoncelli'], ['contrabbassi'], ['viole', 'corni']),
    ]
    # fermata iniziale: l'accordo e' per violoncelli e contrabbassi (come l'attacco in pp)
    b.aggiungi('violoncelli', [e for e in rh if e[0] == 0], scegli='tutte', trasp=0, gate=1.0)
    b.aggiungi('contrabbassi', [e for e in rh if e[0] == 0], scegli='bassa', trasp=-12, gate=1.0)
    for da, a, mel, basso, arm in STRATI:
        for sez in mel:
            tr = 12 if sez == 'violoncelli' and da < 100 else 0
            if sez == 'flauti':
                tr = 12
            if sez == 'violini1' and da >= 100:
                tr = 0
            b.aggiungi(sez, rh, scegli='alta', trasp=tr, da=max(da, 4), a=a, gate=stacc)
        for sez in basso:
            b.aggiungi(sez, lh, scegli='bassa', trasp=12 if sez == 'violoncelli' else 0, da=da, a=a, gate=stacc)
        for sez in arm:
            # armonia: note interne degli accordi, mano sinistra e mano destra
            b.aggiungi(sez, lh, scegli='alte', da=da, a=a, gate=stacc)
            b.aggiungi(sez, rh, scegli='basse', da=da, a=a, gate=stacc)
    # inizio della sezione "sempre stretto": cerco la figura fa# sol# la# si do# la# do# dopo il "piu' vivo"
    seq = [66, 68, 70, 71, 73, 70, 73]
    stretto = None
    for i in range(len(rh) - 7):
        if rh[i][0] > 196 and [e[2][-1] % 12 for e in rh[i:i + 7]] == [m % 12 for m in seq]:
            stretto = float(rh[i][0])
            break
    assert stretto, 'non trovo "sempre stretto"'
    # dinamica: dalla partitura; gli sfz isolati non entrano nella curva
    din = curva_dinamiche(ilh_or_rh(irh), 2, tot_q)
    fine_ff = [x for x in din if x[0] >= 168]
    unita = 2
    corona = {'battito': 0, 'ripartiDa': 2, 'tenutaSec': 3.0, 'tenutaMax': 6}
    return {
        'id': 'grieg-montagna', 'etichetta': ['Re della montagna', 'Grieg'],
        'titolo': "Nell'antro del re della montagna",
        'sottotitolo': 'Peer Gynt, suite n. 1, op. 46 n. 4',
        'compositore': 'Edvard Grieg', 'anno': 1875,
        'durataSec': 150, 'difficolta': 3,
        'descrizione': 'Una marcia che parte pianissimo con una fermata e corre sempre piu\' veloce fino al fortissimo. Tempo che cambia, crescendo e fermata iniziale.',
        'fonte': "Mutopia Project, op. 46 n. 4 (pubblico dominio), edizione per pianoforte (The University Society, 1918). Altezze, ritmi, fermata, tempi scritti (♩ = 138; Piu' vivo ♩ = 154; «sempre stretto sin al fine») e dinamiche sono quelli della partitura.",
        'adattamento': "La partitura e' per pianoforte: l'affidamento alle sezioni dell'orchestra (melodia, basso, armonia) e le ottave sono nostri. Il valore a cui arriva il «sempre stretto» non e' scritto: abbiamo scelto ♩ = 180.",
        'metro': '4/4', 'unitaQuarti': 2, 'tempoBase': 69,
        'lunghezzaBattiti': arrotonda(float(tot_q) / 2),
        'sezioni': sezioni_json(['violini1', 'violini2', 'viole', 'violoncelli', 'contrabbassi', 'flauti', 'corni']),
        'coroni': [corona],
        'dinamiche': din,
        'indicazioni': [{'battito': 0, 'testo': 'p', 'nome': 'piano, con fermata'}, {'battito': 2, 'testo': 'pp', 'nome': 'pianissimo (molto piano), staccato'},
                        {'battito': 82, 'testo': 'cresc.', 'nome': 'crescendo (sempre piu\' forte)'}, {'battito': 98, 'testo': 'ff', 'nome': 'fortissimo, piu\' vivo'},
                        {'battito': arrotonda(stretto / 2, 3), 'testo': 'stretto', 'nome': 'sempre stretto: sempre piu\' veloce'},
                        {'battito': arrotonda(float(tot_q) / 2 - 8, 3), 'testo': 'pp', 'nome': 'pianissimo, poi crescendo'}, {'battito': arrotonda(float(tot_q) / 2 - 3, 3), 'testo': 'ff', 'nome': 'fortissimo'}],
        'tempi': [[0, 69], [98, 69], [98.001, 77], [arrotonda(stretto / 2, 3), 77], [arrotonda(float(tot_q) / 2 - 12, 3), 90]],
        'voci': b.voci(),
        'legati': {'contrabbassi': 'violoncelli'},
        'entrate': [{'sezione': 'viole', 'battito': 34}, {'sezione': 'violini2', 'battito': 50}, {'sezione': 'flauti', 'battito': 82}, {'sezione': 'corni', 'battito': 98}],
    }


def ilh_or_rh(info):
    return info


# ------------------------------------------------------------------ Beethoven: Inno alla gioia (tema e armonia, 4 strofe)
def beethoven():
    t = leggi('ode.ly').replace("\\transpose c c'{", '{')
    voci = {n: estrai_voce(t, n) for n in ('sop', 'alto', 'tenor', 'bass')}
    for n, (e, i) in voci.items():
        assert i['durata'] == 64, (n, i['durata'])
    sop, alto, ten, bas = (voci[n][0] for n in ('sop', 'alto', 'tenor', 'bass'))
    # le voci con \transpose sono scritte un'ottava sotto
    def su(ev):
        return [(a, d, [m + 12 for m in ms]) for a, d, ms in ev]
    sop, alto = su(sop), su(alto)

    def strofa(ev, k):
        return [(a + 64 * k, d, ms) for a, d, ms in ev]
    b = Brano(1)
    gate = lambda ini, dur: 0.92  # noqa: E731
    for k in range(4):
        da, a = 64 * k, 64 * (k + 1)
        S, A, T, B = (strofa(x, k) for x in (sop, alto, ten, bas))
        if k == 0:                                                  # prima strofa: violoncelli e contrabbassi, piano
            b.aggiungi('violoncelli', S, trasp=-12, gate=gate)
            b.aggiungi('contrabbassi', S, trasp=-24, gate=gate)
        elif k == 1:                                                # seconda: entrano le viole sulla melodia, bassi in armonia
            b.aggiungi('viole', S, trasp=-12, gate=gate)
            b.aggiungi('violoncelli', B, trasp=0, gate=gate)
            b.aggiungi('contrabbassi', B, trasp=-12, gate=gate)
            b.aggiungi('violini2', A, trasp=0, gate=gate)
        elif k == 2:                                                # terza: violini e fiati
            b.aggiungi('violini1', S, gate=gate)
            b.aggiungi('violini2', A, gate=gate)
            b.aggiungi('viole', T, gate=gate)
            b.aggiungi('violoncelli', B, gate=gate)
            b.aggiungi('contrabbassi', B, trasp=-12, gate=gate)
            b.aggiungi('flauti', S, trasp=12, gate=gate)
            b.aggiungi('corni', T, trasp=-12, gate=gate)
        else:                                                       # quarta: tutta l'orchestra, fortissimo
            b.aggiungi('violini1', S, gate=gate)
            b.aggiungi('violini2', A, gate=gate)
            b.aggiungi('viole', T, gate=gate)
            b.aggiungi('violoncelli', S, trasp=-12, gate=gate)
            b.aggiungi('contrabbassi', B, trasp=-12, gate=gate)
            b.aggiungi('flauti', S, trasp=12, gate=gate)
            b.aggiungi('corni', T, trasp=-12, gate=gate)
    # fermata finale (scelta nostra): l'ultimo accordo sul sol della penultima battuta... l'ultima nota e' il sol lungo
    fine = 255 - 1.0  # inizio dell'ultimo sol (minima) in quarti: 254
    liv = [[0, 0.3], [60, 0.3], [64, 0.45], [124, 0.5], [128, 0.75], [188, 0.8], [192, 0.95], [256, 0.95]]
    return {
        'id': 'beethoven-gioia', 'etichetta': ['Inno alla gioia', 'Beethoven'],
        'titolo': 'Inno alla gioia',
        'sottotitolo': 'dalla Nona sinfonia, finale',
        'compositore': 'Ludwig van Beethoven', 'anno': 1824,
        'durataSec': 154, 'difficolta': 1,
        'descrizione': "Il tema piu' famoso di Beethoven in quattro strofe: parte piano con violoncelli e contrabbassi, poi si aggiungono viole, violini, fiati e tutta l'orchestra.",
        'fonte': "Mutopia Project, «Ode to Joy» (pubblico dominio), tema a quattro voci in sol maggiore con ♩ = 100. Melodia, armonia e ritmo sono quelli della partitura (16 misure).",
        'adattamento': "Le quattro voci sono distribuite sull'orchestra e ripetute quattro volte con un'entrata di sezioni sempre piu' ampia (come nel finale della Nona): questa orchestrazione e' nostra, non e' la partitura di Beethoven. La fermata sull'ultimo accordo e' una nostra scelta, per esercitare il gesto di chiusura.",
        'metro': '4/4', 'unitaQuarti': 1, 'tempoBase': 100,
        'lunghezzaBattiti': 256,
        'sezioni': sezioni_json(['violini1', 'violini2', 'viole', 'violoncelli', 'contrabbassi', 'flauti', 'corni']),
        'coroni': [{'battito': 254, 'ripartiDa': 256, 'tenutaSec': 3.8, 'tenutaMax': 6, 'fine': True}],
        'dinamiche': liv,
        'indicazioni': [{'battito': 0, 'testo': 'p', 'nome': 'piano (strofa 1: violoncelli e contrabbassi)'}, {'battito': 60, 'testo': 'cresc.', 'nome': 'crescendo'},
                        {'battito': 64, 'testo': 'mp', 'nome': 'mezzo piano (strofa 2: entrano le viole)'}, {'battito': 124, 'testo': 'cresc.', 'nome': 'crescendo'},
                        {'battito': 128, 'testo': 'f', 'nome': 'forte (strofa 3: violini e fiati)'}, {'battito': 188, 'testo': 'cresc.', 'nome': 'crescendo'},
                        {'battito': 192, 'testo': 'ff', 'nome': 'fortissimo (strofa 4: tutta l\'orchestra)'}],
        'tempi': [[0, 100]],
        'voci': b.voci(),
        'legati': {'contrabbassi': 'violoncelli'},
        'entrate': [
            {'sezione': 'viole', 'battito': 64}, {'sezione': 'violini2', 'battito': 64}, {'sezione': 'violini1', 'battito': 128},
            {'sezione': 'flauti', 'battito': 128}, {'sezione': 'corni', 'battito': 128}],
    }


if __name__ == '__main__':
    print('Costruisco i brani in', os.path.normpath(USCITA))
    for f in (beethoven, mozart, grieg):
        d = f()
        scrivi(d['id'] + '.json', d)
        print('   ', d['titolo'], '| battute di bacchetta', d['lunghezzaBattiti'], '| sezioni', len(d['sezioni']), '| note',
              sum(len(v['note']) for v in d['voci']), '| entrate', len(d['entrate']), '| coroni', len(d['coroni']))
    elenco = [{'id': i, 'file': f'{i}.json'} for i in ('beethoven-gioia', 'mozart-k525', 'grieg-montagna')]
    scrivi('elenco.json', elenco)
