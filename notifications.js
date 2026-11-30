(function() {
  const DB_N = "https://buffalo-gold-901dd-default-rtdb.firebaseio.com";
  const mob = localStorage.getItem("activeUser") || "";
  if (!mob) return;
  if (location.pathname.toLowerCase().includes("admin.html") || location.pathname.toLowerCase().includes("agent.html")) return;

  let cachedU = {};
  try { cachedU = JSON.parse(localStorage.getItem("cachedUser") || "{}"); } catch (e) {}
  const userAgentId = String(cachedU.agentId || "").toUpperCase();

  const SEEN_KEY = "bg_seen_notifs_" + mob;
  const READ_KEY = "bg_read_notifs_" + mob;
  function getSet(key) {
    try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch (e) { return new Set(); }
  }
  function saveSet(key, setObj) {
    localStorage.setItem(key, JSON.stringify(Array.from(setObj).slice(-80)));
  }

  let swReg = null;
  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const instBtn = document.getElementById("bgInstallAppBtn");
    if (instBtn) instBtn.style.display = "inline-block";
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").then(async (reg) => {
      swReg = reg;
      try {
        const cache = await caches.open("buffalo-gold-v9");
        await cache.put("/__bg_sw_meta__", new Response(JSON.stringify({
          mobile: mob,
          agentId: userAgentId,
          seenIds: Array.from(getSet(SEEN_KEY))
        })));
        if ("periodicSync" in reg) {
          await reg.periodicSync.register("bg-check-notifications", { minInterval: 15 * 60 * 1000 });
        }
      } catch (e) {}
    }).catch(() => {});
  }

  function showLogoSystemNotification(title, body, tag, url) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (swReg && swReg.active) {
      swReg.active.postMessage({ type: "SHOW_NATIVE_NOTIF", title, body, tag, url: url || "/game.html" });
    } else {
      try {
        new Notification(title, { body, icon: "/icon-192.png", badge: "/icon-192.png", tag });
      } catch (e) {}
    }
  }

  const style = document.createElement("style");
  style.textContent = `
    .bg-bell-btn {
      position: relative; background: #3b0a52; border: 1.5px solid #ffd700;
      color: #ffd700; width: 34px; height: 34px; border-radius: 50%;
      font-size: 16px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      flex-shrink: 0; margin-left: 6px;
    }
    .bg-bell-badge {
      position: absolute; top: -5px; right: -5px; background: #ef4444; color: #fff;
      font-size: 9px; font-weight: 900; min-width: 17px; height: 17px; padding: 0 4px;
      border-radius: 10px; display: none; align-items: center; justify-content: center;
      border: 1.5px solid #12021a;
    }
    .bg-notif-modal {
      position: fixed; inset: 0; background: rgba(8, 1, 14, 0.88); z-index: 99999;
      display: none; justify-content: center; align-items: flex-end;
    }
    .bg-notif-modal.show { display: flex; }
    .bg-notif-sheet {
      width: 100%; max-width: 440px; max-height: 82vh; background: #1a0326;
      border-top: 2px solid #ffd700; border-radius: 20px 20px 0 0;
      display: flex; flex-direction: column; overflow: hidden;
    }
    .bg-notif-head {
      background: #2b0740; padding: 13px 16px; display: flex;
      justify-content: space-between; align-items: center; border-bottom: 1px solid #6b1d91;
    }
    .bg-notif-list {
      padding: 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 9px; flex: 1;
    }
    .bg-notif-card {
      background: #260636; border: 1px solid #5c197d; border-radius: 12px; padding: 11px 12px;
      display: flex; gap: 10px; align-items: flex-start;
    }
    .bg-notif-card.unread { border-color: #ffd700; background: #320947; }
    .bg-notif-logo { width: 38px; height: 38px; border-radius: 9px; border: 1px solid #ffd700; flex-shrink: 0; }
    .bg-perm-bar {
      background: linear-gradient(90deg, #162e21, #2b0740); border-bottom: 1px solid #28e04d;
      padding: 9px 14px; display: flex; justify-content: space-between; align-items: center; gap: 8px;
      font-size: 11px; color: #e2e8f0;
    }
  `;
  document.head.appendChild(style);

  const bellBtn = document.createElement("button");
  bellBtn.type = "button";
  bellBtn.className = "bg-bell-btn";
  bellBtn.title = "Notifications";
  bellBtn.innerHTML = `🔔<span class="bg-bell-badge" id="bgBellBadge">0</span>`;

  const hostBar = document.querySelector(".top-bar") || document.querySelector(".hdr-right") || document.querySelector(".header");
  if (hostBar) {
    hostBar.appendChild(bellBtn);
  } else {
    bellBtn.style.position = "fixed";
    bellBtn.style.top = "12px";
    bellBtn.style.right = "12px";
    bellBtn.style.zIndex = "9998";
    document.body.appendChild(bellBtn);
  }

  const modal = document.createElement("div");
  modal.className = "bg-notif-modal";
  modal.id = "bgNotifModal";
  modal.innerHTML = `
    <div class="bg-notif-sheet">
      <div class="bg-notif-head">
        <div style="display:flex;align-items:center;gap:8px;">
          <img src="/icon-192.png" style="width:28px;height:28px;border-radius:7px;border:1px solid #ffd700;">
          <div>
            <strong style="color:#ffd700;font-size:14px;">Buffalo Gold Notifications</strong>
            <div style="font-size:10px;color:#28e04d;">Admin Bonus • Support Replies • Notices</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <button type="button" id="bgInstallAppBtn" style="display:none;background:#ffd700;color:#000;border:none;padding:5px 9px;border-radius:7px;font-weight:900;font-size:10px;cursor:pointer;">📲 Install App</button>
          <button type="button" id="bgNotifClose" style="background:#b30000;color:#fff;border:none;padding:5px 11px;border-radius:8px;font-weight:bold;cursor:pointer;">✕</button>
        </div>
      </div>
      <div id="bgPermBanner" class="bg-perm-bar" style="display:none;">
        <span>📲 Site band hone par bhi alert paane ke liye Allow karein:</span>
        <button type="button" id="bgEnableNotifBtn" style="background:#28e04d;color:#000;border:none;padding:5px 10px;border-radius:7px;font-weight:900;font-size:11px;cursor:pointer;white-space:nowrap;">🔔 Enable Alerts</button>
      </div>
      <div class="bg-notif-list" id="bgNotifList">
        <div style="text-align:center;color:#aaa;padding:20px;font-size:12px;">Loading notifications...</div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  let latestNotifs = [];

  function updatePermBanner() {
    const ban = document.getElementById("bgPermBanner");
    if (!ban) return;
    if ("Notification" in window && Notification.permission !== "granted") {
      ban.style.display = "flex";
    } else {
      ban.style.display = "none";
    }
  }
  updatePermBanner();

  document.getElementById("bgInstallAppBtn").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById("bgInstallAppBtn").style.display = "none";
  });

  document.getElementById("bgEnableNotifBtn").addEventListener("click", async () => {
    if ("Notification" in window) {
      const perm = await Notification.requestPermission();
      updatePermBanner();
      if (perm === "granted") {
        showLogoSystemNotification("Buffalo Gold Alerts Active! 🔔", "Ab site band hone par bhi aapko Bonus, Support Reply aur Notice milenge.", "bg_welcome_alert", "/game.html");
      }
    }
  });

  bellBtn.addEventListener("click", async () => {
    modal.classList.add("show");
    updatePermBanner();
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().then(updatePermBanner).catch(() => {});
    }
    const readSet = getSet(READ_KEY);
    latestNotifs.forEach(n => readSet.add(n.id));
    saveSet(READ_KEY, readSet);
    renderNotifList();
    updateBadge();
  });

  document.getElementById("bgNotifClose").addEventListener("click", () => {
    modal.classList.remove("show");
  });

  function updateBadge() {
    const readSet = getSet(READ_KEY);
    const unread = latestNotifs.filter(n => !readSet.has(n.id)).length;
    const badge = document.getElementById("bgBellBadge");
    if (!badge) return;
    if (unread > 0) {
      badge.style.display = "inline-flex";
      badge.innerText = unread > 9 ? "9+" : String(unread);
    } else {
      badge.style.display = "none";
    }
  }

  function renderNotifList() {
    const box = document.getElementById("bgNotifList");
    if (!box) return;
    if (latestNotifs.length === 0) {
      box.innerHTML = "<div style='text-align:center;color:#94a3b8;padding:24px;font-size:12px;'>Abhi koi naya notification nahi hai.</div>";
      return;
    }
    const readSet = getSet(READ_KEY);
    box.innerHTML = latestNotifs.map(n => {
      const isUnread = !readSet.has(n.id);
      const tagCol = n.sender === "AGENT" ? "#38bdf8" : (n.sender === "SUPPORT" ? "#28e04d" : "#ffd700");
      const tagTxt = n.sender === "AGENT" ? "AGENT NOTICE" : (n.sender === "SUPPORT" ? "SUPPORT REPLY" : "ADMIN NOTICE");
      return `
        <div class="bg-notif-card ${isUnread ? 'unread' : ''}">
          <img src="/icon-192.png" class="bg-notif-logo" alt="BG">
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
              <strong style="color:#ffd700;font-size:13px;">${n.title}</strong>
              <span style="background:${tagCol};color:#000;font-size:9px;font-weight:900;padding:1px 6px;border-radius:5px;">${tagTxt}</span>
            </div>
            <div style="font-size:12px;color:#e2e8f0;line-height:1.4;">${n.body}</div>
            <div style="font-size:10px;color:#94a3b8;margin-top:4px;">🕒 ${n.date || ""}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  async function pollNotifications() {
    try {
      const [uRes, bRes, tRes] = await Promise.all([
        fetch(`${DB_N}/notifications/${mob}.json?t=${Date.now()}`),
        fetch(`${DB_N}/broadcastNotifications.json?t=${Date.now()}`),
        fetch(`${DB_N}/supportTickets.json?t=${Date.now()}`)
      ]);
      const uData = (await uRes.json()) || {};
      const bData = (await bRes.json()) || {};
      const tData = (await tRes.json()) || {};

      const merged = [];

      Object.entries(uData).forEach(([id, item]) => {
        if (item && item.title) merged.push({ id, ...item });
      });

      Object.entries(bData).forEach(([id, item]) => {
        if (item && item.title) {
          if (!item.targetAgent || String(item.targetAgent).toUpperCase() === userAgentId) {
            merged.push({ id, ...item });
          }
        }
      });

      Object.entries(tData).forEach(([id, t]) => {
        if (t && String(t.mobile) === String(mob) && t.adminReply) {
          merged.push({
            id: "TKT_REP_" + id,
            title: "💬 Support Ticket Reply (#" + String(id).slice(-6) + ")",
            body: t.adminReply,
            sender: "SUPPORT",
            date: t.date || "",
            ts: Number(String(id).replace(/\D/g, "")) || Date.now()
          });
        }
      });

      merged.sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
      latestNotifs = merged.slice(0, 30);

      const seenSet = getSet(SEEN_KEY);
      let hasNewUnseen = false;
      for (const n of latestNotifs) {
        if (!seenSet.has(n.id)) {
          seenSet.add(n.id);
          hasNewUnseen = true;
          showLogoSystemNotification(n.title, n.body, n.id, n.url || "/game.html");
        }
      }
      if (hasNewUnseen) {
        saveSet(SEEN_KEY, seenSet);
        if (swReg && swReg.active) {
          caches.open("buffalo-gold-v9").then(cache => {
            cache.put("/__bg_sw_meta__", new Response(JSON.stringify({
              mobile: mob,
              agentId: userAgentId,
              seenIds: Array.from(seenSet)
            })));
          }).catch(() => {});
        }
      }

      updateBadge();
      if (modal.classList.contains("show")) renderNotifList();
    } catch (e) {}
  }

  pollNotifications();
  setInterval(pollNotifications, 8000);
})();
