// Minuto Uno sin internet.
// Con conexión se abre siempre la última versión y se guarda; sin conexión se abre la guardada.
// Aquí solo se guardan los archivos de la web. Los datos del equipo no pasan por aquí.
const CAJA = "minuto-uno-web";
const BASE = self.registration.scope;
const LETRAS = [
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600;700&display=swap",
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600&display=swap"
];
const PDF = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
const FUERA = ["fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com"];

async function guarda(url){
  const r = await fetch(url, {cache:"no-cache"});
  if(!r.ok) throw new Error(url + " " + r.status);
  await (await caches.open(CAJA)).put(url, r.clone());
  return r;
}
async function extras(){
  const uno = async u => { try{ const c = await caches.open(CAJA); return await c.match(u) || await guarda(u); }catch(e){ return null; } };
  await Promise.all([uno(BASE + "icono.png"), uno(PDF), ...LETRAS.map(async u => {
    const r = await uno(u); if(!r) return;
    await Promise.all([...new Set((await r.text()).match(/https:\/\/fonts\.gstatic\.com\/[^)"']+/g) || [])].map(uno));
  })]);
}

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(guarda(BASE).then(() => guarda(BASE + "cantera.html").catch(() => {}))); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("message", e => { if(e.data === "extras") e.waitUntil(extras()); });

// La página: primero internet. Si no hay, falla o tarda más de 4 segundos, la guardada.
function pagina(e, clave){
  const red = guarda(clave);
  e.waitUntil(red.catch(() => {}));
  return (async () => {
    const vieja = await caches.match(clave);
    if(!vieja) return red.catch(() => fetch(e.request));
    let t; const espera = new Promise(ok => { t = setTimeout(() => ok(vieja), 4000); });
    return Promise.race([red.catch(() => vieja), espera]).finally(() => clearTimeout(t));
  })();
}
self.addEventListener("fetch", e => {
  if(e.request.method !== "GET") return;
  const u = new URL(e.request.url), limpia = u.origin + u.pathname;
  if(limpia === BASE || limpia === BASE + "index.html"){ if(e.request.mode === "navigate") e.respondWith(pagina(e, BASE)); return; }
  if(limpia === BASE + "cantera.html"){ if(e.request.mode === "navigate") e.respondWith(pagina(e, limpia)); return; }
  if(limpia === BASE + "icono.png" || FUERA.includes(u.hostname)) e.respondWith(caches.match(e.request.url, {ignoreVary:true}).then(r => r || fetch(e.request)));
});
