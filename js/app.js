(() => {
  let deck = [];
  let historyStack = [];
  let approved = JSON.parse(localStorage.getItem("pokinder_approved") || "[]");
  let remoteHistory = [];
  let currentView = "studio"; // studio | arena | stats
  let currentPage = "swipe"; // swipe | matches
  let currentFilter = "all";

  // PWA Install Prompt
  let deferredPwaPrompt = null;
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  // Verrou anti-double-clic : { "cardId:back": { startedAt, label } }
  const activeJobs = new Map();
  let pollTimer = null;
  let progressTick = null;
  let pendingConfirmAction = null;

  const deckStage = document.getElementById("deckStage");
  const batchPill = document.getElementById("batchPill");
  const dexCount = document.getElementById("dexCount");
  const ghStatusDot = document.getElementById("ghStatusDot");
  const swipePage = document.getElementById("swipePage");
  const matchesPage = document.getElementById("matchesPage");
  const toggleMatchesBtn = document.getElementById("toggleMatchesBtn");
  const genProgressBanner = document.getElementById("genProgressBanner");
  const genProgressText = document.getElementById("genProgressText");
  const genProgressTimer = document.getElementById("genProgressTimer");
  const genProgressFill = document.getElementById("genProgressFill");
  const installPwaBtn = document.getElementById("installPwaBtn");
  const settingsInstallPwaBtn = document.getElementById("settingsInstallPwaBtn");
  const pwaStatusText = document.getElementById("pwaStatusText");

  // Enregistrement Service Worker (requis pour l'installation PWA native)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  function refreshPwaUi() {
    if (isStandalone) {
      installPwaBtn.classList.add("is-installed");
      installPwaBtn.title = "Pokinder est déjà installé en PWA ✓";
      if (pwaStatusText) pwaStatusText.textContent = "Pokinder tourne déjà en mode application (PWA) ✓";
      if (settingsInstallPwaBtn) settingsInstallPwaBtn.textContent = "Installée ✓";
    }
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    installPwaBtn.style.display = "grid";
  });

  window.addEventListener("appinstalled", () => {
    deferredPwaPrompt = null;
    installPwaBtn.classList.add("is-installed");
    showToast("📲 Pokinder installé sur ton écran d'accueil !");
  });

  async function triggerPwaInstall() {
    if (isStandalone) {
      return showToast("✅ Pokinder est déjà installé en mode appli !");
    }
    if (deferredPwaPrompt) {
      deferredPwaPrompt.prompt();
      const { outcome } = await deferredPwaPrompt.userChoice;
      deferredPwaPrompt = null;
      if (outcome === "accepted") showToast("📲 Installation de Pokinder lancée !");
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
      showToast("📲 Sur iPhone : Partager (↑) → Sur l'écran d'accueil");
    } else {
      showToast("📲 Menu navigateur (⋮) → Installer l'application");
    }
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("show"), 2900);
  }

  function sumStats(stats) {
    return Object.values(stats || {}).reduce((a, b) => a + Number(b || 0), 0);
  }

  function cardGradient(types) {
    const c1 = (window.TYPE_COLORS && window.TYPE_COLORS[types[0]]) || "#2ca85c";
    const c2 = (window.TYPE_COLORS && window.TYPE_COLORS[types[1]]) || "#1e293b";
    return `radial-gradient(circle at 50% 35%, ${c1}cc 0%, ${c2}55 56%, #0b0e16 100%)`;
  }

  function withCacheBust(url) {
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
    const clean = url.split("?")[0];
    return `${clean}?v=${Date.now()}`;
  }

  function statsRowsHTML(stats) {
    return Object.entries(stats || {}).map(([k, v]) => `
      <div class="stat-row">
        <span class="stat-lbl">${k}</span>
        <span class="stat-val">${v}</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, Math.round(v / 1.4))}%"></div></div>
      </div>
    `).join("");
  }

  function movesHTML(moves) {
    if (!Array.isArray(moves) || moves.length === 0) return "";
    return `
      <div class="moves-section">
        <div class="moves-section-title">
          <span>Attaques (${moves.length})</span>
          <span style="color:var(--muted); font-weight:600; font-size:0.68rem;">Puiss. / Cat.</span>
        </div>
        <div class="moves-grid">
          ${moves.map(m => {
            const color = (window.TYPE_COLORS && window.TYPE_COLORS[m.type]) || "#475569";
            const pwr = m.power ? `${m.power}` : "—";
            return `
              <div class="move-card">
                <div class="move-card-top">
                  <span class="move-name" title="${m.name}">${m.name}</span>
                  <span class="move-type-dot" style="background:${color}">${m.type || "?"}</span>
                </div>
                <div class="move-meta">
                  <span>${m.category || "Spécial"}</span>
                  <span>Pui ${pwr} • PP ${m.pp || 15}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function isJobRunning(cardId, kind) {
    return activeJobs.has(`${cardId}:${kind}`);
  }

  function updateProgressBanner() {
    if (activeJobs.size === 0) {
      genProgressBanner.hidden = true;
      clearInterval(progressTick);
      progressTick = null;
      clearInterval(pollTimer);
      pollTimer = null;
      return;
    }

    const firstJob = activeJobs.values().next().value;
    const elapsed = Math.floor((Date.now() - firstJob.startedAt) / 1000);
    const estTotal = firstJob.kind === "gif" ? 75 : 55;
    const pct = Math.min(94, Math.max(10, Math.round((elapsed / estTotal) * 100)));

    genProgressBanner.hidden = false;
    genProgressText.textContent = firstJob.label;
    genProgressTimer.textContent = `${elapsed}s`;
    genProgressFill.style.width = `${pct}%`;

    if (elapsed > 180) {
      activeJobs.clear();
      updateProgressBanner();
      renderDeck();
      if (currentPage === "matches") renderMatches();
      showToast("⏱ Délai dépassé — clique sur Batch ↻ pour vérifier");
    }
  }

  function startTrackedJob(card, kind) {
    const key = `${card.id}:${kind}`;
    const label = kind === "back"
      ? `Génération DOS pour ${card.name}...`
      : `Génération GIF pour ${card.name}...`;

    activeJobs.set(key, { cardId: card.id, kind, label, startedAt: Date.now() });
    updateProgressBanner();
    renderDeck();
    if (currentPage === "matches") renderMatches();

    if (!progressTick) progressTick = setInterval(updateProgressBanner, 1000);
    if (!pollTimer) pollTimer = setInterval(() => checkJobsCompletion(), 10000);
  }

  async function checkJobsCompletion() {
    if (activeJobs.size === 0) return;
    await fetchAllRemoteData(true);

    const all = getAllCreatures();
    let completedAny = false;

    for (const [key, job] of Array.from(activeJobs.entries())) {
      const found = all.find(x => x.id === job.cardId);
      if (!found) continue;
      const done = job.kind === "back" ? Boolean(found.image_back) : Boolean(found.animation_gif);
      if (done) {
        activeJobs.delete(key);
        completedAny = true;
        showToast(job.kind === "back"
          ? `✅ Vue de DOS prête pour ${found.name} !`
          : `✅ GIF d'attaque prêt pour ${found.name} !`
        );
      }
    }

    if (completedAny) {
      updateProgressBanner();
      renderDeck();
      if (currentPage === "matches") renderMatches();
    }
  }

  function updateCounters() {
    const total = deck.length + historyStack.length;
    batchPill.textContent = `Batch • ${deck.length}/${total} ↻`;
    dexCount.textContent = approved.length;
    ghStatusDot.classList.toggle("connected", window.GitHubBridge.isConfigured());
  }

  async function fetchAllRemoteData(silent = false) {
    try {
      const res = await fetch(`./data/pending.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("No pending.json");
      const json = await res.json();
      if (Array.isArray(json) && json.length > 0) {
        deck = json.map(item => ({
          ...item,
          status: "pending",
          image_front: withCacheBust(item.image_front),
          image_back: item.image_back ? withCacheBust(item.image_back) : null,
          animation_gif: item.animation_gif ? withCacheBust(item.animation_gif) : null
        }));
      } else if (!silent) {
        deck = [];
      }
    } catch {
      if (!silent) deck = structuredClone(window.DEMO_DECK).map(x => ({ ...x, status: "pending" }));
    }

    try {
      const resApp = await fetch(`./data/approved.json?t=${Date.now()}`, { cache: "no-store" });
      if (resApp.ok) {
        const remoteApproved = await resApp.json();
        if (Array.isArray(remoteApproved)) {
          const map = new Map();
          remoteApproved.forEach(x => {
            if (x && x.id) {
              map.set(x.id, {
                ...x,
                status: "approved",
                image_front: withCacheBust(x.image_front),
                image_back: x.image_back ? withCacheBust(x.image_back) : null,
                animation_gif: x.animation_gif ? withCacheBust(x.animation_gif) : null
              });
            }
          });
          approved = Array.from(map.values());
          localStorage.setItem("pokinder_approved", JSON.stringify(approved));
        }
      }
    } catch { /* optionnel */ }

    try {
      const resHist = await fetch(`./data/history.json?t=${Date.now()}`, { cache: "no-store" });
      if (resHist.ok) {
        const hist = await resHist.json();
        if (Array.isArray(hist)) {
          remoteHistory = hist.map(x => ({
            ...x,
            image_front: x.image_front ? withCacheBust(x.image_front) : `./data/assets/${x.id}_front.png`,
            image_back: x.image_back ? withCacheBust(x.image_back) : null,
            animation_gif: x.animation_gif ? withCacheBust(x.animation_gif) : null
          }));
        }
      }
    } catch { /* optionnel */ }
  }

  async function loadDeck(notify = false) {
    await fetchAllRemoteData(false);
    historyStack = [];
    renderDeck();
    if (currentPage === "matches") renderMatches();
    updateCounters();
    if (notify) showToast(`🔄 Synchronisé (${deck.length} en attente, ${approved.length} validés)`);
  }

  function getAllCreatures() {
    const map = new Map();
    approved.forEach(x => map.set(x.id, { ...x, status: "approved" }));
    deck.forEach(x => {
      if (!map.has(x.id)) map.set(x.id, { ...x, status: "pending" });
    });
    remoteHistory.forEach(x => {
      if (x && x.id && !map.has(x.id)) {
        map.set(x.id, { ...x, status: x.status || "rejected" });
      }
    });
    return Array.from(map.values());
  }

  // Changer Like / Dislike depuis la page Matchs ou la fiche (i)
  function setCreatureStatus(item, newStatus) {
    if (!item || !item.id) return;

    // Retirer de pending si présent
    deck = deck.filter(x => x.id !== item.id);

    if (newStatus === "approved") {
      const entry = { ...item, status: "approved", approved_at: new Date().toISOString() };
      approved = [entry, ...approved.filter(x => x.id !== item.id)];
      remoteHistory = remoteHistory.filter(x => x.id !== item.id);
      localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      showToast(`💚 ${item.name} passé en Validé !`);
      if (window.GitHubBridge.isConfigured()) {
        window.GitHubBridge.dispatch("pokinder_approve", { id: item.id, name: item.name });
      }
    } else {
      const entry = { ...item, status: "rejected" };
      approved = approved.filter(x => x.id !== item.id);
      remoteHistory = [entry, ...remoteHistory.filter(x => x.id !== item.id)];
      localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      showToast(`✖ ${item.name} passé en Rejeté`);
      if (window.GitHubBridge.isConfigured()) {
        window.GitHubBridge.dispatch("pokinder_reject", { id: item.id, name: item.name });
      }
    }

    updateCounters();
    renderDeck();
    if (currentPage === "matches") renderMatches();
  }

  function switchPage(page) {
    currentPage = page;
    swipePage.classList.toggle("active", page === "swipe");
    matchesPage.classList.toggle("active", page === "matches");
    toggleMatchesBtn.classList.toggle("is-active", page === "matches");
    if (page === "matches") renderMatches();
  }

  function openConfirm(title, message, costText, onConfirm) {
    document.getElementById("confirmTitle").textContent = title;
    document.getElementById("confirmMessage").textContent = message;
    document.getElementById("confirmCost").textContent = costText;
    pendingConfirmAction = onConfirm;
    openModal("confirmModal");
  }

  async function requestAssetGeneration(item, kind) {
    if (isJobRunning(item.id, kind)) {
      return showToast("⏳ Génération déjà en cours pour cette créature");
    }

    if (!window.GitHubBridge.isConfigured()) {
      openModal("settingsModal");
      return showToast("⚙ Renseigne d'abord ton token GitHub");
    }

    const isBack = kind === "back";
    const title = isBack ? `Générer la vue de DOS ?` : `Générer le GIF d'attaque ?`;
    const msg = isBack
      ? `Lancer GitHub Actions pour créer la vue de dos (profil perdu) de ${item.name} ? Le bouton restera verrouillé jusqu'au retour de l'image.`
      : `Lancer GitHub Actions pour créer l'animation d'attaque "${item.signature_move || "Signature"}" de ${item.name} ? Le bouton restera verrouillé jusqu'au retour du fichier.`;
    const cost = isBack
      ? "💰 Coût API estimé : ~0,03 € à 0,04 € (image 3D 1K)"
      : "💰 Coût API estimé : ~0,20 € à 0,30 € (clip vidéo 3s → WebP)";

    openConfirm(title, msg, cost, async () => {
      const eventName = isBack ? "pokinder_generate_back" : "pokinder_generate_gif";
      startTrackedJob(item, kind);
      const res = await window.GitHubBridge.dispatch(eventName, {
        id: item.id,
        name: item.name,
        signature_move: item.signature_move
      });
      if (!res.ok) {
        activeJobs.delete(`${item.id}:${kind}`);
        updateProgressBanner();
        renderDeck();
        if (currentPage === "matches") renderMatches();
        showToast(`⚠ Erreur GitHub (${res.reason})`);
      } else {
        showToast(`🚀 Workflow ${isBack ? "DOS" : "GIF"} lancé ! Vérification auto en cours...`);
      }
    });
  }

  function createCardEl(item, isTop) {
    const el = document.createElement("article");
    el.className = "card" + (isTop ? "" : " is-next");
    el.dataset.id = item.id;
    el.dataset.view = isTop ? currentView : "studio";
    el.dataset.side = "front";
    el.dataset.gifMode = "off";
    el.style.setProperty("--fx-color", item.fx_color || "#38bdf8");

    const viewLabels = { studio: "Studio 3D", arena: "Arène Pokefight", stats: "Fiche Stats" };
    const frontSrc = item.image_front || item.image || "";
    const backSrc = item.image_back || frontSrc;
    const hasRealGif = Boolean(item.animation_gif);
    const backBusy = isJobRunning(item.id, "back");
    const gifBusy = isJobRunning(item.id, "gif");

    el.innerHTML = `
      <div class="story-bars">
        <div class="story-bar ${el.dataset.view === "studio" ? "active" : ""}" data-setview="studio"></div>
        <div class="story-bar ${el.dataset.view === "arena" ? "active" : ""}" data-setview="arena"></div>
        <div class="story-bar ${el.dataset.view === "stats" ? "active" : ""}" data-setview="stats"></div>
      </div>

      <div class="view-chip">${viewLabels[el.dataset.view]}</div>

      <button class="flip-btn" type="button" ${backBusy ? "disabled" : ""} title="Vue de dos">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
          <path d="M3 3v5h5"/>
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
        </svg>
        <span class="flip-label">${backBusy ? "EN COURS..." : "DOS"}</span>
      </button>

      <button class="gif-btn" type="button" ${gifBusy ? "disabled" : ""} title="Animation d'attaque">
        <span class="gif-dot"></span>
        <span class="gif-label">${gifBusy ? "EN COURS..." : (hasRealGif ? "PLAY GIF" : "GIF")}</span>
      </button>

      <div class="gif-banner">⚡ ${item.signature_move || "Attaque"} • Mode GIF</div>

      <div class="stamp like">POKEFIGHT</div>
      <div class="stamp nope">NOPE</div>

      <div class="card-visual" style="background:${cardGradient(item.types || [])}">
        <div class="arena-bg"></div>
        <div class="arena-hud">
          <div class="hud-top"><span>${item.name}</span><span>Nv. 50</span></div>
          <div class="hp-track"><div class="hp-fill"></div></div>
        </div>
        <div class="arena-pad"></div>

        <div class="creature-stage">
          <div class="creature-flipper">
            <div class="creature-face front">
              <img class="creature-img front-img" src="${frontSrc}" alt="${item.name} (face)" draggable="false" />
            </div>
            <div class="creature-face back">
              <img class="creature-img back-img" src="${backSrc}" alt="${item.name} (dos)" draggable="false" />
            </div>
          </div>
        </div>

        <div class="stats-overlay">
          ${statsRowsHTML(item.stats)}
          <div class="sig-move-box">
            <strong>Attaque signature : ${item.signature_move || "—"}</strong>
            ${item.lore || ""}
          </div>
        </div>

        <div class="tap-zones">
          <div data-step="-1"></div>
          <div data-step="1"></div>
        </div>
      </div>

      <div class="card-info">
        <div class="card-info-row">
          <div>
            <div class="name-line">
              <span class="poke-name">${item.name}</span>
              <span class="poke-bst">${sumStats(item.stats)}</span>
              <span class="verified-dot" title="Format compatible Pokefight">✓</span>
            </div>
            <div class="pill-row">
              ${(item.types || []).map(t => `<span class="type-pill" style="background:${(window.TYPE_COLORS && window.TYPE_COLORS[t]) || "#475569"}">${t}</span>`).join("")}
            </div>
            <div class="pill-row">
              <span class="meta-pill">${(item.parents || []).join(" × ")}</span>
            </div>
            <div class="pill-row" style="margin-bottom:0">
              <span class="meta-pill">${item.category || ""}</span>
            </div>
          </div>
          <button class="info-btn" type="button" title="Stats complètes, attaques &amp; infos">i</button>
        </div>
      </div>
    `;

    if (isTop) attachCardEvents(el, item);
    return el;
  }

  function setCardView(cardEl, nextView) {
    const labels = { studio: "Studio 3D", arena: "Arène Pokefight", stats: "Fiche Stats" };
    currentView = nextView;
    cardEl.dataset.view = nextView;
    cardEl.querySelector(".view-chip").textContent = labels[nextView];
    cardEl.querySelectorAll(".story-bar").forEach(b => {
      b.classList.toggle("active", b.dataset.setview === nextView);
    });
  }

  function toggleFlip(cardEl, item) {
    if (isJobRunning(item.id, "back")) return;
    if (!item.image_back) {
      requestAssetGeneration(item, "back");
      return;
    }
    if (cardEl.dataset.gifMode === "on") toggleGifMode(cardEl, item, true);
    const nextSide = cardEl.dataset.side === "front" ? "back" : "front";
    cardEl.dataset.side = nextSide;
    cardEl.querySelector(".flip-label").textContent = nextSide === "back" ? "FACE" : "DOS";
  }

  function toggleGifMode(cardEl, item, forceOff = false) {
    if (isJobRunning(item.id, "gif")) return;

    const btn = cardEl.querySelector(".gif-btn");
    const label = btn.querySelector(".gif-label");
    const frontImg = cardEl.querySelector(".front-img");
    const isOn = cardEl.dataset.gifMode === "on";

    if (isOn || forceOff) {
      cardEl.dataset.gifMode = "off";
      btn.classList.remove("is-playing");
      label.textContent = item.animation_gif ? "PLAY GIF" : "GIF";
      frontImg.classList.remove("is-real-gif");
      frontImg.src = item.image_front || item.image || "";
      return;
    }

    if (!item.animation_gif) {
      requestAssetGeneration(item, "gif");
      return;
    }

    if (cardEl.dataset.side === "back") {
      cardEl.dataset.side = "front";
      cardEl.querySelector(".flip-label").textContent = "DOS";
    }

    frontImg.src = item.animation_gif;
    frontImg.classList.add("is-real-gif");
    cardEl.dataset.gifMode = "on";
    btn.classList.add("is-playing");
    label.textContent = "STOP";
  }

  function renderDeck() {
    deckStage.innerHTML = "";
    if (deck.length === 0) {
      deckStage.innerHTML = `
        <div class="empty-state">
          <div style="font-size:2.6rem">✨</div>
          <h2>Batch du jour terminé !</h2>
          <p>Retrouve toutes tes créatures dans l'onglet Matchs ou synchronise le dernier batch GitHub.</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
            <button class="primary-btn" type="button" id="emptyOpenMatches">Ouvrir Matchs (${approved.length})</button>
            <button class="ghost-btn" type="button" id="emptySync">Synchroniser ↻</button>
          </div>
        </div>`;
      document.getElementById("emptyOpenMatches").onclick = () => switchPage("matches");
      document.getElementById("emptySync").onclick = () => loadDeck(true);
      return;
    }

    if (deck[1]) deckStage.appendChild(createCardEl(deck[1], false));
    deckStage.appendChild(createCardEl(deck[0], true));
  }

  function attachCardEvents(card, item) {
    let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, moved = false;
    const likeStamp = card.querySelector(".stamp.like");
    const nopeStamp = card.querySelector(".stamp.nope");

    card.querySelector(".flip-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFlip(card, item);
    });

    card.querySelector(".gif-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleGifMode(card, item);
    });

    card.querySelector(".info-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openInfoModal(item);
    });

    card.querySelectorAll(".story-bar").forEach(bar => {
      bar.addEventListener("click", (e) => {
        e.stopPropagation();
        setCardView(card, bar.dataset.setview);
      });
    });

    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.target.closest(".story-bar")) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0; dy = 0;
      card.classList.remove("snap-back");
      card.setPointerCapture(e.pointerId);
    });

    card.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) moved = true;

      const rot = dx * 0.055;
      card.style.transform = `translate3d(${dx}px, ${dy * 0.4}px, 0) rotate(${rot}deg)`;
      likeStamp.style.opacity = Math.max(0, Math.min(1, (dx - 25) / 90));
      nopeStamp.style.opacity = Math.max(0, Math.min(1, (-dx - 25) / 90));

      const next = deckStage.querySelector(".card.is-next");
      if (next) {
        const prog = Math.min(1, Math.hypot(dx, dy) / 140);
        next.style.transform = `scale(${0.95 + prog * 0.05}) translateY(${12 - prog * 12}px)`;
        next.style.opacity = `${0.6 + prog * 0.4}`;
      }
    });

    card.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;

      if (!moved) {
        const zone = e.target.closest("[data-step]");
        if (zone) {
          const order = ["studio", "arena", "stats"];
          const idx = (order.indexOf(card.dataset.view) + Number(zone.dataset.step) + 3) % 3;
          setCardView(card, order[idx]);
        }
        return;
      }

      if (dx > 105) commitSwipe("like");
      else if (dx < -105) commitSwipe("nope");
      else {
        card.classList.add("snap-back");
        card.style.transform = "";
        likeStamp.style.opacity = 0;
        nopeStamp.style.opacity = 0;
        const next = deckStage.querySelector(".card.is-next");
        if (next) { next.style.transform = ""; next.style.opacity = ""; }
      }
    });
  }

  async function commitSwipe(action) {
    if (!deck.length) return;
    const topCard = deckStage.querySelector(".card:not(.is-next)");
    const item = deck[0];

    if (topCard) {
      topCard.classList.add("animate-out");
      if (action === "like") {
        topCard.querySelector(".stamp.like").style.opacity = 1;
        topCard.style.transform = "translate3d(135%, 20px, 0) rotate(22deg)";
      } else {
        topCard.querySelector(".stamp.nope").style.opacity = 1;
        topCard.style.transform = "translate3d(-135%, 20px, 0) rotate(-22deg)";
      }
      topCard.style.opacity = "0";
    }

    historyStack.push({ item, action });
    currentView = "studio";
    setCreatureStatus(item, action === "like" ? "approved" : "rejected");
    setTimeout(renderDeck, 260);
  }

  /* =========================================================
     PAGE MATCHS & CRÉATURES (AVEC BOUTONS LIKE / DISLIKE)
     ========================================================= */
  function renderMatches() {
    const all = getAllCreatures();
    const listEl = document.getElementById("matchesList");
    const subEl = document.getElementById("matchesSummary");

    const filtered = all.filter(c => {
      if (currentFilter === "approved") return c.status === "approved";
      if (currentFilter === "pending") return c.status === "pending";
      if (currentFilter === "rejected") return c.status === "rejected";
      if (currentFilter === "incomplete") return !c.image_back || !c.animation_gif;
      return true;
    });

    subEl.textContent = `${filtered.length} créature(s) affichée(s) sur ${all.length}`;

    if (!filtered.length) {
      listEl.innerHTML = `<p style="color:var(--muted); font-size:0.84rem; padding:24px 8px; text-align:center;">Aucune créature dans ce filtre.</p>`;
      return;
    }

    const statusLabels = { approved: "Validé", pending: "En attente", rejected: "Rejeté" };

    listEl.innerHTML = filtered.map(c => `
      <div class="match-row" data-open-id="${c.id}">
        <div class="match-thumb">
          <img src="${c.image_front || c.image || ""}" alt="${c.name}" loading="lazy" />
        </div>
        <div class="match-info">
          <div class="match-top">
            <span class="match-name">${c.name}</span>
            <span class="status-badge ${c.status}">${statusLabels[c.status] || c.status}</span>
          </div>
          <div class="match-parents">${(c.parents || []).join(" × ")} ${(c.types || []).length ? "• " + c.types.join(" / ") : ""}</div>
          <div class="asset-badges">
            <span class="asset-pill ${c.image_front ? "ok" : ""}">Face ${c.image_front ? "✓" : "—"}</span>
            <span class="asset-pill ${c.image_back ? "ok" : ""}">Dos ${isJobRunning(c.id, "back") ? "⏳" : (c.image_back ? "✓" : "—")}</span>
            <span class="asset-pill ${c.animation_gif ? "ok" : ""}">GIF ${isJobRunning(c.id, "gif") ? "⏳" : (c.animation_gif ? "✓" : "—")}</span>
          </div>
        </div>
        <div class="match-actions">
          <button class="mini-vote-btn nope ${c.status === "rejected" ? "active" : ""}" type="button" data-vote="rejected" data-id="${c.id}" title="Rejeter">✖</button>
          <button class="mini-vote-btn like ${c.status === "approved" ? "active" : ""}" type="button" data-vote="approved" data-id="${c.id}" title="Valider">♥</button>
        </div>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-vote]").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const found = all.find(x => x.id === btn.dataset.id);
        if (found) setCreatureStatus(found, btn.dataset.vote);
      };
    });

    listEl.querySelectorAll("[data-open-id]").forEach(row => {
      row.onclick = () => {
        const found = all.find(x => x.id === row.dataset.openId);
        if (found) openInfoModal(found);
      };
    });
  }

  /* =========================================================
     MODALE FICHE COMPLÈTE (STATS + 12 ATTAQUES + VOTE + ASSETS)
     ========================================================= */
  function openModal(id) { document.getElementById(id).classList.add("open"); }
  function closeModal(id) { document.getElementById(id).classList.remove("open"); }

  function copyPrompt(text, label) {
    navigator.clipboard?.writeText(text)
      .then(() => showToast(`📋 Prompt ${label} copié !`))
      .catch(() => showToast(`⚠ Impossible de copier automatiquement`));
  }

  function openInfoModal(item) {
    const backBusy = isJobRunning(item.id, "back");
    const gifBusy = isJobRunning(item.id, "gif");

    document.getElementById("infoTitle").textContent = `${item.name} • BST ${sumStats(item.stats)}`;
    document.getElementById("infoBody").innerHTML = `
      <div class="modal-preview-stage">
        <img id="modalPreviewImg" src="${item.image_front || item.image || ""}" alt="${item.name}" />
      </div>

      <div class="asset-tabs">
        <button class="asset-tab-btn active" type="button" id="tabFront">Face ✓</button>
        <button class="asset-tab-btn ${item.image_back ? "" : "missing"}" type="button" id="tabBack" ${backBusy ? "disabled" : ""}>
          ${backBusy ? "Dos ⏳" : (item.image_back ? "Dos ✓" : "+ Générer Dos")}
        </button>
        <button class="asset-tab-btn ${item.animation_gif ? "" : "missing"}" type="button" id="tabGif" ${gifBusy ? "disabled" : ""}>
          ${gifBusy ? "GIF ⏳" : (item.animation_gif ? "GIF ✓" : "+ Générer GIF")}
        </button>
      </div>

      <div class="modal-vote-bar">
        <button class="vote-toggle-btn nope ${item.status === "rejected" ? "active" : ""}" type="button" id="modalVoteNope">✖ Rejeter</button>
        <button class="vote-toggle-btn like ${item.status === "approved" ? "active" : ""}" type="button" id="modalVoteLike">♥ Valider (Pokefight)</button>
      </div>

      <div class="pill-row" style="margin-bottom:10px;">
        ${(item.types || []).map(t => `<span class="type-pill" style="background:${(window.TYPE_COLORS && window.TYPE_COLORS[t]) || "#475569"}">${t}</span>`).join("")}
        <span class="meta-pill">${(item.parents || []).join(" × ")}</span>
        ${item.category ? `<span class="meta-pill">${item.category}</span>` : ""}
      </div>

      ${item.lore ? `<p style="font-size:0.84rem; color:#cbd5e1; line-height:1.48; margin-bottom:10px;">${item.lore}</p>` : ""}

      <div class="stats-box">
        ${statsRowsHTML(item.stats)}
      </div>

      <div class="sig-move-box">
        <strong>Attaque signature : ${item.signature_move || "—"}</strong>
        Total des statistiques de base (BST) : <strong>${sumStats(item.stats)}</strong>
      </div>

      ${movesHTML(item.moves)}

      ${item.prompts ? `
      <div class="prompt-copy-row">
        <button class="ghost-btn" type="button" id="copyFrontPrompt">📋 Prompt Face</button>
        <button class="ghost-btn" type="button" id="copyBackPrompt">📋 Prompt Dos</button>
        <button class="ghost-btn" type="button" id="copyGifPrompt">📋 Prompt GIF</button>
      </div>` : ""}

      <div class="upload-grid">
        <div class="upload-box">
          <label for="upFront">Remplacer FACE en local (PNG / JPG)</label>
          <input type="file" accept="image/*" id="upFront" />
        </div>
        <div class="upload-box">
          <label for="upBack">Remplacer DOS en local (PNG / JPG)</label>
          <input type="file" accept="image/*" id="upBack" />
        </div>
        <div class="upload-box">
          <label for="upGif">Remplacer GIF en local (GIF / WebP)</label>
          <input type="file" accept="image/gif,image/webp,image/*" id="upGif" />
        </div>
      </div>
    `;

    const previewImg = document.getElementById("modalPreviewImg");
    const tabFront = document.getElementById("tabFront");
    const tabBack = document.getElementById("tabBack");
    const tabGif = document.getElementById("tabGif");

    function setActiveTab(btn) {
      [tabFront, tabBack, tabGif].forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    }

    document.getElementById("modalVoteLike").onclick = () => {
      item.status = "approved";
      setCreatureStatus(item, "approved");
      openInfoModal(item);
    };

    document.getElementById("modalVoteNope").onclick = () => {
      item.status = "rejected";
      setCreatureStatus(item, "rejected");
      openInfoModal(item);
    };

    tabFront.onclick = () => {
      previewImg.classList.remove("is-real-gif");
      previewImg.src = item.image_front || item.image || "";
      setActiveTab(tabFront);
    };

    tabBack.onclick = () => {
      if (!item.image_back) {
        closeModal("infoModal");
        requestAssetGeneration(item, "back");
        return;
      }
      previewImg.classList.remove("is-real-gif");
      previewImg.src = item.image_back;
      setActiveTab(tabBack);
    };

    tabGif.onclick = () => {
      if (!item.animation_gif) {
        closeModal("infoModal");
        requestAssetGeneration(item, "gif");
        return;
      }
      previewImg.classList.add("is-real-gif");
      previewImg.src = item.animation_gif;
      setActiveTab(tabGif);
    };

    if (item.prompts) {
      document.getElementById("copyFrontPrompt").onclick = () => copyPrompt(item.prompts.front, "Face");
      document.getElementById("copyBackPrompt").onclick = () => copyPrompt(item.prompts.back, "Dos");
      document.getElementById("copyGifPrompt").onclick = () => copyPrompt(item.prompts.gif, "GIF");
    }

    document.getElementById("upFront").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.image_front = URL.createObjectURL(f);
      previewImg.src = item.image_front;
      renderDeck();
      if (currentPage === "matches") renderMatches();
    };
    document.getElementById("upBack").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.image_back = URL.createObjectURL(f);
      renderDeck();
      if (currentPage === "matches") renderMatches();
      openInfoModal(item);
    };
    document.getElementById("upGif").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.animation_gif = URL.createObjectURL(f);
      renderDeck();
      if (currentPage === "matches") renderMatches();
      openInfoModal(item);
    };

    openModal("infoModal");
  }

  // Navigation & Controls
  installPwaBtn.onclick = triggerPwaInstall;
  settingsInstallPwaBtn.onclick = triggerPwaInstall;
  document.getElementById("navHomeBtn").onclick = () => switchPage("swipe");
  document.getElementById("backToSwipeBtn").onclick = () => switchPage("swipe");
  toggleMatchesBtn.onclick = () => switchPage(currentPage === "matches" ? "swipe" : "matches");

  document.querySelectorAll("#matchesFilters .filter-chip").forEach(chip => {
    chip.onclick = () => {
      document.querySelectorAll("#matchesFilters .filter-chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      currentFilter = chip.dataset.filter;
      renderMatches();
    };
  });

  batchPill.onclick = () => loadDeck(true);
  document.getElementById("syncMatchesBtn").onclick = () => loadDeck(true);

  document.getElementById("btnNope").onclick = () => commitSwipe("nope");
  document.getElementById("btnLike").onclick = () => commitSwipe("like");
  document.getElementById("btnRewind").onclick = () => {
    if (!historyStack.length) return showToast("Rien à annuler");
    const last = historyStack.pop();
    deck.unshift({ ...last.item, status: "pending" });
    if (last.action === "like") {
      approved = approved.filter(x => x.id !== last.item.id);
      localStorage.setItem("pokinder_approved", JSON.stringify(approved));
    }
    updateCounters();
    renderDeck();
    showToast(`↩ ${last.item.name} remis dans le deck`);
  };

  document.getElementById("confirmProceedBtn").onclick = () => {
    const fn = pendingConfirmAction;
    pendingConfirmAction = null;
    closeModal("confirmModal");
    if (typeof fn === "function") fn();
  };

  document.getElementById("openSettingsBtn").onclick = () => {
    const cfg = window.GitHubBridge.getConfig();
    document.getElementById("ghRepo").value = cfg.repo;
    document.getElementById("ghToken").value = cfg.token;
    openModal("settingsModal");
  };

  document.getElementById("saveGhBtn").onclick = () => {
    window.GitHubBridge.saveConfig(
      document.getElementById("ghRepo").value,
      document.getElementById("ghToken").value
    );
    updateCounters();
    closeModal("settingsModal");
    showToast("⚙ Passerelle GitHub enregistrée");
  };

  document.getElementById("clearGhBtn").onclick = () => {
    window.GitHubBridge.clearConfig();
    document.getElementById("ghRepo").value = "";
    document.getElementById("ghToken").value = "";
    updateCounters();
    showToast("🗑 Configuration GitHub effacée");
  };

  document.getElementById("exportJsonBtn").onclick = () => {
    const clean = approved.map(({ image_front, image_back, animation_gif, ...rest }) => ({
      ...rest,
      assets: {
        front: image_front ? image_front.split("?")[0] : `data/assets/${rest.id}_front.png`,
        back: image_back ? image_back.split("?")[0] : null,
        gif: animation_gif ? animation_gif.split("?")[0] : null
      }
    }));
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "approved.json";
    a.click();
    showToast("⬇ approved.json téléchargé pour Pokefight");
  };

  document.querySelectorAll("[data-close-modal]").forEach(btn => {
    btn.onclick = () => closeModal(btn.dataset.closeModal);
  });

  document.querySelectorAll(".modal-backdrop").forEach(m => {
    m.addEventListener("click", (e) => { if (e.target === m) m.classList.remove("open"); });
  });

  document.addEventListener("keydown", (e) => {
    if (!e.key || document.querySelector(".modal-backdrop.open") || currentPage !== "swipe") return;
    const key = e.key.toLowerCase();
    const topCard = deckStage.querySelector(".card:not(.is-next)");
    if (e.key === "ArrowLeft") commitSwipe("nope");
    else if (e.key === "ArrowRight") commitSwipe("like");
    else if (key === "r") document.getElementById("btnRewind").click();
    else if (key === "f" && topCard && deck[0]) toggleFlip(topCard, deck[0]);
    else if (key === "g" && topCard && deck[0]) toggleGifMode(topCard, deck[0]);
  });

  refreshPwaUi();
  loadDeck();
})();
