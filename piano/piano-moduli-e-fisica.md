# Piano: piattaforma a lezioni, guida per autori, fisica

## Struttura finale (aggiornata: esperimenti separati dalle lezioni revisionate)

```
index.html                 menu studenti (da catalogo.json)
catalogo.json              materie + elenco delle SOLE lezioni revisionate
autori.json                codice autore -> nome e cognome (serve a evitare omonimie)
comune/                    parte fissa e collaudata (+ piattaforma.js, fisica.js nuovi)
lezioni/                   LEZIONI REVISIONATE (visibili agli studenti)
  scienze/molecole-RIxx/   <nome-lezione>-<CODICE AUTORE>/ con lezione.json + lezione.js + dati
  fisica/moto-proiettile-RIxx/
sviluppo/               BOZZE e prove (NON nel menu studenti)
  sviluppo.html         pagina separata con elenco e banner "Area sviluppo: lezione non approvata"
  catalogo.json
  <materia>/<nome>-<CODICE>/
modello-lezione/           da copiare per iniziare
strumenti/verifica-lezione.py
GUIDA-AUTORI.md
```

Ordine: prima la **materia**, dentro la materia le lezioni, ciascuna con il **codice autore** accanto.
Il codice sta in tre posti, sempre uguale: nome cartella, `lezione.json` (campo `codiceAutore`) e menu (scritta piccola accanto al titolo).

**Codice autore:** prime 2 lettere del nome + prime 2 del cognome, maiuscole, senza accenti né spazi (Riccardo Rossi = RIRO).
Nome o cognome di una sola lettera: si completa con X. Cognomi composti: si usa la prima parola.
**Omonimie:** `autori.json` collega ogni codice a una sola persona. Se due persone diverse hanno lo stesso codice, la seconda prende un numero (RIRO2). Lo script `verifica-lezione.py` blocca un codice usato da due nomi diversi.

**Stato "revisionata":** in `lezione.json`: `stato` (`bozza` | `revisionata`) e `revisione` (chi ha approvato e la data).
Promuovere una lezione = spostare la cartella da `sviluppo/` a `lezioni/`, mettere `stato: revisionata`, aggiungere la riga in `catalogo.json`.
Lo script rifiuta nel catalogo una lezione non revisionata o senza revisore. Chi approva lo decide Riccardo (vedi scelte).

## Interfaccia standard di una lezione

`lezione.js` esporta `avvia(contesto)`, `aggiorna(tempo)`, `chiudi()`.
Il `contesto` dà alla lezione: scena, three, audio, un registro per dichiarare oggetti afferrabili/premibili,
pannelli, i dati letti da JSON, la guida per il desktop. La lezione non crea mai renderer o controller.

`lezione.json`: titolo, autore, materia, classe, durata, versione, licenza (+ descrizione breve per il menu).
Autore e licenza compaiono nel menu e nel pannello Info.

## Ordine di lavoro (un passo per volta, ok di Riccardo tra l'uno e l'altro)

0. Correggere il bug della rotellina (v1.16), vedi sotto.
1. `comune/piattaforma.js` + `catalogo.json` + modello + **una** lezione migrata (DNA, la più piccola). Prova sul Pico 4.
2. Migrare molecole, tavola (con Legami), acqua, una alla volta. `scienze-vr/` resta funzionante finché non è tutto migrato, poi diventa un rimando.
3. `strumenti/verifica-lezione.py`, `modello-lezione/`, `GUIDA-AUTORI.md`.
4. `comune/fisica.js` e prima lezione di fisica.

## Bug della rotellina vuota

Su desktop (Chromium, tutte le schermate: menu, molecole, tavola, DNA, acqua) il pannello Impostazioni si apre completo.
Causa probabile in VR, trovata leggendo il codice: `scienze-vr/main.js`, `riportaOggetti()` rimette al loro posto iniziale tutti i blocchi
spostabili, e `gruppoImp` (il pannello) è nell'elenco `gruppiBlocco`. Quando si preme Ricentra (pulsante o tasto A/B) il pannello torna
all'origine della scena, cioè ai piedi/dentro lo studente, girato dalla parte sbagliata: sparisce o resta un rettangolo vuoto.
Correzione: se il pannello è aperto, lo riposiziono davanti allo sguardo invece di riportarlo all'origine.
Da confermare con Riccardo: l'ha visto vuoto dopo aver premuto Ricentra (o A/B) a pannello aperto?
Secondo difetto minore: il pannello si apre a 1 m, sopra il menu (a 1,05 m), e il testo del menu traspare dietro.

## Decisioni di Riccardo (2026-12-01)
- Codice autore di Riccardo: **RICA** (Riccardo Callà). Docente richiedente della lezione sull'acqua: Elisabetta Ruffa, **ELRU**.
- Una lezione si ultima con Riccardo e il docente che la richiede: l'approvazione e' loro (campo `revisione` in `lezione.json`).
- Lezioni non approvate: area **sviluppo** (`sviluppo/`), non visibile agli studenti. Le 4 lezioni di scienze gia' fatte ci restano finche' non sono approvate.
- Migrazione in 4 lezioni separate e licenza CC BY-SA 4.0: confermate.
- Fisica: nessuna richiesta di docenti, quindi la prima lezione e' una **demo** (moto del proiettile) in `sviluppo/fisica/`.

## Stato dei passi
- 0. Rotellina: fatto (scienze-vr v1.16 e nella nuova piattaforma).
- 1. Piattaforma + DNA: fatto.
- 2. Molecole, tavola (con Legami), acqua migrate in `sviluppo/scienze/`: fatto, da provare sul Pico 4.
- 3. `strumenti/verifica-lezione.py`, `modello-lezione/`, `GUIDA-AUTORI.md`: fatto.
- 4. `comune/fisica.js` e demo del proiettile in `sviluppo/fisica/`: da fare.
- Stile grafico nuovo (`stile.js`): non applicato, su richiesta di Riccardo.
