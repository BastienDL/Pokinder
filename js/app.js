(() => {
  const POPULAR_PARENTS = [
    "Abra", "Absol", "Aéromite", "Airmure", "Akwakwak", "Alakazam",
    "Aligatueur", "Altaria", "Amonistar", "Aquali", "Arbok", "Arcanin",
    "Arcko", "Armaldo", "Artikodin", "Axoloto", "Azumarill", "Branette",
    "Braségali", "Brouhabam", "Bulbizarre", "Cacturne", "Camérupt", "Canarticho",
    "Caninos", "Capumain", "Carapuce", "Caratroc", "Celebi", "Chapignon",
    "Charmillon", "Charmina", "Chartor", "Cizayox", "Cochignon", "Colhomard",
    "Colossinge", "Corayon", "Cornèbre", "Cotovol", "Crustabri", "Dardargnan",
    "Démanta", "Démolosse", "Deoxys", "Donphan", "Draby", "Dracaufeu",
    "Dracolosse", "Drattak", "Écrémeuh", "Ectoplasma", "Élecsprint", "Électhor",
    "Élektek", "Embrylex", "Empiflor", "Entei", "Évoli", "Fantominus",
    "Farfuret", "Feuforêve", "Feunard", "Flagadoss", "Florizarre", "Foretress",
    "Galekid", "Galeking", "Galopa", "Gardevoir", "Germignon", "Girafarig",
    "Gobou", "Goupix", "Grahyèna", "Grolem", "Grotadmorv", "Groudon",
    "Hariyama", "Hélédelle", "Héricendre", "Ho-Oh", "Hyporoi", "Insécateur",
    "Jirachi", "Joliflor", "Jungko", "Kabutops", "Kaiminus", "Kaimorse",
    "Kangourex", "Kaorine", "Kecleon", "Kicklee", "Krabboss", "Kraknoix",
    "Kyogre", "Laggron", "Lamantine", "Lanturn", "Latias", "Latios",
    "Leuphorie", "Léviator", "Libégon", "Linéon", "Lokhlass", "Ludicolo",
    "Lugia", "Mackogneur", "Magicarpe", "Magmar", "Magnéton", "Mangriff",
    "Maraiste", "Marill", "Maskadra", "Méganium", "Mélofée", "Mentali",
    "Métalosse", "Mew", "Mewtwo", "Miaouss", "Migalos", "Milobellus",
    "Minidraco", "Monaflèmit", "Morphéo", "Munja", "Mysdibule", "Mystherbe",
    "Nidoking", "Nidoqueen", "Ninjask", "Noadkoko", "Noarfang", "Noctali",
    "Nostenfer", "Octillery", "Oniglali", "Onix", "Ossatueur", "Osselait",
    "Papilusion", "Parasect", "Persian", "Pharamp", "Pikachu", "Porygon",
    "Porygon2", "Poussifeu", "Psykokwak", "Ptéra", "Pyroli", "Qulbutoké",
    "Rafflesia", "Raichu", "Raikou", "Ramoloss", "Rayquaza", "Regice",
    "Regirock", "Registeel", "Rhinoféros", "Roigada", "Rondoudou", "Ronflex",
    "Rosélia", "Roucarnage", "Sablaireau", "Salamèche", "Saquedeneu", "Scarabrute",
    "Scarhino", "Scorplane", "Séléroc", "Séviper", "Sharpedo", "Simularbre",
    "Skitty", "Smogogo", "Solaroc", "Spectrum", "Staross", "Steelix",
    "Suicune", "Sulfura", "Tarpaud", "Tarsal", "Tartard", "Taupiqueur",
    "Tauros", "Teddiursa", "Ténéfix", "Tengalice", "Tentacruel", "Téraclope",
    "Terhal", "Togepi", "Togetic", "Tortank", "Tropius", "Tygnon",
    "Typhlosion", "Tyranocif", "Ursaring", "Vacilys", "Volcaropod", "Voltali",
    "Wailord", "Wattouat", "Xatu", "Yanma",
  ];

  // Table complète des 18 types Pokémon (défenseur -> multiplicateurs par attaquant)
  const ALL_TYPES = [
    "Normal", "Feu", "Eau", "Électrik", "Plante", "Glace", "Combat", "Poison", "Sol",
    "Vol", "Psy", "Insecte", "Roche", "Spectre", "Dragon", "Ténèbres", "Acier", "Fée"
  ];

  const TYPE_CHART = {
    "Normal":   { weak: ["Combat"], resist: [], immune: ["Spectre"] },
    "Feu":      { weak: ["Eau", "Sol", "Roche"], resist: ["Feu", "Plante", "Glace", "Insecte", "Acier", "Fée"], immune: [] },
    "Eau":      { weak: ["Électrik", "Plante"], resist: ["Feu", "Eau", "Glace", "Acier"], immune: [] },
    "Électrik": { weak: ["Sol"], resist: ["Électrik", "Vol", "Acier"], immune: [] },
    "Plante":   { weak: ["Feu", "Glace", "Poison", "Vol", "Insecte"], resist: ["Eau", "Électrik", "Plante", "Sol"], immune: [] },
    "Glace":    { weak: ["Feu", "Combat", "Roche", "Acier"], resist: ["Glace"], immune: [] },
    "Combat":   { weak: ["Vol", "Psy", "Fée"], resist: ["Insecte", "Roche", "Ténèbres"], immune: [] },
    "Poison":   { weak: ["Sol", "Psy"], resist: ["Plante", "Combat", "Poison", "Insecte", "Fée"], immune: [] },
    "Sol":      { weak: ["Eau", "Plante", "Glace"], resist: ["Poison", "Roche"], immune: ["Électrik"] },
    "Vol":      { weak: ["Électrik", "Glace", "Roche"], resist: ["Plante", "Combat", "Insecte"], immune: ["Sol"] },
    "Psy":      { weak: ["Insecte", "Spectre", "Ténèbres"], resist: ["Combat", "Psy"], immune: [] },
    "Insecte":  { weak: ["Feu", "Vol", "Roche"], resist: ["Plante", "Combat", "Sol"], immune: [] },
    "Roche":    { weak: ["Eau", "Plante", "Combat", "Sol", "Acier"], resist: ["Normal", "Feu", "Poison", "Vol"], immune: [] },
    "Spectre":  { weak: ["Spectre", "Ténèbres"], resist: ["Poison", "Insecte"], immune: ["Normal", "Combat"] },
    "Dragon":   { weak: ["Glace", "Dragon", "Fée"], resist: ["Feu", "Eau", "Électrik", "Plante"], immune: [] },
    "Ténèbres": { weak: ["Combat", "Insecte", "Fée"], resist: ["Spectre", "Ténèbres"], immune: ["Psy"] },
    "Acier":    { weak: ["Feu", "Combat", "Sol"], resist: ["Normal", "Plante", "Glace", "Vol", "Psy", "Insecte", "Roche", "Dragon", "Acier", "Fée"], immune: ["Poison"] },
    "Fée":      { weak: ["Poison", "Acier"], resist: ["Combat", "Insecte", "Ténèbres"], immune: ["Dragon"] }
  };

  let deck = [];
  let historyStack = [];
  let approved = JSON.parse(localStorage.getItem("pokinder_approved") || "[]");
  let remoteHistory = [];
  let currentView = "studio"; // studio | arena | stats
  let currentPage = "swipe"; // swipe | matches
  let currentFilter = "all";
  let currentSearch = "";
  let currentTypeFilter = "";
  let currentSort = "recent";

  // Navigation en boucle dans la fiche (i) & Lightbox
  let modalList = [];
  let modalIndex = 0;
  let modalAssetSide = "front"; // front | back | gif
  let modalEditMode = false;

  // Fusion modal mode
  let fusionMode = "random"; // random | manual

  // Mode Rejouer All (null | "demo" | "sync")
  let replaySessionMode = null;
  let replayBackup = [];

  // PWA
  let deferredPwaPrompt = null;
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  // Verrou anti-double-clic & suivi auto
  const activeJobs = new Map();
  let pollTimer = null;
  let progressTick = null;
  let pendingConfirmAction = null;

  const deckStage = document.getElementById("deckStage");
  const batchPill = document.getElementById("batchPill");
  const replayAllBtn = document.getElementById("replayAllBtn");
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
    if (isStandalone) return showToast("✅ Pokinder est déjà installé en mode appli !");
    if (deferredPwaPrompt) {
      deferredPwaPrompt.prompt();
      const { outcome } = await deferredPwaPrompt.userChoice;
      deferredPwaPrompt = null;
      if (outcome === "accepted") showToast("📲 Installation de Pokinder lancée !");
      return;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    showToast(isIOS
      ? "📲 Sur iPhone : Partager (↑) → Sur l'écran d'accueil"
      : "📲 Menu navigateur (⋮) → Installer l'application"
    );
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

  function getBstTier(stats) {
    const bst = sumStats(stats);
    if (bst >= 650) return { label: "Légendaire", cls: "tier-legendary" };
    if (bst >= 590) return { label: "Pseudo-Lég.", cls: "tier-pseudo" };
    if (bst >= 500) return { label: "Élite", cls: "tier-elite" };
    if (bst >= 420) return { label: "Intermédiaire", cls: "tier-mid" };
    return { label: "Base", cls: "tier-base" };
  }


  function isPokefightReady(c) {
    return Boolean(
      c &&
      c.status === "approved" &&
      c.image_front &&
      c.image_back &&
      c.animation_gif &&
      Array.isArray(c.moves) &&
      c.moves.length >= 12
    );
  }

  function completenessScore(c) {
    let s = 0;
    if (c.image_front) s += 1;
    if (c.image_back) s += 1;
    if (c.animation_gif) s += 1;
    if (Array.isArray(c.moves) && c.moves.length >= 12) s += 1;
    if (c.status === "approved") s += 1;
    return s;
  }

  function computeTypeMatchups(types) {
    const weak = [];
    const resist = [];
    const immune = [];
    const defTypes = (types || []).filter(t => TYPE_CHART[t]);
    if (!defTypes.length) return { weak, resist, immune };

    for (const atk of ALL_TYPES) {
      let mult = 1;
      for (const def of defTypes) {
        const entry = TYPE_CHART[def];
        if (entry.immune.includes(atk)) mult *= 0;
        else if (entry.weak.includes(atk)) mult *= 2;
        else if (entry.resist.includes(atk)) mult *= 0.5;
      }
      if (mult === 0) immune.push({ type: atk, mult: "×0" });
      else if (mult >= 2) weak.push({ type: atk, mult: mult === 4 ? "×4" : "×2", raw: mult });
      else if (mult < 1) resist.push({ type: atk, mult: mult === 0.25 ? "×¼" : "×½", raw: mult });
    }
    weak.sort((a, b) => b.raw - a.raw);
    resist.sort((a, b) => a.raw - b.raw);
    return { weak, resist, immune };
  }

  function matchupsHTML(types) {
    const { weak, resist, immune } = computeTypeMatchups(types);
    if (!weak.length && !resist.length && !immune.length) return "";

    const pill = (item) => {
      const col = (window.TYPE_COLORS && window.TYPE_COLORS[item.type]) || "#475569";
      return `<span class="eff-pill" style="background:${col}">${item.type}<span class="eff-mult">${item.mult}</span></span>`;
    };

    return `
      <div class="matchup-box">
        ${weak.length ? `<div class="matchup-group"><div class="matchup-lbl">Faiblesses</div><div class="matchup-pills">${weak.map(pill).join("")}</div></div>` : ""}
        ${resist.length ? `<div class="matchup-group"><div class="matchup-lbl">Résistances</div><div class="matchup-pills">${resist.map(pill).join("")}</div></div>` : ""}
        ${immune.length ? `<div class="matchup-group"><div class="matchup-lbl">Immunités</div><div class="matchup-pills">${immune.map(pill).join("")}</div></div>` : ""}
      </div>
    `;
  }

  function cardGradient(types) {
    const c1 = (window.TYPE_COLORS && window.TYPE_COLORS[types[0]]) || "#2ca85c";
    const c2 = (window.TYPE_COLORS && window.TYPE_COLORS[types[1]]) || "#1e293b";
    return `radial-gradient(circle at 50% 35%, ${c1}cc 0%, ${c2}55 56%, #0b0e16 100%)`;
  }

  const rawAssetOverrides = new Map();

  function withCacheBust(url, preferRaw = false) {
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
    const clean = url.split("?")[0];
    if (rawAssetOverrides.has(clean)) {
      return rawAssetOverrides.get(clean);
    }
    if (preferRaw && window.GitHubBridge && window.GitHubBridge.isConfigured() && clean.startsWith("./")) {
      const cfg = window.GitHubBridge.getConfig();
      if (cfg && cfg.repo) {
        const rawUrl = `https://raw.githubusercontent.com/${cfg.repo}/main/${clean.slice(2)}?v=${Date.now()}`;
        rawAssetOverrides.set(clean, rawUrl);
        return rawUrl;
      }
    }
    return `${clean}?v=${Date.now()}`;
  }

  async function ensureLiveAssetUrl(url) {
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
    const clean = url.split("?")[0];
    if (!clean.startsWith("./")) return withCacheBust(clean);
    try {
      const probe = await fetch(`${clean}?t=${Date.now()}`, { method: "HEAD", cache: "no-store" });
      if (probe.ok) {
        rawAssetOverrides.delete(clean);
        return `${clean}?v=${Date.now()}`;
      }
    } catch { /* Pages pas encore déployé */ }
    return withCacheBust(clean, true);
  }

  function decodeBase64Utf8(b64) {
    const bin = atob((b64 || "").replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  async function fetchJsonDirect(relPath) {
    // 1) Si le token GitHub est configuré, lire directement sur l'API GitHub (0s de latence vs GitHub Pages !)
    if (window.GitHubBridge && window.GitHubBridge.isConfigured()) {
      const cfg = window.GitHubBridge.getConfig();
      if (cfg && cfg.repo && cfg.token) {
        try {
          const cleanRel = relPath.replace(/^\.\//, "");
          const apiRes = await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${cleanRel}?ref=main`, {
            headers: {
              Authorization: `Bearer ${cfg.token}`,
              Accept: "application/vnd.github+json"
            },
            cache: "no-store"
          });
          if (apiRes.ok) {
            const meta = await apiRes.json();
            if (meta && meta.content) {
              return JSON.parse(decodeBase64Utf8(meta.content));
            }
          }
        } catch { /* fallback GitHub Pages */ }
      }
    }
    // 2) Fallback standard GitHub Pages
    const res = await fetch(`${relPath}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status} on ${relPath}`);
    return await res.json();
  }

  async function checkLatestActionFailure(job) {
    if (!window.GitHubBridge || !window.GitHubBridge.isConfigured()) return null;
    const cfg = window.GitHubBridge.getConfig();
    if (!cfg || !cfg.repo || !cfg.token) return null;
    const eventByKind = {
      back: "pokinder_generate_back",
      gif: "pokinder_generate_gif",
      fusion: "pokinder_generate_custom"
    };
    const expectedName = eventByKind[job.kind];
    if (!expectedName) return null;
    try {
      const res = await fetch(
        `https://api.github.com/repos/${cfg.repo}/actions/workflows/on-action.yml/runs?per_page=8`,
        {
          headers: {
            Authorization: `Bearer ${cfg.token}`,
            Accept: "application/vnd.github+json"
          },
          cache: "no-store"
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      const runs = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
      const matching = runs.find(r => {
        const createdMs = Date.parse(r.created_at || "");
        return r.display_title === expectedName && createdMs >= (job.startedAt - 15000);
      });
      if (!matching) return null;
      if (matching.status === "completed" && matching.conclusion && matching.conclusion !== "success") {
        return matching.conclusion;
      }
      return null;
    } catch {
      return null;
    }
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
    const fusionCnt = firstJob.kind === "fusion" ? (firstJob.count || 1) : 1;
    const estTotal = firstJob.kind === "gif" ? 85 : (firstJob.kind === "fusion" ? 45 * fusionCnt : 55);
    const maxWait = firstJob.kind === "fusion" && fusionCnt > 1 ? 300 : 210;
    const pct = Math.min(94, Math.max(10, Math.round((elapsed / estTotal) * 100)));

    genProgressBanner.hidden = false;
    genProgressText.textContent = firstJob.label;
    genProgressTimer.textContent = `${elapsed}s`;
    genProgressFill.style.width = `${pct}%`;

    if (elapsed > maxWait) {
      activeJobs.clear();
      updateProgressBanner();
      renderDeck();
      if (currentPage === "matches") renderMatches();
      showToast("⏱ Délai dépassé — clique sur Batch ↻ pour vérifier");
    }
  }

  function startTrackedJob(cardId, label, kind, extra = {}) {
    const key = `${cardId}:${kind}`;
    activeJobs.set(key, { cardId, kind, label, startedAt: Date.now(), ...extra });
    updateProgressBanner();
    renderDeck();
    if (currentPage === "matches") renderMatches();
    if (!progressTick) progressTick = setInterval(updateProgressBanner, 1000);
    if (!pollTimer) pollTimer = setInterval(() => checkJobsCompletion(), 6000);
  }

  let isPollingJobs = false;

  async function checkJobsCompletion() {
    if (activeJobs.size === 0 || isPollingJobs) return;
    isPollingJobs = true;
    try {
      const prevCount = getAllCreatures().length;
      await fetchAllRemoteData(true);

      const all = getAllCreatures();
      let changedAny = false;

      for (const [key, job] of Array.from(activeJobs.entries())) {
        if (job.kind === "fusion") {
          const initialIds = job.initialIds instanceof Set ? job.initialIds : null;
          const newCards = initialIds ? all.filter(x => x && x.id && !initialIds.has(x.id)) : [];
          const hasNew = initialIds ? newCards.length > 0 : (all.length > (job.initialCount || prevCount));
          if (hasNew) {
            const addedCount = initialIds ? newCards.length : Math.max(1, all.length - (job.initialCount || prevCount));
            for (let i = 0; i < Math.min(deck.length, addedCount); i++) {
              if (deck[i] && deck[i].image_front) {
                deck[i].image_front = await ensureLiveAssetUrl(deck[i].image_front);
              }
            }
            activeJobs.delete(key);
            changedAny = true;
            showToast(`✨ ${addedCount > 1 ? addedCount + " nouvelles fusions prêtes" : "Nouvelle fusion prête"} dans le deck !`);
            continue;
          }
        } else {
          const found = all.find(x => x.id === job.cardId);
          const done = found && (job.kind === "back" ? Boolean(found.image_back) : Boolean(found.animation_gif));
          if (done) {
            // Vérifier si l'asset est déjà déployé sur Pages, sinon bascule instantanée sur raw.githubusercontent.com
            const field = job.kind === "back" ? "image_back" : "animation_gif";
            const liveUrl = await ensureLiveAssetUrl(found[field]);
            [deck, approved, remoteHistory].forEach(col => {
              col.forEach(x => { if (x && x.id === found.id) x[field] = liveUrl; });
            });
            activeJobs.delete(key);
            changedAny = true;
            showToast(job.kind === "back"
              ? `✅ Vue de DOS prête pour ${found.name} !`
              : `✅ GIF d'attaque prêt pour ${found.name} !`
            );
            continue;
          }
        }

        // Après 12s, vérifier si le workflow GitHub Actions a échoué pour ne pas boucler à l'infini
        if (Date.now() - job.startedAt > 12000) {
          const failureReason = await checkLatestActionFailure(job);
          if (failureReason) {
            activeJobs.delete(key);
            changedAny = true;
            showToast(`❌ Échec GitHub Actions (${failureReason}) — vérifie l'onglet Actions`);
          }
        }
      }

      if (changedAny) {
        updateProgressBanner();
        updateCounters();
        renderDeck();
        if (currentPage === "matches") renderMatches();
        // Si la fiche (i) est ouverte, la rafraîchir aussi en direct
        const infoModalEl = document.getElementById("infoModal");
        if (infoModalEl && infoModalEl.classList.contains("open") && modalList.length) {
          const curId = modalList[modalIndex] && modalList[modalIndex].id;
          const fresh = getAllCreatures().find(x => x.id === curId);
          if (fresh) {
            modalList[modalIndex] = fresh;
            renderInfoModalContent();
          }
        }
      }
    } finally {
      isPollingJobs = false;
    }
  }

  function updateCounters() {
    const total = deck.length + historyStack.length;
    batchPill.textContent = `${deck.length}/${total} ↻`;
    dexCount.textContent = approved.length;
    ghStatusDot.classList.toggle("connected", window.GitHubBridge.isConfigured());
    if (replayAllBtn) {
      replayAllBtn.classList.toggle("is-demo", replaySessionMode === "demo");
    }
  }

  async function fetchAllRemoteData(silent = false) {
    const locallySwipedIds = silent
      ? new Set(historyStack.map(h => h && h.item && h.item.id).filter(Boolean))
      : new Set();

    try {
      const json = await fetchJsonDirect("./data/pending.json");
      if (Array.isArray(json)) {
        deck = json
          .filter(item => item && item.id && !locallySwipedIds.has(item.id))
          .map(item => ({
            ...item,
            status: "pending",
            image_front: withCacheBust(item.image_front),
            image_back: item.image_back ? withCacheBust(item.image_back) : null,
            animation_gif: item.animation_gif ? withCacheBust(item.animation_gif) : null
          }));
      }
    } catch {
      if (!silent) deck = structuredClone(window.DEMO_DECK).map(x => ({ ...x, status: "pending" }));
    }

    try {
      const remoteApproved = await fetchJsonDirect("./data/approved.json");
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
    } catch { /* optionnel */ }

    try {
      const hist = await fetchJsonDirect("./data/history.json");
      if (Array.isArray(hist)) {
        remoteHistory = hist.map(x => ({
          ...x,
          image_front: x.image_front ? withCacheBust(x.image_front) : `./data/assets/${x.id}_front.png`,
          image_back: x.image_back ? withCacheBust(x.image_back) : null,
          animation_gif: x.animation_gif ? withCacheBust(x.animation_gif) : null
        }));
      }
    } catch { /* optionnel */ }
  }

  async function loadDeck(notify = false) {
    replaySessionMode = null;
    replayBackup = [];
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
      if (x && x.id && !map.has(x.id)) map.set(x.id, { ...x, status: "pending" });
    });
    remoteHistory.forEach(x => {
      if (x && x.id && !map.has(x.id)) {
        map.set(x.id, { ...x, status: x.status || "rejected" });
      }
    });
    replayBackup.forEach(x => {
      if (x && x.id && !map.has(x.id)) {
        map.set(x.id, { ...x });
      }
    });
    return Array.from(map.values());
  }

  function shuffleCreatures(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function startReplayAll(mode = "demo") {
    const all = getAllCreatures();
    if (!all.length) {
      return showToast("Aucune créature en base à rejouer");
    }

    replayBackup = all.map(x => ({ ...x }));
    replaySessionMode = mode;
    historyStack = [];
    currentView = "studio";

    const shuffled = shuffleCreatures(all).map(x => ({ ...x, status: "pending" }));
    deck = shuffled;

    if (mode === "demo") {
      // Partie toute fraîche comme si c'était la 1re fois (sans toucher GitHub ni localStorage)
      approved = [];
      remoteHistory = [];
      showToast(`🎮 Rejouer All (Démo) : ${deck.length} Pokémon prêts à être choisis !`);
    } else {
      showToast(`🔄 Ré-évaluation lancée : ${deck.length} Pokémon de retour dans le deck !`);
    }

    switchPage("swipe");
    updateCounters();
    renderDeck();
  }

  function handleReplayAllClick() {
    const all = getAllCreatures();
    if (!all.length) {
      return showToast("Aucune créature en base à rejouer");
    }
    if (!window.GitHubBridge.isConfigured()) {
      startReplayAll("demo");
      return;
    }
    const descEl = document.getElementById("replayModalDesc");
    if (descEl) {
      descEl.textContent = `Remet les ${all.length} Pokémon existants en base dans la partie Swipe (ordre mélangé), comme si c'était la première fois !`;
    }
    openModal("replayModal");
  }

  function getFilteredMatches() {
    const all = getAllCreatures();
    const q = currentSearch.trim().toLowerCase();

    const filtered = all.filter(c => {
      if (currentFilter === "ready" && !isPokefightReady(c)) return false;
      if (currentFilter === "approved" && c.status !== "approved") return false;
      if (currentFilter === "pending" && c.status !== "pending") return false;
      if (currentFilter === "rejected" && c.status !== "rejected") return false;
      if (currentFilter === "incomplete" && (c.image_back && c.animation_gif)) return false;
      if (currentTypeFilter && !(c.types || []).includes(currentTypeFilter)) return false;
      if (q) {
        const hay = `${c.name || ""} ${(c.parents || []).join(" ")} ${(c.types || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (currentSort === "bst") return sumStats(b.stats) - sumStats(a.stats);
      if (currentSort === "complete") return completenessScore(b) - completenessScore(a);
      if (currentSort === "name") return (a.name || "").localeCompare(b.name || "", "fr");
      return String(b.created_at || b.at || "").localeCompare(String(a.created_at || a.at || ""));
    });

    return { all, filtered };
  }

  function setCreatureStatus(item, newStatus) {
    if (!item || !item.id) return;
    deck = deck.filter(x => x.id !== item.id);

    const isDemoReplay = replaySessionMode === "demo";

    if (newStatus === "approved") {
      const entry = { ...item, status: "approved", approved_at: new Date().toISOString() };
      approved = [entry, ...approved.filter(x => x.id !== item.id)];
      remoteHistory = remoteHistory.filter(x => x.id !== item.id);
      if (!isDemoReplay) {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      }
      showToast(isDemoReplay ? `💚 Match avec ${item.name} !` : `💚 ${item.name} passé en Validé !`);
      if (!isDemoReplay && window.GitHubBridge.isConfigured()) {
        window.GitHubBridge.dispatch("pokinder_approve", { id: item.id, name: item.name });
      }
    } else {
      const entry = { ...item, status: "rejected" };
      approved = approved.filter(x => x.id !== item.id);
      remoteHistory = [entry, ...remoteHistory.filter(x => x.id !== item.id)];
      if (!isDemoReplay) {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      }
      showToast(isDemoReplay ? `✖ ${item.name} passé` : `✖ ${item.name} passé en Rejeté`);
      if (!isDemoReplay && window.GitHubBridge.isConfigured()) {
        window.GitHubBridge.dispatch("pokinder_reject", { id: item.id, name: item.name });
      }
    }

    updateCounters();
    renderDeck();
    if (currentPage === "matches") renderMatches();
  }

  function saveCardEdits(item, updates) {
    Object.assign(item, updates);
    [deck, approved, remoteHistory].forEach(col => {
      col.forEach(x => { if (x.id === item.id) Object.assign(x, updates); });
    });
    localStorage.setItem("pokinder_approved", JSON.stringify(approved));
    renderDeck();
    if (currentPage === "matches") renderMatches();

    if (window.GitHubBridge.isConfigured()) {
      window.GitHubBridge.dispatch("pokinder_update_card", { id: item.id, ...updates });
      showToast(`💾 Fiche de ${item.name} sauvegardée & envoyée sur GitHub`);
    } else {
      showToast(`💾 Fiche de ${item.name} modifiée en local`);
    }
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
      startTrackedJob(
        item.id,
        isBack ? `Génération DOS pour ${item.name}...` : `Génération GIF pour ${item.name}...`,
        kind
      );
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

  function requestAssetDeletion(item, kind) {
    if (!item || (kind !== "back" && kind !== "gif")) return;
    if (isJobRunning(item.id, kind)) {
      return showToast("⏳ Génération en cours pour cet asset — patiente un instant");
    }
    const isBack = kind === "back";
    const field = isBack ? "image_back" : "animation_gif";
    if (!item[field]) return;

    const label = isBack ? "vue de DOS" : "GIF d'attaque";
    const shortLbl = isBack ? "DOS" : "GIF";
    const title = `Supprimer ${isBack ? "la vue de DOS" : "le GIF d'attaque"} ?`;
    const msg = `Supprimer l'image ${shortLbl} actuelle de ${item.name} pour pouvoir en générer une nouvelle ?`;
    const cost = `🗑 Suppression gratuite (0 €) — le bouton redeviendra "+ Générer ${shortLbl}"`;

    openConfirm(title, msg, cost, async () => {
      const oldClean = String(item[field]).split("?")[0];
      rawAssetOverrides.delete(oldClean);

      [deck, approved, remoteHistory, replayBackup, modalList].forEach(col => {
        if (!Array.isArray(col)) return;
        col.forEach(x => {
          if (x && x.id === item.id) x[field] = null;
        });
      });
      item[field] = null;
      if (replaySessionMode !== "demo") {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      }

      modalAssetSide = "front";
      if (lightboxModal.classList.contains("open")) {
        renderLightbox();
      }
      renderInfoModalContent();
      renderDeck();
      if (currentPage === "matches") renderMatches();

      if (window.GitHubBridge.isConfigured()) {
        const res = await window.GitHubBridge.dispatch("pokinder_delete_asset", {
          id: item.id,
          name: item.name,
          kind
        });
        if (res.ok) {
          showToast(`🗑 ${shortLbl} de ${item.name} supprimé — prêt pour une nouvelle génération !`);
        } else {
          showToast(`⚠ Suppression locale OK, mais erreur GitHub (${res.reason || "échec"})`);
        }
      } else {
        showToast(`🗑 ${label} retiré en local (configure GitHub pour supprimer du dépôt)`);
      }
    });
  }

  /* =========================================================
     SWIPE DECK
     ========================================================= */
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
    const hasRealBack = Boolean(item.image_back);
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

      <button class="flip-btn ${hasRealBack ? "has-back" : "no-back"}" type="button" ${backBusy ? "disabled" : ""} title="${hasRealBack ? "Afficher la vue de dos" : "Générer la vue de dos (IA)"}">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
          <path d="M3 3v5h5"/>
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
        </svg>
        <span class="flip-label">${backBusy ? "EN COURS..." : (hasRealBack ? "DOS" : "+ DOS")}</span>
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
              <span class="meta-pill">${item.category || ""}</span> <span class="tier-badge ${getBstTier(item.stats).cls}">${getBstTier(item.stats).label}</span>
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
      const isDemoDone = replaySessionMode === "demo" && historyStack.length > 0;
      const demoLiked = historyStack.filter(h => h.action === "like").length;
      const demoNoped = historyStack.filter(h => h.action === "nope").length;
      deckStage.innerHTML = `
        <div class="empty-state">
          <div style="font-size:2.6rem">${isDemoDone ? "🏆" : "✨"}</div>
          <h2>${isDemoDone ? "Partie terminée !" : "Deck terminé !"}</h2>
          <p>${isDemoDone
            ? `Tu as matché <strong>${demoLiked}</strong> Pokémon et passé <strong>${demoNoped}</strong> créatures.`
            : "Rejoue tous les Pokémon de la base, lance une nouvelle série de 3 ou explore tes Matchs."}</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
            <button class="primary-btn" type="button" id="emptyReplayAll">🎮 Rejouer All</button>
            <button class="ghost-btn" type="button" id="emptyNewFusion">+ Série (×3)</button>
            <button class="ghost-btn" type="button" id="emptyOpenMatches">Matchs (${approved.length})</button>
            <button class="ghost-btn" type="button" id="emptySync" title="Resynchroniser la base">↻</button>
          </div>
        </div>`;
      document.getElementById("emptyReplayAll").onclick = () => handleReplayAllClick();
      document.getElementById("emptyNewFusion").onclick = () => openModal("fusionModal");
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
      openInfoModal(item, deck);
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
     PAGE MATCHS & CRÉATURES
     ========================================================= */
  function renderMatches() {
    const { all, filtered } = getFilteredMatches();
    const listEl = document.getElementById("matchesList");
    const subEl = document.getElementById("matchesSummary");

    const readyCount = all.filter(isPokefightReady).length;
    subEl.textContent = `${filtered.length} / ${all.length} créature(s) • ${readyCount} prête(s) Pokefight`;

    if (!filtered.length) {
      listEl.innerHTML = `<p style="color:var(--muted); font-size:0.84rem; padding:24px 8px; text-align:center;">Aucune créature ne correspond à ces critères.</p>`;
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
            ${isPokefightReady(c) ? `<span class="ready-badge">★ PRÊT</span>` : ""}
          </div>
          <div class="match-parents">${(c.parents || []).join(" × ")} ${(c.types || []).length ? "• " + c.types.join(" / ") : ""} • BST ${sumStats(c.stats)} <span class="tier-badge ${getBstTier(c.stats).cls}">${getBstTier(c.stats).label}</span></div>
          <div class="asset-badges">
            <span class="asset-pill ${c.image_front ? "ok" : ""}">Face ${c.image_front ? "✓" : "—"}</span>
            <span class="asset-pill ${c.image_back ? "ok" : ""}">Dos ${isJobRunning(c.id, "back") ? "⏳" : (c.image_back ? "✓" : "—")}</span>
            <span class="asset-pill ${c.animation_gif ? "ok" : ""}">GIF ${isJobRunning(c.id, "gif") ? "⏳" : (c.animation_gif ? "✓" : "—")}</span>
            <span class="asset-pill ${(c.moves && c.moves.length >= 12) ? "ok" : ""}">${(c.moves || []).length} att.</span>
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
        const found = filtered.find(x => x.id === btn.dataset.id);
        if (found) setCreatureStatus(found, btn.dataset.vote);
      };
    });

    listEl.querySelectorAll("[data-open-id]").forEach(row => {
      row.onclick = () => {
        const found = filtered.find(x => x.id === row.dataset.openId);
        if (found) openInfoModal(found, filtered);
      };
    });
  }

  /* =========================================================
     LIGHTBOX PLEIN ÉCRAN (ZOOM IMAGE / GIF + NAVIGATION BOUCLE)
     ========================================================= */
  const lightboxModal = document.getElementById("lightboxModal");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = document.getElementById("lightboxTitle");

  function renderLightbox() {
    const item = modalList[modalIndex];
    if (!item) return;

    let src = item.image_front || item.image || "";
    if (modalAssetSide === "back" && item.image_back) src = item.image_back;
    else if (modalAssetSide === "gif" && item.animation_gif) src = item.animation_gif;
    else modalAssetSide = "front";

    lightboxTitle.textContent = `${item.name} (${modalIndex + 1}/${modalList.length})`;
    lightboxImg.src = src;
    lightboxImg.alt = item.name;
    lightboxImg.classList.toggle("is-real-gif", modalAssetSide === "gif");

    document.querySelectorAll("#lightboxControls .lb-tab").forEach(btn => {
      const side = btn.dataset.lbAsset;
      btn.classList.toggle("active", side === modalAssetSide);
      if (side === "back") btn.disabled = !item.image_back;
      if (side === "gif") btn.disabled = !item.animation_gif;
    });

    const lbDelBtn = document.getElementById("lightboxDeleteBtn");
    if (lbDelBtn) {
      const canDeleteLb = (modalAssetSide === "back" && Boolean(item.image_back))
        || (modalAssetSide === "gif" && Boolean(item.animation_gif));
      lbDelBtn.hidden = !canDeleteLb;
      lbDelBtn.title = modalAssetSide === "back" ? "Supprimer la vue de DOS" : "Supprimer le GIF d'attaque";
      lbDelBtn.onclick = (e) => {
        e.stopPropagation();
        requestAssetDeletion(item, modalAssetSide);
      };
    }
  }

  function openLightbox() {
    renderLightbox();
    lightboxModal.classList.add("open");
  }

  function closeLightbox() {
    lightboxModal.classList.remove("open");
  }

  function stepModalCreature(delta) {
    if (!modalList.length) return;
    modalIndex = (modalIndex + delta + modalList.length) % modalList.length;
    modalEditMode = false;
    const item = modalList[modalIndex];
    if (modalAssetSide === "back" && !item.image_back) modalAssetSide = "front";
    if (modalAssetSide === "gif" && !item.animation_gif) modalAssetSide = "front";
    renderInfoModalContent();
    if (lightboxModal.classList.contains("open")) renderLightbox();
  }

  /* =========================================================
     MODALE FICHE COMPLÈTE (SWIPE BOUCLE + FAIBLESSES + ÉDITION)
     ========================================================= */
  function openModal(id) { document.getElementById(id).classList.add("open"); }
  function closeModal(id) { document.getElementById(id).classList.remove("open"); }

  function copyPrompt(text, label) {
    navigator.clipboard?.writeText(text)
      .then(() => showToast(`📋 Prompt ${label} copié !`))
      .catch(() => showToast(`⚠ Impossible de copier automatiquement`));
  }

  function openInfoModal(item, sourceList = null) {
    const list = Array.isArray(sourceList) && sourceList.length ? sourceList : getAllCreatures();
    modalList = list;
    const idx = list.findIndex(x => x.id === item.id);
    modalIndex = idx >= 0 ? idx : 0;
    modalAssetSide = "front";
    modalEditMode = false;
    renderInfoModalContent();
    openModal("infoModal");
  }

  function renderInfoModalContent() {
    const item = modalList[modalIndex];
    if (!item) return;

    const backBusy = isJobRunning(item.id, "back");
    const gifBusy = isJobRunning(item.id, "gif");

    let activeSrc = item.image_front || item.image || "";
    if (modalAssetSide === "back" && item.image_back) activeSrc = item.image_back;
    else if (modalAssetSide === "gif" && item.animation_gif) activeSrc = item.animation_gif;
    else modalAssetSide = "front";

    document.getElementById("infoTitle").textContent = `${item.name} • BST ${sumStats(item.stats)}`;
    document.getElementById("infoCounter").textContent = modalList.length > 1
      ? `${modalIndex + 1} / ${modalList.length} • Glisser ← →`
      : "1 / 1";

    document.getElementById("infoPrevBtn").style.visibility = modalList.length > 1 ? "visible" : "hidden";
    document.getElementById("infoNextBtn").style.visibility = modalList.length > 1 ? "visible" : "hidden";

    const st = item.stats || { PV: 80, ATK: 80, DEF: 80, "ATK S": 80, "DEF S": 80, VIT: 80 };

    document.getElementById("infoBody").innerHTML = `
      <div class="modal-preview-stage" id="modalPreviewStage" title="Cliquer pour agrandir en plein écran">
        ${(modalAssetSide === "back" && item.image_back) || (modalAssetSide === "gif" && item.animation_gif) ? `
        <button class="delete-asset-btn" id="deleteAssetBtn" type="button" title="${modalAssetSide === "back" ? "Supprimer la vue de DOS" : "Supprimer le GIF d'attaque"}" aria-label="Supprimer cette image">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            <path d="M10 11v6"/><path d="M14 11v6"/>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
          </svg>
        </button>` : ""}
        <img id="modalPreviewImg" class="${modalAssetSide === "gif" ? "is-real-gif" : ""}" src="${activeSrc}" alt="${item.name}" />
        <span class="zoom-hint">🔍 Agrandir</span>
      </div>

      <div class="asset-tabs">
        <button class="asset-tab-btn ${modalAssetSide === "front" ? "active" : ""}" type="button" id="tabFront">Face ✓</button>
        <button class="asset-tab-btn ${modalAssetSide === "back" ? "active" : ""} ${item.image_back ? "" : "missing"}" type="button" id="tabBack" ${backBusy ? "disabled" : ""}>
          ${backBusy ? "Dos ⏳" : (item.image_back ? "Dos ✓" : "+ Générer Dos")}
        </button>
        <button class="asset-tab-btn ${modalAssetSide === "gif" ? "active" : ""} ${item.animation_gif ? "" : "missing"}" type="button" id="tabGif" ${gifBusy ? "disabled" : ""}>
          ${gifBusy ? "GIF ⏳" : (item.animation_gif ? "GIF ✓" : "+ Générer GIF")}
        </button>
      </div>

      <div class="modal-vote-bar">
        <button class="vote-toggle-btn nope ${item.status === "rejected" ? "active" : ""}" type="button" id="modalVoteNope">✖ Rejeter</button>
        <button class="vote-toggle-btn like ${item.status === "approved" ? "active" : ""}" type="button" id="modalVoteLike">♥ Valider (Pokefight)</button>
      </div>

      <div class="pill-row" style="margin-bottom:10px; align-items:center;">
        ${(item.types || []).map(t => `<span class="type-pill" style="background:${(window.TYPE_COLORS && window.TYPE_COLORS[t]) || "#475569"}">${t}</span>`).join("")}
        <span class="meta-pill">${(item.parents || []).join(" × ")}</span>
        ${item.category ? `<span class="meta-pill">${item.category}</span>` : ""}
        <span class="tier-badge ${getBstTier(item.stats).cls}">${getBstTier(item.stats).label}</span>
        ${isPokefightReady(item) ? `<span class="ready-badge">★ PRÊT POKEFIGHT</span>` : ""}
        <button class="ghost-btn" style="padding:4px 10px; font-size:0.7rem; margin-left:auto;" type="button" id="toggleEditCardBtn">${modalEditMode ? "Annuler" : "✎ Éditer"}</button>
      </div>

      ${modalEditMode ? `
      <div class="edit-panel">
        <div class="field"><label>Nom</label><input id="edName" type="text" value="${(item.name || "").replace(/"/g, "&quot;")}" /></div>
        <div class="field"><label>Catégorie</label><input id="edCat" type="text" value="${(item.category || "").replace(/"/g, "&quot;")}" /></div>
        <div class="field"><label>Attaque signature</label><input id="edSig" type="text" value="${(item.signature_move || "").replace(/"/g, "&quot;")}" /></div>
        <div class="field"><label>Lore Pokédex</label><textarea id="edLore">${item.lore || ""}</textarea></div>
        <label style="display:block; font-size:0.74rem; color:var(--muted); font-weight:700; margin-bottom:6px;">Stats de base</label>
        <div class="edit-stats-grid">
          <div><small style="color:var(--muted)">PV</small><input id="edPV" type="number" min="1" max="255" value="${st["PV"] || 80}" /></div>
          <div><small style="color:var(--muted)">ATK</small><input id="edATK" type="number" min="1" max="255" value="${st["ATK"] || 80}" /></div>
          <div><small style="color:var(--muted)">DEF</small><input id="edDEF" type="number" min="1" max="255" value="${st["DEF"] || 80}" /></div>
          <div><small style="color:var(--muted)">ATK S</small><input id="edATKS" type="number" min="1" max="255" value="${st["ATK S"] || 80}" /></div>
          <div><small style="color:var(--muted)">DEF S</small><input id="edDEFS" type="number" min="1" max="255" value="${st["DEF S"] || 80}" /></div>
          <div><small style="color:var(--muted)">VIT</small><input id="edVIT" type="number" min="1" max="255" value="${st["VIT"] || 80}" /></div>
        </div>
        <button class="primary-btn" style="width:100%" type="button" id="saveEditCardBtn">Enregistrer la fiche</button>
      </div>` : ""}

      ${item.lore ? `<p style="font-size:0.84rem; color:#cbd5e1; line-height:1.48; margin-bottom:10px;">${item.lore}</p>` : ""}

      <div class="stats-box">
        ${statsRowsHTML(item.stats)}
      </div>

      <div class="sig-move-box">
        <strong>Attaque signature : ${item.signature_move || "—"}</strong>
        Total des statistiques de base (BST) : <strong>${sumStats(item.stats)}</strong>
      </div>

      ${matchupsHTML(item.types)}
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

    document.getElementById("modalPreviewStage").onclick = () => openLightbox();
    const deleteAssetBtn = document.getElementById("deleteAssetBtn");
    if (deleteAssetBtn) {
      deleteAssetBtn.onclick = (e) => {
        e.stopPropagation();
        requestAssetDeletion(item, modalAssetSide);
      };
    }

    document.getElementById("toggleEditCardBtn").onclick = () => {
      modalEditMode = !modalEditMode;
      renderInfoModalContent();
    };

    if (modalEditMode) {
      document.getElementById("saveEditCardBtn").onclick = () => {
        const updates = {
          name: document.getElementById("edName").value.trim() || item.name,
          category: document.getElementById("edCat").value.trim(),
          signature_move: document.getElementById("edSig").value.trim(),
          lore: document.getElementById("edLore").value.trim(),
          stats: {
            PV: Number(document.getElementById("edPV").value) || 80,
            ATK: Number(document.getElementById("edATK").value) || 80,
            DEF: Number(document.getElementById("edDEF").value) || 80,
            "ATK S": Number(document.getElementById("edATKS").value) || 80,
            "DEF S": Number(document.getElementById("edDEFS").value) || 80,
            VIT: Number(document.getElementById("edVIT").value) || 80
          }
        };
        modalEditMode = false;
        saveCardEdits(item, updates);
        renderInfoModalContent();
      };
    }

    document.getElementById("modalVoteLike").onclick = () => {
      item.status = "approved";
      setCreatureStatus(item, "approved");
      renderInfoModalContent();
    };

    document.getElementById("modalVoteNope").onclick = () => {
      item.status = "rejected";
      setCreatureStatus(item, "rejected");
      renderInfoModalContent();
    };

    document.getElementById("tabFront").onclick = () => {
      modalAssetSide = "front";
      renderInfoModalContent();
    };

    document.getElementById("tabBack").onclick = () => {
      if (!item.image_back) {
        closeModal("infoModal");
        requestAssetGeneration(item, "back");
        return;
      }
      modalAssetSide = "back";
      renderInfoModalContent();
    };

    document.getElementById("tabGif").onclick = () => {
      if (!item.animation_gif) {
        closeModal("infoModal");
        requestAssetGeneration(item, "gif");
        return;
      }
      modalAssetSide = "gif";
      renderInfoModalContent();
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
      renderDeck();
      if (currentPage === "matches") renderMatches();
      renderInfoModalContent();
    };
    document.getElementById("upBack").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.image_back = URL.createObjectURL(f);
      modalAssetSide = "back";
      renderDeck();
      if (currentPage === "matches") renderMatches();
      renderInfoModalContent();
    };
    document.getElementById("upGif").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      item.animation_gif = URL.createObjectURL(f);
      modalAssetSide = "gif";
      renderDeck();
      if (currentPage === "matches") renderMatches();
      renderInfoModalContent();
    };
  }

  // Swipe tactile horizontal en boucle sur la fiche (i) ET la Lightbox
  function bindHorizontalSwipe(el, onLeft, onRight) {
    let sx = 0, sy = 0;
    el.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });

    el.addEventListener("touchend", (e) => {
      if (!sx || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      sx = 0; sy = 0;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) onLeft();
        else onRight();
      }
    }, { passive: true });
  }

  bindHorizontalSwipe(document.getElementById("infoSheet"), () => {
    if (!modalEditMode) stepModalCreature(1);
  }, () => {
    if (!modalEditMode) stepModalCreature(-1);
  });

  bindHorizontalSwipe(document.getElementById("lightboxStage"), () => stepModalCreature(1), () => stepModalCreature(-1));

  /* =========================================================
     INIT DES SÉLECTEURS (TYPES & PARENTS FUSION)
     ========================================================= */
  const typeSelect = document.getElementById("matchTypeFilter");
  ALL_TYPES.forEach(t => {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    typeSelect.appendChild(opt);
  });

  const selA = document.getElementById("fusionParentA");
  const selB = document.getElementById("fusionParentB");
  POPULAR_PARENTS.forEach((p, i) => {
    const o1 = document.createElement("option");
    o1.value = p; o1.textContent = p;
    selA.appendChild(o1);
    const o2 = document.createElement("option");
    o2.value = p; o2.textContent = p;
    if (i === 1) o2.selected = true;
    selB.appendChild(o2);
  });

  document.getElementById("fusionTabManual").onclick = () => {
    fusionMode = "manual";
    document.getElementById("fusionTabManual").classList.add("active");
    document.getElementById("fusionTabRandom").classList.remove("active");
    document.getElementById("fusionManualBox").hidden = false;
    document.getElementById("fusionRandomBox").hidden = true;
  };

  document.getElementById("fusionTabRandom").onclick = () => {
    fusionMode = "random";
    document.getElementById("fusionTabRandom").classList.add("active");
    document.getElementById("fusionTabManual").classList.remove("active");
    document.getElementById("fusionManualBox").hidden = true;
    document.getElementById("fusionRandomBox").hidden = false;
  };

  document.getElementById("launchFusionBtn").onclick = () => {
    if (!window.GitHubBridge.isConfigured()) {
      closeModal("fusionModal");
      openModal("settingsModal");
      return showToast("⚙ Renseigne d'abord ton token GitHub");
    }

    let payload = { mode: fusionMode };
    let msg = "";
    let cost = "";

    if (fusionMode === "manual") {
      const pa = selA.value;
      const pb = selB.value;
      if (pa === pb) return showToast("⚠ Choisis deux parents différents");
      payload = { mode: "manual", parent_a: pa, parent_b: pb, count: 1 };
      msg = `Générer la fusion ${pa} × ${pb} (PNG 3D transparent + stats + 12 attaques PokéAPI) ?`;
      cost = "💰 Coût API estimé : ~0,04 € (1 image 3D 1K + texte JSON)";
    } else {
      const cnt = Math.max(1, Math.min(3, Number(document.getElementById("fusionCount").value) || 3));
      payload = { mode: "random", count: cnt };
      msg = `Générer une série de ${cnt} fusion(s) aléatoire(s) (PNG 3D + stats + 12 attaques) ?`;
      cost = `💰 Coût API estimé : ~${(cnt * 0.04).toFixed(2).replace(".", ",")} €`;
    }

    closeModal("fusionModal");
    openConfirm("Lancer la fusion IA ?", msg, cost, async () => {
      const curAll = getAllCreatures();
      const initialCount = curAll.length;
      const initialIds = new Set(curAll.map(x => x && x.id).filter(Boolean));
      const jobId = `fusion-${Date.now()}`;
      startTrackedJob(
        jobId,
        fusionMode === "manual" ? `Fusion ${payload.parent_a} × ${payload.parent_b}...` : `Génération de la série (${payload.count} fusions)...`,
        "fusion",
        { initialCount, initialIds, count: payload.count || 1 }
      );
      const res = await window.GitHubBridge.dispatch("pokinder_generate_custom", payload);
      if (!res.ok) {
        activeJobs.delete(`${jobId}:fusion`);
        updateProgressBanner();
        showToast(`⚠ Erreur GitHub (${res.reason || res.status || "échec dispatch"})`);
      } else {
        showToast("🚀 Lancé dans Actions Mobile (pokinder_generate_custom) ! Arrivée auto...");
      }
    });
  };

  // Navigation & Controls
  genProgressBanner.style.cursor = "pointer";
  genProgressBanner.title = "Cliquer pour vérifier immédiatement l'avancement";
  genProgressBanner.onclick = () => {
    showToast("🔄 Vérification en cours sur GitHub...");
    checkJobsCompletion();
  };
  if (replayAllBtn) replayAllBtn.onclick = () => handleReplayAllClick();
  document.getElementById("replayDemoBtn").onclick = () => {
    closeModal("replayModal");
    startReplayAll("demo");
  };
  document.getElementById("replaySyncBtn").onclick = () => {
    closeModal("replayModal");
    startReplayAll("sync");
  };
  document.getElementById("openFusionBtn").onclick = () => openModal("fusionModal");
  installPwaBtn.onclick = triggerPwaInstall;
  settingsInstallPwaBtn.onclick = triggerPwaInstall;
  document.getElementById("navHomeBtn").onclick = () => switchPage("swipe");
  document.getElementById("backToSwipeBtn").onclick = () => switchPage("swipe");
  toggleMatchesBtn.onclick = () => switchPage(currentPage === "matches" ? "swipe" : "matches");

  document.getElementById("infoPrevBtn").onclick = () => stepModalCreature(-1);
  document.getElementById("infoNextBtn").onclick = () => stepModalCreature(1);
  document.getElementById("lbPrevBtn").onclick = () => stepModalCreature(-1);
  document.getElementById("lbNextBtn").onclick = () => stepModalCreature(1);
  document.getElementById("closeLightboxBtn").onclick = closeLightbox;
  lightboxModal.addEventListener("click", (e) => {
    if (e.target === lightboxModal || e.target === document.getElementById("lightboxStage")) closeLightbox();
  });

  document.querySelectorAll("#lightboxControls .lb-tab").forEach(btn => {
    btn.onclick = () => {
      if (btn.disabled) return;
      modalAssetSide = btn.dataset.lbAsset;
      renderLightbox();
      renderInfoModalContent();
    };
  });

  document.getElementById("matchSearchInput").oninput = (e) => {
    currentSearch = e.target.value;
    renderMatches();
  };
  typeSelect.onchange = (e) => {
    currentTypeFilter = e.target.value;
    renderMatches();
  };
  document.getElementById("matchSortSelect").onchange = (e) => {
    currentSort = e.target.value;
    renderMatches();
  };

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
      if (replaySessionMode !== "demo") {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      }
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
    if (!e.key) return;
    if (lightboxModal.classList.contains("open")) {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepModalCreature(-1);
      else if (e.key === "ArrowRight") stepModalCreature(1);
      return;
    }
    if (document.getElementById("infoModal").classList.contains("open")) {
      if (modalEditMode) return;
      if (e.key === "ArrowLeft") stepModalCreature(-1);
      else if (e.key === "ArrowRight") stepModalCreature(1);
      else if (e.key === "Escape") closeModal("infoModal");
      return;
    }
    if (document.querySelector(".modal-backdrop.open") || currentPage !== "swipe") return;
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
