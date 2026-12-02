"""Aggiorna il numero di versione della piattaforma delle lezioni prima di pubblicarla.

Uso:  python strumenti/aggiorna-piattaforma.py 2.1      (versione nello stile "maggiore.minore")

Cosa fa, in index.html (pagina principale, area lezioni) e sviluppo.html:
- imposta `versione: 'N'` nell'avvio (mostrato in Impostazioni e in Info);
- riscrive l'importmap aggiungendo "?v=N" a tutti i file .js di comune/ (esclusa la libreria three),
  cosi' il browser del visore non usa copie vecchie dalla cache.
Le lezioni ricevono lo stesso ?v=N dalla piattaforma quando le carica (lezione.js, JSON, file importati con ctx.importa).
(Per la vecchia app scienze-vr resta valido strumenti/aggiorna-versione.py.)
"""
import json, re, sys
from pathlib import Path

radice = Path(__file__).resolve().parent.parent
n = sys.argv[1]
assert re.fullmatch(r'\d+\.\d+', n), 'la versione deve essere del tipo 2.1'

voci = {"three": "./comune/lib/three/three.module.min.js"}
for f in sorted((radice / "comune").glob("*.js")):
    voci[f"comune/{f.name}"] = f"./comune/{f.name}?v={n}"
    voci[f"./comune/{f.name}"] = f"./comune/{f.name}?v={n}"   # import relativi fatti dai file di comune/ tra loro
voci["comune/"] = "./comune/"   # tutto il resto (lib, profili...) senza versione
mappa = json.dumps({"imports": voci}, indent=1, ensure_ascii=False)

for nome in ("index.html", "sviluppo.html"):
    p = radice / nome
    html = p.read_text(encoding="utf-8")
    html = re.sub(r'<script type="importmap">.*?</script>', lambda m: f'<script type="importmap">\n{mappa}\n</script>', html, flags=re.S)
    html = re.sub(r"versione: '[\d.]+'", f"versione: '{n}'", html)
    p.write_text(html, encoding="utf-8")
    print(f"{nome}: versione {n}")
