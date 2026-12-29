// Site installé sur le téléphone ou le PC : garde les pages déjà ouvertes, pour s'en servir sans réseau.
// Écrit dans dist/ par scripts/installable.mjs, qui remplace FILES par la liste des fichiers construits : il change donc à chaque mise en ligne.
const FILES = new Set(__FILES__)
const CACHE = 'mural-1'
/** Au-delà, sur un réseau trop lent, la page gardée s'affiche. */
const WAIT = 4000

const home = new URL('./', location.href)
const isAsset = (url) => url.pathname.startsWith(`${home.pathname}assets/`)
/** Une page a la même copie avec ou sans paramètres. */
const keyOf = (url) => url.origin + url.pathname

const save = async (url) => {
  const cache = await caches.open(CACHE)
  if (isAsset(url) && (await cache.match(keyOf(url)))) return
  const answer = await fetch(url)
  if (answer.ok) await cache.put(keyOf(url), answer)
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(save(home))
})

// Les fichiers des versions d'avant s'en vont. Le cache d'un autre site du même domaine n'est pas à nous.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      for (const { url } of await cache.keys()) if (isAsset(new URL(url)) && !FILES.has(url.slice(home.href.length))) await cache.delete(url)
      await self.clients.claim()
    })(),
  ),
)

// À la première visite, la page est chargée avant nous : elle dit ce qu'elle a pris.
self.addEventListener('message', (e) => {
  const urls = e.data.map((u) => new URL(u)).filter((u) => u.href.startsWith(home.href))
  e.waitUntil(Promise.allSettled(urls.map(save)))
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || !url.href.startsWith(home.href)) return
  const saved = async () => (await caches.open(CACHE)).match(keyOf(url))
  const fresh = async () => {
    const answer = await fetch(request)
    if (answer.ok) {
      const copy = answer.clone()
      e.waitUntil(caches.open(CACHE).then((cache) => cache.put(keyOf(url), copy)))
    }
    return answer
  }
  // Le nom d'un fichier construit change avec son contenu : la copie est toujours bonne.
  if (isAsset(url)) return e.respondWith(saved().then((copy) => copy ?? fresh()))
  const live = fresh()
  const late = new Promise((done) => setTimeout(done, WAIT)).then(saved).then((copy) => copy ?? live)
  e.respondWith(Promise.race([live, late]).catch(async () => (await saved()) ?? Response.error()))
})
