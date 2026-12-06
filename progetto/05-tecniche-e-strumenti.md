# Tecniche e strumenti del progetto

Raccolta di ciò che abbiamo imparato e usato finora, così un nuovo thread non deve riscoprirlo. Scritta il 2026-12-04 leggendo i thread del progetto, `CLAUDE.md`, le guide in `progetto/`, il codice (ramo `musica-suono-orchestrale`, v2.10) e gli script in `strumenti/` e `sorgenti-3d/`.

**Come leggerla.** Ho scritto solo cose viste nei thread o nel codice. Dove una cosa è una regola data da Riccardo ma non ancora messa in pratica, o un mio consiglio, lo dico. Dove una cosa non è mai stata provata sul Pico 4, lo dico.

## Indice
1. [Come si lavora (thread, rami, pubblicazione, versioni)](#1-come-si-lavora)
2. [Struttura a lezioni e codici autore](#2-struttura-a-lezioni-e-codici-autore)
3. [Test automatici senza visore](#3-test-automatici-senza-visore)
4. [Blender via MCP: modelli 3D](#4-blender-via-mcp-modelli-3d)
5. [Audio e musica](#5-audio-e-musica)
6. [Interazione in VR: regole e trappole](#6-interazione-in-vr-regole-e-trappole)
7. [Prestazioni sul Pico 4](#7-prestazioni-sul-pico-4)
8. [Cosa provare a mano sul visore](#8-cosa-provare-a-mano-sul-visore)
9. [Cosa non abbiamo ancora usato](#9-cosa-non-abbiamo-ancora-usato)
10. [Dove sta cosa](#10-dove-sta-cosa)

---

## 1. Come si lavora

**Ambienti.** I thread girano in un container cloud. Il PC di Riccardo (Windows, cartella `C:\Users\Samsung\webXR`) si raggiunge con gli strumenti del dispositivo, previa approvazione della cartella. Lì stanno: Blender 5.3, il server MCP di Blender, i cloni git (`repo`, `repo-suono`) e `progetto/`. La cartella condivisa `/mnt/project-files/` è visibile a tutti i thread; l'ultimo che scrive vince, quindi rileggere un file subito prima di cambiarlo.

**Repository e pubblicazione.** Repository `Redricck/webxr`, ramo `main`, pubblicato con GitHub Pages su `https://redricck.github.io/webxr/` (pagine: `index.html` = studenti, `sviluppo.html` = area sviluppo). Il push su `main` si fa **solo con l'ok esplicito di Riccardo** (lo ha dato ogni volta con "sì", "ok pubblica" o scegliendo l'opzione nella scheda). Dettagli: `PUBBLICAZIONE.md`.

**Cache e versioni.** GitHub Pages tiene i file circa 10 minuti, e il browser del Pico può tenere copie vecchie.
- Prima di ogni pubblicazione: `python strumenti/aggiorna-piattaforma.py 2.N` (aggiorna il numero mostrato in Impostazioni/Info e mette `?v=N` ai file in `comune/` nell'importmap). Le lezioni ricevono lo stesso `?v=N` dalla piattaforma. Per usare file di una lezione dentro un'altra o altri moduli: `ctx.importa('./altro.js')`, mai `import` diretto, altrimenti il visore usa copie vecchie.
- Per la vecchia app: `python strumenti/aggiorna-versione.py scienze-vr 1.N`.
- Se la pagina sembra vecchia: aggiungere `?r=2` (o altro numero) all'indirizzo e controllare la versione in Impostazioni.
- **Più thread che pubblicano insieme** (è successo il 2026-12-03 con acqua, orchestra e suono): prima del push prendere l'ultimo `main`, rifare l'unione e scegliere un numero di versione non ancora usato. I conflitti attesi stanno in `CLAUDE.md`, `progetto/03-prossimo-passo.md`, `lezione.js`, `lezione.json`: si tengono entrambe le parti. Un thread che ha lavoro non ancora pubblicato lo lascia committato su un ramo (es. `musica-modelli-blender`) e non fa push.
- Lavorare su un ramo e in una copia separata del repository (es. `repo-suono`) quando un altro thread sta modificando gli stessi file e non ha ancora committato.

**Cartelle temporanee.** I file passano dal PC al container con `device_stage_files` (copia in `/mnt/user-data/uploads/...`) e tornano con `device_commit_files`. Mai passare binari (GLB, audio) come testo/base64 nella conversazione: troppo grandi. Le cartelle temporanee create sul PC vanno cancellate dopo l'uso (la cancellazione richiede `device_request_delete_permission`).

**Regole di collaborazione già fissate da Riccardo** (dettagli in `CLAUDE.md`): lingua italiana, codice commentato in italiano, prima il piano e poi il codice, un modulo per volta con il suo ok, nessuna domanda su dettagli tecnici decidibili, il Pico 4 lo prova lui (Claude dice in poche righe cosa guardare).

## 2. Struttura a lezioni e codici autore

Riassunto di `CLAUDE.md`, `GUIDA-AUTORI.md` e `piano/piano-moduli-e-fisica.md`.
- `comune/` = parte fissa (`piattaforma.js`, controller, menu, impostazioni, audio, mani). Una lezione non crea mai renderer o controller.
- `lezioni/<materia>/<nome>-<CODICE>/` = lezioni **approvate** (menu studenti, via `lezioni/catalogo.json`). `sviluppo/<materia>/<nome>-<CODICE>/` = lezioni **non approvate** (pagina `sviluppo.html`, banner bozza).
- Ogni lezione: `lezione.json` (scheda) + `lezione.js` con `export default { avvia(ctx), aggiorna(t), chiudi() }` + testi e dati in JSON. Si parte da `modello-lezione/`. Tutti gli oggetti vanno in `ctx.gruppo`, che sparisce da solo a fine lezione.
- **Codice autore** = prime 2 lettere del nome + prime 2 del cognome, maiuscole, senza accenti (RICA = Riccardo Callà, ELRU = Elisabetta Ruffa). Omonimi: numero (RICA2). Registro in `autori.json`. Compare nel nome cartella, in `lezione.json` (`codiceAutore`) e nel menu.
- **Approvazione:** la danno Riccardo e il docente richiedente; solo allora `stato: "revisionata"`, `revisione` compilata e la cartella passa a `lezioni/`.
- **Controllo prima di consegnare:** `python strumenti/verifica-lezione.py [cartella]` (campi, codici, catalogo, stato, import da internet). Poi i test automatici (sezione 3).
- Licenza di default delle lezioni: CC BY-SA 4.0. Dati scientifici solo da dataset aperti con attribuzione in `comune/dati/LICENZE-DATI.md`.
- Voci di `ctx` disponibili (da `GUIDA-AUTORI.md`): `THREE`, `gruppo`, `leggiJson`, `importa`, `pulsante`, `interazione`, `audio`, `registraStelle`, `guida`, `vista`, `vibra`, `mostraLaboratorio`, `controllerXR`, `inVR`.
- Testi didattici scritti da Claude (passi dell'acqua, spiegazioni, brano arrangiato): vanno fatti controllare dal docente; stanno elencati nelle "questioni aperte" di `CLAUDE.md` e nel campo `note` di `lezione.json`.
- Stile grafico nuovo (`comune/stile.js`, `GUIDA-STILE.md`): presente ma **non applicato**, per decisione di Riccardo (2026-12-01); si usa solo se lo chiede lui.

## 3. Test automatici senza visore

Istruzioni complete: `progetto/04-test-automatici.md`. Strumento: `strumenti/test-xr/` (Playwright + Chromium senza finestra + emulatore IWER, modello Meta Quest 3).

**Lancio sul PC di Riccardo (PowerShell, serve Node.js):**
```
cd C:\Users\Samsung\webXR\strumenti\test-xr; npm install; npx playwright install chromium; npm test
```
La prima volta scarica circa 150 MB; poi basta `npm test` (1-2 minuti). Opzioni: `node prova-xr.cjs --solo <parte del nome lezione>`, `--visibile`. Esce con codice 1 se un controllo fallisce. Risultati (screenshot e `rapporto.json`) in `strumenti/test-xr/risultati/`, non su git.

**Cosa controlla:** pagine principali (nessun errore in console, nessun 404, `immersive-vr` supportato), ingresso e uscita dalla VR, menu in VR col controller emulato (grilletto su materia, lezione, tasto A, ritorno), ogni lezione dei due cataloghi (si apre con `?l=`, entra in VR, preme fino a 3 pulsanti e la presa laterale, screenshot desktop e VR). Con la lezione di orchestra: 33 controlli, 0 errori (2026-12-03). Un test mirato sull'audio: `strumenti/test-xr/prova-suono.cjs` (vedi sezione 5).

**Trucchi trovati (non rifarli da capo):**
- `installRuntime({ forceInstall: true })`: Chromium ha già `navigator.xr`, senza forzare l'emulatore non parte.
- Per premere i pulsanti usare `updateButtonValue`, non `setButtonValueImmediate`: serve l'evento `select`.
- L'app ricentra la vista all'ingresso in VR: per puntare un oggetto bisogna correggere le pose del controller con lo spostamento tra camera e testa emulata (funzione `puntaEPremi` in `prova-xr.cjs`).
- `window.__piattaforma` (scena, controller, lezione attiva) e i hook per lezione (es. `window.__acqua`) servono ai test: non toccarli.
- Il test serve un piccolo server su `localhost`, dove WebXR funziona senza HTTPS.
- Nuove lezioni nel catalogo vengono provate da sole.

**Cosa NON può dire:** leggibilità reale dei testi, altezze e distanze comode, oggetti piccoli raggiungibili, frame rate (rendering software: circa 26 fps misurati su desktop, dato senza valore per il Pico), vibrazione, audio, hand tracking, mappatura dei tasti del vero Pico 4 (l'emulatore usa quella del Quest 3), cache e peculiarità del Browser Pico, comfort. "Passa" significa "non è rotto", non "è bello".

**Prima di consegnare:** lanciare i test; gli errori sono reali, i "tutto ok" non sostituiscono la prova sul Pico. Se un test fallisce, rilanciare solo quello (`--solo`).

## 4. Blender via MCP: modelli 3D

### Installazione (fatta il 2026-12-03 dal thread "Installare e collegare Blender MCP")
- Sul PC di Riccardo c'erano già Blender 5.3 e `uv` (winget).
- Addon: il progetto `blender-mcp` ora si chiama `mcp-for-blender`; installato e attivato con `uvx mcp-for-blender install-addon`. Telemetria disattivata.
- Server MCP `blender` aggiunto a Claude Code (per la cartella `webXR`) e alla configurazione di Claude Desktop (copia di backup salvata accanto al file originale; unito alle voci esistenti senza sovrascrivere).
- Dopo l'installazione Claude Desktop va chiuso del tutto (anche dall'icona vicino all'orologio) e riaperto.
- Se la connessione manca: Blender deve essere **aperto** e l'addon attivo. Nel dubbio, `get_addon_status` e una prova con un cubo.
- Attenzione: il collegamento permette di eseguire codice Python dentro Blender, quindi sul PC; la porta resta solo locale. Salvare i `.blend` importanti prima di far lavorare Claude.

### Come si usa
- **Un thread alla volta** usa Blender (stessa istanza, stessa scena). Il Blender di Riccardo può contenere il lavoro di altre lezioni: lavorare in una **scena temporanea** (`bpy.data.scenes.new`), poi tornare alla scena originale e cancellare tutto ciò che si è creato (il thread dell'acqua ha lasciato Blender com'era, 65 oggetti).
- Strumenti MCP disponibili: `execute_blender_code` (quello che si usa davvero), `get_scene_info`, `look` (vedere la scena), `get_addon_status`, più `search_assets`/`import_asset`/`generate_*`. **Le librerie di modelli (Poly Haven, Sketchfab) e i generatori 3D sono SPENTI** per questo account: si modella a mano con codice Python.
- Modelli scritti come **script riutilizzabili**, non come lavoro manuale: si modifica lo script, non il `.blend`. Per l'orchestra: `sorgenti-3d/orchestra/` (`costruisci.py` lancia tutto; `utilita_mesh.py`, `figura.py`, `archi.py`, `fiati.py`, `sala.py`; `anteprima.py` mette luci e fotocamera). Rigenerare: `blender --background --python sorgenti-3d/orchestra/costruisci.py`, oppure da Blender aperto con `exec(open(p, encoding='utf-8').read(), {'__file__': p})`.
- Materiali e colore: **colori nei vertici** (attributo `Col`, `FLOAT_COLOR`), nessuna texture. Due materiali nello script (`opaco`, `lucido`); nel codice della lezione un solo `MeshStandardMaterial` con `vertexColors` e un piccolo shader che legge un attributo `lucido` per distinguere legno/metallo dalla stoffa (`musicisti.js`).
- Strumenti di modellazione nello script `utilita_mesh.py`: tubi lungo un percorso con raggi variabili, ellissoidi, scatole, anelli, curve Catmull-Rom; ogni "parte" ha l'origine nel suo **perno**, così si può ruotare in codice.

### Export per il Pico 4 (verificato nel codice di `costruisci.py`)
- `bpy.ops.export_scene.gltf` con `export_format='GLB'`, `export_yup=True`, `use_selection=True`, senza animazioni, UV, camere e luci; `export_vertex_color='MATERIAL'` se l'opzione esiste nella versione di Blender.
- **Parti riusabili:** ogni parte (busto del violino, testa, braccio, sedia...) è una mesh a sé; in three.js si disegna **una volta** per tutti i musicisti che la usano (`InstancedMesh`) e le pose si animano con uno "scheletro" invisibile di `Object3D`. Un file JSON (`orchestra.json`) dice dove va ogni parte per ogni strumento (coordinate già in assi three.js, quaternioni convertiti con `quat_three`).
- Risultato per l'orchestra (2026-12-03): 6.000-7.300 triangoli per musicista; scena vista dal podio circa 170.000 triangoli e 27 disegni; GLB circa 2 MB in tutto; nessuna texture.
- **Cosa è andato storto:** il primo violinista di prova pesava circa 14.200 triangoli e 11 disegni: con 13 archi sarebbe stato troppo per il Pico 4, quindi è stato alleggerito e le parti sono state rese riusabili prima di fare gli altri.
- Oggetti piccoli (acqua): 9 GLB, 164 KB in tutto (da 4 a 34 KB l'uno), origine nel punto di appoggio, indicazione data: pochi poligoni (meno di 200 per parte) e materiali semplici.
- **Riserva a codice:** se un GLB non si carica, la lezione ricade sul disegno costruito in codice (`caricaModelli` in `acqua.js`; l'orchestra stilizzata in `orchestra.js`). Va mantenuta ogni volta che si sostituisce un modello.
- I `.blend` sorgente vanno in `sorgenti-3d/`; se si usa un asset esterno, annotare in `sorgenti-3d/LEGGIMI.md` autore, fonte e licenza (finora: nessun asset esterno, geometria e colori scritti da Claude).

### Passare i file (con MCP)
Esportare il GLB in una cartella temporanea dentro `C:\Users\Samsung\webXR` (serve l'approvazione della cartella), poi `device_stage_files`, copia in `/mnt/project-files/...` o nel repository, poi cancellare la cartella temporanea.

### Immagini di riferimento (regola di Riccardo del 2026-12-04, non ancora messa in pratica)
Riccardo ha chiesto: per ogni oggetto (esempio: la provetta) cercare su internet un'immagine di riferimento e poi realizzarlo in Blender; e rendere il laboratorio più immersivo con Blender. Il thread "Rendere immersive le lezioni di scienze" ci sta lavorando mentre scrivo. Consiglio mio, non verificato: usare le immagini solo per guardarne le proporzioni (non copiarle nel progetto) e usare `look` per confrontare il modello con il riferimento prima di esportare.

### Blender senza finestra e senza MCP (provato il 2026-12-04, correzione della mano dei violini)
Quando il server MCP non risponde (`Could not connect to Blender at localhost:9876`: Blender è chiuso o nessuno ha premuto "Connect to MCP server") non serve aspettare: Blender si lancia in background da PowerShell sul PC di Riccardo, con gli stessi script dei sorgenti. Si usa il Desktop Commander del dispositivo (`start_process`, shell PowerShell); non `device_bash`, che gira in una VM Linux senza Blender.

Passi, esattamente come fatti:
1. Blender sta in `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (si trova con `Get-ChildItem 'C:\Program Files\Blender Foundation' -Recurse -Filter blender.exe`).
2. Clone fresco del ramo in una cartella temporanea, così non si tocca la copia di lavoro di Riccardo (`repo` ha un altro ramo) né altri thread: `git clone -q --depth 1 -b <ramo> https://github.com/Redricck/webxr.git "$HOME\webXR\_tmp_xxx"`. Il ramo contiene già la correzione del sorgente, scritta e inviata dal container.
3. Esportazione: `& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --python sorgenti-3d\orchestra\costruisci.py` dalla radice del clone (circa 1 minuto). Lo script scrive da solo `orchestra.glb`, `sala.glb`, `orchestra.json` in `sviluppo/musica/direzione-orchestra-RICA/modelli/` e rigenera `orchestra.blend`. Per il laboratorio vale lo stesso con `sorgenti-3d/laboratorio/laboratorio_blender.py -- <uscita> [banco tubo vaschetta arredi]`. In fondo all'output "Blender quit" e i triangoli per musicista (circa 7.000) dicono che è andata bene; `git status` mostra cosa è cambiato (`orchestra.json` invariato = nessuna posizione cambiata).
4. Consegna dei file senza passare dal contesto e senza chiedere cartelle: dal clone `git add` dei soli file cambiati (`orchestra.glb`, `orchestra.blend`; NON `*.blend1`), `git -c user.name=Claude -c user.email=noreply@anthropic.com commit` con le righe di attribuzione, `git push origin <ramo>` (le credenziali git del PC funzionano). Poi dal container `git fetch` e `git checkout <ramo>`. PowerShell scrive "NativeCommandError" sulla riga di `git push` anche quando va bene: leggere l'ultima riga (`vecchio..nuovo ramo -> ramo`).
5. Verifica con screenshot: nel container, Playwright preinstallato (`require('/opt/node-tools/node_modules/playwright')`), server HTTP sulla radice del repository, pagina `sviluppo.html?l=musica/direzione-orchestra-RICA`, attesa di `window.__piattaforma.lezioneAttiva.modulo.stato()`, poi si sposta `__piattaforma.camera` (a ogni frame con `requestAnimationFrame`, perché la piattaforma la riposiziona) con `camera.fov` stretto (14°) a 1-2 m dal musicista e `screenshot`. Posizioni dei musicisti: matrici delle `InstancedMesh` della scena. Poi `strumenti/test-xr/prova-xr.cjs` (33 controlli).
6. Pulizia: `Remove-Item "$HOME\webXR\_tmp_xxx" -Recurse -Force`. Su main solo con l'ok di Riccardo.

Quando conviene: senza finestra per ricostruire tutto da uno script che esiste già (export, modelli rigenerabili): non disturba Blender di Riccardo, non dipende dal pulsante Connect, è ripetibile e può girare con altri thread. L'MCP resta meglio per lavoro interattivo: modellare a tentativi, `look` per vedere il risultato in Blender, ispezionare la scena aperta. Limite: `blender -b` non mostra niente, quindi il controllo visivo va fatto sul sito (punto 5) o con l'MCP.

### Blender nel container, senza il PC di Riccardo (provato il 2026-12-04, banco e sedia)
`pip install bpy==5.3.0` in un ambiente virtuale (serve Python 3.13: c'e' nel container) da' Blender 5.3 come modulo Python. Gli script dei sorgenti girano cosi': `python sorgenti-3d/laboratorio/laboratorio_blender.py -- <uscita> banco sedia` (export GLB identico a quello del PC; avvisi "Draco/MeshOptimizer non disponibile" innocui). Niente MCP, niente Blender aperto, niente passaggio di file dal PC. Per controllare le misure di un GLB: importarlo con `bpy.ops.import_scene.gltf` e leggere i `bound_box`. Il controllo visivo si fa con gli screenshot del sito (Playwright, camera spostata a mano).

### Come si è trovato l'errore di una mano speculare (metodo riutilizzabile)
Le mani sono costruite a mano nel codice (`dito`, `palmo` in `figura.py`, `mano_sinistra`, `arco` in `archi.py`, `fiati.py`): guardando gli screenshot è difficile dire quale sia "al contrario". Ha funzionato un controllo di chiralità sul sorgente: per ogni mano si prendono la direzione indice-mignolo I, la direzione delle dita F e la normale del palmo n; è una mano sinistra se I·(F×n) > 0. Nelle classi `Strumento` il lato (`lato`) e il verso dell'asse v dipendono dall'argomento `v_acuta`: violino/viola con `lato = -1` davano una mano destra sul braccio sinistro, mentre violoncello e contrabbasso (`lato = +1`) erano giusti; con `lato = +1` la mano del violino sta dal lato della corda acuta (come nel suonatore vero). Archi dell'arco: coerenti. Da controllare ancora con lo stesso metodo: flauti (le due mani usano lo stesso disegno) e corni.

### Limite noto
Posture e modo di tenere gli strumenti dei musicisti sono ricostruzioni di Claude: vanno fatte controllare da un insegnante di musica. Volti più realistici richiederebbero una base umana esterna (esempio citato: MakeHuman), da scaricare e alleggerire: non fatto.

## 5. Audio e musica

### Tre livelli di suono
1. **Audio della piattaforma** (`comune/audio.js`): musica ambient ed effetti (clic, aggancio, errore, successo, goccia, splash, bolle) **generati in codice** con Web Audio. L'audio si sblocca al primo gesto o clic (regola del browser).
2. **Sintetizzatore dell'orchestra** (`sintetizzatore.js`): archi, flauto, corno, basso e applauso sintetizzati. Resta come **riserva**.
3. **Campioni veri** (`campionatore.js`, classe `Orchestrale`, deriva da `Sintetizzatore`): suono di strumenti registrati.

### Campioni: libreria, licenza, peso
- Libreria: **VSCO 2 Community Edition** (Versilian Studios), licenza **CC0** (letto il file LICENSE), `github.com/sgossner/VSCO-2-CE`, a un commit fisso (`4403009...`) per ripetibilità.
- Scelti 27 file WAV (circa 58 MB): 8 note di violini, 3 viole, 4 violoncelli, 4 contrabbasso, 5 flauto, 3 corno; **un solo livello di dinamica**, una nota ogni 3-4 semitoni.
- **Prima di scaricare si controlla licenza e peso e si chiede a Riccardo** (è andata così: ha risposto "sì"). Regola ribadita da lui: se in futuro vogliamo librerie più realistiche, prima licenza e peso, poi la sua conferma.

### Preparazione dei campioni: `strumenti/prepara-campioni-orchestra.py`
Richiede Python con numpy e `ffmpeg` (con libvorbis) nel PATH.
```
python strumenti/prepara-campioni-orchestra.py --scarica CARTELLA_ORIGINALI      # scarica i WAV e converte
python strumenti/prepara-campioni-orchestra.py CARTELLA_ORIGINALI [--uscita D]   # converte file già scaricati
```
Cosa fa a ogni file: stereo; taglio del silenzio iniziale; durata 5 s; **anello** (da 2,2 a 4,7 s, dissolvenza incrociata a potenza costante di 0,8 s) per le note lunghe delle corone; volume medio pareggiato dentro l'anello (niente "respiro" a ogni giro); **attacco rialzato** (fino a 4 volte) perché molti archi registrati entrano in mezzo secondo, troppo tardi per seguire la bacchetta; normalizzazione; compressione **OGG Vorbis** (`-qscale:a 4`). L'**intonazione è misurata sul file** con l'autocorrelazione (non ci si fida del nome del file; la libreria chiama C3 il Do centrale, un'ottava in meno della notazione scientifica) e scritta in `campioni/campioni.json`. Se lo scarto supera 0,6 semitoni lo script avvisa e non corregge: va controllato a orecchio.
Risultato: 2 MB scaricati, circa 50 MB in memoria dopo la decodifica.

### Riproduzione (`campionatore.js`)
- Le note intermedie si ottengono variando di poco la velocità del campione più vicino; **il tempo del direttore non cambia l'intonazione** (ogni nota parte quando serve e dura quanto serve).
- Espressione per famiglia (archi, legni, ottoni): il gesto controlla volume e taglio del filtro passa-basso; gli ottoni "si aprono" nel forte, il flauto resta udibile nel piano.
- Equilibrio tra sezioni (`EQUILIBRIO`): senza, i bassi coprono i violini. **Posizione stereo** per sezione con `StereoPannerNode` (`PANORAMA`, da -0,55 per i violini primi a +0,65 per i contrabbassi). Non è audio 3D con `PannerNode`/HRTF: nessuna spazializzazione legata alla testa è stata implementata.
- **Sala da concerto:** `ConvolverNode` con una risposta costruita in codice (prime riflessioni e coda stereo di 2 secondi che perde le alte frequenze). Se pesa sul visore si può togliere.
- Decodifica dei campioni in parallelo (ritocco per caricare più in fretta); i file si scaricano subito, anche prima dello sblocco dell'audio.
- Se i campioni non si caricano suona il sintetizzatore.

### Lezione imparata: la prima versione suonava "bassa di qualità"
Riccardo l'ha sentito subito. Causa trovata: **parte colpa dell'elaborazione**: filtro che ovattava nel piano, bassi troppo forti, campioni ridotti a mono, riverbero povero. Corretto con stereo, meno filtro, sezioni riequilibrate e sala simulata (da 1,1 MB e 25 MB di memoria a 2 MB e 50 MB). Il limite che resta è che ogni strumento ha **un solo tipo di nota tenuta**. Due strade già proposte a Riccardo, rimandate ("per ora va bene"): (1) più livelli di forza e note corte dalla stessa libreria (circa 40 file e 65 MB in più); (2) una registrazione di orchestra vera rallentata/accelerata senza cambiare intonazione (non se ne è trovata una chiaramente libera, e si perderebbe il controllo per sezione).

### Verifica del suono senza altoparlanti
`strumenti/test-xr/prova-suono.cjs`: Chromium calcola l'audio con `OfflineAudioContext` e si **misura** il risultato (campioni caricati, intonazione, forte/piano, espressione per famiglia, note lunghe, rilascio della corona, riserva sintetizzata, memoria). Chi lavora non può **ascoltare**: il giudizio sulla qualità lo dà Riccardo; si allegano file mp3 di confronto (nel progetto: `inno-sintetizzatore-prima.mp3`, `inno-orchestrale.mp3`, `inno-orchestrale-v2.mp3`).

### Composizione e partiture
- **Inno alla gioia** (Beethoven, dominio pubblico): arrangiamento a strati scritto da Claude, generato con uno script in `brano.json` (note, dinamiche, tempo, corone ai battiti 30 e 62); l'orchestra entra a strati (violoncelli e contrabbassi, poi viole e corni, poi violini e flauti). Da far controllare a un insegnante di musica.
- **Brani veri da partiture di pubblico dominio** (thread "Rifare Maestro VR con brani curati", **in corso mentre scrivo**): partiture da **Mutopia** in formato LilyPond: Mozart K.525, Grieg op. 46 n. 4 (*Nell'antro del re della montagna*), Inno alla gioia a 4 voci. Il thread ha scritto un proprio lettore LilyPond e lo ha **controllato contro un convertitore indipendente (`python-ly`)**; trovate 137 misure e 4 voci per la K.525, 88 misure per il Grieg. Da verificare quando consegna: licenza della *partitura* (non solo della composizione), che deve essere pubblico dominio.
- **music21 / MusicXML / MIDI:** indicati come strada possibile nelle istruzioni al thread del suono, ma **non risulta che li abbiamo usati finora**; non c'è un "plugin per comporre la musica" collegato (Riccardo lo ha nominato il 2026-12-04, il thread sta decidendo).
- Regola: controllare la licenza sia della composizione sia della partitura/edizione prima di usarla; annotare fonte e licenza.

### Il gesto del direttore (`gesto.js`, `esecuzione.js`)
Il controller è la bacchetta. Battito = punto più basso del colpo; tempo dall'intervallo tra i battiti; dinamica dall'ampiezza (7 cm = pp, 38 cm = ff); soglie di partenza: discesa 0,2 m/s, ampiezza minima 6 cm. Due colpi = attacco e tempo; se si smette di battere l'orchestra rallenta e aspetta; corone con colpo di stacco; punteggio su regolarità e dinamica. Su computer: mouse su/giù o barra spaziatrice. Le soglie sono valori di partenza **da tarare sul Pico 4**.

## 6. Interazione in VR: regole e trappole

**Regole di Riccardo (da applicare a ogni lezione):**
- Il massimo di interazione diretta in ogni esperimento, **pochi bottoni** (restano in basso solo quelli per cambiare esperimento, più Menu e Impostazioni della piattaforma).
- **Oggetti vicini:** tutto ciò con cui si interagisce deve stare vicino a chi usa il visore, come su un banco di laboratorio; altrimenti il mondo è 3D ma l'effetto è piatto. Bottoni di lato o in punti che non interferiscono con l'esperimento (richiesta del 2026-12-04, in lavorazione nel thread "Rendere immersive le lezioni di scienze").
- **Guida passo-passo:** ogni esperimento ha 3-4 passi nel pannello ("Passo 2 di 4": cosa fare, e dopo averlo fatto la spiegazione del perché).
- **Banco libero:** a fine esperimento il pannello riepiloga e tutto resta usabile.
- Modelli in Blender dove vengono meglio (sezione 4).
- Le idee aggiunte da Claude e non nella bozza del docente (es. le domande "prima indovina") si tolgono o si segnalano: sono state tolte dall'acqua.

**Comandi del visore** (`PROVA-SUL-PICO4.md`): grilletto = pulsanti e oggetti piccoli; presa laterale = blocchi (molecola intera, elica DNA, schede, pannelli); levetta = distanza/rotazione; due mani = ruota/scala; tasto A/B = ricentra; vibrazione con `ctx.vibra`.

**Pannelli e testi** (`GUIDA-AUTORI.md`, lezione acqua): pannelli ad altezza occhi (1,3-2,0 m), pulsanti sotto, a 0,5-1 m davanti; testo grande e frasi brevi; nell'acqua nessuna riga sotto i 36 px e pannello inclinato verso chi guarda. La piattaforma v2.6 ha reso il testo più nitido (canvas ad alta risoluzione, anisotropia, scala del framebuffer XR).

**Altezza e posizione:** "seduto" = occhi virtuali a 1,8 m (i contenuti erano troppo alti); altezza regolabile nelle impostazioni; **cambiare le impostazioni non deve ricentrare la vista** (richiesta esplicita); ricentro automatico 1,2 s e 3 s dopo l'ingresso in VR; la rotellina impostazioni resta ferma nello spazio a destra (il "segui la testa" non piaceva) e dopo Ricentra non deve restare ai piedi (corretto in v1.16, da verificare sul Pico).

**Trappole trovate:**
- **Coordinate mondo contro locali** (acqua, v2.8): `lezione.js` alza il gruppo di 0,12 m; confrontare le posizioni con `this._pos(o)` (locale al gruppo), mai con `getWorldPosition` diretto. L'errore faceva sì che la graffetta non galleggiasse mai e i legami fossero troppo in alto; corretto in v2.9.
- `riportaOggetti()` rimetteva all'origine anche il pannello Impostazioni, che finiva ai piedi dello studente (causa della "rotellina vuota").
- Il pulsante "Legami H" e quello della goccia coprivano le molecole o le scritte: i pulsanti vanno dove non coprono la scena.
- Le pagine in cache del Pico: vedi sezione 1.

**Leve a scorrimento (v2.16):** `comune/cursore.js` (`Cursore`, `creaLevetta`, `creaBinario`). Si afferra una presa invisibile; la maniglia visibile sta nel punto del binario piu' vicino alla presa, quindi non si stacca mai (era il problema della manopola dell'acqua). Con `scatti` fa da interruttore. Funziona con controller, mani e mouse senza toccare `controller.js`. Prova: `strumenti/test-xr/prova-leva.cjs`.

**Altezza da seduti (v2.16):** vedi `comune/banco.js`. Occhi virtuali 1,8 m, pavimento della stanza a 0,60 m da seduti, banco reale 76 cm, sedia sotto lo studente; al banco l'altezza si regola con "Sedia". Misure reali degli oggetti comuni: tabella `REALE` in `acqua.js`.

**Hand tracking:** sul Pico Browser di Riccardo **non arriva alla pagina** (pannello: "Mani viste: 0", provato 2026-11-24): resta un extra, i controller sono il modo principale. La dichiarazione "WebXR Hand Input" esiste per il Pico 4 Ultra, non trovata per il Pico 4 base.

**Realtà aumentata:** `immersive-ar` solo dopo `isSessionSupported` (il Pico 4 base potrebbe non supportarla).

## 7. Prestazioni sul Pico 4

Regole: three.js senza build, libreria in `comune/lib/three` (mai da CDN: la rete della scuola), geometrie semplici, pochi disegni, niente effetti pesanti, Controller con grilletto e presa. Tecniche già usate: parti istanziate (`InstancedMesh`), colori nei vertici invece di texture, un solo materiale per tutto un gruppo, geometrie unite (`mergeGeometries`).

Numeri che abbiamo, **tutti misurati su desktop o stimati, non sul Pico**:
- Orchestra: circa 170.000 triangoli e 27 disegni dal podio; 2 MB di modelli; 2 MB di campioni, circa 50 MB di memoria audio; riverbero a convoluzione (candidato da togliere se pesa).
- Acqua: la goccia ha 19 molecole; modelli 164 KB in tutto.
- Frame rate misurato nei test: non valido (rendering software).

**Revisione fluidita' v2.16 (2026-12-04, misurato su desktop):** la stanza con gli arredi di Blender era 139 disegni per fotogramma (35 trasparenti), il banco circa 40: con `comune/unisci.js` (`unisciStatici`: mesh ferme fuse per materiale, colore del materiale cotto nei vertici, Standard non metallico -> Lambert, `matrixAutoUpdate` spento) la stanza scende a 15 e banco + sedia a pochi. Acqua (Paradosso): da 285 a circa 130 disegni. In piu' `FATTORE_VR` da 1.3 a 1.0 (il 69% di pixel in meno) e foveation 0,5. Restano da alleggerire, se serve: le molecole (3 mesh l'una: candidate a `InstancedMesh`) e le scritte (uno sprite ciascuna).

**Istanze automatiche e misura (v2.17, ramo `ottimizzazione-audit`, 2026-12-05):** `comune/istanze.js` disegna con una sola `InstancedMesh` le mesh opache che condividono geometria E materiale (almeno 4): per approfittarne, nelle lezioni riusare la stessa geometria e lo stesso materiale per gli oggetti uguali (cache per colore/elemento), mai `new Material` per ogni pezzo. Per molti quadrati con scritte diverse (tavola periodica): un atlante unico + `InstancedMesh` con attributo `uvOffset` (via `onBeforeCompile`) + `instanceColor`, e mesh invisibili (`material.visible = false`) per il raggio. Misura: `node strumenti/test-xr/prova-prestazioni.cjs` (disegni, triangoli, trasparenti, texture, shader, ms di logica per scena; i ms non valgono per il Pico). Dettagli e numeri: `progetto/07-audit-ottimizzazione.md`.

**Peso dei GLB (v2.19):** `python strumenti/alleggerisci-glb.py <file.glb> [512] [85]` riduce le texture interne (JPEG, lato 512) e compatta `COLOR_0` in byte normalizzati; usarlo su ogni GLB nuovo e dopo ogni export dell'orchestra. Peso scaricato per pagina: `node strumenti/test-xr/prova-peso.cjs`. Non quantizzare normali/posizioni a mano: `mergeGeometries` (usato da `unisci.js` e `musicisti.js`) non accetta attributi interlacciati.

**Copia offline (v2.20):** `sw.js` + `prova-cache.cjs`; regola: ogni pubblicazione cambia la versione, se no il visore resta con i file vecchi. Interruttore `SPENTO`. Vedi `PUBBLICAZIONE.md`.

**Acqua che resta orizzontale (v2.21):** liquido in un contenitore che si inclina = cilindro col materiale tagliato da un piano orizzontale del mondo (`material.clippingPlanes`, `renderer.localClippingEnabled = true`) + ellisse per il pelo (raggio / cos dell'inclinazione). Il vetro trasparente va disegnato DOPO il liquido e con `depthWrite = false`, altrimenti il liquido dentro sparisce. Getti e flussi: una `InstancedMesh` di goccioline lungo una parabola (un disegno solo).
**Tasto "usa" (v2.21):** `ctx.interazione.alUsa(o)` per azioni con l'oggetto in mano (tasto della presa / spazio). **Banco solido:** lo fa la piattaforma (`sopraIlBanco`), le lezioni non devono fare nulla.

Se il visore scatta, in ordine: togliere il riverbero (`campionatore.js`), ridurre i musicisti o le parti istanziate, abbassare le molecole.

## 8. Cosa provare a mano sul visore

Elenco di tutto ciò che nei thread è stato dichiarato **mai provato sul Pico 4** (le istruzioni di dettaglio sono in `PROVA-SUL-PICO4.md`):
- **Piattaforma:** barra Ricentra/Menu/rotellina raggiungibile da seduti; pulsanti a due righe leggibili; impostazioni conservate; rotellina davanti dopo Ricentra; testo più nitido (v2.6).
- **Orchestra:** fluidità girando la testa (anche verso la platea), latenza della nota sul colpo anche veloce, tempo di caricamento dopo "Inizia", memoria dopo 4-5 ripetizioni (il browser non deve ricaricare la pagina), strumenti e visi leggibili dal podio, cruscotto che copre le viole (si sposta con la presa), corrimano alle spalle, riconoscimento dei battiti (soglie in `gesto.js`), suono con le casse del visore (nei primi 20 secondi suonano solo violoncelli e contrabbassi, piano).
- **Acqua:** altezza della scena (gruppo alzato di 0,12 m), manopola e leva "Legami H" (scatta su NO/SÌ?), flacone e brocca tenuti sopra la vaschetta (la goccia/acqua deve partire), contagocce sopra la moneta e spugna, leggibilità dei passi, vibrazione, fluidità.
- **Scienze in generale:** afferrare atomi piccoli (idrogeno), scatti nella tavola periodica, scritte piccole, graffetta appoggiata bene.

## 9. Cosa non abbiamo ancora usato

Per non crederlo già disponibile:
- Librerie di modelli 3D (Poly Haven, Sketchfab) e generatori 3D/immagini/video di Blender MCP: spenti.
- Librerie audio più realistiche o una registrazione di orchestra: da valutare (licenza e peso, poi ok di Riccardo).
- music21, MusicXML, MIDI: non usati finora (vedi sezione 5).
- Audio 3D legato alla testa (HRTF): non implementato; solo panning stereo per sezione.
- APK/applicazione nativa: **non serve**, si resta su WebXR e GitHub Pages (decisione del 2026-12-03).
- Fisica (`comune/fisica.js` e demo del proiettile in `sviluppo/fisica/`): ancora da fare.
- Hand tracking: non arriva sul Pico di Riccardo.

## 10. Dove sta cosa

| Cosa | Dove |
|---|---|
| Regole per Claude | `CLAUDE.md` |
| Regole comuni, elenco app, prossimo passo | `progetto/01-…`, `02-…`, `03-…` |
| Test automatici | `progetto/04-test-automatici.md`, `strumenti/test-xr/` |
| Questo documento | `progetto/05-tecniche-e-strumenti.md` |
| Guida per i docenti autori | `GUIDA-AUTORI.md`, `modello-lezione/` |
| Pubblicazione | `PUBBLICAZIONE.md` |
| Prova sul Pico 4 | `PROVA-SUL-PICO4.md` |
| Piano della piattaforma | `piano/piano-moduli-e-fisica.md` |
| Sorgenti Blender (script e `.blend`) | `sorgenti-3d/` (nel ramo `musica-suono-orchestrale`, v2.10; nella cartella condivisa può mancare) |
| Preparazione campioni | `strumenti/prepara-campioni-orchestra.py` |
| Versione piattaforma / vecchia app | `strumenti/aggiorna-piattaforma.py`, `strumenti/aggiorna-versione.py` |
| Controllo lezioni | `strumenti/verifica-lezione.py` |
| Cloni sul PC di Riccardo | `C:\Users\Samsung\webXR\repo`, `...\repo-suono` |
| Modalità classe (docente comanda i visori) | ramo `classe-demo`: `strumenti/classe/server.js`, `docente.html`, `comune/classe.js`, `progetto/06-modalita-classe.md`, `PROVA-CLASSE-PICO4.md`; clone sul PC in `C:\Users\Samsung\webXR\repo-classe`; sul PC la porta 8080 è occupata da Docker/WSL (usare 8765); `Invoke-WebRequest` verso localhost può fallire, usare `curl.exe` |

*Da aggiornare a ogni tecnica nuova che un thread impara: aggiungere una riga qui invece di lasciarla solo nella chat.*
