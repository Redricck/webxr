# Test automatici (senza visore)

Un solo comando apre il sito in Chromium senza finestra, **emula un visore VR** (libreria IWER, modello Meta Quest 3) e prova la piattaforma come farebbe un utente. Serve a Claude (e a chi sviluppa) per accorgersi subito di errori, senza il Pico 4.

## Come si lancia (sul PC di Riccardo, una volta sola la preparazione)
```
cd C:\Users\Samsung\webXR\strumenti\test-xr
npm install
npx playwright install chromium
npm test
```
Dopo, basta `npm test` (circa 1-2 minuti). Opzioni: `node prova-xr.cjs --solo dna` (una sola lezione), `--visibile` (mostra la finestra). Esce con codice 1 se un controllo fallisce.
Leve a scorrimento della lezione dell'acqua: `node prova-leva.cjs` (la leva resta sul binario, temperatura e legami H cambiano).
Risultati: `strumenti/test-xr/risultati/` (screenshot `.png` + `rapporto.json`); la cartella non va su git.
Prima, e in aggiunta: `python strumenti/verifica-lezione.py` (controlla i file `lezione.json` e i cataloghi, senza browser).

Suono dell'orchestra: `node prova-suono.cjs` calcola l'audio senza altoparlanti e controlla note, intonazione, forte/piano, corone, memoria e riserva sintetizzata.

## Cosa controlla in automatico
- `index.html` e `sviluppo.html`: partono, nessun errore in console, nessun file mancante (404), `immersive-vr` supportato, menu 3D disegnato.
- Entrata in VR con il pulsante "Entra in VR" e uscita.
- Menu in VR col controller emulato: grilletto su materia, poi su lezione (la lezione parte), tasto A (ricentra), ritorno al menu.
- Ogni lezione nei due `catalogo.json`: si apre con `?l=`, nessun errore, entra in VR, preme fino a 3 pulsanti 3D e la presa laterale, screenshot desktop e VR.
Gli screenshot si guardano a occhio: il test dice "non e' rotto", non "e' bello".

## Cosa NON puo' verificare (resta da provare a mano sul Pico 4)
Leggibilita' dei testi e nitidezza, comodita' di altezza e distanze, raggiungibilita' degli oggetti piccoli, scatti e frame rate (il test usa rendering software, lento), vibrazione dei controller, audio, hand tracking (il Pico Browser non lo passa), differenze del Browser Pico (cache, estensioni WebXR), comfort. Anche il vero modello di controller Pico 4 e le sue mappature dei tasti: l'emulatore usa quelle di Quest 3.

## Per chi scrive lezioni
Le lezioni nuove nel catalogo vengono provate da sole. La pagina espone `window.__piattaforma` (scena, controller, lezione attiva): serve ai test, non toccarla.


## Test delle mani (hand tracking)
`node prova-mani.cjs` (in `strumenti/test-xr/`): IWER emula le mani (`device.primaryInputMode = 'hand'`, `hands.right.setPin({anchor:'index-tip', target})`, `updatePinchValue`). Controlla tocco con l'indice, pizzico e trascinamento, menu del polso (`wristRotation: [-0.707,0,0,0.707]` = palmo verso la testa), orchestra con la mano, passaggio controller<->mani. Se il Chromium di Playwright non e' installato: `CHROMIUM=/percorso/chrome node prova-mani.cjs`. Le coordinate vanno corrette con lo spostamento camera-testa (vedi `punta()` nel file). Non prova il Pico 4.

## Modalità classe
`cd strumenti/test-xr; npm install; npm run test:classe`: avvia il vero server di classe, la pagina del docente e due visori (uno VR emulato, uno su schermo) e controlla che seguano lezione, esperimento, passo, pausa, «porta qui», elenco collegati e vista dello studente. Vedi `progetto/06-modalita-classe.md`.
