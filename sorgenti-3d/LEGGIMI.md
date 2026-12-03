# Sorgenti 3D (Blender)

Modelli creati per le lezioni. Si rigenerano dagli script: si modifica lo script, non il `.blend`.

## orchestra/
- Script: `costruisci.py` (lancia tutto), `utilita_mesh.py`, `figura.py` (persone, sedie, leggii), `archi.py`, `fiati.py`, `sala.py`; `anteprima.py` mette luci e fotocamera.
- `orchestra.blend`: il risultato, apribile in Blender 5.3 (collezione `anteprima`: i sei strumenti in fila).
- Esporta in `sviluppo/musica/direzione-orchestra-RICA/modelli/`: `orchestra.glb`, `sala.glb`, `orchestra.json`.
- Rigenerare: `blender --background --python sorgenti-3d/orchestra/costruisci.py`

Misure (2026-12-03): 6.000-7.300 triangoli per musicista; orchestra e sala viste dal podio circa 170.000 triangoli e 27 disegni; GLB circa 2 MB in tutto, nessuna texture (colori nei vertici).

## Licenze
Nessun asset esterno: geometria e colori sono scritti da Claude negli script di questa cartella.
Licenza come la lezione (CC BY-SA 4.0). Se in futuro si aggiunge un asset esterno, annotare qui autore, fonte e licenza.
