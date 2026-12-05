# Sorgenti 3D (Blender)

Modelli creati per le lezioni. Si rigenerano dagli script: si modifica lo script, non il `.blend`.

## orchestra/
- Script: `costruisci.py` (lancia tutto), `utilita_mesh.py`, `figura.py` (persone, sedie, leggii), `archi.py`, `fiati.py`, `sala.py`; `anteprima.py` mette luci e fotocamera.
- `orchestra.blend`: il risultato, apribile in Blender 5.3 (collezione `anteprima`: i sei strumenti in fila).
- Esporta in `sviluppo/musica/direzione-orchestra-RICA/modelli/`: `orchestra.glb`, `sala.glb`, `orchestra.json`.
- Rigenerare: `blender --background --python sorgenti-3d/orchestra/costruisci.py` e poi alleggerire i GLB: `python strumenti/alleggerisci-glb.py sviluppo/musica/direzione-orchestra-RICA/modelli/orchestra.glb` (e `sala.glb`).

Misure (2026-12-03): 6.000-7.300 triangoli per musicista; orchestra e sala viste dal podio circa 170.000 triangoli e 27 disegni; GLB circa 2 MB in tutto, nessuna texture (colori nei vertici).

## laboratorio/
- `laboratorio_blender.py`: banco (a misura reale, piano a 76 cm dal pavimento), sedia (base + seduta mobile), tubo, vaschetta, arredi della stanza. `banco.blend`, `sedia.blend`, ...: risultati.
- Rigenerare: `blender -b -P sorgenti-3d/laboratorio/laboratorio_blender.py -- <cartella di uscita> [banco sedia tubo vaschetta arredi]`, poi copiare i `.glb` in `comune/modelli/` (banco, sedia, laboratorio-arredi) o nella lezione (tubo, vaschetta).
- Anche nel container, senza il PC di Riccardo: `pip install bpy==5.3.0` (Blender come modulo Python, serve Python 3.13) e `python laboratorio_blender.py -- ...` (vedi progetto/05-tecniche-e-strumenti.md).

## Licenze
Nessun asset esterno: geometria e colori sono scritti da Claude negli script di questa cartella.
Licenza come la lezione (CC BY-SA 4.0). Se in futuro si aggiunge un asset esterno, annotare qui autore, fonte e licenza.
