# webXR - regole per Claude

Progetto unico per le app didattiche XR (realtà virtuale/aumentata nel browser) per il visore Pico 4 della scuola e altri dispositivi. Cartella: `C:\Users\Samsung\webXR`. Il proprietario è Riccardo; lingua di app, commenti e messaggi: **italiano**.

## Piattaforma a lezioni (in costruzione, dal 2026-12-01; piano in `piano/piano-moduli-e-fisica.md`)
- `comune/piattaforma.js` = parte fissa (scena, controller, menu da catalogo, barra Ricentra/Menu/rotellina, Impostazioni, Info). Pagine: `index.html` = pagina principale (studenti; `lezioni.html` rimanda li) e `sviluppo.html` (area sviluppo). Versione: `python strumenti/aggiorna-piattaforma.py 2.N`.
- Menu (v2.4): pagina di partenza = scelta della MATERIA; poi le esperienze della materia, scritte "titolo - codice" (niente stelle, che restano salvate ma non mostrate); riga di navigazione Indietro | Impostazioni | Avanti (liste a pagine di 4). La rotellina ha il centro pieno (niente buco).
- Una lezione = cartella `lezioni/<materia>/<nome>-<CODICE>/` (approvate) oppure `sviluppo/<materia>/<nome>-<CODICE>/` (non approvate) con `lezione.json` + `lezione.js` (`export default { avvia(ctx), aggiorna(t), chiudi() }`). Si aggiunge una riga a `catalogo.json` dell'area.
- CODICE = prime 2 lettere del nome + prime 2 del cognome dell'autore (Riccardo Callà = RICA; Elisabetta Ruffa = ELRU), registrato in `autori.json`. Omonimie: numero (RICA2).
- Approvazione: la danno Riccardo e il docente richiedente (`stato: revisionata` + `revisione` in `lezione.json`); solo allora la cartella passa da `sviluppo/` a `lezioni/`.
- Migrate (tutte in `sviluppo/scienze/`, stato bozza): `molecole-RICA`, `tavola-periodica-RICA` (con Legami), `dna-RICA`, `acqua-ELRU` (docente Elisabetta Ruffa; da confermare l'autore). Ogni lezione e' autonoma (propri JSON; l'acqua usa `elementi-acqua.json`, estratto di H, O, S da `tavola.json`). `scienze-vr/` resta l'app funzionante finche' Riccardo non approva la migrazione (poi si elimina; il codice delle impostazioni e' duplicato in `main.js` e in `piattaforma.js` solo fino ad allora).
- Per gli autori: `GUIDA-AUTORI.md`, `modello-lezione/`, `strumenti/verifica-lezione.py` (controlla `lezione.json`, codici autore, catalogo, stato; da eseguire prima di consegnare).
- Stile grafico: per ora resta quello originale (stanza di laboratorio, pulsanti blu, `comune/laboratorio.js`). Decisione di Riccardo (2026-12-01): `comune/stile.js` e `GUIDA-STILE.md` restano nel progetto ma NON sono applicati; si useranno solo se lo chiede lui.
- Fisica: `fisica.js` (motore) e demo del proiettile in `sviluppo/fisica/`: da fare.
- Musica (2026-12-03): `sviluppo/musica/direzione-orchestra-RICA/` = "Dirigi l'orchestra", ispirata a Maestro VR (Steam). Il controller e' la bacchetta: `gesto.js` ricava battiti (punto piu' basso del colpo), tempo (intervallo) e dinamica (ampiezza) dal moto verticale; `esecuzione.js` fa seguire l'orchestra (due colpi = attacco, se si smette di battere l'orchestra rallenta e aspetta, corone con colpo di stacco, punteggio su regolarita' e dinamica); `sintetizzatore.js` = suoni in Web Audio (archi, flauto, corno, basso, applauso); `orchestra.js` = 18 musicisti low poly + teatro + pubblico (pochi draw call); `brano.json` = Inno alla gioia (Beethoven, dominio pubblico) in arrangiamento semplificato scritto da Claude, generato con uno script, da far controllare. Computer: mouse su/giu' o barra spaziatrice. Aggiunti a `ctx` (piattaforma v2.7): `mostraLaboratorio`, `controllerXR`, `inVR`. Mai provato sul Pico 4: soglie del gesto (`gesto.js`, in metri) e prestazioni da tarare.
- Musica, tre brani (2026-12-04, v2.12 sviluppo, lezione 1.3): `brani/*.json` = Inno alla gioia, Mozart KV 525, Grieg "Re della montagna", da partiture di pubblico dominio Mutopia (`strumenti/brani/`: `lily2note.py`, `costruisci_brani.py`, LEGGIMI). Scelta del brano nella lezione, "entrate" (segnali sulle sezioni, VR: punta col controller; computer: tasti 1-7; entrata mancata = sezione al 45% per 2 battute), direzione in 2 per i brani veloci (`unitaQuarti`), critica finale, miglior punteggio salvato per brano. Prova: `strumenti/test-xr/prova-brani.cjs`. Mai provato sul Pico 4. Niente push su main senza ok di Riccardo.
- Musica, modelli Blender (2026-12-03, ramo `musica-modelli-blender`): musicisti (6 strumenti, 4 teste) e sala in `sorgenti-3d/orchestra/` (`costruisci.py` genera `modelli/orchestra.glb`, `sala.glb`, `orchestra.json`); `musicisti.js` li disegna istanziando le parti (circa 7.000 triangoli per musicista). `orchestra.js` tiene la versione stilizzata come riserva. Posture/strumenti da far controllare; prestazioni sul Pico 4 mai provate. Niente push su main senza ok di Riccardo.
- Musica, suono orchestrale (2026-12-03, ramo `musica-suono-orchestrale`): `campionatore.js` suona campioni VSCO 2 CE (CC0, `campioni/` in stereo, 2 MB, circa 50 MB in memoria; sala stereo di 2 s e equilibrio tra sezioni) con volume e brillantezza per famiglia (archi/legni/ottoni) dalla dinamica del gesto; il tempo non cambia l'intonazione; se i campioni non si caricano suona `sintetizzatore.js`. Campioni rigenerabili con `strumenti/prepara-campioni-orchestra.py` (ffmpeg + numpy); prova: `strumenti/test-xr/prova-suono.cjs`. Latenza, memoria e resa sul Pico 4 mai provate. Pubblicato nella v2.10 insieme ai modelli Blender (ok di Riccardo, 2026-12-03). Riccardo: "per ora va bene, al massimo utilizziamo librerie piu' realistiche". Niente push su main senza ok di Riccardo.

## Struttura
- `progetto/`: istruzioni (leggi `00-LEGGIMI`, `01-regole-comuni`, `02-elenco-app`, `03-prossimo-passo`).
- `comune/`: parti condivise tra le app (`xr-supporto.js`, `controller.js`, `pannello.js`, libreria `lib/three`, dati in `dati/`, `test.html`).
- `scienze-vr/`: prima app (moduli: molecole, tavola periodica, DNA, acqua).
- Ogni nuova app: una sua cartella accanto a queste, e una riga in `progetto/02-elenco-app.md`.

## Regole tecniche
- WebXR nel browser. Parti da `immersive-vr`; usa `immersive-ar`/hit-test solo dopo `isSessionSupported` (il Pico 4 base potrebbe non supportarli).
- three.js **senza build**: moduli ES + importmap, libreria copiata in `comune/lib/three` (mai da CDN: la rete della scuola).
- Ogni app deve funzionare anche su **desktop** (mouse e tastiera) per provare senza visore.
- Prestazioni da visore mobile: geometrie semplici, pochi oggetti, niente effetti pesanti. Controller con grilletto e presa; hand tracking solo come extra.
- Dati scientifici **da dataset aperti** (non a memoria): controllare la licenza, copiarli nel progetto e annotare l'attribuzione in `comune/dati/LICENZE-DATI.md`.
- Nessun tracciamento, nessun account, nessun dato degli studenti.
- Codice chiaro e **commentato in italiano**. Le parti condivise vanno in `comune`, non copiate nelle app.

## Pubblicazione e prova
- Repository git, pubblicazione su GitHub Pages (HTTPS necessario per WebXR). Vedi `PUBBLICAZIONE.md`.
- Test automatici senza visore (Chromium + emulatore IWER): `strumenti/test-xr/`, istruzioni in `progetto/04-test-automatici.md`. Lanciarli prima di consegnare; non sostituiscono la prova sul Pico 4.
- Il Pico 4 lo prova Riccardo. Claude non può provarlo: quando serve una verifica sul visore, dire in modo breve cosa guardare.

## Modo di lavorare
- Prima di scrivere codice: piano in poche righe e decisioni che spettano a Riccardo. Non fare domande su dettagli tecnici decidibili.
- Un'app e un modulo per volta, con l'ok di Riccardo tra un passo e l'altro. `progetto/03-prossimo-passo.md` si aggiorna a ogni fase.

## Questioni aperte
- Licenza del dataset `PeriodicTableJSON.json`: nessuna licenza formale nel repository (dati da Wikipedia, CC BY-SA). Ok per uso scolastico; riverificare prima di diffusione pubblica.
- Nomi italiani degli elementi e delle categorie (`scienze-vr/dati/estrai-tavola.py`): sono una traduzione scritta da Claude, non un dato del dataset. Da ricontrollare.
- Modulo DNA (`scienze-vr/dati/dna.json`): regole di appaiamento e parametri dell'elica sono valori di manuale, non da un dataset scaricato (rete non permessa). Da verificare con una fonte aperta.
- Nel modulo molecole il legame ha sempre l'ordine massimo possibile (C+O = doppio): lo studente non sceglie singolo/doppio.
- Hand tracking: sul Pico 4 di Riccardo (browser Pico) l'hand tracking NON arriva alla pagina: con il tracciamento attivo e i controller spenti il pannello dice "Mani viste: 0" (provato 2026-11-24, v10). L'app lo supporta come extra (ossa, pizzico dai giunti, Input auto/mani/controller) ma i controller restano il modo principale; 'solo mani' non esclude i controller se non si vedono mani.
- Contenuti didattici scritti da Claude, da far controllare a un insegnante: descrizioni delle famiglie (`FAMIGLIE` in `scienze-vr/tavola.js`), mappa DNA->RNA e testi di replicazione/trascrizione (`scienze-vr/dna.js`, `dati/dna.json`), elenco molecole e atomi-esca (`dati/molecole.json`).
- Modalità sfida (v12): molecole (5 molecole senza formula, 2 punti se senza errori), tavola (5 domande, 2 punti al primo tentativo, 1 al secondo), DNA (stelle in base agli errori). Le stelle migliori sono salvate nel browser (`scienze-vr-progressi`) e mostrate nel menu.
- Vista "Legami" (v13, `scienze-vr/legami.js`, dentro la tavola periodica): H₂, HCl, H₂O (covalenti) e NaCl, MgO (ionici) con elettroni esterni animati. I numeri vengono da `dati/tavola.json` (livelli, elettronegatività); i testi esplicativi e la scelta dei casi sono scritti da Claude, da far controllare.
- Modulo 4 "L'acqua" (v1.14, `scienze-vr/acqua.js`, testi in `dati/acqua.json`): dalla bozza di lezione di Riccardo "Bozza Lezione Proprietà Acqua" (.odt). Viste: Paradosso (H₂S gas / H₂O liquida, legami a idrogeno), Coesione, Adesione (menisco), Tensione superficiale (frecce delle forze e risultante, graffetta, insetto), Capillarità (tubi di diametro diverso, tubicino da immergere), Sfida (5 domande sulla tabella riassuntiva). Testi della tabella e del paradosso: dal documento di Riccardo. Scritti da Claude, da controllare: istruzioni nel pannello, "l'acciaio è più denso dell'acqua", "lo xilema è fatto di tubicini sottilissimi", temperatura ambiente = 20 °C. Disegno: angolo di H₂S 92° (solo grafica, valore non verificato); altezze nei tubi ∝ 1/raggio (legge di Jurin, solo qualitativa, nessun numero mostrato).
- Modulo acqua v1.15 (migliorie): manopola della temperatura nel Paradosso (−70…+120 °C: H₂S "bolle" a −60, acqua a +100), interruttore "Legami H" (paradosso: senza legami l'acqua usa l'ebollizione di H₂S, "previsione dell'extraterrestre"; coesione: la goccia si sfalda), vista Moneta (contagocce, cupola, trabocca dopo 22-30 gocce a caso: numero NON misurato), goccia di sapone nella vaschetta (graffetta e insetto affondano), carta assorbente e zolletta nella capillarità, "Prima indovina, poi guarda" (`PREVISIONI` in `acqua.js`), sfida da 6 domande (4 proprietà + 2 paradosso), suoni goccia/splash/bolle (`comune/audio.js`), vibrazione del controller (`vibraOggetto` in `comune/controller.js`; sul Pico non verificata). Scritti da Claude, da controllare: domande di previsione e spiegazioni, "il sapone è un tensioattivo... il surfactante degli alveoli è un tensioattivo", spiegazioni di carta/zolletta e del tubo sottile, domande del paradosso nella sfida.
- Mai provato sul Pico 4: tutto verificato solo su desktop (Chromium).

## Mani nude (2026-12-04, ramo `mani-hand-tracking`)
`comune/mani-presa.js` legge i giunti delle mani (punta indice, pizzico, polso, palmo, raggio di riserva dalla spalla); `controller.js` li usa: tocco dei pulsanti con l'indice ("poke", fascia da -2 a +1,2 cm davanti al pulsante dopo essere stati a 2-7 cm), pizzico pollice+indice = grilletto, pollice+medio = presa, oggetti tenuti attaccati a un'"ancora" sul punto di pizzico (`_ancora(c)`), eventi `selectstart/selectend` simulati per le lezioni, passaggio automatico controller<->mani (`disconnected` lascia quel che si teneva). Menu del polso (palmo verso il viso: Menu, rotellina, Ricentra) in `piattaforma.js`. Mani disegnate con palmo, ossa, giunti, unghie (`mani.js`). Orchestra: la bacchetta e' l'indice (`lezione.js`). Test: `strumenti/test-xr/prova-mani.cjs` (IWER emula le mani). Da provare sul Pico 4: vedi `PROVA-SUL-PICO4.md`; il Pico Browser potrebbe non passare le mani (vedi Questioni aperte).

## Interazione in VR (comune/controller.js, comune/mani.js)
Grilletto = pulsanti e oggetti piccoli; presa laterale = blocchi (molecola intera, elica DNA, schede); levetta = distanza/rotazione; due mani = ruota/scala; tasto A/B = ricentra (`ricentraVista` in `comune/xr-supporto.js`). Le app passano a `GestoreControllerXR` le opzioni `grandi` e `blocco`.

Audio: `comune/audio.js`, tutto generato in codice (musica ambient + effetti), si sblocca al primo gesto. Controller: modelli reali (profili WebXR) copiati in `comune/profili`, mani come sfere (`comune/mani.js`).

## Stato dei moduli di scienze-vr
- `molecole.js` (modulo 1), `tavola.js` (modulo 2), `dna.js` (modulo 3), `acqua.js` (modulo 4), `main.js` (menu VR e collegamento). Pulsanti 3D in `comune/menu.js`.

## Versione e autore (scienze-vr v1.16, piattaforma v2.0)
Versione in stile software "1.N" (`VERSIONE` in `scienze-vr/main.js`, aggiornata da `strumenti/aggiorna-versione.py scienze-vr 1.N`). Autore: Riccardo Callà (codice RICA). Riga discreta "Scienze VR · v1.16 · di Riccardo" in fondo al menu VR, nel pannello Impostazioni e in basso a sinistra nella pagina desktop; pulsante "Info" nelle Impostazioni (autore, versione, licenze).

## Banco da laboratorio e oggetti a portata di mano (2026-12-04, piattaforma v2.12)
- Problema segnalato da Riccardo: oggetti a ~1 m e stanza vuota = effetto "piatto". Ora `await ctx.banco({ scala, pivot, centro })` (in `piattaforma.js`, modello `comune/modelli/banco.glb`, riserva in codice `comune/banco.js`) mette la lezione su un banco: piano a 1,30 m (occhi seduti a 1,8 m), esperimento a ~55-65 cm. `scala` rimpicciolisce il gruppo della lezione attorno a `pivot` e lo porta in `centro` (acqua: 0,65; molecole e DNA: 1, solo traslati). Pannelli di testo e pulsanti di scelta stanno fuori dal gruppo, in `ctx.ambiente` (coordinate del mondo, a scala reale), in alto a sinistra e in colonna a destra, girati verso gli occhi (`lookAt`). La barra Ricentra/Menu/rotellina si sposta sul bordo destro del banco (`userData.barra` per i test).
- Regola per i moduli: nel gruppo della lezione confrontare posizioni con `worldToLocal`, mai con `getWorldPosition` diretto. `controller.js`: gli oggetti afferrati tornano al genitore originale (non alla scena) e il trascinamento desktop converte mondo->locale.
- Modelli Blender: `sorgenti-3d/laboratorio/laboratorio_blender.py` genera banco, tubo, vaschetta e laboratorio-arredi (`blender -b -P laboratorio_blender.py -- <uscita> [banco tubo vaschetta arredi]`); anche senza aprire Blender. `comune/laboratorio.js` carica `laboratorio-arredi.glb` e nasconde gli arredi disegnati in codice.
- Tavola periodica (con Legami): al banco dalla v2.18 (cartellone dietro il banco, atomo e Legami sul piano). Audit 2026-12-05: vedi `progetto/07-audit-ottimizzazione.md`.
- **Revisione 2026-12-04 (v2.16), dopo la prova di Riccardo sul Pico 4** ("banco ad altezza occhi, oggetti piccoli, leva che si stacca, nube di molecole schiacciata, poco fluido"): scena a misura di SEDUTO. Occhi virtuali sempre a 1,8 m, ma da seduti il pavimento del laboratorio sta a 0,60 m (`PAVIMENTO_SEDUTO` in `comune/banco.js`), banco alto 76 cm reali (piano a 1,36 m, 44 cm sotto gli occhi), sedia di Blender (`comune/modelli/sedia.glb`, seduta mobile). Al banco (`alBanco` in `piattaforma.js`) si e' sempre seduti, `avanti` = 0, e la riga Altezza delle impostazioni diventa "Sedia" (salvata a parte in `sedia`; la vecchia `alza` non vale al banco); entrando/uscendo dal banco in VR si ricentra. `ctx.banco` accetta `sopra` (m sopra il piano) e `zCentro` al posto di `centro`. Acqua: scala 0,85, oggetti comuni a misura REALE (`REALE` e `_dimensiona` in `acqua.js`), leve a scorrimento con `comune/cursore.js` (presa invisibile + maniglia proiettata sul binario: non si stacca mai). Molecole: nube 3D (spirale di Fibonacci). Fluidita': `comune/unisci.js` fonde stanza, arredi, banco e sedia (colori nei vertici, Lambert), `FATTORE_VR` 1.0 e foveation 0,5. Test: `prova-leva.cjs`.

## Correzioni dopo la prova sul Pico 4 (2026-12-06, v2.21, ramo `correzioni-pico`)
- Menu a dashboard in 3 colonne (testo a sinistra, pulsanti al centro, Impostazioni a destra). Uscendo da una lezione al banco la vista torna quella del menu (`rifFuoriBanco` in `piattaforma.js`): il menu resta dove l'ultimo Ricentra l'aveva messo.
- Barra Ricentra/Menu/rotellina girata verso gli occhi a ogni fotogramma (`giraBarra`).
- Banco (`laboratorio_blender.py`): frontali dei cassetti 1 cm davanti al mobile (prima sfarfallavano), beccuccio della spruzzetta centrato, 4 cassetti `cassetto_N` che si aprono premendoli (`preparaCassetti` in `comune/banco.js`), con attrezzi dentro; da chiusi l'interno e' nascosto.
- Banco solido: al banco gli oggetti tenuti non entrano nel piano (`sopraIlBanco` in `piattaforma.js`, solo parti visibili).
- `ctx.interazione.alUsa(o)`: tasto della presa (dito medio) con un oggetto in mano; sul computer barra spaziatrice o tasto destro.
- Acqua: leve appoggiate sul banco; acqua nei tubi tagliata da un piano orizzontale (`renderer.localClippingEnabled`, `_acquaTubo` in `acqua.js`): il pelo resta orizzontale e la provetta si versa; vetro dei tubi piu' trasparente; getto della brocca solo inclinandola (`_versaBrocca`, InstancedMesh); sapone spruzzato col tasto medio verso dove punta il controller (`_spruzzaSapone`); contagocce: una goccia per pressione. Testi nuovi dei passi scritti da Claude, da controllare.
- Test: `strumenti/test-xr/prova-banco.cjs`. Mai provato sul Pico 4.

## Secondo giro dopo la prova sul Pico 4 (2026-12-06, v2.22, ramo `correzioni-pico-2`)
- Anche nel MENU si sta seduti al banco con la sedia (`siediAlBanco`, `ambienteMenu` in `piattaforma.js`): menu dietro il banco (`MENU_POS`, `MENU_SCALA` 0,9), Impostazioni a destra accanto al banco (`IMP_MENU`). Tra menu e lezioni al banco la vista non si ricentra; si ricentra solo passando a/da una lezione senza banco. Le Impostazioni si chiudono entrando/uscendo da una lezione.
- Barra: i tre pulsanti sono un blocco unico (`bloccoBarra`) girato verso gli occhi.
- Cassetti: interno messo nel cassetto prima dell'attach (prima compariva altrove), fianchi alti 17 cm.
- Acqua: nuvole di 19 molecole in 3D nel Paradosso (`_nuvola`, reticolo a facce centrate, passo 0,095), Tensione con blocco 7x4x3 e 16 frecce, legenda dell'Adesione sopra il banco, vaschetta: acqua piu' stretta del vetro e ordine di disegno fisso (niente sfarfallio).
- Proporzioni verificate: stanza 7x8 m alta 3,2 m, bancone in fondo 94 cm (da laboratorio, in piedi), banco 76 cm (seduti), sedia 46 cm, occhi da seduti a 1,20 m dal pavimento.
- `comune/lib/three/jsm/webxr/XRControllerModelFactory.js`: piccola correzione (controller scollegato durante il caricamento del modello).

## Terzo giro dopo la prova sul Pico 4 (2026-12-07, v2.23, ramo `correzioni-pico-3`)
- Comandi della seduta (`comandiSedia` in `piattaforma.js`): a destra della sedia, in basso, ▲▼ sedia (la stessa regolazione "Sedia" delle Impostazioni) e ▲▼ posto avanti/indietro (impostazione `posto`, da -30 a +8 cm: il bordo del banco resta almeno 12 cm davanti agli occhi). La sedia si sposta col posto; Ricentra lo conserva (`opzioniRicentra.avanti`).
- Attrezzi dei cassetti prendibili (`raggruppaAttrezzi` e `preparaCassetti` in `comune/banco.js`): lente, provette, pinzette, pipetta, spatola, termometro, guanti, carta; il nome compare quando lo si tiene; lasciato sul banco resta li', sopra il suo cassetto torna a posto, fuori dal banco torna nel cassetto.
- Acqua: flacone e brocca restano dove si lasciano (`_appoggia`); Tensione con 45 molecole (5x3x3); moneta da 2 euro bimetallica disegnata in codice (`_facciaEuro`, faccia comune); vaschetta: supporto 3 mm sotto il fondo del vetro (il fondo lampeggiava); scritte con renderOrder 10.
- Banco (Blender): oggetti decorativi 1,5 mm sopra il piano e bottiglie opache (lampeggiavano e coprivano le scritte).
- Mani nude: l'app le gestisce gia' (`comune/mani-presa.js`); sul Pico 4 di Riccardo il browser non le passa alla pagina. Mai provato sul Pico 4.

## Mani con Wolvic (2026-12-07, v2.24, ramo `mani-wolvic`)
- Prova di Riccardo: il Pico Browser non passa le mani; Wolvic (Pico Store) si', ma come "controller" senza articolazioni (pannello: "Mani viste 0, controller 2") e solo con i controller spenti (comportamento del sistema Pico).
- `manoSenzaGiunti(src, modo)` in `comune/mani.js`: mano senza giunti = profilo con "hand", oppure qualunque input senza giunti con "Input: solo mani". Per queste si disegna una mano stilizzata (`creaManoSemplice`, indice e pollice si chiudono col pizzico) al posto del controller, e gli oggetti presi si attaccano all'impugnatura (grip = palmo, `_ancora` in `controller.js`): cosi' ruotano col polso.
- Pannello Impostazioni: mani con dita / senza / controller, browser, hand tracking concesso, primo profilo di ogni input.
- Menu principale: maniglia "pizzica qui per spostare il menu" sopra il titoletto (in `grandi`: presa come blocco).
- Impostazione "Nitidezza" (normale/alta: framebuffer 1,35 e niente foveation), applicata all'ingresso in VR (asterisco se cambiata dentro).
- Wolvic: pizzico pollice+medio = "Indietro" del browser (esce dalla VR): non si puo' bloccare dalla pagina. Mai provato sul Pico 4.

## App nativa in Unity (2026-12-07, decisione di Riccardo)
- La decisione del 2026-12-03 "niente APK" e' superata: nel browser non arrivano le mani con le dita (Pico Browser: nessuna mano; Wolvic: mani senza articolazioni, testi sgranati, uscite dalla VR). Riccardo ha scelto Unity (SDK PICO, mani identiche al menu del Pico) dopo un confronto dei motori (Unity, Godot, Unreal, StereoKit, OpenXR nativo).
- Unity 6000.3.30f1 (6.3 LTS) con Android sul PC di Riccardo; Claude lavora via Remote Control. Progetto: `C:\Users\Samsung\webXR\app-pico` (git locale, per ora fuori da questo repository). Installazione sul Pico via cavo (modalita' sviluppatore + adb).
- Prototipo 1: mani con dita, banco e sedia (GLB di questo repository), testo di prova, build e installazione. Poi: graffetta, lezioni come contenuti scaricabili da GitHub Pages, comando e "vista" dei visori dal PC del docente (stato e posizioni, non video).
- L'app web resta online e mantenuta finche' l'app nativa non fa tutto meglio. Blender resta lo strumento per i modelli.
