// Push notifications in the browser, and nothing else: no caching and no offline mode (deliberate, see CLAUDE.md).
// The text arrives ready from supabase/functions/send-push, in the person's language and without private details.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("push", e => {
  let m = {}; try { m = e.data.json(); } catch { /* shown with the app's name */ }
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // The open app shows it by itself. Safari takes the permission away from a page that receives a push and shows nothing.
    const safari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(self.navigator.userAgent);
    if (!safari && pages.some(p => p.visibilityState === "visible")) return;
    await self.registration.showNotification(m.title || "מה בי״ם", { body: m.body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: m.tag, renotify: !!m.tag, data: m.data });
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const to = e.notification.data || null;
  e.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const page = pages.find(p => p.url.startsWith(self.registration.scope));
    if (page) { await page.focus(); page.postMessage({ mbOpen: to }); return; }
    // after the #, so it never reaches a server
    await self.clients.openWindow(self.registration.scope + (to ? "#open=" + encodeURIComponent(JSON.stringify(to)) : ""));
  })());
});
