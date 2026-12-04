# Prova della modalità classe con il Pico 4 (demo)

Il docente comanda dal PC (o da un tablet) uno o più visori: i visori aprono da soli la lezione scelta, all'esperimento e al passo indicati, senza menu. Il server gira sul PC di Riccardo. **Mai provata sul Pico 4**: sotto trovi cosa guardare.

Due cose da sapere subito:
- WebXR sul visore funziona solo con una pagina **HTTPS** (oppure `localhost`). Sotto ci sono due strade per arrivarci senza certificati: **A) cavo USB** e **B) Wi-Fi con un tunnel**. Consiglio la A per la prima prova.
- Il browser vuole un gesto dell'utente per entrare in VR: su ogni visore qualcuno deve premere **«Entra in VR»** una volta (non si può fare da lontano). Da lì in poi il docente comanda tutto.

## 1. Sul PC: preparare e accendere il server (una volta la preparazione)
Serve Node.js (già installato). Nessun `npm install`.
```
cd C:\Users\Samsung\webXR
git clone --branch classe-demo https://github.com/Redricck/webxr.git repo-classe
```
Accendere il server (ogni volta; finestra PowerShell aperta finché dura la lezione):
```
cd C:\Users\Samsung\webXR\repo-classe
node strumenti\classe\server.js --codice 1234 --chiave scuola
```
Scrive gli indirizzi. **Codice classe** 1234 (lo dà il docente agli studenti), **chiave** `scuola` (solo del docente). Se la porta 8765 è occupata (sul PC di Riccardo la 8080 è già usata da Docker e da WSL, per questo la 8765): `--porta 8081` (e cambia il numero ovunque sotto).

## 2. Sul PC (o tablet): la pagina del docente
Apri nel browser del PC: `http://localhost:8765/docente.html?chiave=scuola&classe=1234`
(da un tablet sulla stessa Wi-Fi: `http://<indirizzo del PC>:8765/docente.html?chiave=scuola&classe=1234`; l'indirizzo del PC lo scrive il server. Questa pagina non ha bisogno di HTTPS.)
Qui scegli lezione, esperimento e passo, metti in pausa, mandi un messaggio e vedi per ogni visore: collegato sì/no, lezione, esperimento, passo, in VR o no, «allineato / fuori posizione». «Porta qui» riporta un solo visore, «Porta tutti qui» tutti. «Vedi» apre sul PC la stessa lezione nel punto e con lo sguardo di quel visore (non è un video).

## 3. Sul visore, strada A: cavo USB (nessun certificato, nessun internet)
1. Una volta sola, sul Pico: **Impostazioni > Generali > Informazioni**, tocca 7 volte **Versione software**, poi nuova voce **Sviluppatore** e attiva **Debug USB** (passi dalla guida ArborXR per Pico 4 Enterprise; sul Pico 4 normale i nomi possono cambiare). Accetta la richiesta sul visore quando colleghi il cavo.
2. Cavo USB-C tra visore e PC. Sul PC, in PowerShell:
```
cd C:\Users\Samsung\platform-tools
.\adb devices
.\adb reverse tcp:8765 tcp:8765
```
(`adb devices` deve elencare il visore con `device`. Il comando `reverse` va rifatto se scolleghi il cavo.)
3. Nel **Browser** del Pico apri: `http://localhost:8765/index.html?classe=1234`
4. Premi **Entra in VR**. Il visore mostra «In attesa del docente…».

## 3 bis. Sul visore, strada B: Wi-Fi con tunnel (serve internet, nessun cavo)
Un tunnel Cloudflare dà al PC un indirizzo HTTPS pubblico temporaneo (nessun account).
```
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:8765
```
(Il secondo comando, a server già acceso, in un'altra finestra PowerShell.) Stampa un indirizzo `https://…trycloudflare.com`. Sul visore apri `https://…trycloudflare.com/index.html?classe=1234`. L'indirizzo cambia a ogni avvio e vale finché il comando gira; chi lo conosce può aprire le pagine e, con il codice, entrare nella classe, ma **comandare** serve la chiave. **Da verificare**: la documentazione del tunnel rapido che ho letto non nomina i WebSocket (Cloudflare in generale li supporta); se i visori restano «in attesa» e il docente non li vede, è questo il sospetto: usa la strada A.

## 4. Cosa provare e dirmi
1. Il docente vede il visore «collegato» (e «in VR» dopo l'ingresso).
2. Il docente sceglie **L'acqua e le sue proprietà**: il visore apre la lezione da solo, senza menu, e la vista si ricentra (da seduti, banco davanti).
3. Cambio di esperimento (Coesione, Tensione…) e **Passo ◀ ▶**: il pannello del visore passa al passo indicato.
4. **Pausa a tutti**: lo schermo si scurisce con la scritta «Pausa» e i controller non fanno nulla; **Riprendi** riparte.
5. **Messaggio**: compare davanti agli occhi per 9 secondi.
6. Nel visore cambia esperimento da solo: il docente deve vederlo «fuori posizione»; «Porta qui» lo rimette a posto.
7. **Vedi**: sul PC compare la lezione dallo stesso punto di vista del visore.
8. Se hai due visori: stesso test con entrambi (nomi «Visore 1», «Visore 2»; con `&nome=Anna` nell'indirizzo il nome è scelto).
9. Spegni il Wi-Fi o togli il visore per un minuto: tornando, si ricollega da solo? (da verificare: il browser del Pico potrebbe sospendere la pagina).

Test automatici (senza visore): `cd strumenti\test-xr; npm install; npm run test:classe`.

## Cosa NON è verificato
- Che il Browser Pico tratti `http://localhost` (con `adb reverse`) come sicuro per WebXR: è il comportamento standard di Chromium, ma non l'ho potuto provare sul visore.
- «Confine statico» e «seduti»: nel Pico è un'impostazione di sistema (non la può cambiare una pagina web). La lezione parte comunque da seduti con ricentro automatico all'ingresso in VR e a ogni cambio di lezione; il confine imposta lo fa il docente o Riccardo nel visore.
- Prestazioni, latenza del Wi-Fi e comportamento a visore a riposo.
Dettagli tecnici, uso in classe e gestione di una flotta di visori: `progetto/06-modalita-classe.md`.
