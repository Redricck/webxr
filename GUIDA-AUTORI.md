# Guida per chi scrive una lezione VR

Questa guida è per i docenti (e per chi li aiuta) che vogliono aggiungere una lezione alle app VR della scuola. Si usa un editor di testo e un browser: non servono programmi da installare.

## Come funziona, in breve
- Ogni lezione è una **cartella** con dentro `lezione.json` (la scheda: titolo, autore, licenza...), `lezione.js` (il programma) e i file di testi e dati in JSON.
- Le cartelle stanno in due aree:
  - `sviluppo/` = lezioni **in via di sviluppo, non approvate**. Non sono visibili agli studenti. Qui si scrive e si prova.
  - `lezioni/` = lezioni **approvate** (dal docente che le ha richieste e da Riccardo). Sono quelle del menu degli studenti.
- Dentro ogni area si sceglie prima la **materia** (`scienze`, `fisica`...), poi la lezione: `sviluppo/scienze/dna-RICA/`.
- La piattaforma (`comune/`) fa tutto il resto: controller, menu, impostazioni, rotellina, pulsante Menu e Ricentra. Non si tocca.

## Il codice autore
Il nome della cartella finisce con il **codice dell'autore**: le prime 2 lettere del nome e le prime 2 del cognome, in maiuscolo, senza accenti né spazi. Riccardo Callà = `RICA`, Elisabetta Ruffa = `ELRU`.
- Nome o cognome di una sola lettera: si completa con X.
- Cognome composto: si usa la prima parola.
- Se due persone diverse avessero lo stesso codice, la seconda aggiunge un numero (`RICA2`).
- Il codice va scritto in tre posti, sempre uguale: nel nome della cartella, in `lezione.json` (`codiceAutore`) e in `autori.json` (con il nome completo). Il codice appare nel menu accanto al titolo.

## Passi per creare una lezione
1. **Copia** la cartella `modello-lezione/` dentro `sviluppo/<materia>/` e chiamala `<nome-lezione>-<CODICE>` (nome in minuscolo con i trattini, es. `pendolo-MAGI`).
2. Aggiungi te stesso in `autori.json`: `"MAGI": "Maria Gialli"`.
3. Compila `lezione.json` (vedi sotto).
4. Aggiungi **una riga** in `sviluppo/catalogo.json`, nell'elenco `lezioni`: `"fisica/pendolo-MAGI"`. Se la materia è nuova, aggiungila anche in `materie`.
5. Scrivi i testi in un file JSON (come `testi.json` del modello) e il programma in `lezione.js`.
6. **Controlla** con lo script: `python strumenti/verifica-lezione.py sviluppo/fisica/pendolo-MAGI` (senza il percorso controlla tutto). Corregge gli errori più comuni: campi mancanti, codice autore, stato, import da internet...
7. **Prova** sul computer: apri `sviluppo.html?l=fisica/pendolo-MAGI` (serve un piccolo server web o la pagina pubblicata; vedi `PUBBLICAZIONE.md`). Poi sul visore.

## `lezione.json`: la scheda della lezione
| Campo | Cosa scrivere |
|---|---|
| `titolo`, `descrizione` | Titolo breve e una frase che spiega la lezione |
| `materia` | Uguale alla cartella della materia (`scienze`, `fisica`...) |
| `autore`, `codiceAutore` | Nome e cognome, codice di 4 lettere |
| `richiedente` | Il docente che ha chiesto la lezione, oppure `null` |
| `classe`, `durataMinuti` | Per esempio `"Biennio superiori"` e `10` |
| `versione` | Della lezione, `"1.0"`, `"1.1"`... (si alza a ogni modifica) |
| `licenza` | Predefinita: `CC BY-SA 4.0` (altri possono riusarla citando l'autore) |
| `stato` | `"bozza"` oppure `"revisionata"` |
| `revisione` | `null` per le bozze; per le approvate `{ "da": "Nome Docente e Riccardo Callà", "data": "2026-12-31" }` |
| `note` | Cosa va ancora controllato (appare nel pannello Info) |

Nel visore, dalla rotellina > **Info** si vedono autore (con codice), licenza e stato della lezione.

## `lezione.js`: il programma
Esporta tre funzioni (vedi `modello-lezione/lezione.js`, commentato riga per riga):
- `avvia(ctx)` parte quando lo studente sceglie la lezione: crea gli oggetti 3D e dice cosa si può prendere o premere.
- `aggiorna(t)` è chiamata a ogni fotogramma (animazioni, fisica). Facoltativa.
- `chiudi()` quando si torna al menu.

Cosa offre `ctx`:
| Voce | A cosa serve |
|---|---|
| `ctx.THREE`, `ctx.gruppo` | three.js e il gruppo dove mettere **tutti** gli oggetti (a fine lezione sparisce da solo) |
| `ctx.leggiJson('testi.json')` | legge un file JSON della tua cartella |
| `await ctx.importa('./altro.js')` | importa un altro file della tua cartella (non usare `import` diretto: così il visore non usa copie vecchie) |
| `await ctx.banco({ scala, pivot, sopra, zCentro })` | mette l'esperimento su un banco da laboratorio, a portata di mano da seduti (consigliato) |
| `ctx.pannello({ larghezza, altezza, px })` | pannello di testo nel posto standard (in alto a sinistra del banco, girato verso gli occhi) |
| `ctx.colonna({ larghezza })` → `.aggiungi(testo, azione)`, `.scegli(pulsante)` | pulsanti nel posto standard (colonna a destra del banco); `scegli` evidenzia una scelta esclusiva |
| `ctx.pulsante(testo, larghezza, altezza, posizione, azione, gruppo, inclinazione)` | pulsante 3D in un punto a scelta (meglio `ctx.colonna`) |
| `scrittaSprite(testo, { colore, larghezza })` da `comune/pannello.js` | scritta breve sempre girata verso chi guarda (le scritte uguali sono condivise: non liberarne la texture) |
| `ctx.interazione = { afferrabili, alAfferra, alRilascio, schede, ... }` | cosa si può prendere, spostare e cosa succede (vedi modello) |
| `ctx.audio.suono('click')` | suoni: `click`, `prendi`, `aggancio`, `successo`, `errore`... |
| `ctx.registraStelle(0..3)` | salva nel browser le stelle migliori, mostrate nel menu |
| `ctx.registraPunti(punti, max)` | come sopra, dai punti di una sfida (90% = 3 stelle, 60% = 2, 30% = 1) |
| `ctx.guida('<b>Titolo.</b> testo')` | aiuto in alto sul computer |
| `ctx.vista(punto, distanza)` | dove guarda la camera con il mouse |
| `ctx.vibra(oggetto, intensità, ms)` | vibrazione del controller |
| `ctx.mostraLaboratorio(false)` | nasconde la stanza di laboratorio per usare un ambiente tuo (torna da sola a fine lezione) |
| `ctx.controllerXR()`, `ctx.inVR()` | i due controller del visore (posizione e direzione, per gesti liberi come dirigere con la bacchetta) e se la sessione VR è in corso |

## Regole da rispettare
- **Italiano**, codice commentato: lo leggeranno altri docenti.
- Tutto in **moduli ES senza build**; three.js è già nella piattaforma (`import ... from 'three'`). Mai file da internet (CDN): la rete della scuola.
- **Testi e dati in JSON**, separati dal codice. I dati scientifici da fonti aperte, con licenza controllata: attribuzione in `comune/dati/LICENZE-DATI.md`.
- Visore leggero: pochi oggetti, geometrie semplici, niente effetti pesanti. Funziona anche con mouse sul computer.
- Nessun tracciamento, nessun account, nessun dato degli studenti.
- Controller: grilletto = pulsanti e oggetti piccoli; presa laterale = oggetti grandi (schede). I tasti Menu, Ricentra e la rotellina ci sono già.
- Pannelli ad altezza occhi (1,3-2,0 m), pulsanti sotto, a 0,5-1 m davanti; testo grande e frasi brevi.

## Come una lezione diventa "approvata"
1. La lezione si ultima insieme al docente che l'ha richiesta, in `sviluppo/`.
2. Il docente richiedente e Riccardo la provano sul visore e controllano i testi (le parti dubbie stanno in `note`).
3. Quando sono d'accordo: in `lezione.json` si mette `stato: "revisionata"` e `revisione` (chi ha approvato e la data), la cartella si **sposta** da `sviluppo/<materia>/` a `lezioni/<materia>/`, e la riga passa da `sviluppo/catalogo.json` a `lezioni/catalogo.json`.
4. `python strumenti/verifica-lezione.py` deve dire 0 errori.
Lo script rifiuta in `lezioni/` qualunque lezione non revisionata.

## Pubblicare
Vedi `PUBBLICAZIONE.md`. Dopo ogni modifica a `comune/` si aggiorna la versione con `python strumenti/aggiorna-piattaforma.py 2.N`, così il visore non usa file vecchi.

## Prestazioni (visore mobile)
- Oggetti uguali (atomi, sfere, cilindri): **stessa geometria e stesso materiale** per tutti (es. un materiale per colore, creato una volta). La piattaforma li disegna allora con un solo disegno (`comune/istanze.js`); con un `new Material` per ogni oggetto invece ognuno costa un disegno.
- Evitare i materiali trasparenti quando non servono (costano di piu' e non si possono raggruppare).
- Per misurare: `node strumenti/test-xr/prova-prestazioni.cjs` (disegni per occhio, triangoli, texture).
