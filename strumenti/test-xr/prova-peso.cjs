// Peso del caricamento: elenca i file scaricati dal menu e da ogni lezione (MB totali e i file piu' grandi).
// Uso:  node prova-peso.cjs   (CHROMIUM=/percorso/chrome se il Chromium di Playwright manca). Non misura la compressione di GitHub Pages.
const fs=require('fs'),path=require('path'),http=require('http');const {chromium}=require('playwright');
const RADICE=path.resolve(__dirname,'..','..');const IWER=fs.readFileSync(require.resolve('iwer/build/iwer.min.js'),'utf8');
let log=[];const server=http.createServer((q,r)=>{const p=path.join(RADICE,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}const d=fs.readFileSync(p);log.push([d.length,q.url.split('?')[0]]);r.writeHead(200,{'content-type':p.endsWith('.js')?'text/javascript':p.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/`;
const b=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
for(const l of ['', 'scienze/molecole-RICA','scienze/tavola-periodica-RICA','scienze/dna-RICA','scienze/acqua-ELRU','musica/direzione-orchestra-RICA']){log=[];
const page=await (await b.newContext()).newPage();
await page.addInitScript(IWER+`;(()=>{const d=new IWER.XRDevice(IWER.metaQuest3);d.installRuntime({forceInstall:true});d.position.set(0,1.6,0.6);window.__xr=d})()`);
await page.goto(base+'sviluppo.html'+(l?'?l='+l:''));await page.waitForFunction(()=>window.__piattaforma);
await page.evaluate(()=>document.querySelector('button.pulsante-xr').click());await new Promise(r=>setTimeout(r,7000));
const tot=log.reduce((a,x)=>a+x[0],0);console.log(`== ${l||'menu'}: ${(tot/1048576).toFixed(2)} MB in ${log.length} file`);
log.sort((a,b)=>b[0]-a[0]).slice(0,8).forEach(x=>console.log('   ',(x[0]/1024).toFixed(0).padStart(6),'KB',x[1]));await page.close()}
await b.close();server.close()})();
