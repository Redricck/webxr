# Pubblicare le pagine e aprirle sul Pico 4

WebXR funziona solo su HTTPS (o `localhost`). La strada più semplice è GitHub Pages, gratuita.

## Una volta sola
1. Su github.com crea un repository (es. `webxr`), pubblico o privato (Pages gratuito richiede pubblico se l'account è free).
2. Nella cartella `C:\Users\Samsung\webXR`, in un terminale:
   ```
   git init
   git add .
   git commit -m "Prima versione"
   git branch -M main
   git remote add origin https://github.com/Redricck/webxr.git
   git push -u origin main
   ```
3. Sul repository: **Settings > Pages > Build and deployment > Source: Deploy from a branch**, branch `main`, cartella `/ (root)`, Save.
4. Dopo 1-2 minuti le pagine sono su `https://redricck.github.io/webxr/`.

## A ogni modifica
```
git add .
git commit -m "Descrizione"
git push
```
Attendi circa un minuto e ricarica la pagina.

## Aprire sul Pico 4
1. Metti il visore, apri il **Browser** del Pico.
2. Vai a `https://redricck.github.io/webxr/comune/test.html` (supporto XR) oppure `.../scienze-vr/` (l'app).
3. Premi **Entra in VR**. Se il pulsante non c'è, la pagina dice cosa manca.
- Consiglio: nel browser del Pico aggiungi la pagina ai preferiti.

## Prova sul computer (senza visore)
In `C:\Users\Samsung\webXR`: `python -m http.server 8000` e apri `http://localhost:8000/scienze-vr/`. (Non aprire il file con doppio clic: i moduli richiedono un server.)

## Prima di ogni pubblicazione: numero di versione
`python strumenti/aggiorna-versione.py scienze-vr 1.N` (numeri in stile software: 1.13, 1.14, ...; N = precedente + 1). Aggiorna la versione mostrata nel menu, nelle Impostazioni e in Info, e aggiunge `?v=1.N` ai file nell'importmap, così il visore non usa copie vecchie.

## Copia dei file nel visore (service worker, dalla v2.20)
`sw.js` (nella radice) tiene una copia dei file nel browser: dalla seconda apertura l'app parte subito e si apre anche senza rete.
- I file con `?v=` si prendono dalla copia; le pagine (`index.html`, `sviluppo.html`) e i file senza numero si chiedono sempre prima alla rete. Per questo **prima di ogni pubblicazione aggiornare sempre la versione** (`python strumenti/aggiorna-piattaforma.py 2.N`): con un numero nuovo i file nuovi arrivano e le copie vecchie si cancellano.
- Se qualcosa va storto: in `sw.js` mettere `SPENTO = true` e pubblicare; alla prossima apertura il visore cancella le copie e toglie il service worker.
- Prova: `node strumenti/test-xr/prova-cache.cjs`.
