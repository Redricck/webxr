"""Controlla le lezioni prima di consegnarle o pubblicarle.

Uso:
  python strumenti/verifica-lezione.py                       controlla tutte le lezioni (lezioni/ e sviluppo/) e i due catalogo.json
  python strumenti/verifica-lezione.py sviluppo/scienze/dna-RICA    controlla una sola cartella-lezione

Cosa controlla (ERRORE = da correggere, AVVISO = da guardare):
- lezione.json: campi obbligatori, tipi, versione "1.0", codice autore di 4 lettere maiuscole, durata, licenza;
- il codice autore e' lo stesso nel nome della cartella (<nome>-<CODICE>), in lezione.json e in autori.json, e il nome dell'autore coincide;
- stato: nell'area lezioni/ (studenti) la lezione deve essere "revisionata" con revisione { da, data }; in sviluppo/ puo' essere "bozza";
- la cartella sta nella materia giusta e la materia e' nel catalogo; ogni riga di catalogo.json punta a una cartella che esiste;
- lezione.js esiste e ha `export default` con `avvia`; nessun import da internet (CDN: la rete della scuola); nessun percorso assoluto;
- tutti i file .json della lezione sono validi;
- (avviso) cartelle di lezione non elencate nel catalogo; colori scritti a mano se la lezione usa comune/stile.js.
Esce con codice 1 se ci sono errori.
"""
import json, re, sys
from pathlib import Path

radice = Path(__file__).resolve().parent.parent
AREE = ('lezioni', 'sviluppo')
CAMPI = {  # nome -> (tipo, obbligatorio)
    'titolo': (str, True), 'descrizione': (str, True), 'materia': (str, True), 'autore': (str, True), 'codiceAutore': (str, True),
    'classe': (str, True), 'durataMinuti': (int, True), 'versione': (str, True), 'licenza': (str, True), 'stato': (str, True),
    'richiedente': ((str, type(None)), False), 'revisione': ((dict, type(None)), False), 'note': ((str, type(None)), False),
    'sezioni': (list, False),   # modalita' classe: [{id, nome, passi?}], vedi progetto/06-modalita-classe.md
}
errori, avvisi = [], []
def errore(dove, msg): errori.append(f'ERRORE  {dove}: {msg}')
def avviso(dove, msg): avvisi.append(f'AVVISO  {dove}: {msg}')
def carica(percorso, dove):
    try: return json.loads(percorso.read_text(encoding='utf-8'))
    except Exception as e: errore(dove, f'JSON non valido ({e})'); return None

autori = carica(radice / 'autori.json', 'autori.json') or {}

def verifica_lezione(cartella, area):
    rel = cartella.relative_to(radice).as_posix()
    parti = cartella.relative_to(radice / area).parts
    if len(parti) != 2: errore(rel, f'deve stare in {area}/<materia>/<nome>-<CODICE>/'); return
    materia, nomecart = parti
    m = re.fullmatch(r'([a-z0-9]+(?:-[a-z0-9]+)*)-([A-Z]{4}\d?)', nomecart)
    if not m: errore(rel, 'nome cartella: <nome-minuscolo-con-trattini>-<CODICE> (es. dna-RICA)'); codice_cart = None
    else: codice_cart = m.group(2)
    f = cartella / 'lezione.json'
    if not f.exists(): errore(rel, 'manca lezione.json'); return
    d = carica(f, rel + '/lezione.json')
    if not isinstance(d, dict): return
    for campo, (tipo, obbl) in CAMPI.items():
        if campo not in d:
            if obbl: errore(rel, f'manca il campo "{campo}" in lezione.json')
        elif not isinstance(d[campo], tipo) or isinstance(d[campo], bool):
            errore(rel, f'il campo "{campo}" ha il tipo sbagliato')
        elif isinstance(d[campo], str) and obbl and not d[campo].strip(): errore(rel, f'il campo "{campo}" e\' vuoto')
    for campo in d:
        if campo not in CAMPI: avviso(rel, f'campo sconosciuto "{campo}" in lezione.json')
    if d.get('materia') != materia: errore(rel, f'materia "{d.get("materia")}" diversa dalla cartella "{materia}"')
    if isinstance(d.get('versione'), str) and not re.fullmatch(r'\d+\.\d+', d['versione']): errore(rel, 'versione del tipo "1.0"')
    if isinstance(d.get('durataMinuti'), int) and not 1 <= d['durataMinuti'] <= 90: avviso(rel, 'durataMinuti insolita (1-90)')
    cod = d.get('codiceAutore')
    if isinstance(cod, str):
        if not re.fullmatch(r'[A-Z]{4}\d?', cod): errore(rel, 'codiceAutore: 2 lettere del nome + 2 del cognome, maiuscole (es. RICA; con omonimia RICA2)')
        if codice_cart and cod != codice_cart: errore(rel, f'codiceAutore "{cod}" diverso dal nome della cartella ("{codice_cart}")')
        if cod not in autori: errore(rel, f'il codice {cod} non e\' in autori.json')
        elif autori[cod] != d.get('autore'): errore(rel, f'autore "{d.get("autore")}" diverso da autori.json ("{autori[cod]}")')
    stato = d.get('stato')
    if stato not in ('bozza', 'revisionata'): errore(rel, 'stato: "bozza" oppure "revisionata"')
    rev = d.get('revisione')
    if stato == 'revisionata':
        if not (isinstance(rev, dict) and rev.get('da') and re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(rev.get('data', '')))):
            errore(rel, 'stato "revisionata" richiede revisione: { "da": "nomi di chi approva", "data": "AAAA-MM-GG" }')
    if area == 'lezioni' and stato != 'revisionata': errore(rel, 'in lezioni/ (menu studenti) ci vanno solo lezioni "revisionata": spostala in sviluppo/ o approvala')
    if area == 'sviluppo' and stato == 'revisionata': avviso(rel, 'e\' gia\' revisionata: puo\' passare da sviluppo/ a lezioni/')
    js = cartella / 'lezione.js'
    if not js.exists(): errore(rel, 'manca lezione.js')
    else:
        codice = js.read_text(encoding='utf-8')
        if not re.search(r'export\s+default', codice) or not re.search(r'\bavvia\s*\(', codice): errore(rel, 'lezione.js deve avere "export default { avvia(ctx) ... }"')
    for sorgente in cartella.glob('*.js'):
        testo = sorgente.read_text(encoding='utf-8')
        if re.search(r'''(from\s+|import\s*\(\s*)['"]https?://''', testo) or re.search(r'<script[^>]+src=["\']https?://', testo): errore(rel, f'{sorgente.name}: import da internet (CDN) non ammessi: copia la libreria nel progetto')
        if re.search(r'''['"](file:///|[A-Za-z]:\\|/home/|/Users/)''', testo): errore(rel, f'{sorgente.name}: percorso assoluto: usa ctx.importa / ctx.leggiJson')
        if re.search(r"from\s+['\"]comune/stile\.js['\"]", testo) and re.search(r"0x[0-9a-fA-F]{6}\b|['\"]#[0-9a-fA-F]{3,6}['\"]", testo): avviso(rel, f'{sorgente.name}: usa stile.js ma ha colori scritti a mano')
    for j in cartella.rglob('*.json'): carica(j, j.relative_to(radice).as_posix())

def tutte_le_cartelle(area):
    base = radice / area
    return sorted(p.parent for p in base.rglob('lezione.json')) if base.exists() else []

def verifica_catalogo(area):
    f = radice / area / 'catalogo.json'
    rel = f.relative_to(radice).as_posix()
    if not f.exists(): errore(rel, 'manca catalogo.json'); return
    c = carica(f, rel)
    if not isinstance(c, dict): return
    if c.get('area') != area: errore(rel, f'"area" deve essere "{area}"')
    materie = {m.get('id') for m in c.get('materie', []) if isinstance(m, dict)}
    visti = set()
    for voce in c.get('lezioni', []):
        if voce in visti: errore(rel, f'"{voce}" e\' elencata due volte')
        visti.add(voce)
        cart = radice / area / voce
        if not (cart / 'lezione.json').exists(): errore(rel, f'"{voce}" non ha una cartella con lezione.json'); continue
        mat = voce.split('/')[0]
        if mat not in materie: errore(rel, f'la materia "{mat}" non e\' nell\'elenco "materie" del catalogo')
    for cart in tutte_le_cartelle(area):
        voce = cart.relative_to(radice / area).as_posix()
        if voce not in visti: avviso(rel, f'la cartella "{voce}" non e\' elencata nel catalogo (non comparira\' nel menu)')

if len(sys.argv) > 1:
    cart = (Path(sys.argv[1]) if Path(sys.argv[1]).is_absolute() else Path.cwd() / sys.argv[1]).resolve()
    area = next((a for a in AREE if (radice / a) in cart.parents), None)
    if not area: sys.exit('La cartella deve stare dentro lezioni/ o sviluppo/')
    verifica_lezione(cart, area); n = 1
else:
    n = 0
    for area in AREE:
        verifica_catalogo(area)
        for cart in tutte_le_cartelle(area): verifica_lezione(cart, area); n += 1
for riga in errori + avvisi: print(riga)
print(f'\nLezioni controllate: {n} · errori: {len(errori)} · avvisi: {len(avvisi)}')
sys.exit(1 if errori else 0)
