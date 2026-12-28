// Ouvre la bonne page quand on touche une notification.
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL('./#' + (e.notification.data?.route ?? 'accueil'), self.registration.scope).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => {
    const c = l.find(x => x.url.startsWith(self.registration.scope))
    if (c) { await c.focus(); return c.navigate(url) }
    return self.clients.openWindow(url)
  }))
})
