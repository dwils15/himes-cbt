/* Himes CBT v7.10 - local notifications while the web app is open.
   No push subscription, camera data or authentication data is stored here. */
self.addEventListener('notificationclick', event => {
 event.notification.close();
 const location = new URL('./', self.registration.scope).href;
 event.waitUntil((async () => {
  const clientsList = await clients.matchAll({type:'window',includeUncontrolled:true});
  for (const client of clientsList) {
   if (client.url.startsWith(location)) { await client.focus(); return; }
  }
  if (clients.openWindow) await clients.openWindow(location);
 })());
});
