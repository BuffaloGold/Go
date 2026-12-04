// Buffalo Gold v6: Dual-Wallet, Dynamic Bonus % + Max Bonus Cap & Safe Commission Engine
(function(w) {
  const DB = "https://buffalo-gold-901dd-default-rtdb.firebaseio.com";
  let cachedBonusCfg = {
    defaultPct: 10,
    newUserPct: 20,
    newUserMaxBets: 3,
    maxBonusPerBet: 100,
    games: { slot: 10, aviator: 10, chicken: 10, car: 10, dice: 10, color: 10, cricket: 10 }
  };

  w.BGBonus = {
    getRealBal(u) {
      if (!u) return 0;
      const dep = Number(u.depositBal ?? u.depositBalance ?? 0) || 0;
      const win = Number(u.winningBal ?? u.winningBalance ?? 0) || 0;
      return Number((dep + win).toFixed(2));
    },
    getBonusBal(u) {
      if (!u) return 0;
      return Number((Number(u.bonusBal ?? u.bonusBalance ?? 0) || 0).toFixed(2));
    },
    getDisplayBal(u) {
      return Number((this.getRealBal(u) + this.getBonusBal(u)).toFixed(2));
    },
    async loadConfig() {
      try {
        const r = await fetch(`${DB}/settings/bonusConfig.json?t=${Date.now()}`);
        const data = await r.json();
        if (data && typeof data === "object") cachedBonusCfg = { ...cachedBonusCfg, ...data };
      } catch (e) {}
      return cachedBonusCfg;
    },
    getConfig() {
      return cachedBonusCfg;
    },
    getEffectivePct(u, gameKey) {
      const c = cachedBonusCfg || {};
      const gMap = c.games || {};
      let pct = gMap[gameKey] !== undefined ? Number(gMap[gameKey]) : Number(c.defaultPct ?? 10);
      const betsDone = Number(u?.totalBetsCount || 0);
      const maxNew = Number(c.newUserMaxBets ?? 3);
      const newPct = Number(c.newUserPct ?? pct);
      const isNew = !u?.hasDeposited && betsDone < maxNew;
      if (isNew && newPct > pct) pct = newPct;
      return Math.max(0, Math.min(100, pct));
    },
    isNewUserPromo(u, gameKey) {
      const c = cachedBonusCfg || {};
      const gMap = c.games || {};
      const basePct = gMap[gameKey] !== undefined ? Number(gMap[gameKey]) : Number(c.defaultPct ?? 10);
      const betsDone = Number(u?.totalBetsCount || 0);
      const maxNew = Number(c.newUserMaxBets ?? 3);
      const newPct = Number(c.newUserPct ?? basePct);
      return (!u?.hasDeposited && betsDone < maxNew && newPct > basePct);
    },
    deductBet(u, betAmt, gameKey) {
      const pct = this.getEffectivePct(u, gameKey);
      const realAvail = this.getRealBal(u);
      const bonusAvail = this.getBonusBal(u);
      const maxBonusCap = Number(cachedBonusCfg?.maxBonusPerBet ?? 100);
      const maxBonus = Math.min(maxBonusCap, Number(((betAmt * pct) / 100).toFixed(2)));
      const bonusUsed = Math.min(bonusAvail, maxBonus);
      const realNeeded = Number((betAmt - bonusUsed).toFixed(2));

      if (realAvail < realNeeded) {
        return {
          ok: false,
          pct,
          bonusUsed,
          realNeeded,
          realAvail,
          bonusAvail,
          msg: `⚠️ Is game mein max ${pct}% (max ₹${maxBonusCap}) hi Bonus use ho sakta hai! Baaki ₹${realNeeded.toFixed(0)} Real Cash (Deposit/Winning) chahiye. Abhi Real Cash: ₹${realAvail.toFixed(2)}.`
        };
      }

      // Credit 0.5% Lifetime Turnover Commission to Referrer ONLY on valid, successful bet
      try {
        const refCodeOrMob = String(u?.referredBy || u?.refBy || "").trim();
        const myMob = String(u?.mobile || localStorage.getItem("activeUser") || "").trim();
        const commAmt = Number((realNeeded * 0.005).toFixed(2));
        if (refCodeOrMob && commAmt >= 0.05 && refCodeOrMob !== myMob) {
          setTimeout(async () => {
            try {
              const allU = (await (await fetch(`${DB}/users.json?t=${Date.now()}`)).json()) || {};
              let refMob = allU[refCodeOrMob] ? refCodeOrMob : "";
              if (!refMob) {
                for (const k in allU) {
                  if (String(allU[k]?.refCode || "").toUpperCase() === refCodeOrMob.toUpperCase()) {
                    refMob = k;
                    break;
                  }
                }
              }
              if (refMob && refMob !== myMob && allU[refMob]) {
                const ru = allU[refMob];
                const newWin = Number((Number(ru.winningBal ?? ru.winningBalance ?? 0) + commAmt).toFixed(2));
                const newEarn = Number((Number(ru.referEarn || 0) + commAmt).toFixed(2));
                const newTurnComm = Number((Number(ru.turnoverCommEarned || 0) + commAmt).toFixed(2));
                await fetch(`${DB}/users/${refMob}.json`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ winningBal: newWin, referEarn: newEarn, turnoverCommEarned: newTurnComm })
                });
              }
            } catch (e) {}
          }, 120);
        }
      } catch (e) {}

      let bBal = Math.max(0, Number((bonusAvail - bonusUsed).toFixed(2)));
      let dBal = Number(u.depositBal ?? u.depositBalance ?? 0) || 0;
      let wBal = Number(u.winningBal ?? u.winningBalance ?? 0) || 0;
      let rem = realNeeded;
      if (dBal >= rem) {
        dBal = Number((dBal - rem).toFixed(2));
      } else {
        rem = Number((rem - dBal).toFixed(2));
        dBal = 0;
        wBal = Math.max(0, Number((wBal - rem).toFixed(2)));
      }

      return {
        ok: true,
        pct,
        bonusUsed,
        realUsed: realNeeded,
        bonusBal: bBal,
        depositBal: dBal,
        winningBal: wBal,
        totalBetsCount: (Number(u.totalBetsCount || 0) + 1)
      };
    },
    renderGameBadge(u, gameKey, anchorSelector) {
      const pct = this.getEffectivePct(u, gameKey);
      const bBal = this.getBonusBal(u);
      const rBal = this.getRealBal(u);
      const isNew = this.isNewUserPromo(u, gameKey);
      let badge = document.getElementById("bgBonusStrip");
      if (!badge) {
        badge = document.createElement("div");
        badge.id = "bgBonusStrip";
        badge.style.cssText = "background:linear-gradient(90deg,#2d0842,#1a0326);border:1px solid #ffd700;border-radius:10px;padding:6px 10px;margin:6px 0 8px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#fff;gap:6px;flex-wrap:wrap;";
        const wrapper = document.querySelector(".container, .app, .wrap") || document.body;
        const target = wrapper.querySelector(anchorSelector);
        if (target && target.parentNode === wrapper) {
          wrapper.insertBefore(badge, target.nextSibling);
        } else {
          wrapper.insertBefore(badge, wrapper.firstChild);
        }
      }
      badge.innerHTML = `
        <span>🎁 <strong>Bonus Use: ${pct}%</strong> ${isNew ? '<span style="background:#28e04d;color:#000;padding:1px 5px;border-radius:5px;font-weight:900;font-size:9px;margin-left:3px;">NEW USER OFFER</span>' : ''}</span>
        <span style="color:#ffd700;">Real: <b>₹${rBal.toFixed(0)}</b> | Bonus: <b>₹${bBal.toFixed(0)}</b></span>
      `;
    }
  };
})(window);
