// "Service worker": tiene una copia dei file nel visore, cosi' dalla seconda volta l'app si apre subito anche con la
// rete lenta della scuola (e, per le parti gia' viste, anche senza rete).
//
// REGOLE PER NON MOSTRARE MAI COPIE VECCHIE
//  1. File con "?v=N" nell'indirizzo (tutti i file di comune/ e delle lezioni: li numera strumenti/aggiorna-piattaforma.py):
//     prima la copia nel visore, la rete solo se manca. E' sicuro: a ogni pubblicazione il numero cambia, quindi
//     l'indirizzo cambia e la copia vecchia non viene piu' chiesta (e qui si cancella).
//  2. Pagine (index.html, sviluppo.html, ...) e tutti gli altri file senza numero: PRIMA LA RETE, la copia solo se la
//     rete non risponde (offline). Cosi' una pubblicazione nuova si vede subito, come prima.
//  3. Librerie e modelli che non cambiano quasi mai (comune/lib, comune/profili): la copia subito, e intanto si
//     controlla la rete e si aggiorna la copia per la volta dopo.
//
// PER SPEGNERLO (se qualcosa andasse storto): mettere SPENTO = true, pubblicare, e aprire una volta la pagina:
// il service worker si cancella da solo insieme alle copie.
const SPENTO = false;
const CACHE = 'webxr-file-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (SPENTO) {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      return;
    }
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // cache di versioni precedenti di questo file
    await self.clients.claim();
  })());
});

/** Salva una risposta nella cache; per i file numerati toglie le copie dello stesso file con un numero diverso. */
async function salva(req, risp) {
  if (!risp || risp.status !== 200 || risp.type !== 'basic') return;
  const cache = await caches.open(CACHE);
  const url = new URL(req.url);
  if (url.searchParams.has('v')) {
    const base = url.origin + url.pathname;
    for (const vecchia of await cache.keys()) {
      const u = new URL(vecchia.url);
      if (u.origin + u.pathname === base && u.search !== url.search) await cache.delete(vecchia);
    }
  }
  await cache.put(req, risp);
}

async function primaLaCopia(req) {
  const copia = await caches.match(req);
  if (copia) return copia;
  const risp = await fetch(req);
  salva(req, risp.clone());
  return risp;
}

async function primaLaRete(req) {
  try {
    const risp = await fetch(req);
    salva(req, risp.clone());
    return risp;
  } catch (err) {
    const copia = await caches.match(req);
    if (copia) return copia;
    throw err;
  }
}

async function copiaPoiAggiorna(req, evento) {
  const copia = await caches.match(req);
  const dallaRete = fetch(req).then((r) => { salva(req, r.clone()); return r; });
  if (copia) { evento.waitUntil(dallaRete.catch(() => {})); return copia; }
  return dallaRete;
}

self.addEventListener('fetch', (e) => {
  if (SPENTO) return;
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;          // audio a pezzi, invii: lasciati al browser
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('v')) { e.respondWith(primaLaCopia(req)); return; }
  if (/\/comune\/(lib|profili)\//.test(url.pathname)) { e.respondWith(copiaPoiAggiorna(req, e)); return; }
  e.respondWith(primaLaRete(req));
});
