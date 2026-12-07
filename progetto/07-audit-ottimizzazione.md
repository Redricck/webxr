# Audit e ottimizzazione dell'app (ramo `ottimizzazione-audit`)

Punto di ripresa. Lavoro iniziato il 2026-12-05 su richiesta di Riccardo, in quattro tappe con il suo ok tra una e l'altra.
**Non e' su main**: si pubblica solo quando Riccardo lo dice.

| Tappa | Stato |
|---|---|
| 1. Prestazioni (disegni, poligoni, texture, luci) | **fatta**, test passati; manca la prova sul Pico 4 e l'ok di Riccardo |
| 2. Codice comune (duplicati scienze-vr/lezioni, struttura uniforme, superfluo) | **fatta** (2026-12-05), test passati; in attesa dell'ok di Riccardo |
| 3. Interazione (mani e controller coerenti, meno bottoni, piu' oggetti afferrabili, menu coerenti) | **fatta** (2026-12-05, v2.18), test passati; in attesa dell'ok di Riccardo |
| 4. Peso e caricamento (GLB, campioni audio, three.js) | **fatta** (2026-12-05, v2.19), test passati; in attesa dell'ok di Riccardo |

## Tappa 1: cosa e' cambiato (piattaforma v2.17)
- `comune/istanze.js` (nuovo): **istanze automatiche**. Prima di ogni fotogramma la piattaforma cerca le mesh opache visibili che
  condividono geometria e materiale (almeno 4 copie, es. gli atomi) e le disegna con una sola `InstancedMesh`; le originali
  restano oggetti normali per raggio, prese e test (nascoste solo durante il disegno). Le lezioni non devono fare nulla,
  basta che **riusino la stessa geometria e lo stesso materiale** per gli oggetti uguali. Esclusione: `userData.nonIstanziare = true`.
- Tavola periodica: le 118 caselle (118 disegni trasparenti) diventano **un disegno**: atlante 2048x1024 con tutte le scritte,
  `InstancedMesh` con `uvOffset` per casella e `instanceColor` per la vista famiglie; le caselle restano mesh invisibili per il raggio.
- DNA, molecole, acqua: materiali e scritte condivisi per colore/lettera/elemento (prima uno nuovo per ogni pezzo).
- Orchestra: sala e pubblico con materiale Lambert (prima Standard su quasi tutto lo schermo); musicisti invariati.
- `piattaforma.js`: `window.__piattaforma` espone `renderer`, `tempi` (ms di logica e di disegno) e `istanze`; `menu.js`: `userData.pulsante`.
- Test: `strumenti/test-xr/prova-prestazioni.cjs` (nuovo); `prova-leva`, `prova-brani`, `prova-suono` accettano `CHROMIUM=...`.

## Tappa 2: cosa e' cambiato
- `scrittaSprite(testo, opz)` in `comune/pannello.js`: una sola funzione per le scritte brevi (prima 4 copie in acqua, DNA, molecole, legami);
  scritte uguali condividono texture e materiale (massimo 300 in memoria). Non liberare la texture di una scritta.
- Nuove voci di `ctx`: `ctx.pannello({...})` (pannello in alto a sinistra del banco), `ctx.colonna({...})` con `.aggiungi(testo, azione)` e
  `.scegli(pulsante)` (pulsanti a destra del banco, scelta esclusiva), `ctx.registraPunti(punti, max)` (stelle da una sfida;
  prima la formula era copiata in 3 lezioni). Usate da DNA, molecole e acqua: stesso aspetto e stesse posizioni di prima.
- Acqua: `tavola.json` (31 KB, copia di quella della tavola periodica) sostituito da `elementi-acqua.json` (solo H, O, S).
- `modello-lezione/` riscritto sulla struttura standard (banco + ctx.pannello + ctx.colonna + scrittaSprite); `GUIDA-AUTORI.md` con le voci nuove
  e una sezione Prestazioni. Il modello e' stato provato aggiungendolo per un momento al catalogo (37 controlli, 0 errori).
- Non toccati: `scienze-vr/` (resta finche' Riccardo non approva le lezioni migrate: e' il duplicato piu' grosso, circa 170 KB di codice),
  `comune/stile.js` (decisione di Riccardo), riserve dell'orchestra (`orchestra.js`, `sintetizzatore.js`).

## Tappa 3: cosa e' cambiato (v2.18)
- Tavola periodica **al banco**, come le altre lezioni di scienze: si sta seduti, la tavola e' un cartellone dietro il banco (alzata a 2,05 m
  per non essere coperta), il modello dell'atomo (scala 0,6) e il pannello delle informazioni stanno sul piano, gli atomi dei Legami partono
  sul piano (`yAtomi`, `zAtomi` in `legami.js`). Pulsanti nella colonna a destra (`ctx.colonna`): Famiglie, Sfida, Legami; nei Legami
  la stessa colonna mostra i 5 casi, Ricomincia e "◀ Tavola" (2 colonne). Il modello dell'atomo si prende anche col grilletto.
- Molecole: da 12 pulsanti a 3. "Altra molecola ▶" passa alla successiva (10 in elenco), poi Ricomincia e Sfida; la guida dice "n di 10".
- Coerenza: tutte le lezioni di scienze hanno pannello in alto a sinistra e scelte in colonna a destra; mani e controller passano gia' tutti
  da `controller.js` (pizzico = grilletto, pollice+medio = presa), nessuna lezione li tratta a parte (orchestra: bacchetta = indice, voluto).
- Da provare sul Pico 4: tavola leggibile e raggiungibile col raggio da seduti (anche lantanidi e attinidi in basso), atomo sul banco,
  Legami sul banco; molecole con "Altra molecola".

## Tappa 4: cosa e' cambiato (v2.19)
- `strumenti/alleggerisci-glb.py` (nuovo): riduce le texture dentro un GLB (lato massimo 512, JPEG) e compatta i colori dei vertici
  (da decimali a 4 byte, formato standard glTF). Geometrie, nomi e materiali identici.
- Controller: profilo Pico 4 da 751 a 171 KB l'uno (texture PNG 1024 -> JPEG 512); profilo generico da 1,4 MB a 226 KB l'uno.
- Orchestra: `orchestra.glb` 1292 -> 1052 KB, `sala.glb` 652 -> 525 KB (dopo `sorgenti-3d/orchestra/costruisci.py` rilanciare lo script).
- `strumenti/test-xr/prova-peso.cjs` (nuovo): MB scaricati dal menu e da ogni lezione. Con l'emulatore (profilo generico) il menu passa
  da 4,1 a 1,9 MB, le lezioni di scienze da 4,4-4,6 a 2,2-2,4 MB, l'orchestra da 8,2 a 5,7 MB. Sul Pico 4 (profilo pico-4) circa 1,2 MB
  in meno a ogni prima apertura.
- Lasciati com'erano: three.js (675 KB, GitHub Pages lo comprime a circa 170 KB; senza build non si puo' ridurre), campioni audio
  (gia' Ogg compressi, circa 2 MB), `laboratorio-arredi.glb` (510 KB, senza colori ne' texture da compattare).
- Idea non fatta, da decidere: un "service worker" che tiene i file nel visore (apertura quasi istantanea dalla seconda volta, anche con
  rete scolastica lenta). Rischio: copie vecchie in cache, problema gia' visto; va fatto con cura e provato sul Pico.
- Da provare sul Pico 4: controller ancora nitidi da vicino (texture 512), orchestra con gli stessi colori, tempo di apertura.

## Copia offline (v2.20, chiesta da Riccardo dopo la tappa 4)
- `sw.js` (service worker) registrato da `comune/piattaforma.js`: file con `?v=` dalla copia, pagine e file senza numero prima dalla rete, `comune/lib` e `comune/profili` dalla copia aggiornata in sottofondo. Interruttore `SPENTO` in `sw.js`. Dettagli in `PUBBLICAZIONE.md`.
- Test `prova-cache.cjs`: seconda apertura 0 file numerati riscaricati, apertura senza rete ok, versione nuova scaricata e copia vecchia tolta.
- Da provare sul Pico 4: seconda apertura piu' veloce; dopo una pubblicazione nuova compare la versione nuova (Impostazioni).

## Correzioni dopo la prova di Riccardo sul Pico 4 (v2.21, 2026-12-06, ramo `correzioni-pico`)
Vedi CLAUDE.md. Disegni (emulatore, contati come in prova-prestazioni): quasi invariati (+4 al massimo; i cassetti chiusi costano solo il frontale).
Da provare sul Pico 4: dashboard del menu, menu che non si sposta uscendo dalle lezioni, scritte della barra, cassetti, banco solido, tasto medio per sapone e contagocce (anche con le mani: pollice+medio), provetta da inclinare, getto della brocca.

## Secondo giro (v2.22, 2026-12-06, ramo `correzioni-pico-2`)
Vedi CLAUDE.md. Da provare sul Pico 4: menu al banco (altezza e distanza), blocco Ricentra/Menu/Impostazioni, cassetti, nuvole di molecole, vaschetta.

## Misure (disegni per occhio, emulatore; prima -> dopo)
| Scena | prima | dopo |
|---|---|---|
| menu | 42 | 42 |
| molecole | 66 | 66 |
| tavola periodica | 155 | **38** |
| DNA | 141 | **88** |
| acqua paradosso | 145 | **100** |
| acqua coesione | 122 | **67** |
| acqua adesione | 117 | **67** |
| acqua tensione | 199 | **108** |
| acqua moneta / capillarita' | 69 / 84 | 69 / 84 |
| orchestra (dal podio) | 47 | 47 (sala piu' leggera da disegnare) |

Test 2026-12-05 dopo le modifiche: `npm test` 33 controlli 0 errori; `prova-mani`, `prova-leva`, `prova-brani`, `prova-suono` ok.

## Da provare sul Pico 4 (tappa 1)
- Fluidita' in tavola periodica, DNA e acqua (Tensione e Paradosso): prima scattavano di piu'?
- Tavola: scritte delle caselle nitide, vista "Famiglie" (caselle scure), casella scelta che esce.
- Atomi delle molecole e dell'acqua: si afferrano e si muovono senza ritardo rispetto alla mano.
- Orchestra: sala e pubblico con un aspetto ancora buono (materiale piu' semplice).

## Idee annotate per le tappe successive
- Ancora pesanti: orchestra 180.000 triangoli per occhio (sala 41.000, busti violino 24.000): LOD o semplificazione in Blender.
- Scritte sprite (DNA 24, acqua 18): un disegno ciascuna; possibile atlante.
- Pulsanti: canvas 1024 px ciascuno (circa 1-3 MB di memoria video l'uno).
- Controller Pico 4: PNG 605 KB; profilo generico 1,4 MB.
- `scienze-vr/` duplica `dna.js`, `legami.js`, `tavola.js`, `molecole.js`, `acqua.js` delle lezioni migrate.

## Come riprendere
```
git clone https://github.com/Redricck/webxr && cd webxr && git checkout ottimizzazione-audit
cd strumenti/test-xr && npm install && npm test && node prova-prestazioni.cjs
```
Poi leggere questo file e passare alla tappa successiva solo con l'ok di Riccardo.


## v2.23 (2026-12-07, ramo `correzioni-pico-3`): terzo giro dopo la prova sul Pico 4
Comandi della seduta accanto alla sedia (sedia su/giu', posto avanti/indietro con limite), attrezzi dei cassetti prendibili,
flacone e brocca che restano dove si lasciano, Tensione con 45 molecole, moneta da 2 euro vera, lampeggi corretti (vaschetta,
bottiglie del banco), scritte non piu' coperte dalle bottiglie. Test: prova-xr 33/0, prova-leva, prova-mani, prova-cache, prova-banco (nuovi controlli).
