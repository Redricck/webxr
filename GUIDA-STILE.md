# Guida allo stile grafico: "Pastello morbido"

Scelto da Riccardo il 2026-12-01 (confronto A cartoon / B pastello / C neon in `stile-demo.html`). Vale per **tutte** le app e lezioni. Non reinterpretarlo: usa `comune/stile.js` e queste regole.

## In una riga
Forme tonde, niente contorni, luce morbida, cielo a sfumatura, colori da una palette a scelta (pastello o classica). Calmo e leggibile, economico per il Pico 4.

## Palette: due varianti, un solo parametro
Stile (forme, materiali, luci) sempre uguale; cambiano solo i colori. Si sceglie con `applicaStile(scena, { palette: 'pastello' })` oppure `'classica'` (o con `impostaPalette(nome)`, **prima** di creare gli oggetti: i colori si fissano alla creazione). **Predefinita: classica** (scelta da Riccardo il 2026-12-01); il pastello resta disponibile. Demo a confronto: `stile-palette-demo.html`.

Nel codice si usano i **ruoli** (`PALETTA.principale`, ecc.), mai i colori letterali:
| Ruolo | Pastello | Classica | Uso |
|---|---|---|---|
| principale | `#ff8fa3` rosa | `#d6584f` rosso mattone | colore principale, pulsanti, ossigeno |
| secondario | `#a8d8f0` azzurro | `#4a86c5` blu | secondo colore, idrogeno (pastello) |
| evidenza | `#ffd6a5` pesca | `#f2b84b` ocra | particelle, elettroni, evidenziazioni |
| legame | `#e3d1f0` lavanda | `#9aa5b4` grigio-blu | legami, collegamenti |
| natura | `#b8e6c9` menta | `#5fa879` verde salvia | terzo colore (natura, esiti positivi) |
| chiaro | `#fff8ef` crema | `#f6f3ec` avorio | piedistalli, superfici chiare |
| pavimento | `#f6e3c8` sabbia | `#d8d0bf` beige | pavimento |
| inchiostro | `#6b5b73` | `#2f3a4a` | testo e parti scure (mai nero puro) |

Elementi chimici: `ELEMENTI.H`, `.O`, `.C`, `.N`, `.S`, `.Na`, `.Cl` (cambiano con la palette: nella classica H bianco-grigio, O rosso, C grigio scuro, N blu, S giallo, come nei modellini di chimica). Cielo, testo delle schede e nebbia cambiano da soli. Colori del testo di riscontro: `RISCONTRO.ok / avviso / errore` (uguali nelle due palette).

## Regole
1. **Colori**: niente esadecimali nuovi e niente nomi di colore: solo i ruoli di `PALETTA` e `ELEMENTI`, così la lezione funziona in entrambe le palette. Serve un ruolo in più? Aggiungilo a **tutte e due** le palette in `stile.js` e a questa tabella.
2. **Materiali**: solo `materiale(colore)` (Lambert, opaco). Niente `MeshStandardMaterial`/`Physical`, niente metallo, riflessi, trasparenze (salvo ombra finta e vetri molto semplici con opacità ≥ 0.5).
3. **Niente contorni** scuri. Le forme si distinguono per tinta e per la luce.
4. **Forme tonde**: sfere, cilindri e capsule; schede con angoli arrotondati (`scheda()`). Evita spigoli vivi e cubi se non servono.
5. **Luci**: una emisferica + una direzionale, create da `applicaStile(scena)`. Mai aggiungere altre luci. Mai ombre dinamiche (`castShadow` vietato): usa `ombraFinta()`.
6. **Sfondo**: `applicaStile` mette la sfumatura di cielo della palette e nebbia leggera. Non cambiare lo sfondo per lezione.
7. **Pavimento**: `pavimento()`. Piedistalli: `piedistallo()`.
8. **Testo**: font `STILE.font`; colori da `STILE.testo` (titolo, corpo, fondoScheda); titoli ≥ 30% dell'altezza della scheda, corpo ≥ 17%. Pochi testi per schermata, frasi brevi in italiano.
9. **Prestazioni**: sfere da 20x14 segmenti (già in `sfera()`); max circa 6-8 nuvolette decorative; animazioni solo con `rotation`/`position`/`scale` (nessun ricalcolo di geometrie ogni frame).
10. **Animazioni**: lente e morbide (rotazione 0,5 rad/s, pulsazione ±4%, orbite semplici). Niente lampeggi.
11. **Asset esterni**: solo se necessari, low-poly, licenza libera (Kenney, Quaternius, Poly Pizza CC0), ricolorati con la palette; attribuzione in `comune/dati/LICENZE-DATI.md`.

## Come si usa (esempi)
```js
import * as THREE from 'three';
import { applicaStile, impostaPalette, PALETTA, ELEMENTI, STILE, sfera, cilindroTra, pavimento, piedistallo,
         ombraFinta, scheda, pulsante3D, nuvoletta } from 'comune/stile.js';

applicaStile(scena);   // palette predefinita (classica) + cielo + nebbia + luci; per il pastello: { palette: 'pastello' }
scena.add(pavimento(3));

const ped = piedistallo(); ped.position.set(0, 0.35, -1.5); scena.add(ped);
const ombra = ombraFinta(0.4); ombra.position.set(0, 0.705, -1.5); scena.add(ombra);

// molecola: atomi + legami
const ossigeno = sfera(STILE.atomo.grande, ELEMENTI.O); ossigeno.position.set(0, 1.2, -1.5);
const idrogeno = sfera(STILE.atomo.medio, ELEMENTI.H);  idrogeno.position.set(0.35, 1.0, -1.5);
scena.add(ossigeno, idrogeno, cilindroTra(ossigeno.position, idrogeno.position));   // legame (colore del ruolo "legame")

// scheda e pulsante
const s = scheda(1.1, 0.45, { titolo: 'Acqua · H₂O', testo: 'Prendi un atomo e avvicinalo' });
s.position.set(0, 2.15, -1.8); scena.add(s);
const p = pulsante3D(); p.position.set(0, 0.74, -1.2); scena.add(p);
```
Una lezione parte sempre da `applicaStile(scena)` (se la piattaforma non lo ha già fatto) e crea gli oggetti solo con le funzioni di `stile.js`.

## Prima di consegnare una lezione, controlla
- Nessun colore esadecimale fuori da `stile.js` (cerca `0x` e `#` nel codice della lezione, tranne testi canvas con i colori di `STILE.testo`/`RISCONTRO`). Prova la lezione con **entrambe** le palette.
- Nessun `castShadow`, nessuna luce aggiunta, nessun materiale diverso da `materiale()`.
- Si legge bene da seduti a 1-2 m e funziona anche con mouse sul desktop.
- Su desktop fps stabili; sul Pico 4 verifica che il testo delle schede sia leggibile.

## Stato
- `stile-demo.html` mostra le tre direzioni (la B è quella scelta, confermata da Riccardo). `stile-palette-demo.html` mostra le due palette sulla stessa scena.
- **Piattaforma v2.1 e lezione DNA** (`sviluppo/scienze/dna-RICA`) allineate allo stile (2026-12-01). Palette classica di default; `?palette=pastello` nell'indirizzo della pagina per il pastello.
- Pulsanti e pannelli della piattaforma (`comune/menu.js`, `comune/pannello.js`) usano la palette solo dopo `applicaStile()` (`STILE.interfaccia`): la vecchia app `scienze-vr` non lo chiama e resta com'era. `stile.js` ha due helper in più: `css(colore)` e `testoSu(colore)`.
- Colori delle basi del DNA: dai ruoli (A natura, T principale, C evidenza, G secondario, U come T), non dai colori in `dna.json`.
- Da allineare, migrando: molecole, tavola periodica (con Legami), acqua.
