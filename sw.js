const DB_SW = "https://buffalo-gold-901dd-default-rtdb.firebaseio.com";
const CACHE_NAME = "buffalo-gold-v9";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = { title: "Buffalo Gold", body: "Naya notification aaya hai!", url: "/game.html" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      vibrate: [200, 100, 200],
      data: { url: data.url || "/game.html" }
    })
  );
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "bg-check-notifications") {
    event.waitUntil(checkAndShowBackgroundAlerts());
  }
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SHOW_NATIVE_NOTIF") {
    const { title, body, tag, url } = event.data;
    self.registration.showNotification(title || "Buffalo Gold", {
      body: body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: tag || ("bg_" + Date.now()),
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: url || "/game.html" }
    });
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/game.html";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes("buffalogold") && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});

async function checkAndShowBackgroundAlerts() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const metaRes = await cache.match("/__bg_sw_meta__");
    if (!metaRes) return;
    const meta = await metaRes.json();
    const mob = meta.mobile;
    const agentId = meta.agentId || "";
    const seenIds = new Set(meta.seenIds || []);
    if (!mob) return;

    const [uNotifR, bNotifR, tktR] = await Promise.all([
      fetch(`${DB_SW}/notifications/${mob}.json?t=${Date.now()}`),
      fetch(`${DB_SW}/broadcastNotifications.json?t=${Date.now()}`),
      fetch(`${DB_SW}/supportTickets.json?t=${Date.now()}`)
    ]);
    const uNotifs = (await uNotifR.json()) || {};
    const bNotifs = (await bNotifR.json()) || {};
    const tkts = (await tktR.json()) || {};

    const allItems = [
      ...Object.entries(uNotifs).map(([id, v]) => ({ id, ...(v || {}) })),
      ...Object.entries(bNotifs).map(([id, v]) => ({ id, ...(v || {}) })),
      ...Object.entries(tkts).filter(([, t]) => t && String(t.mobile) === String(mob) && t.adminReply)
        .map(([id, t]) => ({ id: "TKT_REP_" + id, title: "💬 Support Reply", body: t.adminReply, url: "/profile.html" }))
    ].filter(x => x && x.title && (!x.targetAgent || x.targetAgent === agentId));

    let changed = false;
    for (const item of allItems) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        changed = true;
        await self.registration.showNotification(item.title, {
          body: item.body || "",
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          tag: item.id,
          vibrate: [200, 100, 200],
          data: { url: item.url || "/game.html" }
        });
      }
    }
    if (changed) {
      await cache.put("/__bg_sw_meta__", new Response(JSON.stringify({ mobile: mob, agentId, seenIds: Array.from(seenIds).slice(-80) })));
    }
  } catch (e) {}
}
