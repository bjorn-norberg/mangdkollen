/* Service worker – offlinestöd för Mängdkollen

   Varje version sparas som en komplett uppsättning: startsidan och de filer den pekar på hämtas tillsammans
   vid installationen och ändras sedan inte. Offline visas därför aldrig en blandning av två versioner. */
const VERSION = 'atgang-v47';
const V = VERSION.split('-v')[1];   // samma nummer som ?v= i index.html
const HOME = './';                  // index.html omdirigeras till / hos Cloudflare och kan inte användas som reservsida
const SHELL = [
  HOME,
  `styles.css?v=${V}`,
  `app.js?v=${V}`,
  `data.js?v=${V}`,
  'fonts/archivo-latin.woff2',
  'manifest.webmanifest',
  'icons/icon.svg?v=3',
  'favicon.ico?v=3',
  'icons/mangdkollen-32.png?v=3',
  'icons/mangdkollen-touch-180.png?v=3',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'img/profil.jpg',
  'img/profil.svg'
];
const WAIT = 2500;  // så länge väntar startsidan på nätet innan den sparade visas (dålig täckning)
const DEV = location.hostname === 'localhost';  // lokal utveckling: alltid färska filer

self.addEventListener('install', (e) => {
  e.waitUntil(save().then(() => self.skipWaiting()));
});

// Hämtar hela uppsättningen och sparar den bara om alla filer hör till den här versionen. Under en publicering kan
// servern i några sekunder lämna ut gamla filer på nya adresser. Då avbryts installationen och webbläsaren försöker
// igen vid nästa besök. Märket /* Mängdkollen vNN */ sätts av tools/version.py.
async function save() {
  const files = await Promise.all(SHELL.map(async (u) => {
    const res = await fetch(new Request(u, { cache: 'no-cache' }));  // förbi webbläsarens HTTP-cache
    if (!res.ok) throw new Error(`${u}: ${res.status}`);
    const mark = u === HOME ? `app.js?v=${V}"` : u.includes(`?v=${V}`) ? `/* Mängdkollen v${V} */` : '';
    if (mark && !(await res.clone().text()).includes(mark)) throw new Error(`${u}: fel version`);
    return [u, res];
  }));
  const cache = await caches.open(VERSION);
  await Promise.all(files.map(([u, res]) => cache.put(u, res)));
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(req.mode === 'navigate' ? page(req) : file(req));
});

// Sidan: nätet först så att nya versioner syns direkt, men den sparade om nätet är borta eller för långsamt
async function page(req) {
  const saved = await caches.match(HOME);
  const net = fetch(req);
  if (!saved) return net;
  const timeout = new Promise((done) => setTimeout(done, WAIT));
  const res = await Promise.race([net.catch(() => null), timeout]);
  return res && res.status < 500 ? res : saved;
}

// Filer: den sparade direkt (adressen har versionsnummer), annars nätet
async function file(req) {
  if (!DEV) {
    const saved = await caches.match(req);
    if (saved) return saved;
  }
  try {
    return await fetch(DEV ? new Request(req, { cache: 'no-cache' }) : req);
  } catch (err) {
    return (await caches.match(req, { ignoreSearch: true })) || Response.error();
  }
}
