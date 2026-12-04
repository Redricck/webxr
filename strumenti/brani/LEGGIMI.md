# Brani di "Dirigi l'orchestra"

Come si rifanno i file `sviluppo/musica/direzione-orchestra-RICA/brani/*.json`:

    python3 -I strumenti/brani/costruisci_brani.py

- `partiture/*.ly`: partiture del Mutopia Project (LilyPond), tutte di **pubblico dominio**: `ode.ly` (Inno alla gioia), `k525.ly` (Mozart, Eine kleine Nachtmusik, KV 525), `mk.ly` (Grieg, op. 46 n. 4, per pianoforte).
- `lily2note.py`: piccolo lettore del LilyPond usato da quelle partiture (note, durate, dinamiche, forcelle, tempi, corone). Controllato contro la conversione relativo->assoluto di python-ly (stesse altezze) e con la somma delle battute: K525 = 137 battute per voce, Grieg = 88, Inno = 16. **Non confrontato a mano con la partitura su carta**: da far fare a un insegnante di musica.
- `costruisci_brani.py`: distribuisce le voci sulle sezioni, adatta le ottave alla tessitura degli strumenti, scrive le curve di dinamica, le corone e le **entrate** (segnali alle sezioni).

## Cosa e' della partitura e cosa e' nostro
Scritto in `fonte` e `adattamento` di ogni brano. In breve: altezze, ritmi, dinamiche e tempi scritti sono della partitura; sono nostri l'orchestrazione di Grieg (la fonte e' per pianoforte) e dell'Inno (4 voci ripetute con sezioni via via piu' numerose), il raddoppio dei contrabbassi in Mozart, la fermata finale dell'Inno, il tempo a cui arriva lo "stretto" di Grieg (180), la direzione "in 2" per Mozart e Grieg.

## Su Maestro VR (ispirazione, non copia)
Ripreso come idea: bacchetta in mano, tempo dal gesto, dinamica dall'ampiezza, brani di repertorio, entrate delle sezioni, giudizio finale del direttore. Non ripresi: modalita' di gioco complete, risorse grafiche e sonore, codice, testi. Differenze: sezioni indicate puntando il controller (o tasti 1-7 sul computer), nessun repertorio a pagamento, finalita' didattica.

## Licenze
Partiture: pubblico dominio (Mutopia). Campioni: VSCO 2 Community Edition, CC0. Modelli: Blender, fatti da Claude. Codice e lezione: CC BY-SA 4.0.
