// Réseau d'abord (mises à jour), copie gardée pour ouvrir l'appli hors connexion, et notifications.
const CACHE = 'small-talk-1'
const FICHIERS = ['./', 'style.css', 'manifest.json', 'icones/icone-180.png', 'icones/icone-192.png',
  ...['app', 'ui', 'fond', 'discussion', 'lecon', 'memoire', 'ia', 'notions', 'stylo'].map(n => `js/${n}.js`),
  ...['atkinson-hyperlegible-next', 'edu-sa-hand'].map(n => `polices/${n}.woff2`)]
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())))
// les autres applis de la même adresse ont leurs propres copies : on ne retire que les nôtres
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('small-talk-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  const garder = r => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)) } return r }
  if (u.pathname.endsWith('.woff2')) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(garder)))
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(garder).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())))
})
// iOS 18.4+ affiche la notification tout seul, les autres passent par ici (même contenu)
self.addEventListener('push', e => {
  let n = {}
  try { n = e.data.json().notification || {} } catch { /* contenu illisible */ }
  e.waitUntil(self.registration.showNotification(n.title || 'Small Talk', { body: n.body || '', tag: n.tag, lang: 'fr', icon: './icones/icone-192.png' }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const f = l.find(c => c.url.includes('/small-talk/')); return f ? f.focus() : self.clients.openWindow('./') }))
})
