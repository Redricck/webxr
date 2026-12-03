# Elenco app

Ogni app ha la sua cartella in `C:\Users\Samsung\webXR`. Nuove app si aggiungono in fondo a questo file.

## 1. scienze-vr (cartella `scienze-vr`)
App didattica di scienze per studenti di scuola superiore. In italiano, uso gratuito a scuola. Moduli brevi (10-15 minuti), con un menu iniziale in VR da cui scegliere l'attività.

Moduli, uno alla volta e in quest'ordine:
1. **Costruisci la molecola**: atomi 3D da afferrare con i controller e avvicinare per formare legami. Molecole iniziali: H2O, CO2, CH4, NH3. Riscontro immediato in base alla valenza (corretto / manca qualcosa / troppi legami), con nome e formula.
2. **Tavola periodica**: tavola grande in 3D; selezionando un elemento si vede un modello semplice dell'atomo (livelli ed elettroni) e le informazioni di base.
3. **DNA**: doppia elica con appaiamento delle basi A-T e C-G come puzzle.
4. **L'acqua e le sue proprietà**: dalla bozza di lezione di Riccardo. Paradosso H₂O/H₂S, coesione, adesione, tensione superficiale, capillarità, con una sfida finale.

Stato: prima versione dei tre moduli pronta e provata su desktop (2026-11-24). Da provare sul Pico 4 (vedi `PROVA-SUL-PICO4.md`). Da rifinire dopo la prova: dettagli grafici, eventuale menu di scelta molecola nel visore, controlli di ordine di legame.

## Piattaforma a lezioni (dal 2026-12-01)
Le app diventano **lezioni** dentro una piattaforma unica (`index.html`, pagina principale), organizzate per materia e firmate con il codice dell'autore (es. RICA). Le lezioni non approvate stanno nell'area sviluppo (`sviluppo.html`). Prima lezione migrata: DNA. Da migrare: molecole, tavola periodica, acqua (docente ELRU). Nuova materia: fisica, con una demo del moto del proiettile. Dettagli in `piano/piano-moduli-e-fisica.md` e `CLAUDE.md`.

Nuova materia **musica** (2026-12-03): "Dirigi l'orchestra" (`sviluppo/musica/direzione-orchestra-RICA/`), ispirata a Maestro VR; Inno alla gioia, bacchetta = controller.
