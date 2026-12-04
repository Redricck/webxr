# Come provare l'app sul Pico 4

## 1. Metti le pagine su Internet (una volta sola, poi basta `git push`)
Segui `PUBBLICAZIONE.md`: alla fine avrai un indirizzo tipo `https://redricck.github.io/webxr/`.

## 2. Sul visore
1. Indossa il Pico 4 e apri il **Browser**.
2. Scrivi l'indirizzo: `https://redricck.github.io/webxr/comune/test.html`
   - Controlla le righe SI/NO. `immersive-vr` deve essere **SI**. Premi **Entra in VR**: devi vedere un cubo che gira davanti a te e un pannello con le funzioni attive.
   - Per uscire dalla VR premi il tasto Pico (o il pulsante Esci).
3. Poi apri `https://redricck.github.io/webxr/scienze-vr/` e premi **Entra in VR**.
4. Nel menu **punta col raggio azzurro** un pulsante e premi il **grilletto**.
   - **Molecole:** afferra un atomo (grilletto o tasto laterale/presa, da vicino o puntandolo) e avvicinalo a un altro. Scegli la molecola dai pulsanti in basso.
   - **Tavola periodica:** punta un elemento e premi il grilletto: a sinistra compaiono le informazioni, a destra l'atomo.
   - **DNA:** appoggia ogni pezzo sulla base giusta (A-T, C-G). Per staccare un pezzo, riprendilo.
   - Pulsante **Menu** per tornare indietro.

## Comandi nel visore
- **Grilletto:** preme il pulsante puntato; prende l'atomo o il pezzo di DNA (anche da lontano: viene tirato davanti alla mano).
- **Presa laterale:** prende il "blocco" puntato: la **molecola intera** (se ha dei legami), l'**elica del DNA** o una **scheda** di testo. Si possono avvicinare, allontanare e girare con la mano.
- **Levetta:** con un oggetto in mano, su/giù lo allontana/avvicina, destra/sinistra lo ruota.
- **Due mani:** prendi con entrambe lo stesso blocco: allargando le mani ingrandisci una scheda, girando le mani ruoti il blocco.
- **Tasto A/B (X/Y) o pulsante "Ricentra":** ricentra la vista (utile da seduti o dopo essersi girati) e riporta schede ed elica al loro posto. Succede anche da solo all'ingresso in VR.
- **Blocchi che si prendono con la presa laterale:** il menu (puntando titolo o pulsanti), la tavola periodica (puntando una casella), il modello dell'atomo, le schede, la molecola intera, l'elica del DNA.
- Si vedono i controller (modello del Pico 4) o le mani, se usi l'hand tracking.
- **Audio:** musica ambient e suoni (clic, legame, errore, completamento). Il pulsante **Audio: sì/no** li spegne. L'audio parte al primo clic o pressione.

## 3. Cosa guardare e riferirmi
- Il testo si legge bene? L'altezza di tavola e pannelli e' comoda?
- Il raggio azzurro e la vibrazione ci sono? Riesci ad afferrare gli atomi piccoli (idrogeno)?
- Qualche scatto o rallentamento (soprattutto nella tavola periodica)?
- Se un pulsante o un oggetto e' fuori portata, di quanto?

## Alternativa senza internet (dal tuo PC)
Con il visore collegato al PC via USB e il debug USB attivo (Impostazioni > Sviluppatore):
```
cd C:\Users\Samsung\webXR
python -m http.server 8000
adb reverse tcp:8000 tcp:8000
```
Poi nel Browser del Pico apri `http://localhost:8000/scienze-vr/` (su `localhost` WebXR funziona anche senza HTTPS).

## Impostazioni (rotellina)
La rotellina è l'ultimo pulsante di ogni schermata (sotto "3 DNA" nel menu, in fondo a destra negli altri moduli); su desktop c'è anche il pulsante "Impostazioni" in alto a destra. Il pannello si apre davanti agli occhi: audio sì/no, volume musica ed effetti, posizione seduto/in piedi, altezza dei contenuti (▼ ▲, subito), distanza di partenza, mani sì/no, ricentra. Le scelte restano salvate nel browser. Il titolo mostra il numero di versione (v. N): se non è l'ultimo, ricarica la pagina (GitHub Pages tiene i file in cache fino a 10 minuti).

## Mani nude (hand tracking), v2.13
Attiva l'hand tracking nelle impostazioni del Pico 4 (Impostazioni > Mani/Controller > Hand tracking) e posa i controller. Poi: Impostazioni della piattaforma > riga "Input": auto (controller e mani), solo mani, solo controller.
- **Toccare un pulsante:** avvicina la punta dell'indice al pulsante (compare un puntino giallo sulla punta quando sei vicino a meno di 7 cm) e "bucalo" con un colpetto, come premere un tasto. Funziona anche per i pulsanti delle lezioni.
- **Puntare da lontano:** il raggio parte dalla mano (dal browser se lo da', altrimenti calcolato dalla spalla attraverso la nocca dell'indice); poi pizzica per premere.
- **Afferrare:** pizzica pollice+indice (puntino che diventa verde). Gli oggetti piccoli vicini si prendono al pizzico; quelli lontani vengono tirati tra le dita. Pollice+medio = presa dei blocchi (molecola intera, elica, schede). Lascia aprendo le dita. Con le due mani sullo stesso blocco si ruota e si scala.
- **Menu del polso:** gira il palmo verso il viso: sopra il palmo compaiono Menu, Impostazioni, Ricentra. Toccali con l'indice dell'altra mano.
- **Controller <-> mani:** posando o riprendendo i controller il passaggio e' automatico (si lascia quello che si teneva).
- **Direzione d'orchestra:** la bacchetta e' l'indice (con una punta virtuale di 15 cm); il tempo viene dal movimento su-giu' del dito. Pizzica verso una sezione per chiamarla.
- Il pannello Impostazioni dice "Mani viste: N". Se resta 0, il Pico Browser non passa le mani alla pagina (provato cosi' il 2026-11-24): in quel caso non e' un problema dell'app, e restano i controller.
- Da riferire: le mani si vedono bene e seguono le tue? Il tocco con l'indice scatta al momento giusto o troppo presto/tardi? Il pizzico e' riconosciuto (puntino verde)? Il menu del polso compare solo quando lo vuoi? La bacchetta con il dito segue il ritmo?

## Sfide e novità didattiche (v12)
- Molecole: 10 molecole (H₂O, CO₂, CH₄, NH₃, H₂, O₂, N₂, HCN, CH₂O, C₂H₂). "Sfida" = 5 molecole da costruire dal solo nome, con atomi di troppo.
- Tavola: "Famiglie" evidenzia una famiglia e la spiega; "Sfida" = 5 domande da risolvere toccando le caselle.
- DNA: il pulsante a sinistra passa da Replicazione a Trascrizione RNA (A→U, T→A, C→G, G→C). Stelle in base agli errori.
- Le stelle migliori compaiono nel menu.

## Legami (v13)
Tavola periodica > pulsante "Legami": scegli H₂, HCl, H₂O, NaCl o MgO, prendi gli atomi, avvicinali e lasciali. Covalente: gli elettroni esterni diventano una coppia condivisa. Ionico: l'elettrone passa all'altro atomo e nascono gli ioni. "Ricomincia" rimette gli atomi sul bancone, "Tavola" torna alla tavola periodica.

## L'acqua (v1.14)
Nel menu c'è il pulsante **4 L'acqua**. In basso: Paradosso, Coesione, Adesione, Tensione, Capillarità; sotto: Ricentra, Sfida, Menu, rotellina.
- **Paradosso:** leggi il pannello e premi "Perché?" (a destra del pannello) per andare avanti.
- **Coesione:** prendi una molecola della goccia col grilletto, tirala e lasciala: torna indietro se è ancora vicina, resta lì se l'hai portata lontano.
- **Tensione:** prendi una molecola e portala in superficie / in profondità (freccia gialla). Prendi la graffetta (a destra, sul supporto marrone) e lasciala appena sopra l'acqua della vaschetta: galleggia; dall'alto affonda.
- **Capillarità:** prendi il tubicino "prendimi" e immergi la parte bassa nella vaschetta: l'acqua sale.
- Da riferire: si leggono le scritte piccole (scale delle temperature, etichette)? La graffetta si appoggia bene col controller? Il modulo è fluido (la goccia ha 19 molecole)?

## L'acqua: migliorie (v1.15)
In basso ora ci sono sei viste: Paradosso, Coesione, Adesione, Tensione, Moneta, Capillarità.
- **Prima indovina:** prima di alcuni esperimenti il pannello fa una domanda con 3 risposte (pulsanti sotto il testo). L'esperimento parte dopo la risposta.
- **Paradosso:** prendi il pomello rosso e spostalo a destra (o premi ◀ ▶): a −60 °C le molecole di H₂S si separano, a +100 °C quelle dell'acqua. "Legami H: no" fa comportare l'acqua come H₂S. "Testo ▸" torna al testo della lezione.
- **Coesione:** "Legami H: no" sfalda la goccia. Tirando una molecola il controller dovrebbe vibrare (legami tesi e rotti).
- **Tensione:** dopo aver fatto galleggiare la graffetta, premi "Goccia di sapone": graffetta e insetto affondano. "Acqua pulita" ricomincia.
- **Moneta:** prendi il contagocce e tieni la punta sopra la moneta (o premi "Goccia"). La cupola cresce oltre il bordo, poi trabocca. "Asciuga" ricomincia.
- **Capillarità:** dopo la domanda i tre tubi si riempiono. Prendi carta, zolletta o tubicino e immergili nella vaschetta.
- Da riferire: la vibrazione si sente? Il pomello e il contagocce si usano bene col grilletto? I pulsanti delle previsioni si leggono?

## Rotellina dopo Ricentra (scienze-vr v1.16)
Apri `.../scienze-vr/`, entra in VR, apri la rotellina, poi premi **Ricentra** (nel pannello o il tasto A/B). Il pannello deve restare davanti a te (prima finiva ai piedi e spariva). Se lo vedi ancora vuoto, dimmi cosa stavi facendo.

## Piattaforma lezioni (v2.3, `.../sviluppo.html`)
Pagina: `.../sviluppo.html` (area sviluppo; `.../lezioni.html` e' vuota finche' nessuna lezione e' approvata). Aspetto identico a prima (stanza di laboratorio).
- Menu: quattro pulsanti rosati sotto SCIENZE, con autore e codice (RICA, ELRU): Molecole, Tavola periodica e legami, DNA, L'acqua.
- Ogni lezione deve comportarsi come in `scienze-vr/`. In basso a destra c'e' la barra comune: **Ricentra, Menu, rotellina**.
- Rotellina > **Info**: autore con codice, licenza, "BOZZA: non ancora approvata".
- Da riferire: le lezioni funzionano come prima (presa degli atomi, pezzi del DNA, vista Legami, manopola e contagocce dell'acqua)? La barra Ricentra/Menu/rotellina e' raggiungibile da seduto? I pulsanti a due righe del menu si leggono? Le impostazioni (altezza, seduto) sono rimaste quelle di prima? Dopo Ricentra con le impostazioni aperte il pannello resta davanti?

## Nuovo menu (v2.4)
Pagina: `.../sviluppo.html` (oppure `.../index.html` = pagina principale per gli studenti, per ora senza lezioni approvate).
Da guardare: 1) la pagina di partenza mostra le materie (Scienze, Fisica); 2) premendo una materia compaiono le esperienze con la scritta "titolo - codice", senza stelle; 3) sotto, i pulsanti Indietro / Impostazioni / Avanti funzionano col grilletto (Indietro dalla prima pagina torna alle materie); 4) la rotellina e' piena, senza buco; 5) le Impostazioni si aprono dal pulsante nel menu e anche dalla rotellina nelle lezioni.

## Dirigi l'orchestra (piattaforma v2.10, `.../sviluppo.html`, materia Musica)
1. Menu > **Musica** > **Dirigi l'orchestra - RICA**. Prima di premere Inizia puoi provare la bacchetta: a ogni colpo compare un cerchio bianco.
2. Premi **Inizia** e dai **due colpi** dall'alto verso il basso: il secondo e' l'attacco e dice il tempo. Poi batti il tempo con colpi regolari (anche 60-130 al minuto).
3. Colpi piccoli = piano, colpi larghi = forte. Il rombo giallo del cruscotto e' la dinamica che chiede lo spartito.
4. Smetti di battere: l'orchestra rallenta e ti aspetta. Alle **corone** (dopo meta' brano e alla fine) il suono resta teso finche' non dai un colpo secco.
5. A fine brano: stelle, punti e applauso. **Ricomincia** per riprovare.

Da guardare e riferirmi:
- Il tempo viene riconosciuto bene? Colpi mancati o battiti in piu'? (soglie in `gesto.js`: discesa 0,2 m/s, ampiezza minima 6 cm; dinamica da 7 cm = pp a 38 cm = ff)
- La bacchetta (30 cm davanti al controller) e il cerchio del battito sono nel punto giusto? Il cruscotto e' leggibile e non copre il gesto? Si sposta con la presa laterale.
- Il suono parte puntuale (ritardo tra colpo e nota)? Scatti, quando suonano tutti? (riverbero: `sintetizzatore.js`; se pesa, si toglie)
- Il suono e' gradevole? Gli strumenti si distinguono? (campioni veri; nel forte gli ottoni si aprono, nel piano il flauto resta udibile)
- Latenza: tra il punto basso del colpo e la nota si sente un ritardo? Gli archi sono pronti o "entrano molli"? A 120 battiti al minuto?
- Caricamento: la prima volta (circa 2 MB) quanto passa prima che il suono cambi da sintetico a orchestrale? Prova anche premendo Inizia subito.
- Memoria e peso: dopo 4 o 5 Ricomincia, e uscendo e rientrando nella lezione, il browser resta fluido o si chiude/ricarica? (circa 50 MB di audio in memoria; la sala di 2 secondi pesa sul processore)
- Scricchiolii o interruzioni quando suonano tutti, soprattutto sulle corone e girando la testa?
- Volume con le casse del visore: contrabbassi e violoncelli si sentono? Applauso e orchestra sono equilibrati?
- L'orchestra e i musicisti si vedono bene dal podio? Il pubblico ai lati si nota?
- Hand tracking: non previsto (come sul resto della piattaforma, il Pico Browser non lo passa).

## Dirigi l'orchestra - tre brani ed entrate (piattaforma v2.12, lezione 1.3)
1. Nella lezione, a sinistra, scegli il brano (Inno alla gioia, Eine kleine Nachtmusik, Re della montagna), poi **Inizia** e due colpi per l'attacco.
2. **Entrate**: sopra la sezione che sta per entrare compare un segnale; puntala col controller (grilletto) un attimo prima. Se la perdi entra piano per 2 battute.
3. Mozart e Grieg si dirigono **in 2** (un colpo = mezza battuta di 4/4): e' comodo o stanca?
4. Grieg parte con una corona e accelera fino alla fine; l'Inno ha la fermata sull'ultimo accordo.

Da guardare e riferirmi:
- Mozart ha circa 4000 note: fluidita', scricchiolii, memoria dopo piu' Ricomincia.
- Il puntamento delle sezioni funziona anche con i musicisti vicini? I segnali si vedono dal podio?
- Gesto in 2: soglie di battito sensate a 70-90 colpi al minuto?
- I testi di critica e del cruscotto sono chiari? Il brano e' troppo lungo (circa 2,5-4 minuti)?
- Controllo di un insegnante di musica: note, dinamiche e tempi rispetto alla partitura.

## Scienze al banco: altezza da seduti, sedia, misure reali, leve, fluidita' (piattaforma v2.16, 2026-12-04)
Apri `sviluppo.html`, entra in VR **da seduto** e apri le lezioni di scienze (Acqua, Molecole, DNA).
1. **Altezza.** Il piano del banco deve stare piu' o meno dove sarebbe un tavolo vero davanti a te (circa 44 cm sotto gli occhi), non ad altezza occhi. Guarda in basso: c'e' la **sedia** blu sotto di te. Se non ti torna, premi **Ricentra** (o A/B) una volta, a testa dritta.
2. **Sedia.** Rotellina > riga "Sedia": ▲ alza la sedia (il banco sembra piu' basso), ▼ la abbassa. Si sposta solo il tuo punto di vista rispetto al banco: la seduta si muove con te, banco e stanza restano dove sono. Al banco "Posizione" e "Distanza" sono bloccati (si sta seduti al banco); fuori dal banco tornano le tue impostazioni.
3. **Oggetti piu' grandi e vicini (Acqua).** Esperimenti ingranditi (scala 0,85 invece di 0,65) e piu' vicini. Gli oggetti comuni hanno misure reali: flacone di sapone 17 cm, brocca 19 cm, contagocce 12 cm, spugna 10 cm, graffetta 33 mm, moneta da 2 euro, zolletta 16 mm, provetta 25 x 160 mm. Le molecole restano modelli ingranditi.
4. **Leve (Acqua, Paradosso e Coesione).** La leva rossa della temperatura e quella verde "Legami H" scorrono in un binario: prendile e muovi la mano dove vuoi, non si staccano mai. La verde, lasciata, scatta su NO o SI'.
5. **Molecole.** All'inizio gli atomi formano una nube in 3D davanti a te (alcuni piu' vicini, alcuni piu' lontani): si raggiungono tutti allungando il braccio?
6. **Fluidita'.** Stanza, arredi, banco e sedia sono fusi in poche mesh (da circa 180 a circa 35 disegni per fotogramma) e l'immagine e' calcolata alla risoluzione consigliata dal visore (prima 1,3 volte) con i bordi a risoluzione ridotta. Gira la testa: scatta ancora?

Da riferirmi:
- Il banco ora e' all'altezza giusta? La sedia si vede e non da' fastidio? Serve regolarla?
- Le proporzioni tra gli oggetti sono credibili? Qualcosa e' ancora troppo piccolo o troppo grande?
- Le leve si usano bene? Il pomello si vede scorrere nel binario?
- E' piu' fluido? Il testo dei pannelli si legge ancora bene (se e' meno nitido: `FATTORE_VR` 1.15 in `comune/piattaforma.js`)? Ai bordi della vista si nota la risoluzione ridotta?
