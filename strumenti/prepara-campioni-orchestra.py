"""Prepara i campioni dell'orchestra per la lezione "Dirigi l'orchestra".

Sorgente: VSCO 2 Community Edition (Versilian Studios), licenza CC0, https://github.com/sgossner/VSCO-2-CE
Si prende un solo livello di dinamica e una nota ogni 3-4 semitoni per strumento; ogni file viene tenuto in stereo,
tagliato dal silenzio iniziale, accorciato a 5 secondi, reso ripetibile ad anello (per le corone), normalizzato e
compresso in OGG Vorbis. L'intonazione e' MISURATA sul file (non ci si fida del nome) e scritta in campioni.json.

Uso:
  python strumenti/prepara-campioni-orchestra.py --scarica CARTELLA_ORIGINALI     scarica i WAV (circa 58 MB) e converte
  python strumenti/prepara-campioni-orchestra.py CARTELLA_ORIGINALI [--uscita D]   converte file gia' scaricati
Richiede Python con numpy e ffmpeg (con libvorbis) nel PATH.
"""
import argparse, json, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np

COMMIT = '440300901dfe9275fd84e0b7763af1f8443ae62e'      # versione esatta della libreria
RADICE_URL = f'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{COMMIT}/'
SR = 44100
DURATA = 5.0                          # secondi tenuti di ogni campione
ANELLO = (2.2, 4.7)                   # inizio e fine dell'anello (s)
SFUMO = 0.8                           # dissolvenza incrociata alla chiusura dell'anello (s)
RMS = 0.10                            # volume medio a cui si portano tutti i campioni
ATTACCO = 0.75                        # quota del volume pieno da raggiungere subito all'attacco

# strumento -> (percorso con %s = nome della nota nella libreria, note)
SCELTA = {
    'violini':       ('Strings/Violin Section/susVib/VlnEns_susVib_%s_v1.wav', ['G2', 'B2', 'D3', 'F#3', 'A3', 'C4', 'E4', 'G4']),
    'viole':         ('Strings/Viola Section/susvib/ViolaEns_susvib_%s_v1_1.wav', ['B2', 'D3', 'F3']),
    'violoncelli':   ('Strings/Cello Section/susvib/susvib_%s_v1_1.wav', ['G1', 'B1', 'D2', 'F2']),
    'contrabbasso':  ('Strings/Solo Contrabass/SusVib/BKCtbss_SusVib_%s_v1_rr1.wav', ['G0', 'C1', 'D1', 'F#1']),
    'flauto':        ('Woodwinds/Flute/susvib/LDFlute_susvib_%s_v1_1.wav', ['C4', 'E4', 'A4', 'C5', 'E5']),
    'corno':         ('Brass/F Horn/sus/MOHorn_sus_%s_v2_1.wav', ['G1', 'A#1', 'D2']),
}
SEZIONI = {'violini1': 'violini', 'violini2': 'violini', 'viole': 'viole', 'violoncelli': 'violoncelli',
           'contrabbassi': 'contrabbasso', 'flauti': 'flauto', 'corni': 'corno'}
NOMI = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}


def numero_midi(nome):
    """La libreria chiama C3 il Do centrale: un'ottava in meno rispetto alla notazione scientifica."""
    return 12 * (int(nome[-1]) + 2) + NOMI[nome[:-1]]


def file_locale(strumento, nota):
    return f"{strumento}_{nota.replace('#', 'd')}.wav"


def scarica(cartella):
    cartella.mkdir(parents=True, exist_ok=True)
    totale = 0
    for strumento, (modello, note) in SCELTA.items():
        for nota in note:
            dest = cartella / file_locale(strumento, nota)
            if not dest.exists():
                url = RADICE_URL + urllib.parse.quote(modello % nota)
                print('scarico', modello % nota, flush=True)
                with urllib.request.urlopen(url, timeout=60) as r:
                    dest.write_bytes(r.read())
            totale += dest.stat().st_size
    print(f'originali: {totale / 1e6:.1f} MB in {cartella}')


def leggi(percorso, canali=2):
    """Restituisce un array (campioni, canali)."""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(percorso), '-ac', str(canali), '-ar', str(SR), '-f', 'f32le', '-'],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).astype(np.float64).reshape(-1, canali)


def inviluppo(x, finestra):
    n = max(1, int(finestra * SR))
    q = x * x if x.ndim == 1 else np.mean(x * x, axis=1)
    c = np.concatenate([[0.0], np.cumsum(q)])
    i = np.arange(len(x))
    a, b = np.clip(i - n // 2, 0, len(x)), np.clip(i + n // 2, 0, len(x))
    return np.sqrt(np.maximum(c[b] - c[a], 0) / np.maximum(b - a, 1))


def misura_midi(x, atteso):
    """Nota realmente suonata (con i decimali), cercata con l'autocorrelazione entro un'ottava e mezzo da quella attesa."""
    seg = x[int(0.8 * SR): int(0.8 * SR) + 65536].sum(axis=1)
    seg = (seg - seg.mean()) * np.hanning(len(seg))
    sp = np.fft.rfft(seg, 2 * len(seg))
    ac = np.fft.irfft(np.abs(sp) ** 2)[:len(seg)]
    f = lambda m: 440 * 2 ** ((m - 69) / 12)
    lo, hi = int(SR / f(atteso + 15)), min(int(SR / f(atteso - 15)) + 2, len(seg) // 2)
    zona = ac[lo:hi]
    picchi = [i for i in range(1, len(zona) - 1) if zona[i] >= zona[i - 1] and zona[i] > zona[i + 1]]
    if not picchi:
        return None
    soglia = 0.85 * max(zona[i] for i in picchi)
    i = next(i for i in picchi if zona[i] >= soglia)                # il periodo piu' corto tra quelli forti
    y0, y1, y2 = zona[i - 1], zona[i], zona[i + 1]
    lag = lo + i + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2)
    return 69 + 12 * np.log2(SR / lag / 440)


def lavora(x):
    """Taglio iniziale, durata fissa, volume pareggiato nell'anello, dissolvenza incrociata, normalizzazione."""
    env = inviluppo(x, 0.02)
    riferimento = np.percentile(env, 80)
    inizio = max(0, int(np.argmax(env > 0.2 * riferimento)) - int(0.01 * SR))
    x = x[inizio:].copy()
    # Attacco piu' pronto: molti archi registrati "entrano" in mezzo secondo e piu', troppo tardi per seguire la bacchetta.
    # Si alza la parte iniziale (al massimo di 4 volte) finche' non arriva da sola a tre quarti del volume pieno.
    env = inviluppo(x, 0.05)
    arrivo = int(np.argmax(env > ATTACCO * riferimento))
    if arrivo:
        spinta = np.ones(len(x))
        spinta[:arrivo] = np.clip(ATTACCO * riferimento / np.maximum(env[:arrivo], 1e-6), 1, 4)
        n = int(0.05 * SR)
        spinta = np.convolve(np.pad(spinta, n, mode='edge'), np.ones(n) / n, mode='same')[n:-n]
        x *= spinta[:, None]
    fine = min(len(x), int(DURATA * SR))
    # Se la registrazione e' corta (o si spegne prima), l'anello si accorcia
    env = inviluppo(x, 0.4)
    vivi = np.nonzero(env > 0.35 * np.percentile(env, 80))[0]
    utile = min(fine, int(vivi[-1]) - int(0.2 * SR))
    b = min(int(ANELLO[1] * SR), utile)
    a = min(int(ANELLO[0] * SR), int(b * 0.5))
    sf = min(int(SFUMO * SR), a, (b - a) // 2)
    x = x[:min(len(x), b + int(0.1 * SR))].copy()
    # Pareggia il volume dentro l'anello (senza togliere il vibrato): evita il "respiro" a ogni giro
    env = inviluppo(x, 0.5)
    meta = np.mean(env[a:b])
    guadagno = np.clip(meta / np.maximum(env, 1e-6), 0.6, 1.7)
    peso = np.clip((np.arange(len(x)) - (a - sf)) / max(sf, 1), 0, 1)
    x *= (1 + (guadagno - 1) * peso)[:, None]
    # Dissolvenza a potenza costante: la fine dell'anello diventa uguale a cio' che precede il suo inizio
    k = np.linspace(0, np.pi / 2, sf)[:, None]
    x[b - sf:b] = x[b - sf:b] * np.cos(k) + x[a - sf:a] * np.sin(k)
    coda = len(x) - b
    x[b:] = x[a:a + coda]
    rampa = int(0.005 * SR)
    x[:rampa] *= np.linspace(0, 1, rampa)[:, None]
    x *= RMS / np.sqrt(np.mean(x[a:b] ** 2))
    picco = np.max(np.abs(x))
    volume = 1.0
    if picco > 0.95:                       # troppo appuntito: si abbassa il file e si compensa in riproduzione
        volume = picco / 0.95
        x /= volume
    return x, a / SR, b / SR, volume


def scrivi_ogg(x, percorso):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-c:a', 'libvorbis', '-qscale:a', '4', '-map_metadata', '-1', str(percorso)],
                   input=x.astype(np.float32).tobytes(), check=True)


def main():
    radice = Path(__file__).resolve().parent.parent
    p = argparse.ArgumentParser()
    p.add_argument('originali', type=Path, help='cartella dei WAV originali')
    p.add_argument('--scarica', action='store_true', help='scarica i file mancanti da GitHub')
    p.add_argument('--uscita', type=Path, default=radice / 'sviluppo/musica/direzione-orchestra-RICA/campioni')
    arg = p.parse_args()
    if arg.scarica:
        scarica(arg.originali)
    arg.uscita.mkdir(parents=True, exist_ok=True)
    mappa = {'fonte': 'VSCO 2 Community Edition (CC0)', 'commit': COMMIT, 'sezioni': SEZIONI, 'strumenti': {}}
    peso = secondi = 0
    avvisi = []
    for strumento, (_, note) in SCELTA.items():
        lista = []
        for nota in note:
            grezzo = leggi(arg.originali / file_locale(strumento, nota))
            x, a, b, volume = lavora(grezzo)
            atteso = numero_midi(nota)
            misurato = misura_midi(x, atteso)
            scarto = None if misurato is None else misurato - atteso
            # Si corregge solo la stonatura piccola; uno scarto grande va controllato a orecchio
            if scarto is None or abs(scarto) > 0.6:
                avvisi.append(f'{strumento} {nota}: attesa {atteso}, misurata {misurato}')
                preciso = float(atteso)
            else:
                preciso = round(float(misurato), 2)
            nome = file_locale(strumento, nota).replace('.wav', '.ogg')
            scrivi_ogg(x, arg.uscita / nome)
            lista.append({'midi': preciso, 'file': nome, 'inizioAnello': round(a, 4), 'fineAnello': round(b, 4), 'volume': round(float(volume), 3)})
            peso += (arg.uscita / nome).stat().st_size
            secondi += len(x) / SR
            print(f'{nome:28s} midi {preciso:6.2f} (atteso {atteso})  durata {len(x) / SR:.2f}s  anello {a:.2f}-{b:.2f}')
        mappa['strumenti'][strumento] = lista
    (arg.uscita / 'campioni.json').write_text(json.dumps(mappa, indent=1), encoding='utf-8')
    print(f'\n{peso / 1e6:.2f} MB compressi; in memoria a 48 kHz circa {secondi * 48000 * 8 / 1e6:.0f} MB')
    for a in avvisi:
        print('ATTENZIONE intonazione:', a, file=sys.stderr)


if __name__ == '__main__':
    main()
