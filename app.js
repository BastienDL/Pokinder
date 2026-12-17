(() => {
  let deck = [];
  let historyStack = [];
  let approved = JSON.parse(localStorage.getItem("pokinder_approved") || "[]");
  let currentView = "studio"; // studio | arena | stats

  const deckStage = document.getElementById("deckStage");
  const batchPill = document.getElementById("batchPill");
  const dexCount = document.getElementById("dexCount");
  const ghStatusDot = document.getElementById("ghStatusDot");

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("show"), 2500);
  }

  function sumStats(stats) {
    return Object.values(stats || {}).reduce((a, b) => a + Number(b || 0), 0);
  }

  function cardGradient(types) {
    const c1 = (window.TYPE_COLORS && window.TYPE_COLORS[types[0]]) || "#2ca85c";
    const c2 = (window.TYPE_COLORS && window.TYPE_COLORS[types[1]]) || "#1e293b";
    return `radial-gradient(circle at 50% 35%, ${c1}cc 0%, ${c2}55 56%, #0b0e16 100%)`;
  }

  function updateCounters() {
    const total = deck.length + historyStack.length;
    batchPill.textContent = `Batch du jour • ${deck.length}/${total}`;
    dexCount.textContent = approved.length;
    ghStatusDot.classList.toggle("connected", window.GitHubBridge.isConfigured());
  }

  async function loadDeck() {
    try {
      const res = await fetch("./data/pending.json", { cache: "no-store" });
      if (!res.ok) throw new Error("No pending.json");
      const json = await res.json();
      deck = Array.isArray(json) && json.length > 0 ? json : structuredClone(window.DEMO_DECK);
    } catch {
      deck = structuredClone(window.DEMO_DECK);
    }
    renderDeck();
    updateCounters();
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
    const statsHTML = Object.entries(item.stats || {}).map(([k, v]) => `
      <div class="stat-row">
        <span class="stat-lbl">${k}</span>
        <span class="stat-val">${v}</span>
        <div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, Math.round(v / 1.4))}%"></div></div>
      </div>
    `).join("");

    const frontSrc = item.image_front || item.image || "";
    const backSrc = item.image_back || frontSrc;
    const hasRealGif = Boolean(item.animation_gif);

    el.innerHTML = `
      <div class="story-bars">
        <div class="story-bar ${el.dataset.view === "studio" ? "active" : ""}" data-setview="studio"></div>
        <div class="story-bar ${el.dataset.view === "arena" ? "active" : ""}" data-setview="arena"></div>
        <div class="story-bar ${el.dataset.view === "stats" ? "active" : ""}" data-setview="stats"></div>
      </div>

      <div class="view-chip">${viewLabels[el.dataset.view]}</div>

      <!-- BOUTON 1 : RETOURNER LE POKÉMON (ORANGE HAUT-DROITE) -->
      <button class="flip-btn" type="button" title="Retourner le Pokémon (Face / Dos)" aria-label="Retourner le Pokémon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
          <path d="M3 3v5h5"/>
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
        </svg>
        <span class="flip-label">DOS</span>
      </button>

      <!-- BOUTON 2 : GÉNÉRER / JOUER LE GIF (CYAN BAS-DROITE) -->
      <button class="gif-btn" type="button" title="Générer ou jouer l'animation GIF d'attaque" aria-label="Générer le GIF d'attaque">
        <span class="gif-dot"></span>
        <span class="gif-label">${hasRealGif ? "PLAY GIF" : "GIF"}</span>
      </button>

      <div class="gif-banner">⚡ ${item.signature_move} • Mode GIF</div>

      <div class="stamp like">POKEFIGHT</div>
      <div class="stamp nope">NOPE</div>
      <div class="stamp super">STAR ★</div>

      <div class="card-visual" style="background:${cardGradient(item.types || [])}">
        <div class="arena-bg"></div>
        <div class="arena-hud">
          <div class="hud-top"><span>${item.name}</span><span>Nv. 50</span></div>
          <div class="hp-track"><div class="hp-fill"></div></div>
        </div>
        <div class="arena-pad"></div>

        <div class="attack-fx" aria-hidden="true">
          <div class="fx-ring"></div>
          <div class="fx-ring delay"></div>
        </div>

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
          ${statsHTML}
          <div class="sig-move-box">
            <strong>Attaque signature : ${item.signature_move}</strong>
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
          <button class="info-btn" type="button" title="Fiche complète, prompts &amp; import médias">i</button>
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

  async function toggleFlip(cardEl, item) {
    // Si on est en mode GIF, on repasse en vue fixe pour montrer le dos proprement
    if (cardEl.dataset.gifMode === "on") {
      toggleGifMode(cardEl, item, true);
    }

    const nextSide = cardEl.dataset.side === "front" ? "back" : "front";
    cardEl.dataset.side = nextSide;

    const flipLabel = cardEl.querySelector(".flip-label");
    flipLabel.textContent = nextSide === "back" ? "FACE" : "DOS";

    // Si on passe sur le dos et qu'il n'y a pas encore de vraie vue de dos dédiée
    if (nextSide === "back" && !item.image_back) {
      if (window.GitHubBridge.isConfigured()) {
        showToast(`↩ Demande de génération du dos pour ${item.name}...`);
        const res = await window.GitHubBridge.dispatch("pokinder_generate_back", {
          id: item.id,
          name: item.name
        });
        showToast(res.ok ? `🚀 Génération vue de dos lancée sur GitHub !` : `⚠ Erreur GitHub (${res.reason})`);
      } else {
        showToast(`↩ Vue retournée (importe un PNG dos via (i) ou relie GitHub)`);
      }
    } else {
      showToast(nextSide === "back" ? `↩ Vue de dos : ${item.name}` : `↩ Vue de face : ${item.name}`);
    }
  }

  async function toggleGifMode(cardEl, item, forceOff = false) {
    const btn = cardEl.querySelector(".gif-btn");
    const label = btn.querySelector(".gif-label");
    const frontImg = cardEl.querySelector(".front-img");
    const isOn = cardEl.dataset.gifMode === "on";

    if (isOn || forceOff) {
      cardEl.dataset.gifMode = "off";
      btn.classList.remove("is-playing");
      label.textContent = item.animation_gif ? "PLAY GIF" : "GIF";
      frontImg.src = item.image_front || item.image || "";
      return;
    }

    // Repasser côté face pour jouer l'animation d'attaque
    if (cardEl.dataset.side === "back") {
      cardEl.dataset.side = "front";
      cardEl.querySelector(".flip-label").textContent = "DOS";
    }

    // Si on a un vrai GIF / WebP déjà chargé ou généré : on le lit directement !
    if (item.animation_gif) {
      frontImg.src = item.animation_gif;
      cardEl.dataset.gifMode = "on";
      btn.classList.add("is-playing");
      label.textContent = "STOP";
      showToast(`🎬 Animation d'attaque : ${item.signature_move}`);
      return;
    }

    // Sinon : on déclenche l'aperçu d'attaque immédiat + le workflow GitHub si configuré
    btn.classList.add("is-loading");
    label.textContent = "...";

    if (window.GitHubBridge.isConfigured()) {
      const res = await window.GitHubBridge.dispatch("pokinder_generate_gif", {
        id: item.id,
        name: item.name,
        signature_move: item.signature_move
      });
      showToast(res.ok
        ? `🚀 Génération GIF lancée sur GitHub + aperçu local !`
        : `⚡ Aperçu attaque local (GitHub : ${res.reason})`
      );
    } else {
      showToast(`⚡ Aperçu attaque "${item.signature_move}" (importe un vrai GIF via i ou connecte GitHub)`);
    }

    btn.classList.remove("is-loading");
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
          <p>Tu as trié toutes les fusions disponibles. Consulte tes élus pour Pokefight ou recharge le deck.</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
            <button class="primary-btn" type="button" id="emptyOpenDex">Voir mes élus (${approved.length})</button>
            <button class="ghost-btn" type="button" id="emptyReset">Recharger le batch</button>
          </div>
        </div>`;
      document.getElementById("emptyOpenDex").onclick = openDex;
      document.getElementById("emptyReset").onclick = resetDemo;
      return;
    }

    if (deck[1]) deckStage.appendChild(createCardEl(deck[1], false));
    deckStage.appendChild(createCardEl(deck[0], true));
  }

  function attachCardEvents(card, item) {
    let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, moved = false;
    const likeStamp = card.querySelector(".stamp.like");
    const nopeStamp = card.querySelector(".stamp.nope");
    const superStamp = card.querySelector(".stamp.super");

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
      card.style.transform = `translate3d(${dx}px, ${dy * 0.45}px, 0) rotate(${rot}deg)`;

      likeStamp.style.opacity = Math.max(0, Math.min(1, (dx - 25) / 90));
      nopeStamp.style.opacity = Math.max(0, Math.min(1, (-dx - 25) / 90));
      superStamp.style.opacity = Math.max(0, Math.min(1, (-dy - 45) / 90));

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
      else if (dy < -115) commitSwipe("super");
      else {
        card.classList.add("snap-back");
        card.style.transform = "";
        likeStamp.style.opacity = 0;
        nopeStamp.style.opacity = 0;
        superStamp.style.opacity = 0;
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
      } else if (action === "nope") {
        topCard.querySelector(".stamp.nope").style.opacity = 1;
        topCard.style.transform = "translate3d(-135%, 20px, 0) rotate(-22deg)";
      } else if (action === "super") {
        topCard.querySelector(".stamp.super").style.opacity = 1;
        topCard.style.transform = "translate3d(0, -135%, 0) scale(0.92)";
      }
      topCard.style.opacity = "0";
    }

    historyStack.push({ item, action });
    deck.shift();
    currentView = "studio";

    if (action === "like" || action === "super") {
      const entry = { ...item, star: action === "super", approved_at: new Date().toISOString() };
      approved = [entry, ...approved.filter(x => x.id !== item.id)];
      localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      showToast(action === "super" ? `★ ${item.name} ajouté en Star Pokefight !` : `💚 ${item.name} validé pour Pokefight !`);

      if (window.GitHubBridge.isConfigured()) {
        const res = await window.GitHubBridge.dispatch("pokinder_approve", {
          id: entry.id,
          name: entry.name,
          star: entry.star
        });
        if (res.ok) showToast(`🚀 Pack Pokefight (dos + GIF) lancé pour ${entry.name}`);
      }
    } else {
      showToast(`✖ ${item.name} écarté`);
    }

    updateCounters();
    setTimeout(renderDeck, 260);
  }

  function openModal(id) { document.getElementById(id).classList.add("open"); }
  function closeModal(id) { document.getElementById(id).classList.remove("open"); }

  function copyPrompt(text, label) {
    navigator.clipboard?.writeText(text)
      .then(() => showToast(`📋 Prompt ${label} copié !`))
      .catch(() => showToast(`⚠ Impossible de copier automatiquement`));
  }

  function openInfoModal(item) {
    document.getElementById("infoTitle").textContent = `${item.name} • ${item.category}`;
    document.getElementById("infoBody").innerHTML = `
      <p style="font-size:0.86rem; color:#cbd5e1; line-height:1.5; margin-bottom:12px;">${item.lore || ""}</p>
      <div class="pill-row" style="margin-bottom:12px;">
        ${(item.types || []).map(t => `<span class="type-pill" style="background:${(window.TYPE_COLORS && window.TYPE_COLORS[t]) || "#475569"}">${t}</span>`).join("")}
        <span class="meta-pill">Parents : ${(item.parents || []).join(" × ")}</span>
      </div>
      <div class="sig-move-box">
        <strong>Attaque signature : ${item.signature_move}</strong>
        Total stats de base : ${sumStats(item.stats)}
      </div>

      ${item.prompts ? `
      <div class="prompt-copy-row">
        <button class="ghost-btn" type="button" id="copyFrontPrompt">📋 Prompt Face</button>
        <button class="ghost-btn" type="button" id="copyBackPrompt">📋 Prompt Dos</button>
        <button class="ghost-btn" type="button" id="copyGifPrompt">📋 Prompt GIF</button>
      </div>` : ""}

      <div class="upload-grid">
        <div class="upload-box">
          <label for="upFront">Charger ton image FACE (PNG / JPG)</label>
          <input type="file" accept="image/*" id="upFront" />
        </div>
        <div class="upload-box">
          <label for="upBack">Charger ton image DOS (PNG / JPG)</label>
          <input type="file" accept="image/*" id="upBack" />
        </div>
        <div class="upload-box">
          <label for="upGif">Charger ton animation d'attaque (GIF / WebP)</label>
          <input type="file" accept="image/gif,image/webp,image/*" id="upGif" />
        </div>
      </div>
    `;

    if (item.prompts) {
      document.getElementById("copyFrontPrompt").onclick = () => copyPrompt(item.prompts.front, "Face");
      document.getElementById("copyBackPrompt").onclick = () => copyPrompt(item.prompts.back, "Dos");
      document.getElementById("copyGifPrompt").onclick = () => copyPrompt(item.prompts.gif, "GIF");
    }

    document.getElementById("upFront").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.image_front = URL.createObjectURL(f);
      renderDeck();
      showToast(`🖼 Vue FACE appliquée à ${item.name}`);
    };
    document.getElementById("upBack").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.image_back = URL.createObjectURL(f);
      renderDeck();
      showToast(`↩ Vue DOS appliquée à ${item.name}`);
    };
    document.getElementById("upGif").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.animation_gif = URL.createObjectURL(f);
      renderDeck();
      closeModal("infoModal");
      showToast(`🎬 GIF d'attaque chargé ! Clique sur PLAY GIF`);
    };

    openModal("infoModal");
  }

  function openDex() {
    const list = document.getElementById("dexList");
    if (!approved.length) {
      list.innerHTML = `<p style="color:var(--muted); font-size:0.86rem; padding:12px 0;">Aucune créature validée pour l'instant. Swipe à droite pour alimenter Pokefight !</p>`;
    } else {
      list.innerHTML = approved.map(x => `
        <div class="dex-item">
          <div class="dex-thumb"><img src="${x.image_front || x.image || ""}" alt="${x.name}" /></div>
          <div class="dex-meta">
            <strong>${x.name} ${x.star ? "★" : ""}</strong>
            <span>${(x.types || []).join(" / ")} • ${(x.parents || []).join(" × ")}</span>
          </div>
          <button class="ghost-btn" type="button" data-remove-dex="${x.id}">Retirer</button>
        </div>
      `).join("");

      list.querySelectorAll("[data-remove-dex]").forEach(btn => {
        btn.onclick = () => {
          approved = approved.filter(x => x.id !== btn.dataset.removeDex);
          localStorage.setItem("pokinder_approved", JSON.stringify(approved));
          updateCounters();
          openDex();
        };
      });
    }
    openModal("dexModal");
  }

  function resetDemo() {
    historyStack = [];
    deck = structuredClone(window.DEMO_DECK);
    updateCounters();
    renderDeck();
    showToast("🔄 Batch rechargé");
  }

  // Controls
  document.getElementById("btnNope").onclick = () => commitSwipe("nope");
  document.getElementById("btnLike").onclick = () => commitSwipe("like");
  document.getElementById("btnSuper").onclick = () => commitSwipe("super");
  document.getElementById("btnRewind").onclick = () => {
    if (!historyStack.length) return showToast("Rien à annuler");
    const last = historyStack.pop();
    deck.unshift(last.item);
    if (last.action === "like" || last.action === "super") {
      approved = approved.filter(x => x.id !== last.item.id);
      localStorage.setItem("pokinder_approved", JSON.stringify(approved));
    }
    updateCounters();
    renderDeck();
    showToast(`↩ ${last.item.name} remis dans le deck`);
  };
  document.getElementById("btnArena").onclick = () => {
    const card = deckStage.querySelector(".card:not(.is-next)");
    if (!card) return;
    setCardView(card, card.dataset.view === "arena" ? "studio" : "arena");
  };

  document.getElementById("openDexBtn").onclick = openDex;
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
        front: image_front?.startsWith("data:") || image_front?.startsWith("blob:") ? `data/assets/${rest.id}_front.png` : image_front,
        back: image_back?.startsWith("data:") || image_back?.startsWith("blob:") ? `data/assets/${rest.id}_back.png` : image_back,
        gif: animation_gif && !animation_gif.startsWith("blob:") ? animation_gif : `data/assets/${rest.id}_attack.webp`
      }
    }));
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "approved.json";
    a.click();
    showToast("⬇ approved.json téléchargé pour Pokefight");
  };

  document.getElementById("clearDexBtn").onclick = () => {
    approved = [];
    localStorage.removeItem("pokinder_approved");
    updateCounters();
    openDex();
  };

  document.querySelectorAll("[data-close-modal]").forEach(btn => {
    btn.onclick = () => closeModal(btn.dataset.closeModal);
  });

  document.querySelectorAll(".modal-backdrop").forEach(m => {
    m.addEventListener("click", (e) => { if (e.target === m) m.classList.remove("open"); });
  });

  // Raccourcis clavier utiles sur PC
  document.addEventListener("keydown", (e) => {
    if (document.querySelector(".modal-backdrop.open")) return;
    const topCard = deckStage.querySelector(".card:not(.is-next)");
    if (e.key === "ArrowLeft") commitSwipe("nope");
    else if (e.key === "ArrowRight") commitSwipe("like");
    else if (e.key === "ArrowUp") commitSwipe("super");
    else if (e.key.toLowerCase() === "r") document.getElementById("btnRewind").click();
    else if (e.key.toLowerCase() === "f" && topCard && deck[0]) toggleFlip(topCard, deck[0]);
    else if (e.key.toLowerCase() === "g" && topCard && deck[0]) toggleGifMode(topCard, deck[0]);
    else if (e.key.toLowerCase() === "a") document.getElementById("btnArena").click();
  });

  loadDeck();
})();
