(() => {
  const POPULAR_PARENTS = (Array.isArray(window.POKINDER_POPULAR_PARENTS) && window.POKINDER_POPULAR_PARENTS.length) ? window.POKINDER_POPULAR_PARENTS : ["Dracaufeu", "Ectoplasma", "Pikachu", "Mewtwo"];

  // Table complète des 18 types Pokémon (défenseur -> multiplicateurs par attaquant)
  const ALL_TYPES = [
    "Normal", "Feu", "Eau", "Électrik", "Plante", "Glace", "Combat", "Poison", "Sol",
    "Vol", "Psy", "Insecte", "Roche", "Spectre", "Dragon", "Ténèbres", "Acier", "Fée"
  ];

  const POKEMON_DEX_IDS = (window.POKINDER_DEX_IDS && Object.keys(window.POKINDER_DEX_IDS).length) ? window.POKINDER_DEX_IDS : { "Dracaufeu": 6, "Ectoplasma": 94, "Pikachu": 25, "Mewtwo": 150 };
  const POKEMON_GEN_MAP = window.POKINDER_GEN_MAP || {};

  function getPokeApiArtworkUrl(name) {
    const id = POKEMON_DEX_IDS[name];
    if (!id) return "";
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  }

  // File d'attente séquentielle pour espacer les dispatches GitHub lors des swipes rapides
  let ghDispatchChain = Promise.resolve();
  function enqueueGitHubDispatch(eventType, payload) {
    ghDispatchChain = ghDispatchChain
      .then(() => window.GitHubBridge.dispatch(eventType, payload))
      .then((res) => new Promise(resolve => setTimeout(() => resolve(res), 650)))
      .catch(() => ({ ok: false }));
    return ghDispatchChain;
  }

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
  let superlikes = JSON.parse(localStorage.getItem("pokinder_superlikes") || "[]");
  let remoteHistory = [];
  let sharedCatalogMap = new Map(); // Catalogue commun en lecture (v3.0.0)
  let currentView = "studio"; // studio | arena | stats
  let currentPage = "swipe"; // swipe | matches
  let currentFilter = "superliked";
  let currentSearch = "";
  let currentTypeFilter = "";
  let currentSort = "recent";

  // Navigation en boucle dans la fiche (i) & Lightbox
  let modalList = [];
  let modalIndex = 0;
  let modalAssetSide = "front"; // front | back | gif
  let modalEditMode = false;

  // Fusion modal mode
  let fusionMode = "manual"; // manual | random
  let specialFormMode = null; // null | "mega" | "alola"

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
  const guestModeBanner = document.getElementById("guestModeBanner");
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

  const APP_VERSION = window.POKINDER_VERSION || "3.2.5";
  let swReloadTriggered = false;
  let swipeCycleEnabled = localStorage.getItem("pokinder_swipe_cycle") !== "off";
  let videoSoundEnabled = localStorage.getItem("pokinder_sound_enabled") !== "off";
  let swipeCycleTimer = null;
  let swipeCycleRunId = 0;
  let tcgManualFlipPaused = false;

  async function purgeAllCachesAndReload(targetVersion = null) {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      }
    } catch { /* ignore */ }
    const vTag = targetVersion || String(Date.now());
    const u = new URL(window.location.href);
    u.searchParams.set("_v", vTag);
    u.searchParams.set("_t", String(Date.now()));
    window.location.replace(u.toString());
  }

  async function checkForAppUpdate(silent = true) {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const meta = await res.json();
      const remoteVersion = meta && String(meta.version || "").trim();
      if (remoteVersion && remoteVersion !== APP_VERSION) {
        if (sessionStorage.getItem("pokinder_reloaded_for") === remoteVersion) return;
        sessionStorage.setItem("pokinder_reloaded_for", remoteVersion);
        if (!silent) showToast(`🚀 Nouvelle version v${remoteVersion} — mise à jour...`);
        await purgeAllCachesAndReload(remoteVersion);
      }
    } catch { /* hors-ligne */ }
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(`./sw.js?v=${APP_VERSION}`, { updateViaCache: "none" })
        .then((reg) => {
          reg.update().catch(() => {});
          if (reg.waiting) reg.waiting.postMessage("SKIP_WAITING");
          reg.addEventListener("updatefound", () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener("statechange", () => {
              if (nw.state === "installed" && navigator.serviceWorker.controller) {
                nw.postMessage("SKIP_WAITING");
              }
            });
          });
        })
        .catch(() => {});
    });

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swReloadTriggered) return;
      if (sessionStorage.getItem("pokinder_sw_reloaded") === APP_VERSION) return;
      swReloadTriggered = true;
      sessionStorage.setItem("pokinder_sw_reloaded", APP_VERSION);
      window.location.reload();
    });
  }

  // Vérification automatique de nouvelle version au démarrage et au retour premier plan
  checkForAppUpdate(true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkForAppUpdate(true);
  });

  function refreshPwaUi() {
    if (isStandalone) {
      installPwaBtn.classList.add("is-installed");
      installPwaBtn.hidden = true;
      installPwaBtn.title = "Pokinder est déjà installé en PWA ✓";
      if (pwaStatusText) pwaStatusText.textContent = "Pokinder tourne déjà en mode application (PWA) ✓";
      if (settingsInstallPwaBtn) settingsInstallPwaBtn.textContent = "Installée ✓";
    }
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;
    if (!isStandalone) {
      installPwaBtn.hidden = false;
      installPwaBtn.style.display = "grid";
    }
  });

  window.addEventListener("appinstalled", () => {
    deferredPwaPrompt = null;
    installPwaBtn.classList.add("is-installed");
    installPwaBtn.hidden = true;
    if (pwaStatusText) pwaStatusText.textContent = "Pokinder tourne déjà en mode application (PWA) ✓";
    if (settingsInstallPwaBtn) settingsInstallPwaBtn.textContent = "Installée ✓";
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

  function computeRating100(stats) {
    const bst = sumStats(stats);
    if (!bst) return 50;
    const norm = Math.max(0, Math.min(1, (bst - 250) / (650 - 250)));
    const curved = Math.pow(norm, 0.78) * 100;
    return Math.max(1, Math.min(99, Math.round(curved)));
  }

  function triggerSuperLikeWahou() {
    try { navigator.vibrate?.([18, 28, 42]); } catch { /* ignore */ }
    const layer = document.createElement("div");
    layer.className = "superlike-wahou-layer";
    layer.innerHTML = `<div class="wahou-shockwave"></div>`;

    const glyphs = ["🌟", "✨", "⭐", "✦", "💫"];
    const count = 20;
    for (let i = 0; i < count; i++) {
      const star = document.createElement("span");
      star.className = "wahou-star";
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 110 + Math.random() * 165;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 40;
      const sx = 46 + (Math.random() - 0.5) * 16;
      const sy = 44 + (Math.random() - 0.5) * 14;
      const sz = 16 + Math.round(Math.random() * 16);
      const dur = 760 + Math.round(Math.random() * 440);
      const rot = (Math.random() > 0.5 ? 1 : -1) * (140 + Math.round(Math.random() * 220));

      star.textContent = glyphs[i % glyphs.length];
      star.style.setProperty("--sx", `${sx}%`);
      star.style.setProperty("--sy", `${sy}%`);
      star.style.setProperty("--tx", `${tx.toFixed(0)}px`);
      star.style.setProperty("--ty", `${ty.toFixed(0)}px`);
      star.style.setProperty("--sz", `${sz}px`);
      star.style.setProperty("--dur", `${dur}ms`);
      star.style.setProperty("--rot", `${rot}deg`);
      layer.appendChild(star);
    }

    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1350);
  }


  function isMegaCreature(c) {
    if (!c) return false;
    const parents = Array.isArray(c.parents) ? c.parents : [];
    if (parents.length >= 2 && parents[0] && String(parents[0]).trim().toLowerCase() === String(parents[1]).trim().toLowerCase()) {
      return true;
    }
    if (parents.some(p => /^m[eé]ga$/i.test(String(p || "").trim()))) return true;
    return /^m[eé]ga[\s-]/i.test(String(c.name || "").trim());
  }

  function isAlolaCreature(c) {
    if (!c) return false;
    const parents = Array.isArray(c.parents) ? c.parents : [];
    if (parents.some(p => /^alola$/i.test(String(p || "").trim()))) return true;
    return /alola/i.test(String(c.name || "").trim());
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
  const localVideoBlobUrls = new Set();

  function isVideoAsset(url) {
    if (!url || typeof url !== "string") return false;
    if (localVideoBlobUrls.has(url)) return true;
    const clean = url.split("?")[0].split("#")[0].toLowerCase();
    return /\.(mp4|webm|mov|m4v|ogv)$/.test(clean);
  }

  function isVideoFile(file) {
    if (!file) return false;
    if (file.type && file.type.toLowerCase().startsWith("video/")) return true;
    return /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name || "");
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        const idx = res.indexOf(",");
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error("Lecture fichier impossible"));
      reader.readAsDataURL(file);
    });
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(bin);
  }

  function slugifyName(name) {
    return String(name || "fusion")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "fusion";
  }

  function extractJsonCardsFromText(rawText) {
    let text = String(rawText || "").trim();
    if (!text) return { ok: false, error: "Colle le JSON ou sélectionne un fichier .json." };

    // Retirer d'éventuelles balises markdown ```json ... ```
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      text = fenceMatch[1].trim();
    }

    // Extraire le bloc JSON principal si entouré de texte de chat
    if (!text.startsWith("{") && !text.startsWith("[")) {
      const firstObj = text.indexOf("{");
      const firstArr = text.indexOf("[");
      let start = -1;
      let endChar = "}";
      if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
        start = firstArr;
        endChar = "]";
      } else if (firstObj !== -1) {
        start = firstObj;
        endChar = "}";
      }
      if (start !== -1) {
        const end = text.lastIndexOf(endChar);
        if (end > start) text = text.slice(start, end + 1);
      }
    }

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: `JSON invalide : ${e.message}` };
    }

    const list = Array.isArray(parsed) ? parsed : [parsed];
    const validCards = list.filter(x => x && typeof x === "object" && typeof x.name === "string" && x.name.trim());
    if (!validCards.length) {
      return { ok: false, error: "Aucune fiche Pokémon valide détectée (champ \"name\" manquant)." };
    }
    return { ok: true, cards: validCards };
  }

  async function uploadFileToGitHub(repoPath, base64Content, commitMsg) {
    if (!window.GitHubBridge || !window.GitHubBridge.isConfigured()) {
      return { ok: false, reason: "Token GitHub non configuré" };
    }
    const cfg = window.GitHubBridge.getConfig();
    if (!cfg || !cfg.repo || !cfg.token) {
      return { ok: false, reason: "Configuration GitHub incomplète" };
    }
    const cleanPath = repoPath.replace(/^\.\//, "");
    const url = `https://api.github.com/repos/${cfg.repo}/contents/${cleanPath}`;
    const headers = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    };

    let existingSha = null;
    try {
      const checkRes = await fetch(`${url}?ref=main`, { headers, cache: "no-store" });
      if (checkRes.ok) {
        const meta = await checkRes.json();
        existingSha = meta && meta.sha ? meta.sha : null;
      }
    } catch { /* nouveau fichier */ }

    const body = {
      message: commitMsg,
      content: base64Content,
      branch: "main"
    };
    if (existingSha) body.sha = existingSha;

    const putRes = await fetch(url, {
      method: "PUT",
      headers,
      body: JSON.stringify(body)
    });
    if (!putRes.ok) {
      let detail = `HTTP ${putRes.status}`;
      try {
        const errJson = await putRes.json();
        if (errJson && errJson.message) detail = `${putRes.status} (${errJson.message})`;
      } catch { /* ignore */ }
      return { ok: false, reason: detail };
    }
    return { ok: true };
  }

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

  async function ensureLiveAssetUrl(url, forceRaw = false) {
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
    const clean = url.split("?")[0];
    if (!clean.startsWith("./")) return withCacheBust(clean);
    if (forceRaw) {
      rawAssetOverrides.delete(clean);
      return withCacheBust(clean, true);
    }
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
      fusion: "pokinder_generate_custom",
      replay: "pokinder_replay_all",
      import: "pokinder_import_asset",
      import_pokemon: "pokinder_import_pokemon"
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
    const estTotal = firstJob.kind === "gif" ? 85 : (firstJob.kind === "fusion" ? 45 * fusionCnt : (firstJob.kind === "replay" ? 20 : ((firstJob.kind === "import" || firstJob.kind === "import_pokemon") ? 40 : 55)));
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
      let changedAny = false;

      // Suivi dédié du Reset complet (ne pas écraser le deck local avec l'ancien pending vide tant que GitHub n'a pas fini)
      const replayJob = activeJobs.get("global:replay");
      if (replayJob) {
        try {
          const [remPending, remApproved] = await Promise.all([
            fetchJsonDirect("./data/pending.json"),
            fetchJsonDirect("./data/approved.json").catch(() => [])
          ]);
          const expectedMin = Math.max(1, (replayJob.expectedCount || 1) - historyStack.length);
          const pendingReady = Array.isArray(remPending) && remPending.length >= expectedMin;
          const approvedCleared = Array.isArray(remApproved) && remApproved.length <= historyStack.length;
          if (pendingReady && approvedCleared) {
            activeJobs.delete("global:replay");
            replayBackup = [];
            changedAny = true;
            await fetchAllRemoteData(true);
            showToast(`✅ Reset complet enregistré sur GitHub (${remPending.length} Pokémon dans pending.json) !`);
          } else if (Date.now() - replayJob.startedAt > 12000) {
            const failureReason = await checkLatestActionFailure(replayJob);
            if (failureReason) {
              activeJobs.delete("global:replay");
              changedAny = true;
              showToast(`❌ Échec du reset GitHub (${failureReason}) — vérifie l'onglet Actions`);
            }
          }
        } catch { /* attente prochain poll */ }
      }

      // Suivi dédié des imports complets de Pokémon (ne pas écraser l'aperçu local tant que GitHub n'a pas commité)
      for (const [key, job] of Array.from(activeJobs.entries())) {
        if (job.kind !== "import_pokemon") continue;
        try {
          const targetFile = job.targetStatus === "approved" ? "./data/approved.json" : "./data/pending.json";
          const remList = await fetchJsonDirect(targetFile);
          const found = Array.isArray(remList) ? remList.find(x => x && x.id === job.cardId) : null;
          if (found && found.image_front && !String(found.image_front).startsWith("blob:")) {
            const liveFront = await ensureLiveAssetUrl(found.image_front);
            const liveBack = found.image_back ? await ensureLiveAssetUrl(found.image_back) : null;
            const liveGif = found.animation_gif ? await ensureLiveAssetUrl(found.animation_gif) : null;
            const updatedCard = {
              ...found,
              status: job.targetStatus === "approved" ? "approved" : "pending",
              image_front: liveFront,
              image_back: liveBack,
              animation_gif: liveGif
            };
            if (job.targetStatus === "approved") {
              approved = [updatedCard, ...approved.filter(x => x.id !== found.id)];
              localStorage.setItem("pokinder_approved", JSON.stringify(approved));
            } else {
              const idxInDeck = deck.findIndex(x => x && x.id === found.id);
              if (idxInDeck >= 0) deck[idxInDeck] = updatedCard;
              else deck.unshift(updatedCard);
            }
            remoteHistory = [updatedCard, ...remoteHistory.filter(x => x.id !== found.id)];
            activeJobs.delete(key);
            changedAny = true;
            showToast(`✅ ${found.name} importé et détouré sur GitHub !`);
            continue;
          }
          if (Date.now() - job.startedAt > 12000) {
            const failureReason = await checkLatestActionFailure(job);
            if (failureReason) {
              activeJobs.delete(key);
              changedAny = true;
              showToast(`❌ Échec de l'import GitHub (${failureReason}) — vérifie l'onglet Actions`);
            }
          }
        } catch { /* attente prochain poll */ }
      }

      const hasOtherJobs = Array.from(activeJobs.values()).some(j => j.kind !== "replay" && j.kind !== "import_pokemon");
      if (hasOtherJobs) {
        const prevCount = getAllCreatures().length;
        await fetchAllRemoteData(true);
        const all = getAllCreatures();

        for (const [key, job] of Array.from(activeJobs.entries())) {
          if (job.kind === "replay" || job.kind === "import_pokemon") continue;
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
        } else if (job.kind === "import") {
          const found = all.find(x => x.id === job.cardId);
          const targetField = job.targetKind === "front" ? "image_front" : (job.targetKind === "back" ? "image_back" : "animation_gif");
          const curRawVal = found ? String(found[`_raw_${targetField}`] || "") : "";
          const ready = Boolean(found && curRawVal && !curRawVal.startsWith("blob:") && curRawVal !== job.prevVal);
          if (ready) {
            const liveUrl = await ensureLiveAssetUrl(curRawVal, true);
            [deck, approved, remoteHistory, replayBackup, modalList].forEach(col => {
              if (!Array.isArray(col)) return;
              col.forEach(x => {
                if (x && x.id === found.id) {
                  x[`_raw_${targetField}`] = curRawVal;
                  x[targetField] = liveUrl;
                }
              });
            });
            activeJobs.delete(key);
            changedAny = true;
            showToast(`✅ Import ${job.targetKind.toUpperCase()} enregistré sur GitHub pour ${found.name} !`);
            continue;
          }
          if (Date.now() - job.startedAt > 15000) {
            const failureReason = await checkWorkflowRunFailure(job);
            if (failureReason) {
              activeJobs.delete(key);
              changedAny = true;
              showToast(`❌ Échec de l'import ${job.targetKind.toUpperCase()} (${failureReason})`);
              continue;
            }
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

  function refreshGatewayUi() {
    const hasGw = window.GitHubBridge.isConfigured();
    if (guestModeBanner) guestModeBanner.hidden = hasGw;
    const launchBtn = document.getElementById("launchFusionBtn");
    const copyFusionBtn = document.getElementById("copyFusionPromptBtn");
    const fusionDesc = document.getElementById("fusionModalDesc");
    if (launchBtn) launchBtn.hidden = !hasGw;
    if (copyFusionBtn) {
      copyFusionBtn.classList.toggle("primary-btn", !hasGw);
      copyFusionBtn.classList.toggle("ghost-btn", hasGw);
    }
    if (fusionDesc) {
      fusionDesc.textContent = hasGw
        ? "Déclenche GitHub Actions ou copie le Master Prompt pour créer tes propres fusions dans Gemini / ton IA préférée, puis importe-les ici."
        : "Mode Prompt-First : copie le Master Prompt (série aléatoire ou 2 parents) dans Gemini / ton IA préférée, puis importe directement la fiche et l'image ici !";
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
    refreshGatewayUi();
  }

  function preserveActiveImportPreview(cardId, field, remoteUrl) {
    const job = activeJobs.get(`${cardId}:import`);
    if (job && job.localBlobUrl) {
      const targetField = job.targetKind === "front" ? "image_front" : (job.targetKind === "back" ? "image_back" : "animation_gif");
      if (targetField === field) return job.localBlobUrl;
    }
    return remoteUrl;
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
            _raw_image_front: item.image_front || "",
            _raw_image_back: item.image_back || "",
            _raw_animation_gif: item.animation_gif || "",
            image_front: preserveActiveImportPreview(item.id, "image_front", withCacheBust(item.image_front)),
            image_back: preserveActiveImportPreview(item.id, "image_back", item.image_back ? withCacheBust(item.image_back) : null),
            animation_gif: preserveActiveImportPreview(item.id, "animation_gif", item.animation_gif ? withCacheBust(item.animation_gif) : null)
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
              _raw_image_front: x.image_front || "",
              _raw_image_back: x.image_back || "",
              _raw_animation_gif: x.animation_gif || "",
              image_front: preserveActiveImportPreview(x.id, "image_front", withCacheBust(x.image_front)),
              image_back: preserveActiveImportPreview(x.id, "image_back", x.image_back ? withCacheBust(x.image_back) : null),
              animation_gif: preserveActiveImportPreview(x.id, "animation_gif", x.animation_gif ? withCacheBust(x.animation_gif) : null)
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

    try {
      const remoteSuper = await fetchJsonDirect("./data/superlikes.json");
      if (Array.isArray(remoteSuper)) {
        const sMap = new Map();
        remoteSuper.forEach(x => {
          if (x && x.id) {
            sMap.set(x.id, {
              ...x,
              status: "approved",
              super_liked: true,
              _raw_image_front: x.image_front || "",
              _raw_image_back: x.image_back || "",
              _raw_animation_gif: x.animation_gif || "",
              image_front: preserveActiveImportPreview(x.id, "image_front", withCacheBust(x.image_front)),
              image_back: preserveActiveImportPreview(x.id, "image_back", x.image_back ? withCacheBust(x.image_back) : null),
              animation_gif: preserveActiveImportPreview(x.id, "animation_gif", x.animation_gif ? withCacheBust(x.animation_gif) : null)
            });
          }
        });
        superlikes = Array.from(sMap.values());
        localStorage.setItem("pokinder_superlikes", JSON.stringify(superlikes));
      }
    } catch { /* optionnel */ }

    const superIdSet = new Set(superlikes.map(x => x && x.id).filter(Boolean));
    approved.forEach(x => { if (x && superIdSet.has(x.id)) x.super_liked = true; });
    superlikes.forEach(x => {
      if (x && x.id && !approved.some(a => a.id === x.id)) {
        approved.unshift({ ...x, status: "approved", super_liked: true });
      }
    });

    // Appliquer les cartes holo sauvegardées en local si pas encore synchronisées sur GitHub
    try {
      const localTcg = JSON.parse(localStorage.getItem("pokinder_tcg_cards") || "{}");
      if (localTcg && typeof localTcg === "object") {
        [deck, approved, remoteHistory].forEach(col => {
          col.forEach(x => {
            if (x && x.id && !x.tcg_card && localTcg[x.id]) {
              x.tcg_card = localTcg[x.id];
            }
          });
        });
      }
    } catch { /* ignore */ }

    // V3.2.5 : Alimenter le catalogue commun puis appliquer le profil actif isolé
    sharedCatalogMap = new Map();
    [...deck, ...approved, ...superlikes, ...remoteHistory].forEach(x => {
      if (x && x.id && !sharedCatalogMap.has(x.id)) {
        sharedCatalogMap.set(x.id, { ...x });
      }
    });
    if (typeof applyActiveProfileToCatalog === "function") {
      applyActiveProfileToCatalog();
    }
  }

  async function loadDeck(notify = false) {
    replaySessionMode = null;
    replayBackup = [];
    if (!deck.length && deckStage) {
      deckStage.innerHTML = `
        <div class="deck-loading-state">
          <div class="deck-spinner" aria-hidden="true"></div>
          <span>Chargement du Pokédex...</span>
        </div>`;
    }
    await fetchAllRemoteData(false);
    historyStack = [];
    renderDeck();
    if (currentPage === "matches") renderMatches();
    updateCounters();
    if (notify) showToast(`🔄 Synchronisé (${deck.length} en attente, ${approved.length} validés)`);
  }

  function getAllCreatures() {
    const superIdSet = new Set(superlikes.map(x => x && x.id).filter(Boolean));
    const map = new Map();
    approved.forEach(x => map.set(x.id, { ...x, status: "approved", super_liked: Boolean(x.super_liked || superIdSet.has(x.id)) }));
    superlikes.forEach(x => {
      if (x && x.id && !map.has(x.id)) map.set(x.id, { ...x, status: "approved", super_liked: true });
    });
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

  async function startReplayAll(mode = "demo") {
    const all = getAllCreatures();
    if (!all.length) {
      return showToast("Aucune créature en base à rejouer");
    }

    replayBackup = all.map(x => ({ ...x }));
    replaySessionMode = mode;
    historyStack = [];
    currentView = "studio";

    const shuffled = shuffleCreatures(all).map(x => {
      const copy = { ...x, status: "pending" };
      delete copy.approved_at;
      return copy;
    });
    deck = shuffled;
    approved = [];
    superlikes = [];

    if (mode === "demo") {
      // Partie toute fraîche en local (sans toucher GitHub ni localStorage)
      remoteHistory = [];
      showToast(`🎮 Rejouer All (Démo) : ${deck.length} Pokémon prêts à être choisis !`);
      switchPage("swipe");
      updateCounters();
      renderDeck();
      return;
    }

    // Mode "sync" : Reset complet local + GitHub (pending.json rempli de tous les Pokémon, approved.json vidé)
    remoteHistory = shuffled.map(x => ({ ...x, status: "pending" }));
    localStorage.setItem("pokinder_approved", "[]");
    localStorage.setItem("pokinder_superlikes", "[]");
    switchPage("swipe");
    updateCounters();
    renderDeck();

    if (window.GitHubBridge.isConfigured()) {
      const order = shuffled.length <= 250 ? shuffled.map(x => x.id) : [];
      startTrackedJob("global", `Reset complet sur GitHub (${shuffled.length} Pokémon)...`, "replay", {
        expectedCount: shuffled.length
      });
      const res = await window.GitHubBridge.dispatch("pokinder_replay_all", { order });
      if (!res.ok) {
        activeJobs.delete("global:replay");
        updateProgressBanner();
        showToast(`⚠ Reset local OK, mais erreur GitHub (${res.reason || "échec"})`);
      } else {
        showToast(`🔄 Reset complet envoyé sur GitHub : ${shuffled.length} Pokémon → pending.json, validés à 0 !`);
      }
    } else {
      showToast(`🔄 Reset local : ${deck.length} Pokémon dans le deck (configure GitHub pour sauvegarder)`);
    }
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
      if (currentFilter === "superliked" && !c.super_liked) return false;
      if (currentFilter === "mega" && !isMegaCreature(c)) return false;
      if (currentFilter === "alola" && !isAlolaCreature(c)) return false;
      if (currentFilter === "ready" && !isPokefightReady(c)) return false;
      if (currentFilter === "approved" && c.status !== "approved") return false;
      if (currentFilter === "pending" && c.status !== "pending") return false;
      if (currentFilter === "rejected" && c.status !== "rejected") return false;
      if (currentFilter === "incomplete" && (c.image_back && c.animation_gif)) return false;
      if (currentFilter === "missing_media" && (c.image_back && c.animation_gif)) return false;
      if (currentTypeFilter && !(c.types || []).includes(currentTypeFilter)) return false;
      if (q) {
        const hay = `${c.name || ""} ${(c.parents || []).join(" ")} ${(c.types || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (currentSort === "note") {
        const diff = computeRating100(b.stats) - computeRating100(a.stats);
        if (diff !== 0) return diff;
        return sumStats(b.stats) - sumStats(a.stats);
      }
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
    const nowIso = new Date().toISOString();

    if (newStatus === "superliked") {
      const entry = {
        ...item,
        status: "approved",
        super_liked: true,
        super_liked_at: nowIso,
        approved_at: item.approved_at || nowIso
      };
      approved = [entry, ...approved.filter(x => x.id !== item.id)];
      superlikes = [entry, ...superlikes.filter(x => x.id !== item.id)];
      remoteHistory = remoteHistory.filter(x => x.id !== item.id);
      if (!isDemoReplay) {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
        localStorage.setItem("pokinder_superlikes", JSON.stringify(superlikes));
      }
      if (typeof recordProfileAction === "function" && !isDemoReplay) recordProfileAction(item.id, "superlike");
      triggerSuperLikeWahou();
      showToast(isDemoReplay ? `🌟 Super Like sur ${item.name} !` : `🌟 ${item.name} — Super Like + Matchs !`);
      if (!isDemoReplay && window.GitHubBridge.isConfigured()) {
        enqueueGitHubDispatch("pokinder_superlike", { id: item.id, name: item.name });
      }
    } else if (newStatus === "approved") {
      const wasSuper = Boolean(item.super_liked || superlikes.some(x => x.id === item.id));
      const entry = { ...item, status: "approved", super_liked: wasSuper, approved_at: nowIso };
      approved = [entry, ...approved.filter(x => x.id !== item.id)];
      remoteHistory = remoteHistory.filter(x => x.id !== item.id);
      if (!isDemoReplay) {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      }
      if (typeof recordProfileAction === "function" && !isDemoReplay) recordProfileAction(item.id, "like");
      showToast(isDemoReplay ? `💚 Match avec ${item.name} !` : `💚 ${item.name} passé en Validé !`);
      if (!isDemoReplay && window.GitHubBridge.isConfigured()) {
        enqueueGitHubDispatch("pokinder_approve", { id: item.id, name: item.name });
      }
    } else {
      const entry = { ...item, status: "rejected", super_liked: false };
      delete entry.super_liked_at;
      approved = approved.filter(x => x.id !== item.id);
      superlikes = superlikes.filter(x => x.id !== item.id);
      remoteHistory = [entry, ...remoteHistory.filter(x => x.id !== item.id)];
      if (!isDemoReplay) {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
        localStorage.setItem("pokinder_superlikes", JSON.stringify(superlikes));
      }
      if (typeof recordProfileAction === "function" && !isDemoReplay) recordProfileAction(item.id, "dislike");
      showToast(isDemoReplay ? `✖ ${item.name} passé` : `✖ ${item.name} passé en Rejeté`);
      if (!isDemoReplay && window.GitHubBridge.isConfigured()) {
        enqueueGitHubDispatch("pokinder_reject", { id: item.id, name: item.name });
      }
    }

    updateCounters();
    renderDeck();
    if (currentPage === "matches") renderMatches();
  }

  function requestPermanentDelete(item) {
    if (!item || !item.id) return;
    const title = `Supprimer définitivement ${item.name} ?`;
    const msg = `${item.name} disparaîtra totalement de Pokinder (Deck, Matchs, Super Likes et Historique) et sera archivé dans delete.json (inaccessible depuis l'appli).`;
    const cost = "⚠ Action irréversible dans l'application (sauvegarde de secours dans delete.json)";

    openConfirm(title, msg, cost, async () => {
      const okSecond = window.confirm(`Dernière confirmation : supprimer définitivement "${item.name}" de Pokinder ?`);
      if (!okSecond) return;

      const cid = item.id;
      deck = deck.filter(x => x && x.id !== cid);
      approved = approved.filter(x => x && x.id !== cid);
      superlikes = superlikes.filter(x => x && x.id !== cid);
      remoteHistory = remoteHistory.filter(x => x && x.id !== cid);
      replayBackup = replayBackup.filter(x => x && x.id !== cid);
      historyStack = historyStack.filter(h => h && h.item && h.item.id !== cid);
      modalList = modalList.filter(x => x && x.id !== cid);

      if (replaySessionMode !== "demo") {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
        localStorage.setItem("pokinder_superlikes", JSON.stringify(superlikes));
      }

      closeModal("infoModal");
      closeLightbox();
      updateCounters();
      renderDeck();
      if (currentPage === "matches") renderMatches();

      if (replaySessionMode !== "demo" && window.GitHubBridge.isConfigured()) {
        const res = await window.GitHubBridge.dispatch("pokinder_delete_pokemon", { id: cid, name: item.name });
        if (res.ok) {
          showToast(`🗑 ${item.name} supprimé définitivement (archivé dans delete.json)`);
        } else {
          showToast(`⚠ Retiré en local, mais erreur GitHub (${res.reason || "échec"})`);
        }
      } else {
        showToast(`🗑 ${item.name} retiré de la session locale`);
      }
    });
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
    if (page === "matches") {
      stopActiveCry();
      renderMatches();
    } else if (page === "swipe" && deck[0]) {
      triggerAutoCryFor(deck[0], "swipe");
    }
  }

  function openConfirm(title, message, costText, onConfirm) {
    document.getElementById("confirmTitle").textContent = title;
    document.getElementById("confirmMessage").textContent = message;
    document.getElementById("confirmCost").textContent = costText;
    pendingConfirmAction = onConfirm;
    openModal("confirmModal");
  }

  function openPromptHelperModal(item, kind) {
    if (!item) return;
    const isBack = kind === "back";
    const titleEl = document.getElementById("promptHelperTitle");
    const descEl = document.getElementById("promptHelperDesc");
    const copyPrimaryBtn = document.getElementById("promptHelperCopyPrimary");
    const copySecondaryBtn = document.getElementById("promptHelperCopySecondary");
    const previewLabel = document.getElementById("promptHelperPreviewLabel");
    const ta = document.getElementById("promptHelperTextarea");
    const fileLabel = document.getElementById("promptHelperFileLabel");
    const fileInput = document.getElementById("promptHelperFile");

    const rawBackPrompt = (item.prompts && item.prompts.back)
      || `Render the EXACT same 3D sculpted figurine creature from the reference image in a true three-quarter BACK battle view (head in lost profile, NOT looking back at the camera), isolated on a pure white background (#FFFFFF), zero ground shadow.`;
    const backOrientRule = "CRITICAL ORIENTATION: the creature's body and head/snout MUST be oriented toward the RIGHT side of the frame (facing forward-right in lost profile, STRICTLY NEVER facing left).";
    const backPrompt = /never facing left/i.test(rawBackPrompt) ? rawBackPrompt : `${rawBackPrompt} ${backOrientRule}`;
    const gifPrompt = buildSpecialGifPrompt(item);
    const vidPrompt = buildVideoPrompt(item);

    if (isBack) {
      titleEl.textContent = `Vue de DOS • ${item.name}`;
      descEl.textContent = "Copie le prompt de dos dans Gemini (en joignant la photo de face), puis importe directement ton image ici.";
      copyPrimaryBtn.textContent = "📋 Copier le prompt DOS";
      copySecondaryBtn.hidden = true;
      previewLabel.textContent = "Prompt DOS prêt à coller";
      ta.value = backPrompt;
      fileLabel.textContent = "📥 Importer l'image de DOS générée (PNG / JPG / WebP)";
      fileInput.accept = "image/*";
      copyPrimaryBtn.onclick = () => copyPrompt(backPrompt, "Dos");
    } else {
      titleEl.textContent = `Animation GIF / Vidéo • ${item.name}`;
      descEl.textContent = "Copie le prompt GIF (ou Vidéo) dans Gemini / ton IA préférée, puis importe directement ton animation ici.";
      copyPrimaryBtn.textContent = "📋 Copier le prompt GIF";
      copySecondaryBtn.hidden = false;
      copySecondaryBtn.textContent = "🎬 Copier le prompt Vidéo";
      previewLabel.textContent = "Prompt GIF prêt à coller";
      ta.value = gifPrompt;
      fileLabel.textContent = "📥 Importer l'animation générée (GIF / WebP / MP4 / WebM)";
      fileInput.accept = "image/gif,image/webp,video/mp4,video/webm,video/quicktime,video/*,image/*";
      copyPrimaryBtn.onclick = () => {
        ta.value = gifPrompt;
        previewLabel.textContent = "Prompt GIF prêt à coller";
        copyPrompt(gifPrompt, "GIF spécial");
      };
      copySecondaryBtn.onclick = () => {
        ta.value = vidPrompt;
        previewLabel.textContent = "Prompt Vidéo prêt à coller";
        copyPrompt(vidPrompt, "Vidéo");
      };
    }

    fileInput.value = "";
    fileInput.onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const field = isBack ? "image_back" : "animation_gif";
      const blobUrl = URL.createObjectURL(f);
      const isVid = !isBack && isVideoFile(f);
      if (isVid) localVideoBlobUrls.add(blobUrl);

      [deck, approved, superlikes, remoteHistory, replayBackup, modalList].forEach(col => {
        if (!Array.isArray(col)) return;
        col.forEach(x => { if (x && x.id === item.id) x[field] = blobUrl; });
      });
      item[field] = blobUrl;
      closeModal("promptHelperModal");
      renderDeck();
      if (currentPage === "matches") renderMatches();
      if (document.getElementById("infoModal").classList.contains("open")) {
        modalAssetSide = isBack ? "back" : "gif";
        renderInfoModalContent();
      }
      showToast(`✅ ${isBack ? "Vue de DOS" : (isVid ? "Vidéo" : "Animation")} importée pour ${item.name} !`);
    };

    openModal("promptHelperModal");
  }

  async function requestAssetGeneration(item, kind) {
    if (isJobRunning(item.id, kind)) {
      return showToast("⏳ Génération déjà en cours pour cette créature");
    }
    if (!window.GitHubBridge.isConfigured()) {
      openPromptHelperModal(item, kind);
      return;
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
      <div class="story-bars"></div>

      <div class="view-chip">${viewLabels[el.dataset.view]}</div>
      <button class="swipe-anim-pill ${swipeCycleEnabled ? "is-on" : ""}" type="button" title="Activer / couper le cycle d'animation" aria-pressed="${swipeCycleEnabled ? "true" : "false"}"><span class="sap-dot"></span><span>${swipeCycleEnabled ? "ANIM ON" : "ANIM OFF"}</span></button>

      <button class="flip-btn ${hasRealBack ? "has-back" : "no-back"}" type="button" ${backBusy ? "disabled" : ""} title="${hasRealBack ? "Afficher la vue de dos" : "Générer la vue de dos (IA)"}">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
          <path d="M3 3v5h5"/>
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
        </svg>
        <span class="flip-label">${backBusy ? "EN COURS..." : (hasRealBack ? "DOS" : "+ DOS")}</span>
      </button>

      <button class="tcg-swipe-btn" type="button" title="Générer sa carte Pokémon">
        <span>✦</span>
        <span>CARTE</span>
      </button>

      <button class="gif-btn" type="button" ${gifBusy ? "disabled" : ""} title="Animation d'attaque">
        <span class="gif-dot"></span>
        <span class="gif-label">${gifBusy ? "EN COURS..." : (hasRealGif ? "PLAY GIF" : "GIF")}</span>
      </button>

      <button class="swipe-sound-btn ${videoSoundEnabled ? "is-on" : ""}" type="button" aria-pressed="${videoSoundEnabled ? "true" : "false"}" title="Activer / couper le son">${videoSoundEnabled ? "🔊" : "🔇"}</button>

      <div class="gif-banner">⚡ ${item.signature_move || "Attaque"} • Mode GIF</div>

      <div class="stamp like">POKEFIGHT</div>
      <div class="stamp nope">NOPE</div>
      <div class="stamp superlike">★ SUPER LIKE</div>

      <div class="card-visual" style="background:${cardGradient(item.types || [])}">
        <div class="arena-bg"></div>
        <div class="swipe-score-badge" title="Note">${computeRating100(item.stats)}</div>
        <div class="arena-hud">
          <div class="hud-top"><span>${item.name}</span><span>Nv. 50</span></div>
          <div class="hp-track"><div class="hp-fill"></div></div>
        </div>
        <div class="arena-pad"></div>

        <div class="creature-stage">
          <div class="creature-flipper">
            <div class="creature-face front">
              <img class="creature-img front-img" src="${frontSrc}" alt="${item.name} (face)" draggable="false" />
              <video class="creature-img creature-video front-video is-real-gif" autoplay muted playsinline preload="auto" hidden></video>
              <canvas class="creature-img creature-anim-canvas" hidden></canvas>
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
              ${isMegaCreature(item) ? `<span class="mega-badge-pill">⚡ MÉGA</span>` : ""}
              ${isAlolaCreature(item) ? `<span class="alola-badge-pill">🌴 ALOLA</span>` : ""}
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
    // Barres story pilotées par les assets réels (Face / GIF / Dos)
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

  function toggleGifMode(cardEl, item, forceOff = false, framing = "wide", isCycleManaged = false) {
    if (isJobRunning(item.id, "gif")) return;
    const btn = cardEl.querySelector(".gif-btn");
    const label = btn ? btn.querySelector(".gif-label") : null;
    const frontImg = cardEl.querySelector(".front-img");
    const frontVideo = cardEl.querySelector(".front-video");
    const animCanvas = cardEl.querySelector(".creature-anim-canvas");
    const banner = cardEl.querySelector(".gif-banner");
    const isOn = cardEl.dataset.gifMode === "on";

    if ((isOn && !isCycleManaged) || forceOff) {
      cardEl.dataset.gifMode = "off";
      delete cardEl.dataset.animFraming;
      if (btn) btn.classList.remove("is-playing");
      if (label) label.textContent = item.animation_gif ? "PLAY GIF" : "GIF";
      if (banner) banner.textContent = `⚡ ${item.signature_move || "Attaque"} • Mode GIF`;
      if (animCanvas) {
        animCanvas.classList.remove("is-active");
        animCanvas.hidden = true;
      }
      if (frontVideo) {
        frontVideo.onended = null;
        frontVideo.pause();
        frontVideo.hidden = true;
        frontVideo.removeAttribute("src");
      }
      frontImg.style.opacity = "";
      frontImg.hidden = false;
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
      const fl = cardEl.querySelector(".flip-label");
      if (fl) fl.textContent = "DOS";
    }

    cardEl.dataset.animFraming = framing === "zoom" ? "zoom" : "wide";
    if (banner) {
      banner.textContent = `⚡ ${item.signature_move || "Attaque"} • ${framing === "zoom" ? "Plan zoomé" : "Plan large"}`;
    }
    if (animCanvas && !isCycleManaged) {
      animCanvas.classList.remove("is-active");
      animCanvas.hidden = true;
    }

    if (isVideoAsset(item.animation_gif) && frontVideo) {
      frontImg.hidden = true;
      frontImg.style.opacity = "";
      if (frontVideo.getAttribute("src") !== item.animation_gif) {
        frontVideo.src = item.animation_gif;
      }
      frontVideo.loop = !isCycleManaged;
      frontVideo.hidden = false;
      if (framing !== "zoom") {
        try { frontVideo.currentTime = 0; } catch { /* ignore */ }
      }
      safePlayVideo(frontVideo, videoSoundEnabled);
    } else {
      if (frontVideo) {
        frontVideo.onended = null;
        frontVideo.pause();
        frontVideo.hidden = true;
      }
      frontImg.style.opacity = "";
      frontImg.hidden = false;
      if (frontImg.getAttribute("src") !== item.animation_gif) {
        frontImg.src = item.animation_gif;
      } else if (!isCycleManaged || framing === "wide") {
        frontImg.removeAttribute("src");
        void frontImg.offsetWidth;
        frontImg.setAttribute("src", item.animation_gif);
      }
      frontImg.classList.add("is-real-gif");
      detectElementAspect(cardEl, frontImg);
    }
    cardEl.dataset.gifMode = "on";
    if (btn) btn.classList.add("is-playing");
    if (label) label.textContent = "STOP";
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

    stopSwipeCycle();
    if (deck[1]) deckStage.appendChild(createCardEl(deck[1], false));
    const topCardEl = createCardEl(deck[0], true);
    deckStage.appendChild(topCardEl);
    startSwipeLivingCycle(topCardEl, deck[0]);
    if (currentPage === "swipe") triggerAutoCryFor(deck[0], "swipe");
  }

  function attachCardEvents(card, item) {
    let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, moved = false;
    const likeStamp = card.querySelector(".stamp.like");
    const nopeStamp = card.querySelector(".stamp.nope");
    const superStamp = card.querySelector(".stamp.superlike");

    const animPillBtn = card.querySelector(".swipe-anim-pill");
    if (animPillBtn) {
      animPillBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleSwipeCycleEnabled();
      });
    }

    card.querySelector(".flip-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      stopSwipeCycle();
      toggleFlip(card, item);
      const nextKey = card.dataset.side === "back" ? "back" : "face";
      updateStoryBarsForItem(card, item, nextKey, 0);
    });

    card.querySelector(".tcg-swipe-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openTcgCardModal(item, deck);
    });

    card.querySelector(".gif-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      stopSwipeCycle();
      toggleGifMode(card, item);
      const nextKey = card.dataset.gifMode === "on" ? "anim" : (card.dataset.side === "back" ? "back" : "face");
      updateStoryBarsForItem(card, item, nextKey, 0);
    });

    const swSoundBtn = card.querySelector(".swipe-sound-btn");
    if (swSoundBtn) {
      swSoundBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      swSoundBtn.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
    }

    card.querySelector(".info-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openInfoModal(item, deck);
    });

    updateStoryBarsForItem(card, item, "face", 0);

    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.target.closest(".story-bar")) return;
      dragging = true;
      moved = false;
      card.classList.add("is-dragging");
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
      const isUpSwipe = dy < -25 && Math.abs(dy) > Math.abs(dx) * 1.15;
      likeStamp.style.opacity = isUpSwipe ? 0 : Math.max(0, Math.min(1, (dx - 25) / 90));
      nopeStamp.style.opacity = isUpSwipe ? 0 : Math.max(0, Math.min(1, (-dx - 25) / 90));
      if (superStamp) superStamp.style.opacity = isUpSwipe ? Math.max(0, Math.min(1, (-dy - 35) / 85)) : 0;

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
      card.classList.remove("is-dragging");

      if (!moved) {
        const zone = e.target.closest("[data-step]");
        if (zone) {
          const order = ["studio", "arena", "stats"];
          const idx = (order.indexOf(card.dataset.view) + Number(zone.dataset.step) + 3) % 3;
          setCardView(card, order[idx]);
        }
        return;
      }

      if (dy < -110 && Math.abs(dy) > Math.abs(dx) * 1.3) commitSwipe("superlike");
      else if (dx > 105) commitSwipe("like");
      else if (dx < -105) commitSwipe("nope");
      else {
        card.classList.add("snap-back");
        card.style.transform = "";
        likeStamp.style.opacity = 0;
        nopeStamp.style.opacity = 0;
        if (superStamp) superStamp.style.opacity = 0;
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
      if (action === "superlike") {
        const sEl = topCard.querySelector(".stamp.superlike");
        if (sEl) sEl.style.opacity = 1;
        topCard.style.transform = "translate3d(0, -135%, 0) scale(1.04)";
      } else if (action === "like") {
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
    setCreatureStatus(item, action === "superlike" ? "superliked" : (action === "like" ? "approved" : "rejected"));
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

    const statusLabels = { approved: "Liké", pending: "En attente", rejected: "Disliké" };

    listEl.innerHTML = filtered.map(c => `
      <div class="match-row" data-open-id="${c.id}">
        <div class="match-thumb">
          <img src="${c.image_front || c.image || ""}" alt="${c.name}" loading="lazy" />
        </div>
        <div class="match-info">
          <div class="match-top">
            <span class="match-name">${c.name}</span>
            ${isMegaCreature(c) ? `<span class="mega-badge-pill">⚡ MÉGA</span>` : ""}
            ${isAlolaCreature(c) ? `<span class="alola-badge-pill">🌴 ALOLA</span>` : ""}
            <span class="status-badge ${c.status}">${statusLabels[c.status] || c.status}</span>
            ${c.super_liked ? `<span class="super-badge">★ SUPER</span>` : ""}
            ${isPokefightReady(c) ? `<span class="ready-badge">PRÊT</span>` : ""}
          </div>
          <div class="match-parents">${(c.parents || []).join(" × ")} ${(c.types || []).length ? "• " + c.types.join(" / ") : ""}<span class="match-score-line"><strong>${computeRating100(c.stats)}</strong><span class="tier-badge ${getBstTier(c.stats).cls}">${getBstTier(c.stats).label}</span></span></div>
          <div class="asset-badges">
            <span class="asset-pill ${c.image_front ? "ok" : ""}">Face ${c.image_front ? "✓" : "—"}</span>
            <span class="asset-pill clickable-pill ${c.image_back ? "ok" : ""}" data-quick-asset="back" data-id="${c.id}" title="${c.image_back ? "Voir la fiche" : "Prompt / Importer le Dos"}">Dos ${isJobRunning(c.id, "back") ? "⏳" : (c.image_back ? "✓" : "—")}</span>
            <span class="asset-pill clickable-pill ${c.animation_gif ? "ok" : ""}" data-quick-asset="gif" data-id="${c.id}" title="${c.animation_gif ? "Voir la fiche" : "Prompt / Importer le GIF"}">GIF ${isJobRunning(c.id, "gif") ? "⏳" : (c.animation_gif ? "✓" : "—")}</span>
            <span class="asset-pill ${(c.moves && c.moves.length >= 12) ? "ok" : ""}">${(c.moves || []).length} att.</span>
            ${c.tcg_card ? `<span class="asset-pill tcg-saved-${c.tcg_card.holo || "rainbow"}">Carte ${c.tcg_card.holo === "light" ? "Light" : (c.tcg_card.holo === "gold" ? "Gold ✦" : (c.tcg_card.holo === "silver" ? "Silver ✦" : (c.tcg_card.holo === "cosmos" ? "Cosmos ✦" : "Rainbow ✦")))}</span>` : ""}
          </div>
        </div>
        <div class="match-actions">
          <button class="mini-vote-btn like ${c.status === "approved" && !c.super_liked ? "active" : ""}" type="button" data-vote="approved" data-id="${c.id}" title="Valider">♥</button>
          <button class="mini-vote-btn super ${c.super_liked ? "active" : ""}" type="button" data-vote="superliked" data-id="${c.id}" title="Super Like">★</button>
          <button class="mini-vote-btn tcg" type="button" data-tcg-id="${c.id}" title="Carte Pokémon Holographique">✦</button>
          <button class="mini-vote-btn nope ${c.status === "rejected" ? "active" : ""}" type="button" data-vote="rejected" data-id="${c.id}" title="Rejeter">✖</button>
        </div>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-quick-asset]").forEach(pill => {
      pill.onclick = (e) => {
        e.stopPropagation();
        const c = filtered.find(x => x.id === pill.dataset.id);
        if (!c) return;
        const kind = pill.dataset.quickAsset;
        if ((kind === "back" && !c.image_back) || (kind === "gif" && !c.animation_gif)) {
          openPromptHelperModal(c, kind);
        } else {
          modalAssetSide = kind;
          openInfoModal(c, filtered);
        }
      };
    });

    listEl.querySelectorAll("[data-tcg-id]").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const found = filtered.find(x => x.id === btn.dataset.tcgId);
        if (found) openTcgCardModal(found, filtered);
      };
    });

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
  const lightboxVideo = document.getElementById("lightboxVideo");
  const lightboxTitle = document.getElementById("lightboxTitle");

  function renderLightbox() {
    const item = modalList[modalIndex];
    if (!item) return;

    let src = item.image_front || item.image || "";
    if (modalAssetSide === "back" && item.image_back) src = item.image_back;
    else if (modalAssetSide === "gif" && item.animation_gif) src = item.animation_gif;
    else modalAssetSide = "front";

    lightboxTitle.textContent = `${item.name} (${modalIndex + 1}/${modalList.length})`;
    if (modalAssetSide === "gif" && isVideoAsset(src) && lightboxVideo) {
      lightboxImg.hidden = true;
      lightboxVideo.src = src;
      lightboxVideo.hidden = false;
      lightboxVideo.play().catch(() => {});
    } else {
      if (lightboxVideo) {
        lightboxVideo.pause();
        lightboxVideo.hidden = true;
        lightboxVideo.removeAttribute("src");
      }
      lightboxImg.hidden = false;
      lightboxImg.src = src;
      lightboxImg.alt = item.name;
      lightboxImg.classList.toggle("is-real-gif", modalAssetSide === "gif");
    }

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
    if (lightboxVideo) {
      lightboxVideo.pause();
      lightboxVideo.hidden = true;
    }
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
    if (item) triggerAutoCryFor(item, "info");
  }

  /* =========================================================
     MODALE FICHE COMPLÈTE (SWIPE BOUCLE + FAIBLESSES + ÉDITION)
     ========================================================= */
  function openModal(id) { document.getElementById(id).classList.add("open"); }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
    if (id === "infoModal") stopActiveCry();
  }

  function copyPrompt(text, label) {
    const val = String(text || "").trim();
    if (!val) return showToast(`⚠ Aucun prompt ${label} disponible`);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val)
        .then(() => showToast(`📋 Prompt ${label} copié !`))
        .catch(() => fallbackCopyText(val, label));
    } else {
      fallbackCopyText(val, label);
    }
  }

  function fallbackCopyText(text, label) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(ok ? `📋 Prompt ${label} copié !` : `⚠ Impossible de copier automatiquement`);
    } catch {
      showToast(`⚠ Impossible de copier automatiquement`);
    }
  }

  function buildSpecialGifPrompt(item) {
    const rawAnim = (item && item.prompts && (item.prompts.gif || item.prompts.video)) || "";
    const sigMove = (item && item.signature_move) || "signature battle attack";
    const fxColor = (item && item.fx_color) || "#38bdf8";
    const cleanedCore = rawAnim
      ? rawAnim
          .replace(/\b3-second\b/gi, "seamless looping")
          .replace(/\bshot\b/gi, "animated GIF loop")
          .trim()
      : `Animate the exact 3D sculpted creature from the reference image performing its signature battle attack (${sigMove}) with glowing ${fxColor} energy effects and reactive lighting, then smoothly returning to its idle battle stance.`;

    return [
      "Génère un GIF animé en boucle (looping animated GIF, format GIF uniquement, pas de vidéo MP4) à partir de l'image de référence jointe.",
      "Format : carré 1:1, caméra totalement fixe, fond 100% noir pur (#000000), boucle fluide et continue, aucun texte, aucune interface, aucune coupure de scène.",
      "Conserve exactement le design, les couleurs, les proportions et le rendu figurine 3D lisse de la créature sur l'image jointe.",
      `Animation : ${cleanedCore}`
    ].join("\n\n");
  }

  function buildVideoPrompt(item) {
    const rawVideo = (item && item.prompts && (item.prompts.video || item.prompts.gif)) || "";
    if (rawVideo.trim()) return rawVideo.trim();
    const sigMove = (item && item.signature_move) || "signature battle attack";
    return `Single unbroken continuous 3-second battle video, fixed camera, solid pure pitch-black background (#000000). Animate the exact 3D sculpted creature from the reference image executing its signature attack (${sigMove}) with dynamic Nintendo 3D game motion and reactive lighting, then returning smoothly to idle battle stance. No scene cuts, no dialogue, no text.`;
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
    if (modalList[modalIndex]) triggerAutoCryFor(modalList[modalIndex], "info");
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

    document.getElementById("infoTitle").textContent = `${item.name} • ${computeRating100(item.stats)}/100`;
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
        ${modalAssetSide === "gif" && isVideoAsset(activeSrc) ? `<video id="modalPreviewImg" class="is-real-gif" src="${activeSrc}" autoplay loop muted playsinline></video>` : `<img id="modalPreviewImg" class="${modalAssetSide === "gif" ? "is-real-gif" : ""}" src="${activeSrc}" alt="${item.name}" />`}
        <span class="zoom-hint">🔍 Agrandir</span>
      </div>

      <div class="asset-tabs asset-tabs-4">
        <button class="asset-tab-btn ${modalAssetSide === "front" ? "active" : ""} ${item.image_front ? "" : "missing"}" type="button" id="tabFront">${item.image_front ? "Face ✓" : "+ Face"}</button>
        <button class="asset-tab-btn ${modalAssetSide === "back" ? "active" : ""} ${item.image_back ? "" : "missing"}" type="button" id="tabBack" ${backBusy ? "disabled" : ""}>
          ${backBusy ? "Dos ⏳" : (item.image_back ? "Dos ✓" : "+ Dos")}
        </button>
        <button class="asset-tab-btn ${modalAssetSide === "gif" ? "active" : ""} ${item.animation_gif ? "" : "missing"}" type="button" id="tabGif" ${gifBusy ? "disabled" : ""}>
          ${gifBusy ? "GIF ⏳" : (item.animation_gif ? "GIF ✓" : "+ GIF")}
        </button>
        <button class="asset-tab-btn tab-sound-btn" type="button" id="tabCry" title="Écouter le cri du Pokémon">🔊 Son</button>
      </div>

      <div class="modal-vote-bar vote-bar-3">
        <button class="vote-toggle-btn nope ${item.status === "rejected" ? "active" : ""}" type="button" id="modalVoteNope">✖ Rejeter</button>
        <button class="vote-toggle-btn super ${item.super_liked ? "active" : ""}" type="button" id="modalVoteSuper">★ Super Like</button>
        <button class="vote-toggle-btn like ${item.status === "approved" && !item.super_liked ? "active" : ""}" type="button" id="modalVoteLike">♥ Valider</button>
      </div>

      <button class="tcg-modal-launch-btn" type="button" id="modalOpenTcgBtn">
        <span>✦</span>
        <span>Générer sa carte Pokémon</span>
        <span>✦</span>
      </button>

      <button class="swipe-modal-launch-btn" type="button" id="modalViewSwipeBtn">
        <span>🃏</span>
        <span>Voir la carte swipe du Pokémon</span>
      </button>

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

      <div class="prompt-copy-row">
        ${item.prompts && item.prompts.front ? `<button class="ghost-btn" type="button" id="copyFrontPrompt">📋 Prompt Face</button>` : ""}
        ${item.prompts && item.prompts.back ? `<button class="ghost-btn" type="button" id="copyBackPrompt">📋 Prompt Dos</button>` : ""}
        <button class="ghost-btn prompt-gif-btn" type="button" id="copyGifPrompt">📋 Prompt GIF</button>
        <button class="ghost-btn prompt-video-btn" type="button" id="copyVideoPrompt">🎬 Prompt Vidéo</button>
        <button class="ghost-btn prompt-pack-btn" type="button" id="copyAllPromptsPack">📦 Copier tout le pack prompts</button>
      </div>

      <div class="anim-prefs-box">
        <div class="anim-pref-field">
          <label for="animFrontSelect">🎬 Animation arrivée (Face)</label>
          <select id="animFrontSelect">
            <option value="zoom" ${(item.anim_front || "zoom") === "zoom" ? "selected" : ""}>🔍 Zoom avant (défaut)</option>
            <option value="fly_in" ${item.anim_front === "fly_in" ? "selected" : ""}>🦅 Descente en vol</option>
            <option value="flash" ${item.anim_front === "flash" ? "selected" : ""}>⚡ Apparition éclair</option>
            <option value="impact" ${item.anim_front === "impact" ? "selected" : ""}>💥 Chute lourde (Impact)</option>
            <option value="ghost_in" ${item.anim_front === "ghost_in" ? "selected" : ""}>🌀 Émergence spectrale</option>
            <option value="hop_in" ${item.anim_front === "hop_in" ? "selected" : ""}>🦘 Bond d'entrée</option>
          </select>
        </div>
        <div class="anim-pref-field">
          <label for="animBackSelect">🎬 Animation départ (Dos)</label>
          <select id="animBackSelect">
            <option value="walk" ${(item.anim_back || "walk") === "walk" ? "selected" : ""}>🚶 Marche (défaut)</option>
            <option value="fly" ${item.anim_back === "fly" ? "selected" : ""}>🕊️ Vol / Lévitation</option>
            <option value="hop" ${item.anim_back === "hop" ? "selected" : ""}>🦘 Sautillement</option>
            <option value="ghost" ${item.anim_back === "ghost" ? "selected" : ""}>👻 Disparition spectrale</option>
            <option value="teleport" ${item.anim_back === "teleport" ? "selected" : ""}>⚡ Téléportation / Flash</option>
            <option value="dive" ${item.anim_back === "dive" ? "selected" : ""}>🌊 Plongée / Ondulation</option>
            <option value="sprint" ${item.anim_back === "sprint" ? "selected" : ""}>💨 Sprint / Charge</option>
          </select>
        </div>
      </div>

      <div class="upload-grid">
        <div class="upload-box-v31">
          <div class="upload-thumb-wrap">
            ${item.image_front ? `<img src="${item.image_front}" alt="Face" />` : `<span class="upload-thumb-empty">🖼️</span>`}
          </div>
          <div class="upload-meta">
            <div class="upload-meta-head">
              <span class="upload-meta-title">FACE (PNG / JPG / WebP)</span>
              <span class="upload-status-pill ${item.image_front ? "ok" : "miss"}">${item.image_front ? "Présent ✓" : "Manquant"}</span>
            </div>
            <label class="upload-file-btn" for="upFront">📂 ${item.image_front ? "Remplacer Face" : "Importer Face"}</label>
            <input type="file" accept="image/*" id="upFront" hidden />
          </div>
        </div>

        <div class="upload-box-v31">
          <div class="upload-thumb-wrap">
            ${item.image_back ? `<img src="${item.image_back}" alt="Dos" />` : `<span class="upload-thumb-empty">🔄</span>`}
          </div>
          <div class="upload-meta">
            <div class="upload-meta-head">
              <span class="upload-meta-title">DOS (PNG / JPG / WebP)</span>
              <span class="upload-status-pill ${item.image_back ? "ok" : "miss"}">${item.image_back ? "Présent ✓" : "Manquant"}</span>
            </div>
            <label class="upload-file-btn" for="upBack">📂 ${item.image_back ? "Remplacer Dos" : "Importer Dos"}</label>
            <input type="file" accept="image/*" id="upBack" hidden />
          </div>
        </div>

        <div class="upload-box-v31">
          <div class="upload-thumb-wrap">
            ${item.animation_gif
              ? (isVideoAsset(item.animation_gif)
                  ? `<video src="${item.animation_gif}" autoplay loop muted playsinline></video>`
                  : `<img src="${item.animation_gif}" alt="Animation" />`)
              : `<span class="upload-thumb-empty">🎬</span>`}
          </div>
          <div class="upload-meta">
            <div class="upload-meta-head">
              <span class="upload-meta-title">Animation (MP4 / WebM / GIF / WebP)</span>
              <span class="upload-status-pill ${item.animation_gif ? "ok" : "miss"}">${item.animation_gif ? "Présent ✓" : "Manquant"}</span>
            </div>
            <label class="upload-file-btn" for="upGif">📂 ${item.animation_gif ? "Remplacer Animation" : "Importer Animation"}</label>
            <input type="file" accept="image/gif,image/webp,video/mp4,video/webm,video/quicktime,video/*,image/*" id="upGif" hidden />
          </div>
        </div>
      </div>

      <div class="danger-zone-box">
        <button class="danger-zone-btn" type="button" id="modalDeletePokemonBtn">🗑 Supprimer définitivement ce Pokémon</button>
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

    document.getElementById("modalOpenTcgBtn").onclick = () => {
      openTcgCardModal(item, modalList);
    };

    document.getElementById("modalVoteSuper").onclick = () => {
      item.status = "approved";
      item.super_liked = true;
      setCreatureStatus(item, "superliked");
      renderInfoModalContent();
    };

    document.getElementById("modalVoteLike").onclick = () => {
      item.status = "approved";
      setCreatureStatus(item, "approved");
      renderInfoModalContent();
    };

    document.getElementById("modalVoteNope").onclick = () => {
      item.status = "rejected";
      item.super_liked = false;
      setCreatureStatus(item, "rejected");
      renderInfoModalContent();
    };

    document.getElementById("modalDeletePokemonBtn").onclick = () => {
      requestPermanentDelete(item);
    };

    document.getElementById("tabFront").onclick = () => {
      if (!item.image_front) {
        openAssetActionModal(item, "front");
        return;
      }
      modalAssetSide = "front";
      renderInfoModalContent();
    };

    document.getElementById("tabBack").onclick = () => {
      if (!item.image_back) {
        openAssetActionModal(item, "back");
        return;
      }
      modalAssetSide = "back";
      renderInfoModalContent();
    };

    document.getElementById("tabGif").onclick = () => {
      if (!item.animation_gif) {
        openAssetActionModal(item, "gif");
        return;
      }
      modalAssetSide = "gif";
      renderInfoModalContent();
    };

    const tabCryBtn = document.getElementById("tabCry");
    if (tabCryBtn) {
      tabCryBtn.onclick = (e) => {
        e.stopPropagation();
        playPokemonCry(item, { force: true, triggerBtn: tabCryBtn });
      };
    }

    const modalViewSwipeBtn = document.getElementById("modalViewSwipeBtn");
    if (modalViewSwipeBtn) {
      modalViewSwipeBtn.onclick = () => {
        closeModal("infoModal");
        deck = [item, ...deck.filter(x => x && x.id !== item.id)];
        switchPage("swipe");
        renderDeck();
        updateCounters();
        showToast(`🃏 ${item.name} affiché en mode Swipe`);
      };
    }

    function playModalAnimPreview(side, animKey) {
      const stage = document.getElementById("modalPreviewStage");
      if (!stage) return;
      Array.from(stage.classList).forEach(c => {
        if (c.startsWith("is-preview-")) stage.classList.remove(c);
      });
      void stage.offsetWidth;
      stage.classList.add(`is-preview-${side}-${animKey}`);
      clearTimeout(stage._animPrevTimer);
      stage._animPrevTimer = setTimeout(() => {
        stage.classList.remove(`is-preview-${side}-${animKey}`);
      }, 2400);
    }

    const animFrontSel = document.getElementById("animFrontSelect");
    if (animFrontSel) {
      animFrontSel.onchange = () => {
        const val = animFrontSel.value;
        saveCardEdits(item, { anim_front: val });
        if (modalAssetSide !== "front") {
          modalAssetSide = "front";
          renderInfoModalContent();
        }
        setTimeout(() => playModalAnimPreview("front", val), 40);
      };
    }
    const animBackSel = document.getElementById("animBackSelect");
    if (animBackSel) {
      animBackSel.onchange = () => {
        const val = animBackSel.value;
        saveCardEdits(item, { anim_back: val });
        if (item.image_back && modalAssetSide !== "back") {
          modalAssetSide = "back";
          renderInfoModalContent();
        }
        if (item.image_back) setTimeout(() => playModalAnimPreview("back", val), 40);
      };
    }

    const btnCopyFront = document.getElementById("copyFrontPrompt");
    if (btnCopyFront && item.prompts && item.prompts.front) {
      btnCopyFront.onclick = () => copyPrompt(item.prompts.front, "Face");
    }
    const btnCopyBack = document.getElementById("copyBackPrompt");
    if (btnCopyBack && item.prompts && item.prompts.back) {
      btnCopyBack.onclick = () => copyPrompt(item.prompts.back, "Dos");
    }
    const btnCopyGif = document.getElementById("copyGifPrompt");
    if (btnCopyGif) {
      btnCopyGif.onclick = () => copyPrompt(buildSpecialGifPrompt(item), "GIF spécial");
    }
    const btnCopyVideo = document.getElementById("copyVideoPrompt");
    if (btnCopyVideo) {
      btnCopyVideo.onclick = () => copyPrompt(buildVideoPrompt(item), "Vidéo");
    }
    const btnCopyPack = document.getElementById("copyAllPromptsPack");
    if (btnCopyPack) {
      btnCopyPack.onclick = () => {
        const frontP = (item.prompts && item.prompts.front) || "";
        const backP = (item.prompts && item.prompts.back) || "";
        const gifP = buildSpecialGifPrompt(item);
        const vidP = buildVideoPrompt(item);
        const pack = [
          `=== ${item.name.toUpperCase()} — PACK PROMPTS POKINDER ===`,
          frontP ? `[FACE]\n${frontP}` : "",
          backP ? `[DOS]\n${backP}` : "",
          `[GIF SPÉCIAL]\n${gifP}`,
          `[VIDÉO]\n${vidP}`
        ].filter(Boolean).join("\n\n");
        copyPrompt(pack, "Pack complet");
      };
    }

    function handleLocalAssetImport(kind, file) {
      if (!file) return;
      const field = kind === "front" ? "image_front" : (kind === "back" ? "image_back" : "animation_gif");
      const prevVal = item[`_raw_${field}`] || (item[field] ? String(item[field]).split("?")[0] : "");
      const blobUrl = URL.createObjectURL(file);
      const isVid = kind === "gif" && isVideoFile(file);
      if (isVid) localVideoBlobUrls.add(blobUrl);

      [deck, approved, remoteHistory, replayBackup, modalList].forEach(col => {
        if (!Array.isArray(col)) return;
        col.forEach(x => { if (x && x.id === item.id) x[field] = blobUrl; });
      });
      item[field] = blobUrl;

      if (kind === "back") modalAssetSide = "back";
      else if (kind === "gif") modalAssetSide = "gif";
      else modalAssetSide = "front";

      renderDeck();
      if (currentPage === "matches") renderMatches();
      renderInfoModalContent();

      if (replaySessionMode === "demo" || !window.GitHubBridge.isConfigured()) {
        showToast(`✅ ${kind === "gif" ? (isVid ? "Vidéo" : "Animation") : kind.toUpperCase()} chargée en local !`);
        return;
      }

      const maxBytes = 20 * 1024 * 1024;
      if (file.size > maxBytes) {
        showToast("⚠ Fichier > 20 Mo : aperçu local OK, mais trop lourd pour GitHub.");
        return;
      }

      const sizeMo = (file.size / (1024 * 1024)).toFixed(2).replace(".", ",");
      const title = isVid ? "Importer cette vidéo sur GitHub ?" : `Sauvegarder ${kind.toUpperCase()} sur GitHub ?`;
      const msg = isVid
        ? `Envoyer ta vidéo (${sizeMo} Mo) pour ${item.name} sur GitHub ? GitHub Actions la convertira automatiquement en WebP animé léger (512×512) pour Pokinder et la Carte Holo.`
        : `Envoyer ce fichier (${sizeMo} Mo) dans data/assets/ pour ${item.name} et mettre à jour la base GitHub ?`;
      const cost = "💾 Import gratuit (0 € API) — conversion & normalisation automatiques";

      openConfirm(title, msg, cost, async () => {
        const extMatch = (file.name || "").match(/\.([a-z0-9]+)$/i);
        let ext = extMatch ? extMatch[1].toLowerCase() : (isVid ? "mp4" : "png");
        if (!["png", "jpg", "jpeg", "webp", "gif", "mp4", "webm", "mov", "m4v"].includes(ext)) {
          ext = isVid ? "mp4" : "png";
        }
        const tempRel = `data/assets/${item.id}_import_${kind}.${ext}`;
        showToast(`⬆ Envoi de ${file.name || "fichier"} sur GitHub (${sizeMo} Mo)...`);
        try {
          const b64 = await fileToBase64(file);
          const upRes = await uploadFileToGitHub(tempRel, b64, `feat(import): upload ${kind} pour ${item.name}`);
          if (!upRes.ok) {
            showToast(`⚠ Échec upload GitHub (${upRes.reason}) — aperçu local conservé`);
            return;
          }
          startTrackedJob(
            item.id,
            isVid ? `Conversion vidéo -> WebP pour ${item.name}...` : `Enregistrement ${kind.toUpperCase()} pour ${item.name}...`,
            "import",
            { targetKind: kind, prevVal, localBlobUrl: blobUrl }
          );
          const dispRes = await window.GitHubBridge.dispatch("pokinder_import_asset", {
            id: item.id,
            name: item.name,
            kind,
            source_path: tempRel
          });
          if (!dispRes.ok) {
            activeJobs.delete(`${item.id}:import`);
            updateProgressBanner();
            showToast(`⚠ Fichier envoyé, mais erreur dispatch (${dispRes.reason})`);
          } else {
            showToast(isVid ? "🚀 Vidéo envoyée ! Conversion en WebP animé en cours..." : "🚀 Fichier envoyé ! Mise à jour de la base en cours...");
          }
        } catch (err) {
          showToast(`⚠ Erreur import : ${err && err.message ? err.message : "échec"}`);
        }
      });
    }

    document.getElementById("upFront").onchange = (e) => {
      const f = e.target.files?.[0];
      handleLocalAssetImport("front", f);
      e.target.value = "";
    };
    document.getElementById("upBack").onchange = (e) => {
      const f = e.target.files?.[0];
      handleLocalAssetImport("back", f);
      e.target.value = "";
    };
    document.getElementById("upGif").onchange = (e) => {
      const f = e.target.files?.[0];
      handleLocalAssetImport("gif", f);
      e.target.value = "";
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
  POPULAR_PARENTS.forEach((p) => {
    const o1 = document.createElement("option");
    o1.value = p; o1.textContent = p;
    selA.appendChild(o1);
    const o2 = document.createElement("option");
    o2.value = p; o2.textContent = p;
    selB.appendChild(o2);
  });
  selA.value = POKEMON_DEX_IDS["Dracaufeu"] ? "Dracaufeu" : POPULAR_PARENTS[0];
  selB.value = POKEMON_DEX_IDS["Aquali"] ? "Aquali" : POPULAR_PARENTS[1];

  let activePickerSlot = "A"; // "A" | "B"

  function syncVisualFusionParents() {
    const pa = selA.value || POPULAR_PARENTS[0];
    const pb = selB.value || POPULAR_PARENTS[1];
    const idA = POKEMON_DEX_IDS[pa] || 0;
    const idB = POKEMON_DEX_IDS[pb] || 0;

    const imgA = document.getElementById("fusionParentAImg");
    const imgB = document.getElementById("fusionParentBImg");
    const nameA = document.getElementById("fusionParentAName");
    const nameB = document.getElementById("fusionParentBName");
    const numA = document.getElementById("fusionParentANum");
    const numB = document.getElementById("fusionParentBNum");

    if (imgA) { imgA.src = getPokeApiArtworkUrl(pa); imgA.alt = pa; }
    const cardB = document.getElementById("pickParentBBtn");
    const stickerB = document.getElementById("fusionParentBSticker");
    const megaBtn = document.getElementById("megaFormBtn");
    const alolaBtn = document.getElementById("alolaFormBtn");
    const isMega = specialFormMode === "mega";
    const isAlola = specialFormMode === "alola";

    if (megaBtn) {
      megaBtn.classList.toggle("is-mega", isMega);
      megaBtn.setAttribute("aria-pressed", isMega ? "true" : "false");
    }
    if (alolaBtn) {
      alolaBtn.classList.toggle("is-alola", isAlola);
      alolaBtn.setAttribute("aria-pressed", isAlola ? "true" : "false");
    }
    if (cardB) {
      cardB.classList.toggle("is-special-mega", isMega);
      cardB.classList.toggle("is-special-alola", isAlola);
    }

    if (nameA) nameA.textContent = pa;
    if (numA) numA.textContent = idA ? `#${String(idA).padStart(3, "0")}` : "";

    if (isMega || isAlola) {
      if (imgB) imgB.hidden = true;
      if (stickerB) {
        stickerB.hidden = false;
        stickerB.className = `fusion-special-sticker ${isMega ? "sticker-mega" : "sticker-alola"}`;
        stickerB.innerHTML = isMega
          ? `<span class="sticker-ico">⚡</span><span class="sticker-lbl">MÉGA</span>`
          : `<span class="sticker-ico">🌴</span><span class="sticker-lbl">ALOLA</span>`;
      }
      if (nameB) nameB.textContent = isMega ? `Méga-${pa}` : `${pa} d'Alola`;
      if (numB) numB.textContent = isMega ? "Forme Ultime" : "Forme Alternative";
    } else {
      if (imgB) { imgB.hidden = false; imgB.src = getPokeApiArtworkUrl(pb); imgB.alt = pb; }
      if (stickerB) stickerB.hidden = true;
      if (nameB) nameB.textContent = pb;
      if (numB) numB.textContent = idB ? `#${String(idB).padStart(3, "0")}` : "";
    }
      if (typeof updateFusionDuplicateWarning === "function") updateFusionDuplicateWarning();
  }

  let activePickerGen = "all";

  function renderPokemonPickerGrid(query = "") {
    const grid = document.getElementById("pokemonPickerGrid");
    if (!grid) return;
    const q = String(query || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const curSelected = activePickerSlot === "A" ? selA.value : selB.value;
    const otherSelected = activePickerSlot === "A" ? selB.value : selA.value;

    const list = POPULAR_PARENTS.filter(name => {
      if (activePickerGen !== "all" && (POKEMON_GEN_MAP[name] || "1") !== activePickerGen) return false;
      if (!q) return true;
      const norm = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const idStr = String(POKEMON_DEX_IDS[name] || "");
      return norm.includes(q) || idStr.includes(q);
    });

    if (!list.length) {
      grid.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:var(--muted); padding:20px; font-size:0.82rem;">Aucun Pokémon trouvé.</p>`;
      return;
    }

    grid.innerHTML = list.map(name => {
      const id = POKEMON_DEX_IDS[name] || 0;
      const cls = [
        "poke-pick-tile",
        name === curSelected ? "is-selected" : "",
        name === otherSelected ? "is-other-parent" : ""
      ].filter(Boolean).join(" ");
      return `
        <button class="${cls}" type="button" data-pick-name="${name}">
          <img src="${getPokeApiArtworkUrl(name)}" alt="${name}" loading="lazy" decoding="async" />
          <span>${name}</span>
          <small>#${String(id).padStart(3, "0")}</small>
        </button>`;
    }).join("");

    grid.querySelectorAll("[data-pick-name]").forEach(btn => {
      btn.onclick = () => {
        const chosen = btn.dataset.pickName;
        if (activePickerSlot === "A") {
          if (chosen === selB.value) selB.value = selA.value;
          selA.value = chosen;
        } else {
          if (chosen === selA.value) selA.value = selB.value;
          selB.value = chosen;
        }
        syncVisualFusionParents();
        hideFusionPromptPreview();
        closeModal("pokemonPickerModal");
      };
    });
  }

  function openPokemonPicker(slot) {
    activePickerSlot = slot;
    const titleEl = document.getElementById("pokemonPickerTitle");
    const searchEl = document.getElementById("pokemonPickerSearch");
    if (titleEl) titleEl.textContent = slot === "A" ? "Choisir le Parent 1" : "Choisir le Parent 2";
    if (searchEl) searchEl.value = "";
    renderPokemonPickerGrid("");
    openModal("pokemonPickerModal");
  }

  function rollRandomParent(slot) {
    const other = slot === "A" ? selB.value : selA.value;
    const candidates = POPULAR_PARENTS.filter(p => p !== other);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    if (!chosen) return;
    if (slot === "A") selA.value = chosen;
    else selB.value = chosen;
    syncVisualFusionParents();
    hideFusionPromptPreview();
  }

  const pickParentABtn = document.getElementById("pickParentABtn");
  const pickParentBBtn = document.getElementById("pickParentBBtn");
  const diceParentABtn = document.getElementById("diceParentABtn");
  const diceParentBBtn = document.getElementById("diceParentBBtn");
  const pokemonPickerSearch = document.getElementById("pokemonPickerSearch");
  const pokemonPickerRandomBtn = document.getElementById("pokemonPickerRandomBtn");

  if (pickParentABtn) pickParentABtn.onclick = () => openPokemonPicker("A");
  if (pickParentBBtn) pickParentBBtn.onclick = () => { specialFormMode = null; openPokemonPicker("B"); };
  if (diceParentABtn) {
    diceParentABtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof runCasinoRoll === "function") runCasinoRoll("singleA");
      else rollRandomParent("A");
    };
  }
  if (diceParentBBtn) {
    diceParentBBtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof isCasinoRolling === "function" && isCasinoRolling()) return;
      specialFormMode = null;
      if (typeof runCasinoRoll === "function") runCasinoRoll("singleB");
      else rollRandomParent("B");
    };
  }
  const megaFormBtn = document.getElementById("megaFormBtn");
  if (megaFormBtn) {
    megaFormBtn.onclick = (e) => {
      e.stopPropagation();
      if (!selA.value) return;
      specialFormMode = specialFormMode === "mega" ? null : "mega";
      syncVisualFusionParents();
      hideFusionPromptPreview();
      showToast(specialFormMode === "mega" ? `⚡ Mode Méga-Forme : Méga-${selA.value}` : "Mode Fusion classique rétabli");
    };
  }
  const alolaFormBtn = document.getElementById("alolaFormBtn");
  if (alolaFormBtn) {
    alolaFormBtn.onclick = (e) => {
      e.stopPropagation();
      if (!selA.value) return;
      specialFormMode = specialFormMode === "alola" ? null : "alola";
      syncVisualFusionParents();
      hideFusionPromptPreview();
      showToast(specialFormMode === "alola" ? `🌴 Mode Alola : ${selA.value} d'Alola` : "Mode Fusion classique rétabli");
    };
  }
  const swapParentsBtn = document.getElementById("swapParentsBtn");
  if (swapParentsBtn) {
    swapParentsBtn.onclick = (e) => {
      e.stopPropagation();
      if (specialFormMode) {
        specialFormMode = null;
        syncVisualFusionParents();
        hideFusionPromptPreview();
        return showToast("Mode Fusion classique rétabli");
      }
      const tmpVal = selA.value;
      selA.value = selB.value;
      selB.value = tmpVal;
      syncVisualFusionParents();
      hideFusionPromptPreview();
      showToast(`↔️ Parents inversés : ${selA.value} × ${selB.value}`);
    };
  }
  if (pokemonPickerSearch) pokemonPickerSearch.addEventListener("input", (e) => renderPokemonPickerGrid(e.target.value));
  if (pokemonPickerRandomBtn) {
    pokemonPickerRandomBtn.onclick = () => {
      const slot = activePickerSlot;
      closeModal("pokemonPickerModal");
      if (slot === "B") specialFormMode = null;
      if (typeof runCasinoRoll === "function") {
        runCasinoRoll(slot === "A" ? "singleA" : "singleB");
      } else {
        rollRandomParent(slot);
      }
    };
  }
  syncVisualFusionParents();

  const fusionPromptPreviewBox = document.getElementById("fusionPromptPreviewBox");
  const fusionPromptSummary = document.getElementById("fusionPromptSummary");
  const fusionPromptTextarea = document.getElementById("fusionPromptTextarea");
  const rerollFusionPromptBtn = document.getElementById("rerollFusionPromptBtn");

  function hideFusionPromptPreview() {
    if (fusionPromptPreviewBox) fusionPromptPreviewBox.hidden = true;
  }

  function pickUnusedRandomPairs(count) {
    const used = new Set();
    getAllCreatures().forEach(c => {
      if (c && Array.isArray(c.parents) && c.parents.length === 2) {
        used.add([String(c.parents[0]), String(c.parents[1])].sort().join("||"));
      }
    });
    const chosen = [];
    let attempts = 0;
    while (chosen.length < count && attempts < 400) {
      attempts += 1;
      const idxA = Math.floor(Math.random() * POPULAR_PARENTS.length);
      let idxB = Math.floor(Math.random() * POPULAR_PARENTS.length);
      if (idxB === idxA) continue;
      const a = POPULAR_PARENTS[idxA];
      const b = POPULAR_PARENTS[idxB];
      const key = [a, b].sort().join("||");
      if (used.has(key)) continue;
      used.add(key);
      chosen.push([a, b]);
    }
    return chosen;
  }

  function buildNewFusionMasterPrompt(pairs) {
    const isSeries = pairs.length > 1;
    const isSingleMega = pairs.length === 1 && pairs[0][1] === "__MEGA__";
    const isSingleAlola = pairs.length === 1 && pairs[0][1] === "__ALOLA__";
    const pairsList = pairs.map((p, i) => (
      p[1] === "__MEGA__"
        ? `- Méga-Forme ${i + 1} : Méga-${p[0]} (parents JSON : ["${p[0]}", "Méga"])`
        : p[1] === "__ALOLA__"
          ? `- Forme d'Alola ${i + 1} : ${p[0]} d'Alola (parents JSON : ["${p[0]}", "Alola"])`
          : `- Fusion ${i + 1} : PARENT 1 [55-60 % — GÉOMÉTRIE DU VISAGE & OSSATURE] = ${p[0]}  ×  PARENT 2 [40-45 % — COULEURS, MATIÈRE & MUTATIONS] = ${p[1]}`
    )).join("\n");
    const todayIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

    const roleHeader = isSingleMega
      ? `Tu es le lead designer 3D de Pokinder / Pokefight. Conçois UNE MÉGA-FORME (Méga-Évolution ultime) originale et spectaculaire de ${pairs[0][0]} (nommée "Méga-${pairs[0][0]}", parents JSON ["${pairs[0][0]}", "Méga"], morphologie transcendée, armure/crêtes/aura d'énergie débordante, BST rehaussé). RÈGLE VISAGE OBLIGATOIRE : préserve fidèlement le visage, la forme des yeux et le regard iconique de ${pairs[0][0]} afin qu'on le reconnaisse au premier coup d'œil :`
      : isSingleAlola
        ? `Tu es le lead designer 3D de Pokinder / Pokefight. Conçois UNE FORME D'ALOLA (mutation régionale radicale et surprenante, dans l'esprit de Noadkoko d'Alola au cou géant, Gravalanch d'Alola magnétique à barbe ou Ossatueur d'Alola Spectre) de ${pairs[0][0]} (nommée "${pairs[0][0]} d'Alola", parents JSON ["${pairs[0][0]}", "Alola"]). RÈGLES STRICTES : changement complet de type(s) et forte mutation anatomique/silhouette adaptée à un biome inattendu (glacier, volcan d'obsidienne, abysses, désert aride, orage magnétique, brume spectrale, marais toxique ou cristal). INTERDICTION FORMELLE des clichés tropicaux répétitifs (PAS de collier de fleurs, PAS d'hibiscus, PAS de couronne florale, PAS de thème plage/Tahiti). RÈGLE VISAGE OBLIGATOIRE : préserve fidèlement le VISAGE, la forme des yeux, le regard et l'expression iconique de ${pairs[0][0]} afin qu'on reconnaisse immédiatement le Pokémon d'origine dès le premier coup d'œil, tout en transformant son corps, ses couleurs et ses éléments pour son nouveau biome :`
        : `Tu es le lead designer 3D de Pokinder / Pokefight. Conçois ${isSeries ? `une série de ${pairs.length} nouvelles fusions organiques et audacieuses` : "UNE nouvelle fusion organique et audacieuse"} à l'équilibre idéal **55–60 % Parent 1 / 40–45 % Parent 2** (visage reconnaissable du Parent 1 + véritable mutation de couleurs, de matière et d'anatomie du Parent 2, ZÉRO effet cosplay) :`;

    const designRules = (isSingleMega || isSingleAlola)
      ? [
          "RÈGLES DE DESIGN STRICTES :",
          "1. VERROUILLAGE FACIAL OBLIGATOIRE : le visage, la géométrie du crâne, les yeux, le museau/bec et l'expression du Pokémon d'origine doivent rester immédiatement reconnaissables (JAMAIS un monstre de fantasy générique ni un animal réaliste).",
          "2. Substitution organique propre (pas de collage surchargé) + 1 à 2 traits signatures forts.",
          "3. Style visuel OBLIGATOIRE : figurine 3D sculptée en vinyle/argile matte-satin (rendu Blender Cycles / Super Smash Bros. Ultimate / Nintendo Amiibo / Pixar 3D), volumes arrondis et profonds, yeux 3D brillants en verre, zéro contour noir 2D, zéro cel-shading, zéro illustration 2D plate, zéro ombre au sol, fond blanc pur (#FFFFFF).",
          "4. Stats calibrées naturellement, et EXACTEMENT 12 attaques cohérentes en français (la 1re étant l'attaque signature).",
          "5. Dans prompts.front, prompts.back, prompts.gif et prompts.video : description 100 % physique/anatomique ultra-précise du visage (sans noms officiels de Pokémon) pour que le visage reste totalement fidèle."
        ]
      : [
          "RÈGLES DE DESIGN STRICTES (ÉQUILIBRE 55–60 % PARENT 1 / 40–45 % PARENT 2 — FUSION ORGANIQUE ANTI-COSPLAY) :",
          "1. PARENT 1 (55–60 %) — GÉOMÉTRIE DU VISAGE VERROUILLÉE + OSSATURE DE BASE :",
          "   - GÉOMÉTRIE FACIALE 100 % IDENTIFIABLE (FORME, PAS FORCÉMENT COULEUR) : conserve fidèlement la géométrie exacte du crâne, la forme et le placement des yeux, le museau/bec/trompe/bouche (ou l'absence de bouche si le Parent 1 n'en a pas), les oreilles et l'expression iconique du Parent 1. On doit reconnaître le Parent 1 au premier regard MÊME une fois recoloré et transformé. Ne JAMAIS inverser les rôles (ne jamais remplacer sa tête par celle du Parent 2, ni dériver vers un monstre fantasy générique, gargouille de pierre ou animal réaliste).",
          "   - OSSATURE ADAPTÉE : garde la posture et la silhouette de base du Parent 1 comme squelette de départ, mais sculpte et modifie réellement ses proportions, membres, cou et queue pour qu'ils fusionnent avec la biologie du Parent 2.",
          "2. PARENT 2 (40–45 %) — PALETTE DE COULEURS, MATIÈRE VIVANTE & MUTATIONS PROFONDES :",
          "   - RECOLORATION & MATIÈRE DU PARENT 2 OBLIGATOIRES : ne garde PAS la peau/fourrure intacte du Parent 1 dans ses couleurs d'origine ! Fais absorber au corps (et même au visage) du Parent 1 la palette chromatique principale (ou un vrai métissage de couleurs) ET la matière biologique du Parent 2 (peau visqueuse qui fond, coquille craquelée, écorce/feuillage, carapace, écailles, roche, laine, cristaux, métal, flammes, brume…).",
          "   - MUTATIONS ANATOMIQUES RÉELLES : intègre 2 à 3 traits emblématiques du Parent 2 qui POUSSENT organiquement de l'anatomie du Parent 1 (membres transformés, queue végétale/enflammée/visqueuse, carapace soudée au torse, ailes, cornes, motifs corporels) pour que le Parent 2 soit tout aussi immédiatement reconnaissable que le Parent 1.",
          "   - INTERDICTION FORMELLE DU « COSPLAY » : INTERDIT de laisser un Parent 1 intact dans ses couleurs d'origine en lui posant simplement un accessoire du Parent 2 (PAS de panier/sac à dos posé, PAS de collier de fleurs posé sur un corps non modifié, PAS de pantalon/chapeau enfilé). La créature doit sembler née biologiquement de ses deux parents (esprit des meilleures fusions organiques).",
          "3. NOM VALISE PRIORITAIRE SUR PARENT 1 : le nom français (champ \"name\") DOIT commencer par la racine/syllabe reconnaissable du PARENT 1 en premier + terminaison issue du Parent 2 (ex. Florizarre × Dracaufeu -> Floridrac ; Ronflex × Méganium -> Ronflium ; Soporifik × Tadmorv -> Sopormorv ; Héricendre × Noeunoeuf -> Hérinoeuf).",
          "4. Style visuel OBLIGATOIRE : figurine 3D sculptée en vinyle/argile matte-satin (rendu Blender Cycles / Super Smash Bros. Ultimate / Nintendo Amiibo / Pixar 3D), proportions lisibles et fidèles au design Nintendo, volumes profonds et organiques, yeux 3D brillants en verre, zéro contour noir 2D, zéro cel-shading, zéro illustration 2D plate, zéro ombre au sol, fond blanc pur (#FFFFFF).",
          "5. Stats calibrées naturellement sur la moyenne BST des 2 parents, et EXACTEMENT 12 attaques cohérentes en français (la 1re étant l'attaque signature).",
          "6. RÈGLE POUR prompts.front : commence IMPÉRATIVEMENT par 2 phrases décrivant avec précision la géométrie faciale exacte du Parent 1 (forme de la tête, yeux, museau/trompe/bouche, expression) habillée de la nouvelle palette chromatique et matière issue du Parent 2, puis décris le corps hybride profondément muté (matière, couleurs, membres, queue et traits organiques du Parent 2). N'écris pas de noms officiels de Pokémon dans prompts.front/back/gif/video."
        ];

    return [
      roleHeader,
      pairsList,
      "",
      ...designRules,
      "",
      `FORMAT DE SORTIE : renvoie ${isSeries ? "un tableau JSON valide contenant les " + pairs.length + " fiches" : "un objet JSON valide"} au schéma exact Pokinder :`,
      "{",
      '  "id": "nom-slug-12345-99",',
      '  "name": "Nom valise français commençant par la racine du Parent 1",',
      '  "parents": ["Parent1", "Parent2"],',
      '  "types": ["Type1 FR", "Type2 FR"],',
      '  "category": "Pokémon [2 mots FR]",',
      '  "signature_move": "Attaque signature FR",',
      '  "fx_color": "#HEX",',
      '  "lore": "Deux courtes phrases Pokédex évocatrices en français.",',
      '  "stats": { "PV": 85, "ATK": 90, "DEF": 85, "ATK S": 95, "DEF S": 90, "VIT": 90 },',
      '  "moves": [ { "name": "...", "type": "Type FR", "category": "Physique|Spécial|Statut", "power": 90, "accuracy": 100, "pp": 15 } /* 12 attaques */ ],',
      '  "image_front": "./data/assets/<id>_front.png",',
      '  "image_back": null,',
      '  "animation_gif": null,',
      '  "prompts": {',
      '    "front": "Prompt anglais détaillé (150-210 mots) : 1) Exact facial geometry, head silhouette, eye shape/placement, snout/mouth and iconic expression of Parent 1, recolored and textured using Parent 2\'s chromatic palette & biological material (strictly recognizable Nintendo monster design, NEVER generic western dragon/gargoyle/realistic animal); 2) Deeply mutated organic hybrid body (55-60% Parent 1 skeleton / 40-45% Parent 2 colors, material, limbs, tail & anatomy — NEVER cosplay or a costume/accessory pasted onto an unaltered Parent 1); 3) 3D CGI studio render of a physical sculpted matte-satin vinyl figurine (Blender Cycles / Smash Bros. Ultimate), three-quarter front view, isolated on pure flat white background (#FFFFFF), zero outlines, zero ground shadow.",',
      '    "back": "Prompt anglais d\'édition (80-120 mots) : true three-quarter BACK battle view in lost profile (body and head/snout MUST face toward the RIGHT side of the frame, STRICTLY NEVER facing left, NOT looking back at camera), identical sculpted 3D figurine materials & colors, isolated on pure white (#FFFFFF), zero ground shadow.",',
      '    "gif": "Generate a seamless looping animated GIF (format GIF uniquement, 1:1, fixed camera, solid pure black #000000 background) of this exact 3D creature executing its signature attack with glowing energy effects, then returning smoothly to idle stance. No text, no UI.",',
      '    "video": "Single unbroken continuous 3-second battle video, fixed camera, solid pure pitch-black background (#000000), animate this exact 3D creature executing its signature attack with dynamic Nintendo 3D motion and reactive lighting, then returning smoothly to idle battle stance. No scene cuts, no text, no UI."',
      '  },',
      `  "created_at": "${todayIso}"`,
      "}",
      "",
      "Types FR autorisés uniquement : Plante, Normal, Ténèbres, Dragon, Eau, Électrik, Spectre, Acier, Feu, Fée, Sol, Glace, Combat, Vol, Insecte, Roche, Poison, Psy.",
      isSeries
        ? "Commence par me donner les fiches JSON complètes des créatures, puis propose-moi de générer leurs images 3D de FACE une par une (en vérifiant que la géométrie faciale du Parent 1 ET les couleurs/matières/mutations du Parent 2 soient tous deux immédiatement reconnaissables, sans effet cosplay)."
        : (isSingleMega || isSingleAlola)
          ? "Donne-moi la fiche JSON complète, puis génère directement son image 3D de FACE (visage du Pokémon d'origine pleinement reconnaissable, figurine 3D sculptée sur fond blanc pur #FFFFFF, sans ombre au sol)."
          : `Donne-moi la fiche JSON complète, puis génère directement son image 3D de FACE en fusionnant organiquement à 55–60 % / 40–45 % : garde la géométrie faciale et l'ossature reconnaissables de ${pairs[0][0]} (Parent 1) tout en transformant franchement ses couleurs, sa matière corporelle et son anatomie avec l'ADN de ${pairs[0][1]} (Parent 2) — ZÉRO cosplay, figurine 3D sculptée sur fond blanc pur #FFFFFF, sans ombre au sol.`
    ].join("\n");
  }

  function generateAndCopyFusionPrompt() {
    let pairs = [];
    if (fusionMode === "manual") {
      const pa = selA.value;
      const pb = selB.value;
      if (specialFormMode === "mega") {
        pairs = [[pa, "__MEGA__"]];
      } else if (specialFormMode === "alola") {
        pairs = [[pa, "__ALOLA__"]];
      } else {
        if (pa === pb) return showToast("⚠ Choisis deux parents différents (ou clique sur MÉGA / ALOLA)");
        pairs = [[pa, pb]];
      }
    } else {
      const cnt = Math.max(1, Math.min(3, Number(document.getElementById("fusionCount").value) || 3));
      pairs = pickUnusedRandomPairs(cnt);
      if (!pairs.length) return showToast("⚠ Impossible de tirer une paire inédite");
    }

    const promptText = buildNewFusionMasterPrompt(pairs);
    const pairSummary = pairs.map(p => (p[1] === "__MEGA__" ? `⚡ Méga-${p[0]}` : p[1] === "__ALOLA__" ? `🌴 ${p[0]} d'Alola` : `${p[0]} × ${p[1]}`)).join(" • ");

    if (fusionPromptSummary) {
      fusionPromptSummary.textContent = fusionMode === "manual"
        ? `Fusion : ${pairSummary}`
        : `Tirage : ${pairSummary}`;
    }
    if (rerollFusionPromptBtn) {
      rerollFusionPromptBtn.hidden = fusionMode !== "random";
    }
    if (fusionPromptTextarea) {
      fusionPromptTextarea.value = promptText;
    }
    if (fusionPromptPreviewBox) {
      fusionPromptPreviewBox.hidden = false;
    }

    copyPrompt(promptText, fusionMode === "manual" ? `Fusion (${pairSummary})` : `Série (${pairSummary})`);
  }

  document.getElementById("fusionTabManual").onclick = () => {
    fusionMode = "manual";
    document.getElementById("fusionTabManual").classList.add("active");
    document.getElementById("fusionTabRandom").classList.remove("active");
    document.getElementById("fusionManualBox").hidden = false;
    document.getElementById("fusionRandomBox").hidden = true;
    hideFusionPromptPreview();
  };

  document.getElementById("fusionTabRandom").onclick = () => {
    fusionMode = "random";
    document.getElementById("fusionTabRandom").classList.add("active");
    document.getElementById("fusionTabManual").classList.remove("active");
    document.getElementById("fusionManualBox").hidden = true;
    document.getElementById("fusionRandomBox").hidden = false;
    hideFusionPromptPreview();
  };

  function buildGuided3StepFusionPrompt(pairs) {
    const baseMaster = buildNewFusionMasterPrompt(pairs);
    const isSingleMega = pairs.length === 1 && pairs[0][1] === "__MEGA__";
    const isSingleAlola = pairs.length === 1 && pairs[0][1] === "__ALOLA__";
    const pairLabel = pairs.map(p => (
      p[1] === "__MEGA__" ? `⚡ Méga-${p[0]} (Méga-Forme)`
        : p[1] === "__ALOLA__" ? `🌴 ${p[0]} d'Alola (Forme Alternative)`
          : `${p[0]} × ${p[1]}`
    )).join(" • ");
    return [
      "=== PROTOCOLE POKINDER — GÉNÉRATION GUIDÉE EN 3 ÉTAPES CONSÉCUTIVES ===",
      `Fusion(s) demandée(s) : ${pairLabel}`,
      "",
      "RÈGLE IMPORTANTE : Tu dois procéder en 3 étapes consécutives et t'arrêter après chaque étape en attendant mon feu vert (« Go »).",
      "",
      "▶ ÉTAPE 1 (À FAIRE MAINTENANT) : JSON + IMAGE DE FACE",
      "- Génère la fiche JSON complète au format Pokinder/Pokefight + l'image de FACE (figurine 3D studio sur fond blanc pur #FFFFFF).",
      isSingleMega ? "- Mode MÉGA-FORME : transcende le Pokémon d'origine (armure, crêtes, énergie élémentaire débordante, nom Méga-…, parents JSON [Parent1, \"Méga\"] et BST rehaussé)." : isSingleAlola ? "- Mode FORME D'ALOLA : mutation régionale radicale (changement complet de type(s), transformation anatomique forte adaptée à un biome surprenant : glacier, volcan, abysses, magnétisme, spectre, désert ou cristal — INTERDICTION de colliers de fleurs, hibiscus ou clichés Tahiti ; RÈGLE VISAGE OBLIGATOIRE : garde fidèlement le visage, la forme des yeux et le regard reconnaissable du Pokémon d'origine tout en réinventant son corps ; nom … d'Alola, parents JSON [Parent1, \"Alola\"])." : "- ÉQUILIBRE FUSION ORGANIQUE 55–60 % / 40–45 % (ANTI-COSPLAY) : garde la géométrie faciale reconnaissable et l'ossature de base du Parent 1 (et sa racine en début de nom), mais transfère franchement la palette de couleurs, la matière vivante et des mutations anatomiques réelles du Parent 2 dans tout le corps — INTERDIT de laisser un Parent 1 intact dans ses couleurs d'origine avec juste un accessoire posé dessus.",
      "- À la fin de l'Étape 1, STOPPE-TOI et demande-moi : « Dis-moi Go pour passer à l'Étape 2 (vue de Dos). »",
      "",
      "▶ ÉTAPE 2 (UNIQUEMENT QUAND JE DIRAI « Go ») : IMAGE DE DOS",
      "- Génère la vue de DOS (trois-quarts dos) strictement cohérente avec la figurine de Face (mêmes couleurs, proportions, accessoires, style 3D studio sur fond blanc pur #FFFFFF). ORIENTATION OBLIGATOIRE : le corps et le visage/museau du Pokémon doivent IMPÉRATIVEMENT être orientés vers la DROITE (profil perdu vers la droite, JAMAIS vers la gauche).",
      "- À la fin de l'Étape 2, STOPPE-TOI et demande-moi : « Dis-moi Go pour passer à l'Étape 3 (vidéo d'animation). »",
      "",
      "▶ ÉTAPE 3 (UNIQUEMENT QUAND JE DIRAI « Go » À NOUVEAU) : VIDÉO D'ANIMATION",
      "- Génère ou propose la vidéo d'animation courte (3 à 5 s, boucle fluide) montrant la créature en train d'exécuter son attaque signature, cohérente avec le design de la Face, prête à être importée dans Pokinder.",
      "",
      "--- CAHIER DES CHARGES TECHNIQUE POKINDER (POUR L'ÉTAPE 1) ---",
      baseMaster
    ].join("\n");
  }

  function generateAndCopyGuidedStepPrompt() {
    let pairs = [];
    if (fusionMode === "manual") {
      const pa = selA.value;
      const pb = selB.value;
      if (specialFormMode === "mega") {
        pairs = [[pa, "__MEGA__"]];
      } else if (specialFormMode === "alola") {
        pairs = [[pa, "__ALOLA__"]];
      } else {
        if (pa === pb) return showToast("⚠ Choisis deux parents différents (ou clique sur MÉGA / ALOLA)");
        pairs = [[pa, pb]];
      }
    } else {
      const cnt = Math.max(1, Math.min(3, Number(document.getElementById("fusionCount").value) || 3));
      pairs = pickUnusedRandomPairs(cnt);
      if (!pairs.length) return showToast("⚠ Impossible de tirer une paire inédite");
    }

    const promptText = buildGuided3StepFusionPrompt(pairs);
    const pairSummary = pairs.map(p => (p[1] === "__MEGA__" ? `⚡ Méga-${p[0]}` : p[1] === "__ALOLA__" ? `🌴 ${p[0]} d'Alola` : `${p[0]} × ${p[1]}`)).join(" • ");

    if (fusionPromptSummary) {
      fusionPromptSummary.textContent = `Guidé 3 étapes : ${pairSummary}`;
    }
    if (rerollFusionPromptBtn) {
      rerollFusionPromptBtn.hidden = fusionMode !== "random";
    }
    if (fusionPromptTextarea) {
      fusionPromptTextarea.value = promptText;
    }
    if (fusionPromptPreviewBox) {
      fusionPromptPreviewBox.hidden = false;
    }

    copyPrompt(promptText, `Prompt guidé 3 étapes (${pairSummary})`);
  }

  document.getElementById("copyFusionPromptBtn").onclick = () => generateAndCopyFusionPrompt();
  const copyGuidedStepPromptBtn = document.getElementById("copyGuidedStepPromptBtn");
  if (copyGuidedStepPromptBtn) {
    copyGuidedStepPromptBtn.onclick = () => generateAndCopyGuidedStepPrompt();
  }
  if (rerollFusionPromptBtn) {
    rerollFusionPromptBtn.onclick = () => generateAndCopyFusionPrompt();
  }

  /* =========================================================
     IMPORT DIRECT D'UN NOUVEAU POKÉMON (JSON + IMAGE) — V3.2.5
     ========================================================= */
  const importJsonText = document.getElementById("importJsonText");
  const importJsonFile = document.getElementById("importJsonFile");
  const importJsonStatus = document.getElementById("importJsonStatus");
  const importArrayPickerBox = document.getElementById("importArrayPickerBox");
  const importArraySelect = document.getElementById("importArraySelect");
  const importFrontFile = document.getElementById("importFrontFile");
  const importFrontPreview = document.getElementById("importFrontPreview");
  const importFrontPlaceholder = document.getElementById("importFrontPlaceholder");
  const importBackFile = document.getElementById("importBackFile");
  const importBackPreview = document.getElementById("importBackPreview");
  const importBackPlaceholder = document.getElementById("importBackPlaceholder");
  const importGifFile = document.getElementById("importGifFile");
  const importGifPreview = document.getElementById("importGifPreview");
  const importGifVideoPreview = document.getElementById("importGifVideoPreview");
  const importGifPlaceholder = document.getElementById("importGifPlaceholder");
  const importDirectApprove = document.getElementById("importDirectApprove");

  let parsedImportCards = [];
  let importFrontPreviewUrl = null;
  let importBackPreviewUrl = null;
  let importGifPreviewUrl = null;

  function resetImportPokemonModal() {
    parsedImportCards = [];
    if (importJsonText) importJsonText.value = "";
    if (importJsonFile) importJsonFile.value = "";
    if (importJsonStatus) {
      importJsonStatus.hidden = true;
      importJsonStatus.textContent = "";
      importJsonStatus.className = "import-json-status";
    }
    if (importArrayPickerBox) importArrayPickerBox.hidden = true;
    if (importArraySelect) importArraySelect.innerHTML = "";
    if (importFrontFile) importFrontFile.value = "";
    if (importBackFile) importBackFile.value = "";
    if (importGifFile) importGifFile.value = "";
    if (importDirectApprove) importDirectApprove.checked = false;
    if (importFrontPreviewUrl) {
      URL.revokeObjectURL(importFrontPreviewUrl);
      importFrontPreviewUrl = null;
    }
    if (importFrontPreview) {
      importFrontPreview.hidden = true;
      importFrontPreview.removeAttribute("src");
    }
    if (importFrontPlaceholder) importFrontPlaceholder.hidden = false;
    if (importBackPreviewUrl) {
      URL.revokeObjectURL(importBackPreviewUrl);
      importBackPreviewUrl = null;
    }
    if (importBackPreview) {
      importBackPreview.hidden = true;
      importBackPreview.removeAttribute("src");
    }
    if (importBackPlaceholder) importBackPlaceholder.hidden = false;
    if (importGifPreviewUrl) {
      URL.revokeObjectURL(importGifPreviewUrl);
      importGifPreviewUrl = null;
    }
    if (importGifPreview) {
      importGifPreview.hidden = true;
      importGifPreview.removeAttribute("src");
    }
    if (importGifVideoPreview) {
      try { importGifVideoPreview.pause(); } catch {}
      importGifVideoPreview.hidden = true;
      importGifVideoPreview.removeAttribute("src");
    }
    if (importGifPlaceholder) importGifPlaceholder.hidden = false;
  }

  function updateImportJsonStatusBadge() {
    if (!importJsonStatus) return;
    if (!parsedImportCards.length) return;
    const idx = importArraySelect && !importArrayPickerBox.hidden ? Number(importArraySelect.value) || 0 : 0;
    const card = parsedImportCards[idx] || parsedImportCards[0];
    if (!card) return;
    const typesTxt = Array.isArray(card.types) && card.types.length ? card.types.join(" / ") : "Normal";
    const parentsTxt = Array.isArray(card.parents) && card.parents.length ? card.parents.join(" × ") : "Fusion";
    const bst = sumStats(card.stats);
    const movesCnt = Array.isArray(card.moves) ? card.moves.length : 0;
    importJsonStatus.className = "import-json-status ok";
    importJsonStatus.textContent = `✓ ${card.name} • ${typesTxt} • ${parentsTxt}${bst ? " • BST " + bst : ""} • ${movesCnt} att.`;
    importJsonStatus.hidden = false;
  }

  function validateImportJsonInput() {
    const raw = importJsonText ? importJsonText.value : "";
    if (!raw.trim()) {
      parsedImportCards = [];
      if (importJsonStatus) importJsonStatus.hidden = true;
      if (importArrayPickerBox) importArrayPickerBox.hidden = true;
      return;
    }
    const res = extractJsonCardsFromText(raw);
    if (!res.ok) {
      parsedImportCards = [];
      if (importArrayPickerBox) importArrayPickerBox.hidden = true;
      if (importJsonStatus) {
        importJsonStatus.className = "import-json-status err";
        importJsonStatus.textContent = `⚠ ${res.error}`;
        importJsonStatus.hidden = false;
      }
      return;
    }
    parsedImportCards = res.cards;
    if (parsedImportCards.length > 1 && importArrayPickerBox && importArraySelect) {
      importArraySelect.innerHTML = parsedImportCards
        .map((c, i) => `<option value="${i}">${i + 1}. ${c.name} (${(c.parents || []).join(" × ")})</option>`)
        .join("");
      importArrayPickerBox.hidden = false;
    } else if (importArrayPickerBox) {
      importArrayPickerBox.hidden = true;
    }
    updateImportJsonStatusBadge();
  }

  document.getElementById("openImportPokemonBtn").onclick = () => {
    closeModal("fusionModal");
    resetImportPokemonModal();
    openModal("importPokemonModal");
  };

  if (importJsonText) {
    importJsonText.addEventListener("input", validateImportJsonInput);
  }
  if (importArraySelect) {
    importArraySelect.addEventListener("change", updateImportJsonStatusBadge);
  }

  document.getElementById("pasteImportJsonBtn").onclick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const txt = await navigator.clipboard.readText();
        if (txt && txt.trim()) {
          importJsonText.value = txt;
          validateImportJsonInput();
          showToast("📋 JSON collé depuis le presse-papiers !");
          return;
        }
      }
      showToast("ℹ Appui long dans la zone JSON → Coller");
    } catch {
      showToast("ℹ Appui long dans la zone JSON → Coller");
    }
  };

  if (importJsonFile) {
    importJsonFile.onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        importJsonText.value = text;
        validateImportJsonInput();
        showToast(`📁 ${f.name} chargé !`);
      } catch {
        showToast("⚠ Impossible de lire ce fichier JSON");
      }
      e.target.value = "";
    };
  }

  if (importFrontFile) {
    importFrontFile.onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (importFrontPreviewUrl) URL.revokeObjectURL(importFrontPreviewUrl);
      importFrontPreviewUrl = URL.createObjectURL(f);
      if (importFrontPreview) {
        importFrontPreview.src = importFrontPreviewUrl;
        importFrontPreview.hidden = false;
      }
      if (importFrontPlaceholder) importFrontPlaceholder.hidden = true;
    };
  }

  if (importBackFile) {
    importBackFile.onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (importBackPreviewUrl) URL.revokeObjectURL(importBackPreviewUrl);
      importBackPreviewUrl = URL.createObjectURL(f);
      if (importBackPreview) {
        importBackPreview.src = importBackPreviewUrl;
        importBackPreview.hidden = false;
      }
      if (importBackPlaceholder) importBackPlaceholder.hidden = true;
    };
  }

  if (importGifFile) {
    importGifFile.onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (importGifPreviewUrl) URL.revokeObjectURL(importGifPreviewUrl);
      importGifPreviewUrl = URL.createObjectURL(f);
      const isVid = /^video\//i.test(f.type || "") || /\.(mp4|webm|mov|m4v)$/i.test(f.name || "");
      if (isVid) {
        if (importGifPreview) {
          importGifPreview.hidden = true;
          importGifPreview.removeAttribute("src");
        }
        if (importGifVideoPreview) {
          importGifVideoPreview.src = importGifPreviewUrl;
          importGifVideoPreview.hidden = false;
          importGifVideoPreview.play().catch(() => {});
        }
      } else {
        if (importGifVideoPreview) {
          try { importGifVideoPreview.pause(); } catch {}
          importGifVideoPreview.hidden = true;
          importGifVideoPreview.removeAttribute("src");
        }
        if (importGifPreview) {
          importGifPreview.src = importGifPreviewUrl;
          importGifPreview.hidden = false;
        }
      }
      if (importGifPlaceholder) importGifPlaceholder.hidden = true;
    };
  }

  document.getElementById("confirmImportPokemonBtn").onclick = async () => {
    validateImportJsonInput();
    if (!parsedImportCards.length) {
      return showToast("⚠ Colle d'abord une fiche JSON valide");
    }
    const frontFile = importFrontFile && importFrontFile.files?.[0];
    if (!frontFile) {
      return showToast("⚠ Sélectionne l'image de FACE du Pokémon");
    }
    const backFile = importBackFile && importBackFile.files?.[0];
    const gifFile = importGifFile && importGifFile.files?.[0];

    const idx = importArraySelect && !importArrayPickerBox.hidden ? Number(importArraySelect.value) || 0 : 0;
    const rawCard = structuredClone(parsedImportCards[idx] || parsedImportCards[0]);

    const existingIds = new Set(getAllCreatures().map(c => c && c.id).filter(Boolean));
    let uid = String(rawCard.id || "").trim();
    if (!uid || existingIds.has(uid)) {
      uid = `${slugifyName(rawCard.name)}-${Date.now() % 100000}-${Math.floor(10 + Math.random() * 89)}`;
    }

    const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const targetStatus = importDirectApprove && importDirectApprove.checked ? "approved" : "pending";

    const frontBlob = URL.createObjectURL(frontFile);
    const backBlob = backFile ? URL.createObjectURL(backFile) : null;
    const gifBlob = gifFile ? URL.createObjectURL(gifFile) : null;
    if (gifFile && gifBlob && isVideoFile(gifFile)) {
      localVideoBlobUrls.add(gifBlob);
    }

    const cleanCardForGitHub = {
      ...rawCard,
      id: uid,
      name: String(rawCard.name || "Fusion").trim(),
      parents: Array.isArray(rawCard.parents) ? rawCard.parents : [],
      types: Array.isArray(rawCard.types) && rawCard.types.length ? rawCard.types : ["Normal"],
      category: String(rawCard.category || "Pokémon Fusion").trim(),
      signature_move: String(rawCard.signature_move || "Assaut Fusion").trim(),
      fx_color: String(rawCard.fx_color || "#38bdf8").trim(),
      lore: String(rawCard.lore || "").trim(),
      stats: (rawCard.stats && typeof rawCard.stats === "object")
        ? rawCard.stats
        : { PV: 80, ATK: 80, DEF: 80, "ATK S": 80, "DEF S": 80, VIT: 80 },
      moves: Array.isArray(rawCard.moves) ? rawCard.moves : [],
      image_front: `./data/assets/${uid}_front.png`,
      image_back: backFile ? `./data/assets/${uid}_back.png` : null,
      animation_gif: gifFile ? `./data/assets/${uid}_attack.webp` : null,
      created_by: String(rawCard.created_by || (typeof getActiveProfileDisplayName === "function" ? getActiveProfileDisplayName() : "") || "").trim() || undefined,
      created_at: String(rawCard.created_at || nowIso)
    };

    const localCard = {
      ...cleanCardForGitHub,
      status: targetStatus,
      image_front: frontBlob,
      image_back: backBlob,
      animation_gif: gifBlob
    };

    // Injection locale immédiate pour feedback instantané
    if (targetStatus === "approved") {
      localCard.approved_at = nowIso;
      approved = [localCard, ...approved.filter(x => x.id !== uid)];
      if (replaySessionMode !== "demo") {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
      }
      remoteHistory = [localCard, ...remoteHistory.filter(x => x.id !== uid)];
    } else {
      deck = [localCard, ...deck.filter(x => x.id !== uid)];
      remoteHistory = [localCard, ...remoteHistory.filter(x => x.id !== uid)];
    }

    closeModal("importPokemonModal");
    if (targetStatus === "approved") {
      switchPage("matches");
    } else {
      switchPage("swipe");
    }
    updateCounters();
    renderDeck();
    if (currentPage === "matches") renderMatches();

    if (replaySessionMode === "demo" || !window.GitHubBridge.isConfigured()) {
      showToast(`✅ ${localCard.name} ajouté en local ! (Configure GitHub pour le sauvegarder en base)`);
      return;
    }

    const maxBytes = 20 * 1024 * 1024;
    if (frontFile.size > maxBytes || (backFile && backFile.size > maxBytes) || (gifFile && gifFile.size > maxBytes)) {
      showToast(`⚠ ${localCard.name} visible en local, mais un fichier dépasse 20 Mo pour GitHub.`);
      return;
    }

    const extOf = (file, fallback) => {
      const m = (file.name || "").match(/\.([a-z0-9]+)$/i);
      const ext = m ? m[1].toLowerCase() : fallback;
      return ["png", "jpg", "jpeg", "webp", "gif", "mp4", "webm", "mov", "m4v"].includes(ext) ? ext : fallback;
    };

    showToast(`⬆ Envoi de ${localCard.name} sur GitHub...`);
    try {
      const frontRel = `data/assets/${uid}_import_front.${extOf(frontFile, "png")}`;
      const upFront = await uploadFileToGitHub(frontRel, await fileToBase64(frontFile), `feat(import): face pour ${localCard.name}`);
      if (!upFront.ok) {
        showToast(`⚠ Échec upload Face (${upFront.reason}) — aperçu local conservé`);
        return;
      }

      let backRel = null;
      if (backFile) {
        backRel = `data/assets/${uid}_import_back.${extOf(backFile, "png")}`;
        const upBack = await uploadFileToGitHub(backRel, await fileToBase64(backFile), `feat(import): dos pour ${localCard.name}`);
        if (!upBack.ok) {
          showToast(`⚠ Échec upload Dos (${upBack.reason})`);
          backRel = null;
        }
      }

      let gifRel = null;
      if (gifFile) {
        gifRel = `data/assets/${uid}_import_gif.${extOf(gifFile, isVideoFile(gifFile) ? "mp4" : "webp")}`;
        const upGif = await uploadFileToGitHub(gifRel, await fileToBase64(gifFile), `feat(import): animation pour ${localCard.name}`);
        if (!upGif.ok) {
          showToast(`⚠ Échec upload Animation (${upGif.reason})`);
          gifRel = null;
        }
      }

      const jsonRel = `data/assets/${uid}_import_card.json`;
      const jsonB64 = utf8ToBase64(JSON.stringify(cleanCardForGitHub, null, 2));
      const upJson = await uploadFileToGitHub(jsonRel, jsonB64, `feat(import): fiche JSON pour ${localCard.name}`);
      if (!upJson.ok) {
        showToast(`⚠ Échec upload JSON (${upJson.reason}) — aperçu local conservé`);
        return;
      }

      startTrackedJob(uid, `Import & détourage de ${localCard.name}...`, "import_pokemon", {
        targetStatus
      });
      const dispRes = await window.GitHubBridge.dispatch("pokinder_import_pokemon", {
        id: uid,
        name: localCard.name,
        card_json_path: jsonRel,
        front_path: frontRel,
        back_path: backRel,
        gif_path: gifRel,
        target_status: targetStatus
      });
      if (!dispRes.ok) {
        activeJobs.delete(`${uid}:import_pokemon`);
        updateProgressBanner();
        showToast(`⚠ Fichiers envoyés, mais erreur dispatch (${dispRes.reason})`);
      } else {
        showToast(`🚀 ${localCard.name} envoyé ! Détourage & ajout en base en cours...`);
      }
    } catch (err) {
      showToast(`⚠ Erreur import : ${err && err.message ? err.message : "échec"}`);
    }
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
      if (specialFormMode === "mega") {
        payload = { mode: "manual", parent_a: pa, parent_b: pa, special_form: "mega", count: 1 };
        msg = `Générer ⚡ Méga-${pa} (PNG 3D transparent + stats + 12 attaques PokéAPI) ?`;
      } else if (specialFormMode === "alola") {
        payload = { mode: "manual", parent_a: pa, parent_b: "Alola", special_form: "alola", count: 1 };
        msg = `Générer 🌴 ${pa} d'Alola (forme alternative + stats + 12 attaques PokéAPI) ?`;
      } else {
        if (pa === pb) return showToast("⚠ Choisis deux parents différents (ou clique sur MÉGA / ALOLA)");
        payload = { mode: "manual", parent_a: pa, parent_b: pb, count: 1 };
        msg = `Générer la fusion ${pa} × ${pb} (PNG 3D transparent + stats + 12 attaques PokéAPI) ?`;
      }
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
  if (replayAllBtn) replayAllBtn.onclick = () => { closeModal("quickActionsModal"); handleReplayAllClick(); };
  const openQuickActionsBtn = document.getElementById("openQuickActionsBtn");
  if (openQuickActionsBtn) {
    openQuickActionsBtn.onclick = (e) => {
      if (e) e.stopPropagation();
      openModal("quickActionsModal");
    };
  }
  document.addEventListener("click", (e) => {
    const trigger = e.target && e.target.closest ? e.target.closest("[data-open-modal]") : null;
    if (trigger && trigger.dataset.openModal) {
      openModal(trigger.dataset.openModal);
    }
  });
  const quickImportPokemonBtn = document.getElementById("quickImportPokemonBtn");
  if (quickImportPokemonBtn) {
    quickImportPokemonBtn.onclick = () => {
      closeModal("quickActionsModal");
      resetImportPokemonModal();
      openModal("importPokemonModal");
    };
  }
  const quickSyncBtn = document.getElementById("quickSyncBtn");
  if (quickSyncBtn) {
    quickSyncBtn.onclick = () => {
      closeModal("quickActionsModal");
      fetchAllRemoteData(false);
      showToast("🔄 Synchronisation GitHub en cours...");
    };
  }
  const quickSettingsBtn = document.getElementById("quickSettingsBtn");
  if (quickSettingsBtn) {
    quickSettingsBtn.onclick = () => {
      closeModal("quickActionsModal");
      openModal("settingsModal");
    };
  }
  document.getElementById("replayDemoBtn").onclick = () => {
    closeModal("replayModal");
    startReplayAll("demo");
  };
  document.getElementById("replaySyncBtn").onclick = () => {
    closeModal("replayModal");
    startReplayAll("sync");
  };
  document.getElementById("openFusionBtn").onclick = () => { hideFusionPromptPreview(); openModal("fusionModal"); };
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

  const matchSearchInputEl = document.getElementById("matchSearchInput");
  const matchSearchClearBtn = document.getElementById("matchSearchClearBtn");
  if (matchSearchInputEl) {
    matchSearchInputEl.oninput = (e) => {
      currentSearch = e.target.value;
      if (matchSearchClearBtn) matchSearchClearBtn.hidden = !currentSearch.length;
      renderMatches();
    };
  }
  if (matchSearchClearBtn) {
    matchSearchClearBtn.onclick = () => {
      currentSearch = "";
      if (matchSearchInputEl) {
        matchSearchInputEl.value = "";
        matchSearchInputEl.focus();
      }
      matchSearchClearBtn.hidden = true;
      renderMatches();
    };
  }
  const POKEAPI_TYPE_IDS = {
    Normal: 1, Combat: 2, Vol: 3, Poison: 4, Sol: 5, Roche: 6,
    Insecte: 7, Spectre: 8, Acier: 9, Feu: 10, Eau: 11, Plante: 12,
    "Électrik": 13, Psy: 14, Glace: 15, Dragon: 16, "Ténèbres": 17, "Fée": 18
  };

  function getPokeApiTypeBadgeUrl(typeName) {
    const tid = POKEAPI_TYPE_IDS[typeName];
    return tid ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-viii/sword-shield/${tid}.png` : "";
  }

  function updateTypePickerTriggerUi() {
    const lbl = document.getElementById("matchTypePickerLabel");
    if (!lbl) return;
    if (!currentTypeFilter) {
      lbl.innerHTML = "Tous types";
    } else {
      const badgeUrl = getPokeApiTypeBadgeUrl(currentTypeFilter);
      lbl.innerHTML = badgeUrl
        ? `<img class="tp-mini-badge" src="${badgeUrl}" alt="${currentTypeFilter}" onerror="this.style.display='none'" />`
        : currentTypeFilter;
    }
    const allBtn = document.getElementById("typePickerAllBtn");
    if (allBtn) allBtn.classList.toggle("active", !currentTypeFilter);
    const grid = document.getElementById("typePickerGrid");
    if (grid) {
      grid.querySelectorAll(".type-tile-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.typeName === currentTypeFilter);
      });
    }
  }

  function renderTypePickerGrid() {
    const grid = document.getElementById("typePickerGrid");
    if (!grid) return;
    grid.innerHTML = ALL_TYPES.map(t => {
      const badgeUrl = getPokeApiTypeBadgeUrl(t);
      const col = (window.TYPE_COLORS && window.TYPE_COLORS[t]) || "#475569";
      return `
        <button class="type-tile-btn ${currentTypeFilter === t ? "active" : ""}" type="button" data-type-name="${t}">
          <img src="${badgeUrl}" alt="${t}" loading="lazy" onerror="this.parentElement.classList.add('img-failed')" />
          <span class="type-tile-fallback" style="background:${col}">${t}</span>
          <span class="type-tile-name">${t}</span>
        </button>`;
    }).join("");

    grid.querySelectorAll(".type-tile-btn").forEach(btn => {
      btn.onclick = () => {
        currentTypeFilter = btn.dataset.typeName || "";
        typeSelect.value = currentTypeFilter;
        updateTypePickerTriggerUi();
        closeModal("typePickerModal");
        renderMatches();
      };
    });
  }

  const matchTypePickerBtn = document.getElementById("matchTypePickerBtn");
  const typePickerAllBtn = document.getElementById("typePickerAllBtn");
  if (matchTypePickerBtn) {
    matchTypePickerBtn.onclick = () => {
      renderTypePickerGrid();
      updateTypePickerTriggerUi();
      openModal("typePickerModal");
    };
  }
  if (typePickerAllBtn) {
    typePickerAllBtn.onclick = () => {
      currentTypeFilter = "";
      typeSelect.value = "";
      updateTypePickerTriggerUi();
      closeModal("typePickerModal");
      renderMatches();
    };
  }
  typeSelect.onchange = (e) => {
    currentTypeFilter = e.target.value;
    updateTypePickerTriggerUi();
    renderMatches();
  };
  const SORT_LABELS = {
    recent: "🕒 Récents",
    note: "🏆 Note ↓",
    bst: "⚡ BST ↓",
    complete: "✅ Complétude",
    name: "🔤 Nom A-Z"
  };

  function updateSortPickerUi() {
    if (!SORT_LABELS[currentSort]) currentSort = "recent";
    const lbl = document.getElementById("matchSortPickerLabel");
    if (lbl) lbl.textContent = SORT_LABELS[currentSort] || "🕒 Récents";
    const sel = document.getElementById("matchSortSelect");
    if (sel) sel.value = currentSort;
    document.querySelectorAll("#sortPickerList .sort-option-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.sortVal === currentSort);
    });
  }

  const matchSortPickerBtn = document.getElementById("matchSortPickerBtn");
  if (matchSortPickerBtn) {
    matchSortPickerBtn.onclick = () => {
      updateSortPickerUi();
      openModal("sortPickerModal");
    };
  }
  document.querySelectorAll("#sortPickerList .sort-option-btn").forEach(btn => {
    btn.onclick = () => {
      currentSort = btn.dataset.sortVal || "recent";
      updateSortPickerUi();
      closeModal("sortPickerModal");
      renderMatches();
    };
  });
  document.getElementById("matchSortSelect").onchange = (e) => {
    currentSort = e.target.value;
    updateSortPickerUi();
    renderMatches();
  };
  updateSortPickerUi();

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
  const btnSuperLikeEl = document.getElementById("btnSuperLike");
  if (btnSuperLikeEl) btnSuperLikeEl.onclick = () => commitSwipe("superlike");
  document.getElementById("btnLike").onclick = () => commitSwipe("like");
  const guestCfgBtn = document.getElementById("guestOpenSettingsBtn");
  if (guestCfgBtn) guestCfgBtn.onclick = () => openModal("settingsModal");
  document.getElementById("btnRewind").onclick = () => {
    if (!historyStack.length) return showToast("Rien à annuler");
    const last = historyStack.pop();
    deck.unshift({ ...last.item, status: "pending" });
    if (last.action === "like" || last.action === "superlike") {
      approved = approved.filter(x => x.id !== last.item.id);
      if (last.action === "superlike") {
        superlikes = superlikes.filter(x => x.id !== last.item.id);
      }
      if (replaySessionMode !== "demo") {
        localStorage.setItem("pokinder_approved", JSON.stringify(approved));
        localStorage.setItem("pokinder_superlikes", JSON.stringify(superlikes));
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
    showToast("⚙ Passerelle GitHub enregistrée — synchronisation...");
    loadDeck(true);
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
    m.addEventListener("click", (e) => { if (e.target === m && m.dataset.lockBackdrop !== "true") m.classList.remove("open"); });
    const sheet = m.querySelector(".sheet");
    if (sheet && m.dataset.lockBackdrop !== "true") {
      let sy = 0, dy = 0, draggingSheet = false;
      sheet.addEventListener("touchstart", (e) => {
        if (m.dataset.lockBackdrop === "true") return;
        if (sheet.scrollTop > 2) return;
        sy = e.touches[0].clientY;
        dy = 0;
        draggingSheet = true;
      }, { passive: true });
      sheet.addEventListener("touchmove", (e) => {
        if (!draggingSheet || m.dataset.lockBackdrop === "true") return;
        dy = e.touches[0].clientY - sy;
        if (dy > 0 && sheet.scrollTop <= 2) {
          sheet.style.transform = `translateY(${Math.min(dy, 180)}px)`;
        }
      }, { passive: true });
      sheet.addEventListener("touchend", () => {
        if (!draggingSheet) return;
        draggingSheet = false;
        sheet.style.transform = "";
        if (dy > 70 && m.dataset.lockBackdrop !== "true") m.classList.remove("open");
      });
    }
  });


  /* =========================================================
     CARTE POKÉMON ULTRA-HOLOGRAPHIQUE VIVANTE (V1.1.0)
     ========================================================= */
  const tcgModal = document.getElementById("tcgModal");
  const tcgCardScene = document.getElementById("tcgCardScene");
  const tcgCardFanUnder = document.getElementById("tcgCardFanUnder");
  const tcgCard3d = document.getElementById("tcgCard3d");
  const tcgCardFront = document.getElementById("tcgCardFront");
  const tcgCardBack = document.getElementById("tcgCardBack");
  const tcgModalTitle = document.getElementById("tcgModalTitle");
  const tcgModalSub = document.getElementById("tcgModalSub");
  const tcgLivingBtn = document.getElementById("tcgLivingBtn");
  const tcgFlipCardBtn = document.getElementById("tcgFlipCardBtn");
  const tcgDownloadBtn = document.getElementById("tcgDownloadBtn");
  const tcgShareBtn = document.getElementById("tcgShareBtn");
  const tcgHoloPicker = document.getElementById("tcgHoloPicker");

  let tcgList = [];
  let tcgIndex = 0;
  let tcgLivingEnabled = true;
  let tcgLivingTimer = null;
  let tcgIdleRaf = null;
  let tcgInteracting = false;
  let tcgIsFlipping = false;
  let tcgIsExporting = false;
  let tcgHoloMode = localStorage.getItem("pokinder_last_holo") || "rainbow";
  if (!["light", "rainbow", "silver", "gold", "cosmos"].includes(tcgHoloMode)) tcgHoloMode = "rainbow";

  const TCG_HOLO_LABELS = {
    light: "Light",
    rainbow: "Rainbow",
    silver: "Silver",
    gold: "Gold",
    cosmos: "Cosmos"
  };

  function getTcgHoloOpacity(interacting = false) {
    if (tcgHoloMode === "light") {
      return "0";
    }
    if (tcgHoloMode === "cosmos") {
      return interacting ? "0.82" : "0.58";
    }
    if (tcgHoloMode === "rainbow") {
      return interacting ? "0.74" : "0.48";
    }
    return interacting ? "0.68" : "0.40";
  }

  function applyTcgHoloVisuals() {
    tcgCard3d.classList.remove("holo-light", "holo-rainbow", "holo-silver", "holo-gold", "holo-cosmos");
    tcgCard3d.classList.add(`holo-${tcgHoloMode}`);
    tcgCard3d.style.setProperty("--holo-opacity", getTcgHoloOpacity(tcgInteracting));
    try { localStorage.setItem("pokinder_last_holo", tcgHoloMode); } catch { /* ignore */ }
    if (tcgHoloPicker) {
      tcgHoloPicker.querySelectorAll(".tcg-finish-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.holo === tcgHoloMode);
      });
    }
    const collectorSub = document.getElementById("tcgBackSub");
    if (collectorSub) {
      collectorSub.textContent = `Édition ${TCG_HOLO_LABELS[tcgHoloMode] || "Holo"} • V3.2.5`;
    }
    if (tcgModal && tcgModal.classList.contains("open")) {
      renderTcgFanUnder(tcgFanPreviewDelta);
    }
  }

  const TCG_THEMES = {
    Feu:      { bg: "linear-gradient(155deg, #f97316 0%, #dc2626 52%, #7f1d1d 100%)", art: "radial-gradient(circle at 50% 45%, #7c2d12, #1c0a05 78%)", aura: "rgba(251, 146, 60, 0.58)", glow: "rgba(249, 115, 22, 0.42)", energy: "#ef4444", ink: "#fff7ed", soft: "rgba(255,247,237,0.88)", panel: "rgba(15, 5, 2, 0.34)", border: "rgba(254, 215, 170, 0.28)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Eau:      { bg: "linear-gradient(155deg, #38bdf8 0%, #0284c7 52%, #1e3a8a 100%)", art: "radial-gradient(circle at 50% 45%, #0c4a6e, #051324 78%)", aura: "rgba(56, 189, 248, 0.58)", glow: "rgba(56, 189, 248, 0.42)", energy: "#0ea5e9", ink: "#f0f9ff", soft: "rgba(240,249,255,0.88)", panel: "rgba(3, 18, 36, 0.34)", border: "rgba(186, 230, 253, 0.3)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Plante:   { bg: "linear-gradient(155deg, #4ade80 0%, #16a34a 52%, #14532d 100%)", art: "radial-gradient(circle at 50% 45%, #14532d, #05180d 78%)", aura: "rgba(74, 222, 128, 0.55)", glow: "rgba(34, 197, 94, 0.4)", energy: "#22c55e", ink: "#f0fdf4", soft: "rgba(240,253,244,0.88)", panel: "rgba(4, 24, 12, 0.34)", border: "rgba(187, 247, 208, 0.28)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    "Électrik": { bg: "linear-gradient(155deg, #fef08a 0%, #facc15 50%, #ca8a04 100%)", art: "radial-gradient(circle at 50% 45%, #422006, #130b02 78%)", aura: "rgba(250, 204, 21, 0.6)", glow: "rgba(250, 204, 21, 0.45)", energy: "#eab308", ink: "#1c1917", soft: "rgba(28,25,23,0.84)", panel: "rgba(255, 255, 255, 0.45)", border: "rgba(113, 63, 18, 0.24)", shadow: "0 1px 0 rgba(255,255,255,0.55)" },
    Psy:      { bg: "linear-gradient(155deg, #c084fc 0%, #9333ea 52%, #4c1d95 100%)", art: "radial-gradient(circle at 50% 45%, #4c1d95, #120624 78%)", aura: "rgba(192, 132, 252, 0.58)", glow: "rgba(168, 85, 247, 0.45)", energy: "#a855f7", ink: "#faf5ff", soft: "rgba(250,245,255,0.88)", panel: "rgba(20, 6, 40, 0.36)", border: "rgba(233, 213, 255, 0.3)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Dragon:   { bg: "linear-gradient(155deg, #fbbf24 0%, #b45309 48%, #0f766e 100%)", art: "radial-gradient(circle at 50% 45%, #134e4a, #090d16 78%)", aura: "rgba(251, 191, 36, 0.58)", glow: "rgba(245, 158, 11, 0.45)", energy: "#d97706", ink: "#fffbeb", soft: "rgba(255,251,235,0.88)", panel: "rgba(15, 12, 5, 0.38)", border: "rgba(253, 230, 138, 0.34)", shadow: "0 1px 2px rgba(0,0,0,0.5)" },
    Acier:    { bg: "linear-gradient(155deg, #e2e8f0 0%, #94a3b8 50%, #475569 100%)", art: "radial-gradient(circle at 50% 45%, #334155, #0b1120 78%)", aura: "rgba(148, 163, 184, 0.55)", glow: "rgba(148, 163, 184, 0.4)", energy: "#64748b", ink: "#0f172a", soft: "rgba(15,23,42,0.84)", panel: "rgba(255, 255, 255, 0.46)", border: "rgba(15, 23, 42, 0.2)", shadow: "0 1px 0 rgba(255,255,255,0.55)" },
    "Ténèbres": { bg: "linear-gradient(155deg, #334155 0%, #1e1b4b 52%, #090a12 100%)", art: "radial-gradient(circle at 50% 45%, #312e81, #04050a 78%)", aura: "rgba(129, 140, 248, 0.5)", glow: "rgba(99, 102, 241, 0.42)", energy: "#334155", ink: "#f8fafc", soft: "rgba(226,232,240,0.88)", panel: "rgba(2, 6, 23, 0.5)", border: "rgba(148, 163, 184, 0.3)", shadow: "0 1px 2px rgba(0,0,0,0.65)" },
    "Fée":    { bg: "linear-gradient(155deg, #f9a8d4 0%, #ec4899 52%, #831843 100%)", art: "radial-gradient(circle at 50% 45%, #701a75, #1b051d 78%)", aura: "rgba(244, 114, 182, 0.58)", glow: "rgba(236, 72, 153, 0.42)", energy: "#ec4899", ink: "#fdf2f8", soft: "rgba(253,242,248,0.9)", panel: "rgba(36, 5, 22, 0.34)", border: "rgba(251, 207, 232, 0.32)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Glace:    { bg: "linear-gradient(155deg, #a5f3fc 0%, #22d3ee 50%, #0e7490 100%)", art: "radial-gradient(circle at 50% 45%, #155e75, #051821 78%)", aura: "rgba(103, 232, 249, 0.58)", glow: "rgba(34, 211, 238, 0.45)", energy: "#06b6d4", ink: "#083344", soft: "rgba(8,51,68,0.86)", panel: "rgba(255, 255, 255, 0.48)", border: "rgba(8, 51, 68, 0.2)", shadow: "0 1px 0 rgba(255,255,255,0.5)" },
    Spectre:  { bg: "linear-gradient(155deg, #818cf8 0%, #4338ca 52%, #1e1b4b 100%)", art: "radial-gradient(circle at 50% 45%, #3730a3, #09071a 78%)", aura: "rgba(167, 139, 250, 0.56)", glow: "rgba(129, 140, 248, 0.45)", energy: "#6366f1", ink: "#eef2ff", soft: "rgba(238,242,255,0.88)", panel: "rgba(12, 10, 38, 0.42)", border: "rgba(199, 210, 254, 0.28)", shadow: "0 1px 2px rgba(0,0,0,0.5)" },
    Combat:   { bg: "linear-gradient(155deg, #fb923c 0%, #c2410c 52%, #7c2d12 100%)", art: "radial-gradient(circle at 50% 45%, #7c2d12, #1a0903 78%)", aura: "rgba(251, 146, 60, 0.55)", glow: "rgba(234, 88, 12, 0.42)", energy: "#ea580c", ink: "#fff7ed", soft: "rgba(255,247,237,0.88)", panel: "rgba(28, 10, 4, 0.36)", border: "rgba(254, 215, 170, 0.28)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Roche:    { bg: "linear-gradient(155deg, #d6b685 0%, #a16207 52%, #451a03 100%)", art: "radial-gradient(circle at 50% 45%, #5c3a14, #140c04 78%)", aura: "rgba(217, 119, 6, 0.52)", glow: "rgba(180, 83, 9, 0.4)", energy: "#b45309", ink: "#fef3c7", soft: "rgba(254,243,199,0.88)", panel: "rgba(24, 14, 4, 0.38)", border: "rgba(253, 230, 138, 0.28)", shadow: "0 1px 2px rgba(0,0,0,0.5)" },
    Sol:      { bg: "linear-gradient(155deg, #fcd34d 0%, #d97706 52%, #78350f 100%)", art: "radial-gradient(circle at 50% 45%, #78350f, #1a0d04 78%)", aura: "rgba(245, 158, 11, 0.55)", glow: "rgba(217, 119, 6, 0.42)", energy: "#d97706", ink: "#fffbeb", soft: "rgba(255,251,235,0.88)", panel: "rgba(26, 13, 3, 0.36)", border: "rgba(253, 230, 138, 0.3)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Poison:   { bg: "linear-gradient(155deg, #d946ef 0%, #86198f 52%, #3b0764 100%)", art: "radial-gradient(circle at 50% 45%, #581c87, #12041c 78%)", aura: "rgba(217, 70, 239, 0.55)", glow: "rgba(192, 38, 211, 0.44)", energy: "#a21caf", ink: "#fdf4ff", soft: "rgba(253,244,255,0.88)", panel: "rgba(24, 4, 34, 0.38)", border: "rgba(245, 208, 254, 0.3)", shadow: "0 1px 2px rgba(0,0,0,0.5)" },
    Insecte:  { bg: "linear-gradient(155deg, #a3e635 0%, #65a30d 52%, #365314 100%)", art: "radial-gradient(circle at 50% 45%, #3f6212, #0d1704 78%)", aura: "rgba(163, 230, 53, 0.55)", glow: "rgba(132, 204, 22, 0.42)", energy: "#65a30d", ink: "#f7fee7", soft: "rgba(247,254,231,0.88)", panel: "rgba(14, 24, 4, 0.34)", border: "rgba(217, 249, 157, 0.28)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Vol:      { bg: "linear-gradient(155deg, #93c5fd 0%, #6366f1 52%, #312e81 100%)", art: "radial-gradient(circle at 50% 45%, #1e3a8a, #090e24 78%)", aura: "rgba(147, 197, 253, 0.55)", glow: "rgba(99, 102, 241, 0.42)", energy: "#6366f1", ink: "#eff6ff", soft: "rgba(239,246,255,0.88)", panel: "rgba(10, 15, 42, 0.34)", border: "rgba(191, 219, 254, 0.3)", shadow: "0 1px 2px rgba(0,0,0,0.45)" },
    Normal:   { bg: "linear-gradient(155deg, #f8fafc 0%, #cbd5e1 52%, #94a3b8 100%)", art: "radial-gradient(circle at 50% 45%, #475569, #0f172a 78%)", aura: "rgba(226, 232, 240, 0.52)", glow: "rgba(203, 213, 225, 0.38)", energy: "#94a3b8", ink: "#0f172a", soft: "rgba(15,23,42,0.82)", panel: "rgba(255, 255, 255, 0.54)", border: "rgba(15, 23, 42, 0.16)", shadow: "0 1px 0 rgba(255,255,255,0.6)" }
  };

  function tcgEnergyIconSvg(type) {
    switch (type) {
      case "Feu": return '<svg viewBox="0 0 24 24"><path d="M12.5 2c2.5 3.1 5.5 6.1 5.5 10.6a6 6 0 1 1-12 0c0-2.3 1.1-4.3 2.5-6.1.5 1.8 1.5 2.7 2.5 2.7 1 0 1.8-1.9 1.5-7.2z"/></svg>';
      case "Eau": return '<svg viewBox="0 0 24 24"><path d="M12 2.5C12 2.5 5.5 10 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z"/></svg>';
      case "Plante":
      case "Insecte": return '<svg viewBox="0 0 24 24"><path d="M19 4C11 4 5 9 5 17c0 1.2.3 2.3.8 3.2 4.8-.3 13.2-3.4 13.2-16.2z"/></svg>';
      case "Électrik": return '<svg viewBox="0 0 24 24"><path d="M13 2L4.5 13.5h6L9.5 22 19.5 10.5h-6L13 2z"/></svg>';
      case "Psy":
      case "Spectre":
      case "Poison": return '<svg viewBox="0 0 24 24"><path d="M12 5C6.5 5 2.5 12 2.5 12S6.5 19 12 19s9.5-7 9.5-7S17.5 5 12 5zm0 10.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>';
      case "Ténèbres": return '<svg viewBox="0 0 24 24"><path d="M16.5 15.5A7 7 0 0 1 8.5 4.2a8 8 0 1 0 11.3 11.3c-1 .4-2.1.5-3.3 0z"/></svg>';
      case "Acier": return '<svg viewBox="0 0 24 24"><path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2zm0 5.2L7.5 10v4L12 16.8l4.5-2.8v-4L12 7.2z"/></svg>';
      case "Dragon": return '<svg viewBox="0 0 24 24"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z"/></svg>';
      case "Fée": return '<svg viewBox="0 0 24 24"><path d="M12 3l2.2 5.4L20 9.2l-4.4 3.8 1.4 5.8L12 15.8 7 18.8l1.4-5.8L4 9.2l5.8-.8L12 3z"/></svg>';
      case "Glace": return '<svg viewBox="0 0 24 24"><path d="M11 2h2v8.3l7.2-4.2 1 1.7L14 12l7.2 4.2-1 1.7-7.2-4.2V22h-2v-8.3l-7.2 4.2-1-1.7L10 12 2.8 7.8l1-1.7L11 10.3V2z"/></svg>';
      case "Combat":
      case "Roche":
      case "Sol": return '<svg viewBox="0 0 24 24"><path d="M7 11V7a2 2 0 1 1 4 0v4h1V6a2 2 0 1 1 4 0v5h1V8a2 2 0 1 1 4 0v7a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-3a2 2 0 0 1 2-1z"/></svg>';
      case "Vol": return '<svg viewBox="0 0 24 24"><path d="M3 16c5-1 8-5 10-12 2 4 4 6 8 7-4 2-6 5-7 9-3-3-6-4-11-4z"/></svg>';
      default: return '<svg viewBox="0 0 24 24"><path d="M12 3l2.1 6.4L20.5 12l-6.4 2.6L12 21l-2.1-6.4L3.5 12l6.4-2.6L12 3z"/></svg>';
    }
  }

  function renderEnergyPip(type, sizeCls = "") {
    const t = TCG_THEMES[type] || TCG_THEMES.Normal;
    const bg = (window.TYPE_COLORS && window.TYPE_COLORS[type]) || t.energy || "#94a3b8";
    return `<span class="tcg-energy ${sizeCls}" style="background:${bg}" title="Énergie ${type}">${tcgEnergyIconSvg(type)}</span>`;
  }

  function computeTcgHp(item) {
    const pv = Number((item.stats && item.stats.PV) || 75);
    const bst = sumStats(item.stats);
    const tierBonus = bst >= 650 ? 180 : (bst >= 590 ? 150 : (bst >= 500 ? 110 : (bst >= 420 ? 70 : 40)));
    const raw = pv * 1.45 + tierBonus;
    return Math.max(60, Math.min(340, Math.round(raw / 10) * 10));
  }

  function getTcgStageInfo(item) {
    const bst = sumStats(item.stats);
    if (bst >= 650) return { badge: "LÉGENDE ✦", rarity: "✦✦✦ ULTRA", tier: "Légendaire" };
    if (bst >= 590) return { badge: "EX ✦", rarity: "★★ SECRET", tier: "Pseudo-Lég." };
    if (bst >= 500) return { badge: "NIV. 2 ★", rarity: "★ HOLO", tier: "Élite" };
    if (bst >= 420) return { badge: "NIV. 1", rarity: "◆ HOLO", tier: "Intermédiaire" };
    return { badge: "BASE", rarity: "● HOLO", tier: "Base" };
  }

  function buildTcgAttackEffect(move, isSig) {
    const statusHints = {
      Feu: "Le Pokémon Actif de l'adversaire est maintenant Brûlé.",
      Eau: "Défaussez une Énergie attachée au Pokémon adverse sur un lancer de pièce face.",
      Plante: "Soignez 30 dégâts de ce Pokémon après l'attaque.",
      "Électrik": "Lancez une pièce. Si c'est face, le Pokémon adverse est Paralysé.",
      Psy: "Placez 2 marqueurs de dégâts supplémentaires sur un Pokémon de Banc adverse.",
      Glace: "Le Pokémon adverse ne peut pas battre en retraite au prochain tour.",
      Poison: "Le Pokémon Actif de l'adversaire est maintenant Empoisonné.",
      Dragon: "Cette attaque ignore la Résistance du Pokémon Actif adverse.",
      Acier: "Lors du prochain tour adverse, ce Pokémon subit 30 dégâts de moins.",
      "Ténèbres": "Votre adversaire dévoile sa main et défausse une carte au hasard.",
      Spectre: "Le Pokémon Actif de l'adversaire est maintenant Confus.",
      "Fée": "Prévenez tous les effets d'attaque infligés à ce Pokémon au tour suivant.",
      Combat: "Si le Pokémon adverse est un Pokémon EX ou Légende, +40 dégâts.",
      Roche: "Ce Pokémon subit 20 dégâts de moins lors du prochain tour.",
      Sol: "Inflige également 20 dégâts à chaque Pokémon de Banc adverse.",
      Vol: "Vous pouvez échanger ce Pokémon avec l'un de vos Pokémon de Banc.",
      Insecte: "Piochez 1 carte supplémentaire après avoir infligé ces dégâts.",
      Normal: "Lancez une pièce. Si c'est face, inflige 20 dégâts supplémentaires."
    };
    const base = statusHints[move.type] || statusHints.Normal;
    if (move.category === "Statut" || !move.power) {
      return `Capacité tactique (${move.type}) — ${base}`;
    }
    return isSig ? `Attaque signature — ${base}` : base;
  }

  function pickTwoTcgMoves(item) {
    const primaryType = (item.types && item.types[0]) || "Normal";
    const secondaryType = (item.types && item.types[1]) || primaryType;
    const moves = Array.isArray(item.moves) && item.moves.length
      ? item.moves
      : [
          { name: "Frappe Rapide", type: primaryType, category: "Physique", power: 50 },
          { name: item.signature_move || "Assaut Fusion", type: secondaryType, category: "Spécial", power: 110 }
        ];

    const damaging = moves.filter(m => m && Number(m.power) > 0);
    const pool = damaging.length >= 2 ? damaging : moves;

    // 1) Attaque 2 (lourde / signature) : privilégier la signature ou l'attaque offensive la plus puissante
    const sigMove = pool.find(m => m.name === item.signature_move && Number(m.power) > 0);
    const sortedHeavy = pool.slice().sort((a, b) => Number(b.power || 0) - Number(a.power || 0));
    let second = (sigMove && Number(sigMove.power || 0) >= Number((sortedHeavy[0] && sortedHeavy[0].power) || 0) * 0.78)
      ? sigMove
      : sortedHeavy[0];
    if (!second) {
      second = { name: item.signature_move || "Décharge Ultime", type: primaryType, category: "Spécial", power: 110 };
    }

    // 2) Attaque 1 (rapide / légère) : choisir une attaque distincte plus modérée (idéalement 35-75 de puissance)
    const others = pool.filter(m => m && m.name !== second.name);
    let first = others
      .filter(m => Number(m.power || 0) >= 30 && Number(m.power || 0) <= 80)
      .sort((a, b) => {
        const typeBonusA = (a.type === primaryType || a.type === secondaryType) ? 15 : 0;
        const typeBonusB = (b.type === primaryType || b.type === secondaryType) ? 15 : 0;
        return (Math.abs(55 - Number(a.power || 55)) - typeBonusA) - (Math.abs(55 - Number(b.power || 55)) - typeBonusB);
      })[0];

    if (!first && others.length) {
      // Sinon prendre la plus légère disponible
      first = others.slice().sort((a, b) => Number(a.power || 999) - Number(b.power || 999))[0];
    }
    if (!first) {
      first = { name: "Charge Vive", type: primaryType, category: "Physique", power: 45 };
    }

    const bst = sumStats(item.stats);
    const scaleMult = bst >= 650 ? 1.55 : (bst >= 590 ? 1.38 : (bst >= 500 ? 1.2 : 1.0));

    const rawPwr2 = Number(second.power || 95);
    const dmg2 = Math.max(60, Math.round((rawPwr2 * scaleMult) / 10) * 10);

    // Calibrage net de l'Attaque 1 : max ~60% de l'Attaque 2 pour marquer la différence !
    const rawPwr1 = Number(first.power || 45);
    let dmg1 = rawPwr1 > 0 ? Math.max(20, Math.round((rawPwr1 * scaleMult * 0.72) / 10) * 10) : 0;
    const maxDmg1 = Math.max(20, Math.floor((dmg2 * 0.62) / 10) * 10);
    if (dmg1 > maxDmg1) dmg1 = maxDmg1;
    if (dmg1 >= dmg2 - 20) dmg1 = Math.max(20, dmg2 - 40);

    const m1Type = first.type || primaryType;
    const m2Type = second.type || secondaryType;

    const cost1 = dmg1 >= 70 ? [m1Type, "Normal"] : [m1Type];
    let cost2;
    if (dmg2 >= 170) cost2 = [m2Type, primaryType, secondaryType, "Normal"];
    else if (dmg2 >= 110) cost2 = [m2Type, primaryType, "Normal"];
    else cost2 = [m2Type, "Normal"];

    return [
      {
        name: first.name || "Frappe Rapide",
        type: m1Type,
        dmg: dmg1 > 0 ? `${dmg1}` : "—",
        cost: cost1,
        desc: buildTcgAttackEffect(first, first.name === item.signature_move)
      },
      {
        name: second.name || "Assaut Ultime",
        type: m2Type,
        dmg: `${dmg2}${bst >= 590 ? "+" : ""}`,
        cost: cost2,
        desc: buildTcgAttackEffect(second, second.name === item.signature_move)
      }
    ];
  }

  const tcgAnimDurationCache = new Map();
  let tcgLivingRunId = 0;

  function parseWebpDurationMs(bytes) {
    if (!bytes || bytes.length < 12) return 0;
    if (
      bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 ||
      bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50
    ) return 0;
    let pos = 12;
    let total = 0;
    while (pos + 8 <= bytes.length) {
      const isAnmf =
        bytes[pos] === 0x41 && bytes[pos + 1] === 0x4E &&
        bytes[pos + 2] === 0x4D && bytes[pos + 3] === 0x46;
      const chunkSize =
        (bytes[pos + 4]) |
        (bytes[pos + 5] << 8) |
        (bytes[pos + 6] << 16) |
        ((bytes[pos + 7] << 24) >>> 0);
      const payload = pos + 8;
      if (isAnmf && payload + 15 <= bytes.length) {
        const d = bytes[payload + 12] | (bytes[payload + 13] << 8) | (bytes[payload + 14] << 16);
        total += d > 0 ? d : 40;
      }
      pos = payload + chunkSize + (chunkSize & 1);
    }
    return total;
  }

  function parseGifDurationMs(bytes) {
    if (!bytes || bytes.length < 14) return 0;
    if (bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) return 0;
    let total = 0;
    let i = 0;
    const n = bytes.length;
    while (i < n - 7) {
      if (bytes[i] === 0x21 && bytes[i + 1] === 0xF9 && bytes[i + 2] === 0x04 && bytes[i + 7] === 0x00) {
        const delayCs = bytes[i + 4] | (bytes[i + 5] << 8);
        total += delayCs > 0 ? delayCs * 10 : 100;
        i += 8;
      } else {
        i += 1;
      }
    }
    return total;
  }

  const animBytesCache = new Map(); // Garde les 3 derniers fichiers WebP/GIF en RAM

  async function waitForVideoDurationMs(videoEl, fallbackMs = 3600) {
    if (!videoEl || videoEl.tagName !== "VIDEO") return fallbackMs;
    if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
      return Math.max(1500, Math.min(30000, Math.round(videoEl.duration * 1000)));
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        videoEl.removeEventListener("loadedmetadata", finish);
        clearTimeout(t);
        const ms = Number.isFinite(videoEl.duration) && videoEl.duration > 0
          ? Math.max(1500, Math.min(30000, Math.round(videoEl.duration * 1000)))
          : fallbackMs;
        resolve(ms);
      };
      videoEl.addEventListener("loadedmetadata", finish, { once: true });
      const t = setTimeout(finish, 3500);
    });
  }

  // Plan serré : joue les 2 derniers tiers (départ à 1/3 de la vidéo/GIF)
  const ANIM_ZOOM_START_FRAC = 1 / 3;

  async function seekVideoToStartAndPlay(videoEl, startFrac, estMs, playWithSound, loopAfter = false) {
    const durMs = await waitForVideoDurationMs(videoEl, estMs);
    const clampedFrac = Math.max(0, Math.min(0.85, Number(startFrac) || 0));
    const startSec = Math.max(0.15, (durMs / 1000) * clampedFrac);
    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        videoEl.removeEventListener("seeked", finish);
        clearTimeout(t);
        resolve();
      };
      videoEl.addEventListener("seeked", finish, { once: true });
      const t = setTimeout(finish, 550);
      try {
        videoEl.currentTime = startSec;
      } catch {
        finish();
      }
    });
    videoEl.loop = loopAfter;
    safePlayVideo(videoEl, playWithSound);
    return Math.max(800, durMs - Math.round(startSec * 1000));
  }

  async function seekVideoToHalfAndPlay(videoEl, estMs, playWithSound, loopAfter = false) {
    return seekVideoToStartAndPlay(videoEl, ANIM_ZOOM_START_FRAC, estMs, playWithSound, loopAfter);
  }

  function sniffAnimMime(bytes, url) {
    if (bytes && bytes.length >= 12) {
      if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
      if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
    }
    return String(url || "").toLowerCase().includes(".gif") ? "image/gif" : "image/webp";
  }

  async function fetchAnimBytes(url) {
    const key = String(url || "").split("?")[0];
    if (animBytesCache.has(key)) return animBytesCache.get(key);
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (animBytesCache.size >= 3) {
      const oldest = animBytesCache.keys().next().value;
      animBytesCache.delete(oldest);
    }
    animBytesCache.set(key, buf);
    return buf;
  }

  function tagAnimAspect(containerEl, w, h) {
    if (!containerEl || !w || !h) return;
    containerEl.dataset.animAspect = (w / h) > 1.22 ? "wide" : "square";
  }

  function detectElementAspect(containerEl, mediaEl) {
    if (!containerEl || !mediaEl) return;
    if (mediaEl.tagName === "VIDEO") {
      if (mediaEl.videoWidth && mediaEl.videoHeight) {
        tagAnimAspect(containerEl, mediaEl.videoWidth, mediaEl.videoHeight);
      } else {
        mediaEl.addEventListener("loadedmetadata", () => {
          tagAnimAspect(containerEl, mediaEl.videoWidth, mediaEl.videoHeight);
        }, { once: true });
      }
    } else if (mediaEl.tagName === "IMG") {
      if (mediaEl.naturalWidth && mediaEl.naturalHeight) {
        tagAnimAspect(containerEl, mediaEl.naturalWidth, mediaEl.naturalHeight);
      } else {
        mediaEl.addEventListener("load", () => {
          tagAnimAspect(containerEl, mediaEl.naturalWidth, mediaEl.naturalHeight);
        }, { once: true });
      }
    }
  }

  // Joue exactement un segment [startFrac -> endFrac] d'un WebP/GIF frame par frame via ImageDecoder.
  // keepLastFrame = true fige la toute dernière frame sur le canvas jusqu'au changement de phase :
  // zéro flash ni relance involontaire de la boucle à la fin !
  async function playAnimatedSegment(url, imgEl, canvasEl, startFrac, endFrac, estMs, isStillValid, opts = {}) {
    const keepLastFrame = opts.keepLastFrame !== false;
    const containerEl = opts.containerEl || null;
    const spanMs = Math.max(400, Math.round(estMs * Math.max(0.1, endFrac - startFrac)));

    if (!("ImageDecoder" in window) || !canvasEl) {
      if (imgEl && containerEl) detectElementAspect(containerEl, imgEl);
      const t0 = performance.now();
      await new Promise(r => setTimeout(r, Math.max(250, spanMs - 80)));
      void t0;
      return;
    }

    let decoder = null;
    let paintedOnCanvas = false;
    try {
      const buf = await fetchAnimBytes(url);
      if (!buf || !isStillValid()) return;
      const mime = sniffAnimMime(new Uint8Array(buf), url);
      decoder = new ImageDecoder({ data: buf.slice(0), type: mime });
      await decoder.tracks.ready;
      await decoder.completed;
      const track = decoder.tracks.selectedTrack;
      if (!track || !track.animated || track.frameCount < 2) {
        if (imgEl && containerEl) detectElementAspect(containerEl, imgEl);
        await new Promise(r => setTimeout(r, Math.max(250, spanMs - 80)));
        return;
      }

      const startIdx = Math.max(0, Math.min(track.frameCount - 1, Math.floor(track.frameCount * startFrac)));
      const endIdx = Math.max(startIdx + 1, Math.min(track.frameCount, Math.ceil(track.frameCount * endFrac)));
      const ctx = canvasEl.getContext("2d");

      for (let i = startIdx; i < endIdx; i++) {
        if (!isStillValid()) break;
        const { image } = await decoder.decode({ frameIndex: i });
        if (!isStillValid()) {
          image.close();
          break;
        }
        if (canvasEl.width !== image.displayWidth || canvasEl.height !== image.displayHeight) {
          canvasEl.width = image.displayWidth;
          canvasEl.height = image.displayHeight;
        }
        if (containerEl) tagAnimAspect(containerEl, image.displayWidth, image.displayHeight);
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        ctx.drawImage(image, 0, 0);
        if (!paintedOnCanvas) {
          paintedOnCanvas = true;
          canvasEl.hidden = false;
          canvasEl.classList.add("is-active");
          if (imgEl) imgEl.style.opacity = "0";
        }
        const rawDurUs = image.duration || 40000;
        const delayMs = Math.max(16, Math.round(rawDurUs / 1000));
        image.close();
        // Sur la dernière frame, pas besoin d'attendre plus que son temps d'affichage exact
        await new Promise(r => setTimeout(r, delayMs));
      }
    } catch {
      if (isStillValid()) {
        if (imgEl && containerEl) detectElementAspect(containerEl, imgEl);
        await new Promise(r => setTimeout(r, Math.max(250, spanMs - 80)));
      }
    } finally {
      if (decoder) {
        try { decoder.close(); } catch { /* ignore */ }
      }
      if (!keepLastFrame || !paintedOnCanvas || !isStillValid()) {
        if (canvasEl) {
          canvasEl.classList.remove("is-active");
          canvasEl.hidden = true;
        }
        if (imgEl) imgEl.style.opacity = "";
      }
    }
  }

  async function playAnimatedSecondHalf(url, imgEl, canvasEl, estMs, isStillValid, containerEl = null) {
    return playAnimatedSegment(url, imgEl, canvasEl, ANIM_ZOOM_START_FRAC, 1.0, estMs, isStillValid, { keepLastFrame: true, containerEl });
  }

  async function getAnimationDurationMs(url, mediaEl = null) {
    if (!url) return 3600;
    const key = String(url).split("?")[0];
    if (tcgAnimDurationCache.has(key)) return tcgAnimDurationCache.get(key);

    if (mediaEl && mediaEl.tagName === "VIDEO") {
      const ms = await waitForVideoDurationMs(mediaEl, 3600);
      if (Number.isFinite(mediaEl.duration) && mediaEl.duration > 0) {
        tcgAnimDurationCache.set(key, ms);
      }
      return ms;
    }

    try {
      const res = await fetch(url);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const parsed = parseWebpDurationMs(bytes) || parseGifDurationMs(bytes);
        if (parsed >= 800) {
          const clamped = Math.max(1500, Math.min(30000, parsed));
          tcgAnimDurationCache.set(key, clamped);
          return clamped;
        }
      }
    } catch { /* fallback 3600ms */ }

    return 3600;
  }

  function stopTcgTimers() {
    tcgLivingRunId += 1;
    if (tcgLivingTimer) {
      clearTimeout(tcgLivingTimer);
      tcgLivingTimer = null;
    }
    if (tcgIdleRaf) {
      cancelAnimationFrame(tcgIdleRaf);
      tcgIdleRaf = null;
    }
    const win = document.getElementById("tcgArtWindow");
    if (win) {
      const v = win.querySelector("video.tcg-sprite-gif");
      if (v) {
        v.onended = null;
        v.pause();
      }
      const cv = win.querySelector(".tcg-sprite-canvas");
      if (cv) {
        cv.classList.remove("is-active");
        cv.hidden = true;
      }
    }
  }

  function setTcgLivingPhase(phase) {
    const mode = phase === true ? "anim" : (phase === false ? "face" : (phase || "face"));
    const win = document.getElementById("tcgArtWindow");
    const chipTxt = document.getElementById("tcgLivingChipText");
    const isAnimWide = mode === "anim";
    const isAnimZoom = mode === "anim_zoom";
    const isAnimAny = isAnimWide || isAnimZoom;
    const isBack = mode === "back";

    if (tcgCard3d) tcgCard3d.classList.toggle("is-card-living", isAnimAny);
    if (!win) return;

    const curTcgItem = tcgList[tcgIndex];
    if (curTcgItem) {
      win.dataset.animFront = curTcgItem.anim_front || "zoom";
      win.dataset.animBack = curTcgItem.anim_back || "walk";
    }
    win.classList.toggle("is-living", isAnimAny);
    if (!isAnimZoom) win.style.removeProperty("--zoom-dur");
    win.classList.toggle("is-zoomed", isAnimZoom);
    win.classList.toggle("is-back", isBack);
    win.classList.toggle("is-face-zoom", mode === "face" && tcgLivingEnabled && !tcgManualFlipPaused);
    win.dataset.phase = mode;

    if (chipTxt) {
      chipTxt.textContent = isAnimWide
        ? "ANIMÉ • LARGE"
        : (isAnimZoom ? "ANIMÉ • ZOOM" : (isBack ? "DOS" : "PORTRAIT"));
    }

    const canvasEl = win.querySelector(".tcg-sprite-canvas");
    if (canvasEl && !isAnimAny) {
      canvasEl.classList.remove("is-active");
      canvasEl.hidden = true;
    }

    const animEl = win.querySelector(".tcg-sprite-gif");
    if (animEl) {
      detectElementAspect(win, animEl);
      if (!isAnimAny) animEl.style.opacity = "";
      if (animEl.tagName === "VIDEO") {
        animEl.style.opacity = "";
        if (isAnimWide) {
          animEl.onended = null;
          animEl.loop = false;
          try { animEl.currentTime = 0; } catch { /* ignore */ }
          safePlayVideo(animEl, videoSoundEnabled);
        } else if (!isAnimZoom) {
          animEl.onended = null;
          animEl.pause();
        }
      } else if (isAnimWide && !("ImageDecoder" in window)) {
        const origSrc = animEl.dataset.animSrc || animEl.getAttribute("src");
        if (origSrc) {
          animEl.dataset.animSrc = origSrc;
          animEl.removeAttribute("src");
          void animEl.offsetWidth;
          animEl.setAttribute("src", origSrc);
        }
      }
    }
  }

  function scheduleTcgLivingCycle(item, immediate = false) {
    tcgLivingRunId += 1;
    const runId = tcgLivingRunId;
    if (tcgLivingTimer) {
      clearTimeout(tcgLivingTimer);
      tcgLivingTimer = null;
    }

    const hasGif = Boolean(item && item.animation_gif);
    const hasBack = Boolean(item && item.image_back);

    if (!item || (!hasGif && !hasBack) || !tcgLivingEnabled || tcgManualFlipPaused) {
      setTcgLivingPhase("face");
      return;
    }

    const FACE_MS = 3500;
    const BACK_MS = 2500;

    const isStillValid = () =>
      runId === tcgLivingRunId && tcgModal.classList.contains("open") && tcgLivingEnabled;

    const runBack = () => {
      if (!isStillValid()) return;
      if (!hasBack) {
        runFace();
        return;
      }
      setTcgLivingPhase("back");
      tcgLivingTimer = setTimeout(runFace, BACK_MS);
    };

    const runAnimZoom = async () => {
      if (!isStillValid()) return;
      if (!hasGif) {
        runBack();
        return;
      }
      setTcgLivingPhase("anim_zoom");
      const win = document.getElementById("tcgArtWindow");
      const animEl = win ? win.querySelector(".tcg-sprite-gif") : null;
      const canvasEl = win ? win.querySelector(".tcg-sprite-canvas") : null;

      if (animEl && animEl.tagName === "VIDEO") {
        detectElementAspect(win, animEl);
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          animEl.onended = null;
          if (tcgLivingTimer) {
            clearTimeout(tcgLivingTimer);
            tcgLivingTimer = null;
          }
          tcgLivingTimer = setTimeout(runBack, 120);
        };
        animEl.onended = done;
        const estMs = await getAnimationDurationMs(item.animation_gif, animEl);
        if (!isStillValid() || finished) return;
        if (win) win.style.setProperty("--zoom-dur", `${Math.max(1200, Math.round(estMs * (1 - ANIM_ZOOM_START_FRAC)))}ms`);
        const remMs = await seekVideoToStartAndPlay(animEl, ANIM_ZOOM_START_FRAC, estMs, videoSoundEnabled, false);
        if (!isStillValid() || finished) return;
        if (win) win.style.setProperty("--zoom-dur", `${Math.max(1200, remMs)}ms`);
        tcgLivingTimer = setTimeout(done, remMs + 900);
        return;
      }

      const durMs = await getAnimationDurationMs(item.animation_gif, animEl);
      if (!isStillValid()) return;
      if (win) win.style.setProperty("--zoom-dur", `${Math.max(1200, Math.round(durMs * (1 - ANIM_ZOOM_START_FRAC)))}ms`);
      await playAnimatedSegment(item.animation_gif, animEl, canvasEl, ANIM_ZOOM_START_FRAC, 1.0, durMs, isStillValid, { keepLastFrame: true, containerEl: win });
      if (!isStillValid()) return;
      tcgLivingTimer = setTimeout(runBack, 120);
    };

    const runAnim = async () => {
      if (!isStillValid()) return;
      if (!hasGif) {
        runBack();
        return;
      }
      setTcgLivingPhase("anim");
      const win = document.getElementById("tcgArtWindow");
      const animEl = win ? win.querySelector(".tcg-sprite-gif") : null;
      const canvasEl = win ? win.querySelector(".tcg-sprite-canvas") : null;

      if (animEl && animEl.tagName === "VIDEO") {
        detectElementAspect(win, animEl);
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          animEl.onended = null;
          if (tcgLivingTimer) {
            clearTimeout(tcgLivingTimer);
            tcgLivingTimer = null;
          }
          tcgLivingTimer = setTimeout(runAnimZoom, 60);
        };
        animEl.onended = done;
        const estMs = await getAnimationDurationMs(item.animation_gif, animEl);
        if (!isStillValid() || finished) return;
        tcgLivingTimer = setTimeout(done, estMs + 900);
        return;
      }

      const durMs = await getAnimationDurationMs(item.animation_gif, animEl);
      if (!isStillValid()) return;
      await playAnimatedSegment(item.animation_gif, animEl, canvasEl, 0.0, 1.0, durMs, isStillValid, { keepLastFrame: true, containerEl: win });
      if (!isStillValid()) return;
      tcgLivingTimer = setTimeout(runAnimZoom, 40);
    };

    const runFace = () => {
      if (!isStillValid()) return;
      setTcgLivingPhase("face");
      tcgLivingTimer = setTimeout(() => {
        if (hasGif) runAnim();
        else runBack();
      }, FACE_MS);
    };

    if (immediate === "back") {
      runBack();
    } else if (immediate === "anim_zoom") {
      if (hasGif) runAnimZoom();
      else runBack();
    } else if (immediate === true || immediate === "anim") {
      if (hasGif) runAnim();
      else runBack();
    } else {
      runFace();
    }
  }

  function startTcgIdleShimmer() {
    if (tcgIdleRaf) cancelAnimationFrame(tcgIdleRaf);
    const t0 = performance.now();
    function tick(now) {
      if (!tcgModal.classList.contains("open")) {
        tcgIdleRaf = null;
        return;
      }
      if (!tcgInteracting && !tcgIsFlipping) {
        const s = (now - t0) / 1000;
        const rx = Math.sin(s * 0.9) * 4.5;
        const ry = Math.cos(s * 0.75) * 6.5;
        const mx = 50 + Math.cos(s * 0.75) * 24;
        const my = 50 - Math.sin(s * 0.9) * 20;
        tcgCard3d.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        tcgCard3d.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        tcgCard3d.style.setProperty("--mx", `${mx.toFixed(1)}%`);
        tcgCard3d.style.setProperty("--my", `${my.toFixed(1)}%`);
        tcgCard3d.style.setProperty("--bg-x", `${(50 + ry * 2.2).toFixed(1)}%`);
        tcgCard3d.style.setProperty("--bg-y", `${(50 - rx * 2.2).toFixed(1)}%`);
        tcgCard3d.style.setProperty("--holo-angle", `${(122 + ry * 2.5).toFixed(1)}deg`);
        tcgCard3d.style.setProperty("--px", `${(ry * 0.45).toFixed(1)}px`);
        tcgCard3d.style.setProperty("--py", `${(-rx * 0.45).toFixed(1)}px`);
      }
      tcgIdleRaf = requestAnimationFrame(tick);
    }
    tcgIdleRaf = requestAnimationFrame(tick);
  }

  let tcgFanPreviewDelta = 1;

  function hideTcgFanUnder() {
    if (!tcgCardFanUnder) return;
    tcgCardFanUnder.classList.remove("is-visible", "is-dragging");
    tcgCardFanUnder.style.opacity = "0";
  }

  function renderTcgFanUnder(delta = 1, reveal = false) {
    if (!tcgCardFanUnder) return;
    if (!tcgList || tcgList.length <= 1) {
      tcgCardFanUnder.hidden = true;
      return;
    }
    tcgFanPreviewDelta = delta;
    const nextIdx = (tcgIndex + delta + tcgList.length) % tcgList.length;
    const nextItem = tcgList[nextIdx];
    if (!nextItem) {
      tcgCardFanUnder.hidden = true;
      return;
    }

    const pType = (nextItem.types && nextItem.types[0]) || "Normal";
    const theme = TCG_THEMES[pType] || TCG_THEMES.Normal;
    const stageInfo = getTcgStageInfo(nextItem);
    const hp = computeTcgHp(nextItem);

    tcgCardFanUnder.hidden = false;
    tcgCardFanUnder.className = `tcg-card-fan-under holo-${tcgHoloMode}`;
    tcgCardFanUnder.style.setProperty("--tcg-bg", theme.bg);
    tcgCardFanUnder.style.setProperty("--tcg-art-bg", theme.art);
    tcgCardFanUnder.style.setProperty("--tcg-ink", theme.ink);
    tcgCardFanUnder.style.setProperty("--tcg-panel-bg", theme.panel);
    tcgCardFanUnder.style.setProperty("--tcg-panel-border", theme.border);
    tcgCardFanUnder.style.setProperty("--holo-angle", "125deg");

    const baseX = delta > 0 ? 18 : -18;
    const baseRot = delta > 0 ? 6.5 : -6.5;
    tcgCardFanUnder.style.transform = `translate3d(${baseX}px, 10px, 0) rotate(${baseRot}deg) scale(0.92)`;
    tcgCardFanUnder.style.filter = "brightness(0.76)";
    if (reveal) {
      tcgCardFanUnder.classList.add("is-visible");
      tcgCardFanUnder.style.opacity = "0.62";
    } else {
      tcgCardFanUnder.classList.remove("is-visible");
      tcgCardFanUnder.style.opacity = "0";
    }

    tcgCardFanUnder.innerHTML = `
      <div class="tcg-card-3d holo-${tcgHoloMode}" style="pointer-events:none;">
        <div class="tcg-face tcg-face-front">
          <div class="tcg-inner-card">
            <div class="tcg-header">
              <div class="tcg-title-group">
                <span class="tcg-stage-pill">${stageInfo.badge}</span>
                <span class="tcg-poke-name">${nextItem.name}</span>
              </div>
              <div class="tcg-hp-group">
                <span class="tcg-hp-lbl">PV</span>
                <span class="tcg-hp-val">${hp}</span>
                ${renderEnergyPip(pType)}
              </div>
            </div>
            <div class="tcg-art-shell">
              <div class="tcg-art-window">
                <img class="tcg-sprite-front" style="animation:none;" src="${nextItem.image_front || nextItem.image || ""}" alt="${nextItem.name}" draggable="false" />
              </div>
            </div>
            <div class="tcg-art-caption">${nextItem.category || "Pokémon Fusion"} • ${(nextItem.parents || []).join(" × ")}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderTcgCard() {
    const item = tcgList[tcgIndex];
    if (!item) return;

    const primaryType = (item.types && item.types[0]) || "Normal";
    const secondaryType = (item.types && item.types[1]) || null;
    const theme = TCG_THEMES[primaryType] || TCG_THEMES.Normal;
    const stageInfo = getTcgStageInfo(item);
    const hp = computeTcgHp(item);
    const attacks = pickTwoTcgMoves(item);
    const matchups = computeTypeMatchups(item.types || []);
    const weakType = matchups.weak[0] ? matchups.weak[0].type : null;
    const resType = matchups.resist[0] ? matchups.resist[0].type : (matchups.immune[0] || null);
    const vit = Number((item.stats && item.stats.VIT) || 75);
    const retreatCount = vit >= 100 ? 1 : (vit >= 65 ? 2 : 3);
    const cardNum = String(tcgIndex + 1).padStart(3, "0");
    const totalNum = String(tcgList.length).padStart(3, "0");
    const hasGif = Boolean(item.animation_gif);
    const hasBack = Boolean(item.image_back);
    const hasLiving = hasGif || hasBack;

    const savedTag = item.tcg_card ? ` • ✓ Sauvegardée (${TCG_HOLO_LABELS[item.tcg_card.holo] || "Holo"})` : "";
    tcgModalTitle.textContent = `${item.name} (${tcgIndex + 1}/${tcgList.length})`;
    tcgModalSub.textContent = `${stageInfo.rarity} • ${hasLiving ? "Portrait Vivant" : "Portrait 3D"}${savedTag}`;

    document.getElementById("tcgPrevBtn").style.visibility = tcgList.length > 1 ? "visible" : "hidden";
    document.getElementById("tcgNextBtn").style.visibility = tcgList.length > 1 ? "visible" : "hidden";

    tcgLivingBtn.hidden = !hasLiving;
    tcgLivingBtn.classList.toggle("active", tcgLivingEnabled);
    tcgLivingBtn.textContent = tcgLivingEnabled ? "✨ Vivant : ON" : "✨ Vivant : OFF";
    applyTcgHoloVisuals();

    tcgCardFront.style.setProperty("--tcg-bg", theme.bg);
    tcgCardFront.style.setProperty("--tcg-art-bg", theme.art);
    tcgCardFront.style.setProperty("--tcg-aura", theme.aura);
    tcgCardFront.style.setProperty("--tcg-glow", theme.glow);
    tcgCardFront.style.setProperty("--tcg-ink", theme.ink);
    tcgCardFront.style.setProperty("--tcg-ink-soft", theme.soft);
    tcgCardFront.style.setProperty("--tcg-panel-bg", theme.panel);
    tcgCardFront.style.setProperty("--tcg-panel-border", theme.border);
    tcgCardFront.style.setProperty("--tcg-text-shadow", theme.shadow);

    tcgCardFront.innerHTML = `
      <div class="tcg-inner-card">
        <div class="tcg-header">
          <div class="tcg-title-group">
            <span class="tcg-stage-pill">${stageInfo.badge}</span>
            <span class="tcg-poke-name">${item.name}</span>
          </div>
          <div class="tcg-hp-group">
            <span class="tcg-hp-lbl">PV</span>
            <span class="tcg-hp-val">${hp}</span>
            ${renderEnergyPip(primaryType)}
            ${secondaryType ? renderEnergyPip(secondaryType, "sm") : ""}
          </div>
        </div>

        <div class="tcg-art-shell">
          <div class="tcg-art-window" id="tcgArtWindow" data-phase="face" title="${hasLiving ? "Toucher pour passer à l'étape suivante" : "Portrait 3D"}">
            <div class="tcg-art-aura"></div>
            <div class="tcg-art-deco"></div>
            ${hasLiving ? `<span class="tcg-living-chip"><span class="tcg-living-dot"></span><span id="tcgLivingChipText">PORTRAIT</span></span>` : ""}
            <img class="tcg-sprite-front" src="${item.image_front || item.image || ""}" alt="${item.name}" draggable="false" />
            ${hasBack ? `<img class="tcg-sprite-back" src="${item.image_back}" alt="${item.name} (dos)" draggable="false" />` : ""}
            <button class="tcg-sound-btn ${videoSoundEnabled ? "is-on" : ""}" id="tcgSoundBtn" type="button" aria-pressed="${videoSoundEnabled ? "true" : "false"}" title="Activer / couper le son">${videoSoundEnabled ? "🔊" : "🔇"}</button>
            ${hasGif ? (isVideoAsset(item.animation_gif) ? `<video class="tcg-sprite-gif" src="${item.animation_gif}" ${videoSoundEnabled ? "" : "muted"} playsinline preload="auto"></video>` : `<img class="tcg-sprite-gif" src="${item.animation_gif}" data-anim-src="${item.animation_gif}" alt="${item.name} animé" draggable="false" />`) : ""}
            ${hasGif ? `<canvas class="tcg-sprite-canvas" hidden></canvas>` : ""}
          </div>
        </div>

        <div class="tcg-art-caption">
          N° ${cardNum} • ${item.category || "Pokémon Fusion"} • ${(item.parents || []).join(" × ")} • BST ${sumStats(item.stats)}
        </div>

        <div class="tcg-attacks">
          ${attacks.map(atk => `
            <div class="tcg-attack-row">
              <div class="tcg-attack-top">
                <div class="tcg-attack-left">
                  <span class="tcg-energy-cost">${atk.cost.map(t => renderEnergyPip(t, "sm")).join("")}</span>
                  <span class="tcg-attack-name">${atk.name}</span>
                </div>
                <span class="tcg-attack-dmg">${atk.dmg}</span>
              </div>
              <div class="tcg-attack-desc">${atk.desc}</div>
            </div>
          `).join("")}
        </div>

        <div class="tcg-card-bottom">
          <div class="tcg-meta-bar">
            <div class="tcg-meta-cell">
              <span class="tcg-meta-lbl">Faiblesse</span>
              <span class="tcg-meta-val">${weakType ? `${renderEnergyPip(weakType, "xs")} ×2` : "—"}</span>
            </div>
            <div class="tcg-meta-cell">
              <span class="tcg-meta-lbl">Résistance</span>
              <span class="tcg-meta-val">${resType ? `${renderEnergyPip(resType, "xs")} -30` : "—"}</span>
            </div>
            <div class="tcg-meta-cell">
              <span class="tcg-meta-lbl">Retraite</span>
              <span class="tcg-meta-val">${Array.from({ length: retreatCount }, () => renderEnergyPip("Normal", "xs")).join("")}</span>
            </div>
          </div>
          ${item.lore ? `<div class="tcg-lore-strip">${item.lore}</div>` : ""}
          <div class="tcg-collector-bar">
            <span>Illus. Pokinder 3D</span>
            <span>PKD ${cardNum}/${totalNum} ${stageInfo.rarity}</span>
            <span>© Pokinder V3.2.5</span>
          </div>
        </div>
      </div>

      <div class="tcg-holo-filigree"></div>
      <div class="tcg-holo-foil"></div>
      <div class="tcg-holo-sparkle"></div>
      <div class="tcg-holo-glare"></div>
    `;

    tcgCardBack.innerHTML = `
      <div class="tcg-back-inner">
        ${item.image_back ? `<img class="tcg-back-watermark" src="${item.image_back}" alt="" draggable="false" />` : ""}
        <div class="tcg-back-logo">POKINDER</div>
        <div class="tcg-back-emblem">
          <img class="tcg-back-emblem-img" src="./logo-pokinder.png?v=3.2.5" alt="Pokinder" draggable="false" />
        </div>
        <div class="tcg-back-sub" id="tcgBackSub">Édition ${TCG_HOLO_LABELS[tcgHoloMode] || "Holo"} • V3.2.5</div>
      </div>
      <div class="tcg-holo-filigree"></div>
      <div class="tcg-holo-foil"></div>
      <div class="tcg-holo-glare"></div>
    `;

    const artWin = document.getElementById("tcgArtWindow");
    if (artWin && hasLiving) {
      artWin.onclick = (e) => {
        if (e.target && e.target.closest && e.target.closest(".tcg-sound-btn")) return;
        e.stopPropagation();
        const curPhase = artWin.dataset.phase || "face";
        if (!tcgLivingEnabled) {
          tcgLivingEnabled = true;
          tcgLivingBtn.classList.add("active");
          tcgLivingBtn.textContent = "✨ Vivant : ON";
        }
        if (curPhase === "face") {
          scheduleTcgLivingCycle(item, hasGif ? "anim" : "back");
        } else if (curPhase === "anim") {
          scheduleTcgLivingCycle(item, "anim_zoom");
        } else if (curPhase === "anim_zoom") {
          scheduleTcgLivingCycle(item, hasBack ? "back" : false);
        } else {
          scheduleTcgLivingCycle(item, false);
        }
      };
    }

    renderTcgFanUnder(1);
    scheduleTcgLivingCycle(item, false);
    triggerAutoCryFor(item, "tcg");
  }

  function syncHoloModeFromCurrentCard() {
    const pref = localStorage.getItem("pokinder_last_holo");
    if (pref && TCG_HOLO_LABELS[pref]) {
      tcgHoloMode = pref;
    } else if (!TCG_HOLO_LABELS[tcgHoloMode]) {
      tcgHoloMode = "rainbow";
    }
  }

  function openTcgCardModal(item, sourceList = null) {
    const list = Array.isArray(sourceList) && sourceList.length ? sourceList : getAllCreatures();
    tcgList = list;
    const idx = list.findIndex(x => x && x.id === item.id);
    tcgIndex = idx >= 0 ? idx : 0;
    syncHoloModeFromCurrentCard();
    tcgCard3d.classList.remove("is-flipped", "is-flipping");
    tcgFlipCardBtn.textContent = "↺ Retourner";
    tcgModal.classList.add("open");
    renderTcgCard();
    startTcgIdleShimmer();
  }

  function closeTcgCardModal() {
    stopTcgTimers();
    stopActiveCry();
    tcgModal.classList.remove("open");
  }

  let tcgStepping = false;

  function stepTcgCard(delta, animateDeal = true) {
    if (!tcgList.length || tcgList.length === 1 || tcgStepping) return;

    const applyNext = () => {
      tcgManualFlipPaused = false;
      tcgIndex = (tcgIndex + delta + tcgList.length) % tcgList.length;
      syncHoloModeFromCurrentCard();
      tcgCard3d.classList.remove("is-flipped", "is-flipping");
      tcgIsFlipping = false;
      tcgFlipCardBtn.textContent = "↺ Retourner";
      renderTcgCard();
    };

    if (!animateDeal) {
      applyNext();
      return;
    }

    tcgStepping = true;
    renderTcgFanUnder(delta, true);

    const outCls = delta > 0 ? "deal-out-left" : "deal-out-right";
    tcgCardScene.classList.remove("deal-out-left", "deal-out-right", "is-dragging-deal");
    tcgCardScene.style.transform = "";
    tcgCardScene.classList.add(outCls);

    if (tcgCardFanUnder) {
      tcgCardFanUnder.classList.remove("is-dragging");
      tcgCardFanUnder.classList.add("is-visible");
      tcgCardFanUnder.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
      tcgCardFanUnder.style.opacity = "1";
      tcgCardFanUnder.style.filter = "brightness(1)";
    }

    setTimeout(() => {
      tcgCardScene.classList.remove(outCls);
      applyNext();
      tcgStepping = false;
    }, 250);
  }

  // Manipulation 3D fluide au doigt/souris + grand glissement horizontal pour changer de carte
  let tcgDownX = 0;
  let tcgDownY = 0;
  let tcgLastDx = 0;
  let tcgLastDy = 0;
  let tcgPointerActive = false;

  function updateTcgTiltFromPoint(clientX, clientY) {
    const rect = tcgCardScene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const ry = (nx - 0.5) * 40;
    const rx = (0.5 - ny) * 34;
    const angle = 110 + (nx - 0.5) * 90 + (ny - 0.5) * 40;

    tcgCard3d.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    tcgCard3d.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    tcgCard3d.style.setProperty("--mx", `${(nx * 100).toFixed(1)}%`);
    tcgCard3d.style.setProperty("--my", `${(ny * 100).toFixed(1)}%`);
    tcgCard3d.style.setProperty("--bg-x", `${(nx * 100).toFixed(1)}%`);
    tcgCard3d.style.setProperty("--bg-y", `${(ny * 100).toFixed(1)}%`);
    tcgCard3d.style.setProperty("--holo-angle", `${angle.toFixed(1)}deg`);
    tcgCard3d.style.setProperty("--holo-opacity", getTcgHoloOpacity(true));
    tcgCard3d.style.setProperty("--px", `${((nx - 0.5) * 14).toFixed(1)}px`);
    tcgCard3d.style.setProperty("--py", `${((ny - 0.5) * 12).toFixed(1)}px`);
  }

  function resetTcgTilt() {
    tcgInteracting = false;
    tcgPointerActive = false;
    tcgCard3d.classList.remove("is-interacting");
    tcgCardScene.classList.remove("is-dragging-deal");
    tcgCardScene.style.transform = "";
    tcgCard3d.style.setProperty("--holo-opacity", getTcgHoloOpacity(false));
    if (tcgCardFanUnder && !tcgStepping) {
      hideTcgFanUnder();
    }
  }

  tcgCardScene.addEventListener("pointerdown", (e) => {
    tcgPointerActive = true;
    tcgInteracting = true;
    tcgDownX = e.clientX;
    tcgDownY = e.clientY;
    tcgLastDx = 0;
    tcgLastDy = 0;
    tcgCard3d.classList.add("is-interacting");
    tcgCardScene.setPointerCapture?.(e.pointerId);
    updateTcgTiltFromPoint(e.clientX, e.clientY);
  });

  tcgCardScene.addEventListener("pointermove", (e) => {
    if (tcgPointerActive) {
      tcgLastDx = e.clientX - tcgDownX;
      tcgLastDy = e.clientY - tcgDownY;
      updateTcgTiltFromPoint(e.clientX, e.clientY);

      // Effet éventail de cartes : la carte du dessous reste cachée au repos et ne se révèle qu'au grand glissement horizontal
      if (tcgList.length > 1 && Math.abs(tcgLastDx) > 44 && Math.abs(tcgLastDx) > Math.abs(tcgLastDy) * 1.55) {
        const dirDelta = tcgLastDx < 0 ? 1 : -1;
        if (tcgFanPreviewDelta !== dirDelta || !tcgCardFanUnder.classList.contains("is-visible")) {
          renderTcgFanUnder(dirDelta, true);
        }

        tcgCardScene.classList.add("is-dragging-deal");
        const dragOffset = (tcgLastDx - Math.sign(tcgLastDx) * 44) * 0.8;
        const rotFan = dragOffset * 0.075;
        const dropY = Math.abs(dragOffset) * 0.08;
        tcgCardScene.style.transform = `translate3d(${dragOffset.toFixed(1)}px, ${dropY.toFixed(1)}px, 0) rotate(${rotFan.toFixed(2)}deg)`;

        if (tcgCardFanUnder) {
          const prog = Math.min(1, Math.abs(dragOffset) / 130);
          const startX = dirDelta > 0 ? 18 : -18;
          const startRot = dirDelta > 0 ? 6.5 : -6.5;
          tcgCardFanUnder.classList.add("is-dragging", "is-visible");
          tcgCardFanUnder.style.transform = `translate3d(${(startX * (1 - prog)).toFixed(1)}px, ${(10 * (1 - prog)).toFixed(1)}px, 0) rotate(${(startRot * (1 - prog)).toFixed(2)}deg) scale(${(0.92 + prog * 0.08).toFixed(3)})`;
          tcgCardFanUnder.style.opacity = `${Math.min(1, prog * 1.15).toFixed(2)}`;
          tcgCardFanUnder.style.filter = `brightness(${(0.76 + prog * 0.24).toFixed(2)})`;
        }
      } else {
        tcgCardScene.style.transform = "";
        hideTcgFanUnder();
      }
    } else if (e.pointerType === "mouse") {
      tcgInteracting = true;
      tcgCard3d.classList.add("is-interacting");
      updateTcgTiltFromPoint(e.clientX, e.clientY);
    }
  });

  function finishTcgPointer() {
    const dx = tcgLastDx;
    const dy = tcgLastDy;
    const wasPointer = tcgPointerActive;
    resetTcgTilt();
    if (wasPointer && tcgList.length > 1 && Math.abs(dx) > 115 && Math.abs(dx) > Math.abs(dy) * 1.8) {
      stepTcgCard(dx < 0 ? 1 : -1, true);
    }
  }

  tcgCardScene.addEventListener("pointerup", finishTcgPointer);
  tcgCardScene.addEventListener("pointercancel", resetTcgTilt);
  tcgCardScene.addEventListener("pointerleave", (e) => {
    if (!tcgPointerActive) resetTcgTilt();
  });

  document.getElementById("closeTcgBtn").onclick = closeTcgCardModal;
  document.getElementById("tcgPrevBtn").onclick = () => stepTcgCard(-1, true);
  document.getElementById("tcgNextBtn").onclick = () => stepTcgCard(1, true);
  tcgModal.addEventListener("click", (e) => {
    if (e.target === tcgModal || e.target === document.getElementById("tcgStage")) {
      closeTcgCardModal();
    }
  });

  tcgLivingBtn.onclick = () => {
    tcgLivingEnabled = !tcgLivingEnabled;
    tcgLivingBtn.classList.toggle("active", tcgLivingEnabled);
    tcgLivingBtn.textContent = tcgLivingEnabled ? "✨ Vivant : ON" : "✨ Vivant : OFF";
    const cur = tcgList[tcgIndex];
    scheduleTcgLivingCycle(cur, tcgLivingEnabled);
  };

  tcgFlipCardBtn.onclick = () => {
    tcgIsFlipping = true;
    tcgCard3d.classList.remove("is-interacting");
    tcgCard3d.classList.add("is-flipping");
    const flipped = tcgCard3d.classList.toggle("is-flipped");
    tcgFlipCardBtn.textContent = flipped ? "↺ Voir Face" : "↺ Retourner";
    tcgManualFlipPaused = flipped;
    if (flipped) {
      if (tcgLivingTimer) { clearTimeout(tcgLivingTimer); tcgLivingTimer = null; }
    } else if (tcgLivingEnabled && tcgList[tcgIndex]) {
      scheduleTcgLivingCycle(tcgList[tcgIndex], false);
    }
    setTimeout(() => {
      tcgCard3d.classList.remove("is-flipping");
      tcgIsFlipping = false;
    }, 680);
  };

  if (tcgHoloPicker) {
    tcgHoloPicker.querySelectorAll(".tcg-finish-btn").forEach(btn => {
      btn.onclick = () => {
        const nextMode = btn.dataset.holo;
        if (!TCG_HOLO_LABELS[nextMode]) return;
        tcgHoloMode = nextMode;
        applyTcgHoloVisuals();
      };
    });
  }

  /* =========================================================
     EXPORT NATIF CARTE POKÉMON (TÉLÉCHARGER & PARTAGER — V3.2.5)
     Tente l'export animé (WebM/MP4) si mode Vivant actif, sinon PNG HD
     ========================================================= */
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, x, y, maxW, lineH, maxLines = 2) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    let line = "";
    let lines = [];
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
        if (lines.length >= maxLines) break;
      } else {
        line = test;
      }
    }
    if (line && lines.length < maxLines) lines.push(line);
    lines.forEach((ln, idx) => {
      const txt = idx === maxLines - 1 && words.join(" ").length > lines.join(" ").length ? `${ln.slice(0, -1)}…` : ln;
      ctx.fillText(txt, x, y + idx * lineH);
    });
  }

  function loadImageForCanvas(url) {
    return new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function drawTcgCardFrame(ctx, W, H, item, spriteMedia, isAnimatedMedia, phase = 0) {
    const primaryType = (item.types && item.types[0]) || "Normal";
    const secondaryType = (item.types && item.types[1]) || null;
    const typeColor = (window.TYPE_COLORS && window.TYPE_COLORS[primaryType]) || "#0ea5e9";
    const typeColor2 = (secondaryType && window.TYPE_COLORS && window.TYPE_COLORS[secondaryType]) || "#1e293b";
    const stageInfo = getTcgStageInfo(item);
    const hp = computeTcgHp(item);
    const attacks = pickTwoTcgMoves(item);
    const matchups = computeTypeMatchups(item.types || []);
    const weakType = matchups.weak[0] ? matchups.weak[0].type : null;
    const resType = matchups.resist[0] ? matchups.resist[0].type : (matchups.immune[0] || null);
    const vit = Number((item.stats && item.stats.VIT) || 75);
    const retreatCount = vit >= 100 ? 1 : (vit >= 65 ? 2 : 3);
    const cardNum = String(tcgIndex + 1).padStart(3, "0");
    const totalNum = String(tcgList.length).padStart(3, "0");

    ctx.clearRect(0, 0, W, H);

    // 1. Bordure extérieure selon la finition
    const borderGrad = ctx.createLinearGradient(0, 0, W, H);
    if (tcgHoloMode === "light") {
      borderGrad.addColorStop(0, "#f6d55c");
      borderGrad.addColorStop(0.5, "#ecc23b");
      borderGrad.addColorStop(1, "#dfa926");
    } else if (tcgHoloMode === "silver") {
      borderGrad.addColorStop(0, "#64748b");
      borderGrad.addColorStop(0.35, "#f8fafc");
      borderGrad.addColorStop(0.7, "#cbd5e1");
      borderGrad.addColorStop(1, "#475569");
    } else if (tcgHoloMode === "gold") {
      borderGrad.addColorStop(0, "#78350f");
      borderGrad.addColorStop(0.3, "#fde047");
      borderGrad.addColorStop(0.65, "#f59e0b");
      borderGrad.addColorStop(1, "#92400e");
    } else if (tcgHoloMode === "cosmos") {
      borderGrad.addColorStop(0, "#38bdf8");
      borderGrad.addColorStop(0.33, "#a855f7");
      borderGrad.addColorStop(0.66, "#ec4899");
      borderGrad.addColorStop(1, "#fde047");
    } else {
      borderGrad.addColorStop(0, "#ff0080");
      borderGrad.addColorStop(0.2, "#ff7b00");
      borderGrad.addColorStop(0.4, "#ffe600");
      borderGrad.addColorStop(0.6, "#00f5a0");
      borderGrad.addColorStop(0.8, "#00d2ff");
      borderGrad.addColorStop(1, "#a855f7");
    }
    roundRectPath(ctx, 0, 0, W, H, 36);
    ctx.fillStyle = borderGrad;
    ctx.fill();

    // 2. Fond intérieur de la carte
    const pad = 22;
    const inW = W - pad * 2;
    const inH = H - pad * 2;
    const bgGrad = ctx.createLinearGradient(pad, pad, W - pad, H - pad);
    let ink = "#f8fafc";
    let softInk = "rgba(248,250,252,0.86)";
    let panelBg = "rgba(10, 14, 28, 0.44)";

    if (tcgHoloMode === "silver") {
      bgGrad.addColorStop(0, "#f1f5f9");
      bgGrad.addColorStop(0.5, "#cbd5e1");
      bgGrad.addColorStop(1, "#64748b");
      ink = "#0f172a";
      softInk = "rgba(15,23,42,0.85)";
      panelBg = "rgba(255,255,255,0.72)";
    } else if (tcgHoloMode === "gold") {
      bgGrad.addColorStop(0, "#422506");
      bgGrad.addColorStop(0.5, "#5e380a");
      bgGrad.addColorStop(1, "#1c0e02");
      ink = "#fef3c7";
      softInk = "rgba(254,243,199,0.88)";
      panelBg = "rgba(15,8,2,0.62)";
    } else if (tcgHoloMode === "cosmos") {
      bgGrad.addColorStop(0, "#090420");
      bgGrad.addColorStop(0.5, "#2b0f4e");
      bgGrad.addColorStop(1, "#091b38");
      ink = "#f8fafc";
      softInk = "rgba(233,213,255,0.9)";
      panelBg = "rgba(7,4,24,0.62)";
    } else {
      bgGrad.addColorStop(0, typeColor);
      bgGrad.addColorStop(1, typeColor2);
      if (["Électrik", "Normal", "Acier", "Glace"].includes(primaryType)) {
        ink = "#0f172a";
        softInk = "rgba(15,23,42,0.84)";
        panelBg = "rgba(255,255,255,0.58)";
      }
    }
    roundRectPath(ctx, pad, pad, inW, inH, 24);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // 3. En-tête (Badge + Nom + PV + Énergies)
    const innerPad = pad + 20;
    roundRectPath(ctx, innerPad, pad + 18, 128, 32, 12);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 16px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(stageInfo.badge, innerPad + 64, pad + 40);

    ctx.textAlign = "left";
    ctx.fillStyle = ink;
    ctx.font = "900 34px 'Trebuchet MS', sans-serif";
    ctx.fillText(item.name || "Pokémon", innerPad + 140, pad + 45);

    ctx.textAlign = "right";
    ctx.font = "900 34px 'Trebuchet MS', sans-serif";
    ctx.fillText(`PV ${hp}`, W - innerPad - (secondaryType ? 78 : 44), pad + 45);

    const drawPip = (cx, cy, r, t) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = (window.TYPE_COLORS && window.TYPE_COLORS[t]) || "#94a3b8";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.stroke();
    };
    drawPip(W - innerPad - 18, pad + 34, 16, primaryType);
    if (secondaryType) drawPip(W - innerPad - 52, pad + 34, 14, secondaryType);

    // 4. Fenêtre d'illustration
    const artX = innerPad;
    const artY = pad + 64;
    const artW = W - innerPad * 2;
    const artH = 420;
    roundRectPath(ctx, artX - 5, artY - 5, artW + 10, artH + 10, 14);
    ctx.fillStyle = borderGrad;
    ctx.fill();

    ctx.save();
    roundRectPath(ctx, artX, artY, artW, artH, 10);
    ctx.clip();
    if (isAnimatedMedia) {
      ctx.fillStyle = "#04060b";
      ctx.fillRect(artX, artY, artW, artH);
    } else {
      const artBg = ctx.createRadialGradient(artX + artW / 2, artY + artH / 2, 20, artX + artW / 2, artY + artH / 2, artW * 0.7);
      artBg.addColorStop(0, tcgHoloMode === "gold" ? "#78350f" : (tcgHoloMode === "cosmos" ? "#3b0764" : "#1e293b"));
      artBg.addColorStop(1, "#050812");
      ctx.fillStyle = artBg;
      ctx.fillRect(artX, artY, artW, artH);
    }

    if (spriteMedia) {
      const mw = spriteMedia.videoWidth || spriteMedia.naturalWidth || spriteMedia.width || 512;
      const mh = spriteMedia.videoHeight || spriteMedia.naturalHeight || spriteMedia.height || 512;
      const scale = Math.min((artW * 0.88) / mw, (artH * 0.92) / mh);
      const dw = mw * scale;
      const dh = mh * scale;
      const floatY = isAnimatedMedia ? 0 : Math.sin(phase * Math.PI * 2) * 8;
      ctx.drawImage(spriteMedia, artX + (artW - dw) / 2, artY + (artH - dh) / 2 + floatY, dw, dh);
    }
    ctx.restore();

    // Bandeau Pokédex
    const capY = artY + artH + 14;
    roundRectPath(ctx, artX, capY, artW, 28, 7);
    ctx.fillStyle = "rgba(254, 240, 138, 0.94)";
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.font = "800 15px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      `N° ${cardNum} • ${item.category || "Pokémon Fusion"} • ${(item.parents || []).join(" × ")} • BST ${sumStats(item.stats)}`,
      W / 2,
      capY + 19
    );

    // 5. Les 2 Attaques
    let curY = capY + 42;
    attacks.forEach(atk => {
      roundRectPath(ctx, artX, curY, artW, 114, 14);
      ctx.fillStyle = panelBg;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let px = artX + 24;
      atk.cost.forEach(t => {
        drawPip(px, curY + 32, 12, t);
        px += 28;
      });

      ctx.textAlign = "left";
      ctx.fillStyle = ink;
      ctx.font = "900 24px 'Trebuchet MS', sans-serif";
      ctx.fillText(atk.name, px + 6, curY + 40);

      ctx.textAlign = "right";
      ctx.font = "900 28px 'Trebuchet MS', sans-serif";
      ctx.fillText(atk.dmg, artX + artW - 18, curY + 40);

      ctx.textAlign = "left";
      ctx.fillStyle = softInk;
      ctx.font = "600 16px 'Trebuchet MS', sans-serif";
      wrapCanvasText(ctx, atk.desc, artX + 18, curY + 70, artW - 36, 21, 2);
      curY += 128;
    });

    // 6. Barre Faiblesse / Résistance / Retraite
    const metaY = curY + 6;
    roundRectPath(ctx, artX, metaY, artW, 66, 12);
    ctx.fillStyle = panelBg;
    ctx.fill();
    ctx.fillStyle = softInk;
    ctx.textAlign = "center";
    ctx.font = "800 13px 'Trebuchet MS', sans-serif";
    ctx.fillText("FAIBLESSE", artX + artW * 0.17, metaY + 22);
    ctx.fillText("RÉSISTANCE", artX + artW * 0.5, metaY + 22);
    ctx.fillText("RETRAITE", artX + artW * 0.83, metaY + 22);

    ctx.fillStyle = ink;
    ctx.font = "900 18px 'Trebuchet MS', sans-serif";
    ctx.fillText(weakType ? `${weakType} ×2` : "—", artX + artW * 0.17, metaY + 48);
    ctx.fillText(resType ? `${resType} -30` : "—", artX + artW * 0.5, metaY + 48);
    ctx.fillText("●".repeat(retreatCount), artX + artW * 0.83, metaY + 48);

    // 7. Lore & Pied collectionneur
    if (item.lore) {
      const loreY = metaY + 78;
      roundRectPath(ctx, artX, loreY, artW, 56, 10);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fill();
      ctx.fillStyle = softInk;
      ctx.textAlign = "left";
      ctx.font = "italic 600 14px 'Trebuchet MS', sans-serif";
      wrapCanvasText(ctx, item.lore, artX + 14, loreY + 22, artW - 28, 19, 2);
    }

    ctx.fillStyle = softInk;
    ctx.font = "800 13px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Illus. Pokinder 3D", artX + 4, H - pad - 12);
    ctx.textAlign = "center";
    ctx.fillText(`PKD ${cardNum}/${totalNum} ${stageInfo.rarity}`, W / 2, H - pad - 12);
    ctx.textAlign = "right";
    ctx.fillText("© Pokinder V3.2.5", artX + artW - 4, H - pad - 12);

    // 8. Reflet Holo balayant (sauf mode Light)
    if (tcgHoloMode !== "light") {
      ctx.save();
      roundRectPath(ctx, 0, 0, W, H, 36);
      ctx.clip();
      const shift = (phase - 0.5) * W * 1.4;
      const holoGrad = ctx.createLinearGradient(shift, 0, shift + W * 0.9, H);
      const alpha = tcgHoloMode === "cosmos" ? 0.28 : 0.16;
      if (tcgHoloMode === "gold") {
        holoGrad.addColorStop(0, "rgba(255,255,255,0)");
        holoGrad.addColorStop(0.5, `rgba(254,240,138,${alpha + 0.1})`);
        holoGrad.addColorStop(1, "rgba(255,255,255,0)");
      } else if (tcgHoloMode === "silver") {
        holoGrad.addColorStop(0, "rgba(255,255,255,0)");
        holoGrad.addColorStop(0.5, `rgba(241,245,249,${alpha + 0.12})`);
        holoGrad.addColorStop(1, "rgba(255,255,255,0)");
      } else {
        holoGrad.addColorStop(0, "rgba(255,255,255,0)");
        holoGrad.addColorStop(0.28, `rgba(244,114,182,${alpha})`);
        holoGrad.addColorStop(0.5, `rgba(56,189,248,${alpha})`);
        holoGrad.addColorStop(0.72, `rgba(253,224,71,${alpha})`);
        holoGrad.addColorStop(1, "rgba(255,255,255,0)");
      }
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = holoGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  async function loadSameOriginBlobUrl(url) {
    if (!url) return { objectUrl: null, revoke: () => {} };
    if (String(url).startsWith("data:") || String(url).startsWith("blob:")) {
      return { objectUrl: url, revoke: () => {} };
    }
    try {
      const resp = await fetch(url, { mode: "cors", credentials: "omit" });
      if (!resp.ok) throw new Error("fetch failed");
      const b = await resp.blob();
      const objUrl = URL.createObjectURL(b);
      return { objectUrl: objUrl, revoke: () => { try { URL.revokeObjectURL(objUrl); } catch {} } };
    } catch {
      return { objectUrl: url, revoke: () => {} };
    }
  }

  async function buildTcgExportBlob(item, preferAnimated = true) {
    const W = 756;
    const H = 1056;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const wantAnimated = preferAnimated && Boolean(item.animation_gif) && tcgLivingEnabled && typeof MediaRecorder !== "undefined" && typeof canvas.captureStream === "function";

    // Export vidéo (MP4 / WebM) robuste sur mobile & desktop
    if (wantAnimated) {
      const candidateMimes = [
        "video/mp4;codecs=avc1.42E01E",
        "video/mp4;codecs=avc1",
        "video/mp4",
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm"
      ].filter(m => {
        try { return MediaRecorder.isTypeSupported(m); } catch { return false; }
      });

      if (candidateMimes.length) {
        let tempVideo = null;
        let revokeMedia = () => {};
        try {
          let mediaEl = null;
          let recDurationMs = 3000;
          const loaded = await loadSameOriginBlobUrl(item.animation_gif);
          revokeMedia = loaded.revoke;

          if (isVideoAsset(item.animation_gif)) {
            tempVideo = document.createElement("video");
            tempVideo.crossOrigin = "anonymous";
            tempVideo.src = loaded.objectUrl;
            tempVideo.muted = true;
            tempVideo.loop = true;
            tempVideo.playsInline = true;
            tempVideo.setAttribute("muted", "");
            tempVideo.setAttribute("playsinline", "");
            tempVideo.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0.001;pointer-events:none;";
            document.body.appendChild(tempVideo);

            await new Promise((res, rej) => {
              const t = setTimeout(() => rej(new Error("video timeout")), 7000);
              tempVideo.onloadeddata = () => { clearTimeout(t); res(); };
              tempVideo.onerror = () => { clearTimeout(t); rej(new Error("video error")); };
              tempVideo.load();
            });
            try { tempVideo.currentTime = 0; } catch {}
            await tempVideo.play().catch(() => {});
            if (Number.isFinite(tempVideo.duration) && tempVideo.duration > 0.6) {
              recDurationMs = Math.min(5500, Math.max(2800, Math.round(tempVideo.duration * 1000)));
            }
            mediaEl = tempVideo;
          } else {
            mediaEl = await loadImageForCanvas(loaded.objectUrl);
          }

          if (mediaEl) {
            for (const mime of candidateMimes) {
              try {
                // Dessiner une première frame avant de démarrer l'enregistreur
                drawTcgCardFrame(ctx, W, H, item, mediaEl, true, 0);
                const stream = canvas.captureStream(24);
                let recorder;
                try {
                  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2800000 });
                } catch {
                  recorder = new MediaRecorder(stream, { mimeType: mime });
                }
                const chunks = [];
                recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
                const donePromise = new Promise(resolve => { recorder.onstop = resolve; });

                if (tempVideo) {
                  try { tempVideo.currentTime = 0; } catch {}
                  await tempVideo.play().catch(() => {});
                }

                recorder.start(150);
                const tStart = performance.now();
                await new Promise(resolve => {
                  function step(now) {
                    const p = Math.min(1, (now - tStart) / recDurationMs);
                    drawTcgCardFrame(ctx, W, H, item, mediaEl, true, p);
                    if (p < 1) requestAnimationFrame(step);
                    else resolve();
                  }
                  requestAnimationFrame(step);
                });

                if (recorder.state !== "inactive") recorder.stop();
                await donePromise;

                const cleanMime = mime.split(";")[0];
                const ext = cleanMime.includes("mp4") ? "mp4" : "webm";
                const blob = new Blob(chunks, { type: cleanMime });
                if (blob.size > 4000) {
                  return { blob, ext, mime: cleanMime, animated: true };
                }
              } catch {
                // Essayer le codec suivant
              }
            }
          }
        } catch {
          // Fallback PNG HD ci-dessous
        } finally {
          if (tempVideo) {
            try { tempVideo.pause(); } catch {}
            try { tempVideo.remove(); } catch {}
          }
          revokeMedia();
        }
      }
    }

    // Fallback fiable et ultra net : PNG Haute Définition (756×1056)
    const frontLoaded = await loadSameOriginBlobUrl(item.image_front || item.image || "");
    const frontImg = await loadImageForCanvas(frontLoaded.objectUrl);
    drawTcgCardFrame(ctx, W, H, item, frontImg, false, 0.45);
    frontLoaded.revoke();
    const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/png", 0.96));
    return { blob: pngBlob, ext: "png", mime: "image/png", animated: false };
  }

  async function handleTcgExport(mode = "download") {
    const item = tcgList[tcgIndex];
    if (!item || tcgIsExporting) return;
    tcgIsExporting = true;
    const activeBtn = mode === "share" ? tcgShareBtn : tcgDownloadBtn;
    const prevTxt = activeBtn ? activeBtn.textContent : "";
    const willTryVideo = Boolean(item.animation_gif) && tcgLivingEnabled;
    if (activeBtn) {
      activeBtn.disabled = true;
      activeBtn.textContent = willTryVideo ? "🎬 Encodage..." : "🖼️ Export PNG...";
    }

    try {
      const { blob, ext, mime, animated } = await buildTcgExportBlob(item, true);
      const filename = `pokinder-carte-${slugifyName(item.name)}-${tcgHoloMode}.${ext}`;

      if (mode === "share" && navigator.share) {
        const file = new File([blob], filename, { type: mime });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Carte Pokémon ${item.name} (${TCG_HOLO_LABELS[tcgHoloMode]})`,
            text: `Découvre ma carte ${item.name} créée sur Pokinder !`,
            files: [file]
          });
          showToast(animated ? `📤 Carte vidéo (${ext.toUpperCase()}) partagée !` : "📤 Carte PNG partagée !");
          return;
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast(animated ? `⬇ Carte vidéo (${ext.toUpperCase()}) téléchargée !` : "⬇ Carte PNG HD téléchargée !");
    } catch (err) {
      if (err && err.name !== "AbortError") {
        showToast("⚠ Impossible d'exporter la carte sur ce navigateur");
      }
    } finally {
      tcgIsExporting = false;
      if (activeBtn) {
        activeBtn.disabled = false;
        activeBtn.textContent = prevTxt;
      }
    }
  }

  if (tcgDownloadBtn) tcgDownloadBtn.onclick = () => handleTcgExport("download");
  if (tcgShareBtn) tcgShareBtn.onclick = () => handleTcgExport("share");

  const forceClearCacheBtn = document.getElementById("forceClearCacheBtn");
  if (forceClearCacheBtn) {
    forceClearCacheBtn.onclick = async () => {
      showToast("🧹 Vidage complet du cache...");
      await purgeAllCachesAndReload(String(Date.now()));
    };
  }

  document.addEventListener("keydown", (e) => {
    if (!e.key) return;
    if (tcgModal.classList.contains("open")) {
      if (e.key === "Escape") closeTcgCardModal();
      else if (e.key === "ArrowLeft") stepTcgCard(-1);
      else if (e.key === "ArrowRight") stepTcgCard(1);
      else if (e.key === " ") { e.preventDefault(); tcgFlipCardBtn.click(); }
      return;
    }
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
    else if (e.key === "ArrowUp" || key === "s") commitSwipe("superlike");
    else if (key === "r") document.getElementById("btnRewind").click();
    else if (key === "f" && topCard && deck[0]) toggleFlip(topCard, deck[0]);
    else if (key === "g" && topCard && deck[0]) toggleGifMode(topCard, deck[0]);
    else if (key === "c" && topCard && deck[0]) openTcgCardModal(deck[0], deck);
  });


  // === V3.2.5 : Switch Cycle vivant sur Swipe + Barres story adaptatives ===
  function syncSwipeCycleToggleUi() {
    const btn = document.getElementById("swipeCycleToggleBtn");
    const txt = document.getElementById("swipeCycleToggleTxt");
    if (btn) {
      btn.classList.toggle("is-on", swipeCycleEnabled);
      btn.setAttribute("aria-checked", swipeCycleEnabled ? "true" : "false");
      if (txt) txt.textContent = swipeCycleEnabled ? "ON" : "OFF";
    }
    document.querySelectorAll(".swipe-anim-pill").forEach(pill => {
      pill.classList.toggle("is-on", swipeCycleEnabled);
      pill.setAttribute("aria-pressed", swipeCycleEnabled ? "true" : "false");
      const lbl = pill.querySelector("span:last-child");
      if (lbl) lbl.textContent = swipeCycleEnabled ? "ANIM ON" : "ANIM OFF";
    });
  }

  function toggleSwipeCycleEnabled() {
    swipeCycleEnabled = !swipeCycleEnabled;
    localStorage.setItem("pokinder_swipe_cycle", swipeCycleEnabled ? "on" : "off");
    syncSwipeCycleToggleUi();
    showToast(swipeCycleEnabled ? "✨ Animation Swipe : ON" : "⏸ Animation Swipe : OFF");
    const topCard = deckStage && deckStage.querySelector(".card.is-top");
    if (!swipeCycleEnabled) {
      stopSwipeCycle();
      if (topCard && deck[0]) {
        applySwipeAssetPhase(topCard, deck[0], "face", 0);
      }
    } else if (topCard && deck[0]) {
      startSwipeLivingCycle(topCard, deck[0]);
    }
  }

  const swipeCycleToggleBtn = document.getElementById("swipeCycleToggleBtn");
  if (swipeCycleToggleBtn) {
    syncSwipeCycleToggleUi();
    swipeCycleToggleBtn.onclick = () => toggleSwipeCycleEnabled();
  }

  function getItemAssetsPlan(item) {
    if (!item) return [];
    const plan = [];
    if (item.image_front || item.image) plan.push({ key: "face", src: item.image_front || item.image });
    if (item.animation_gif) {
      plan.push({ key: "anim", src: item.animation_gif });
      plan.push({ key: "anim_zoom", src: item.animation_gif });
    }
    if (item.image_back) plan.push({ key: "back", src: item.image_back });
    return plan;
  }

  function updateStoryBarsForItem(cardEl, item, activeKey = "face", durationMs = 0) {
    if (!cardEl) return;
    const barsWrap = cardEl.querySelector(".story-bars");
    if (!barsWrap) return;
    const plan = getItemAssetsPlan(item);
    if (plan.length < 2) {
      barsWrap.classList.add("is-hidden-bars");
      barsWrap.innerHTML = "";
      return;
    }
    barsWrap.classList.remove("is-hidden-bars");
    const activeIdx = Math.max(0, plan.findIndex(p => p.key === activeKey));
    if (barsWrap.children.length !== plan.length) {
      barsWrap.innerHTML = plan.map((p, idx) =>
        `<div class="story-bar" data-bar-key="${p.key}" data-bar-idx="${idx}"><i></i></div>`
      ).join("");
      barsWrap.querySelectorAll(".story-bar").forEach(bar => {
        bar.addEventListener("click", (e) => {
          e.stopPropagation();
          const targetKey = bar.dataset.barKey;
          if (!deck[0]) return;
          stopSwipeCycle();
          applySwipeAssetPhase(cardEl, item, targetKey, 0);
        });
      });
    }
    barsWrap.querySelectorAll(".story-bar").forEach((bar, idx) => {
      bar.classList.remove("is-done", "is-active", "is-instant", "active");
      bar.style.removeProperty("--bar-dur");
      if (idx < activeIdx) {
        bar.classList.add("is-done");
      } else if (idx === activeIdx) {
        if (durationMs > 0) {
          bar.style.setProperty("--bar-dur", `${durationMs}ms`);
          void bar.offsetWidth;
          bar.classList.add("is-active");
        } else {
          bar.classList.add("is-instant");
        }
      }
    });
  }

  function stopSwipeCycle() {
    swipeCycleRunId += 1;
    if (swipeCycleTimer) {
      clearTimeout(swipeCycleTimer);
      swipeCycleTimer = null;
    }
    if (deckStage) {
      deckStage.querySelectorAll(".card").forEach(c => {
        c.classList.remove("is-swipe-face-zoom", "is-swipe-back-walk");
        const v = c.querySelector(".front-video");
        if (v) v.onended = null;
        const cv = c.querySelector(".creature-anim-canvas");
        if (cv) {
          cv.classList.remove("is-active");
          cv.hidden = true;
        }
        const fImg = c.querySelector(".front-img");
        if (fImg) fImg.style.opacity = "";
      });
    }
  }

  function applySwipeAssetPhase(cardEl, item, key, durationMs = 0, isCycleManaged = false) {
    if (!cardEl || !item) return;
    cardEl.dataset.animFront = item.anim_front || "zoom";
    cardEl.dataset.animBack = item.anim_back || "walk";
    if (key !== "anim_zoom") cardEl.style.removeProperty("--zoom-dur");
    cardEl.classList.remove("is-swipe-face-zoom", "is-swipe-back-walk");
    const flipLabel = cardEl.querySelector(".flip-label");

    if ((key === "anim" || key === "anim_zoom") && item.animation_gif) {
      const framing = key === "anim_zoom" ? "zoom" : "wide";
      if (cardEl.dataset.side === "back") {
        cardEl.dataset.side = "front";
        if (flipLabel) flipLabel.textContent = "DOS";
      }
      toggleGifMode(cardEl, item, false, framing, isCycleManaged || cardEl.dataset.gifMode === "on");
      const vid = cardEl.querySelector(".front-video");
      if (framing === "zoom" && !isCycleManaged && isVideoAsset(item.animation_gif) && vid && !vid.hidden) {
        cardEl.style.setProperty("--zoom-dur", "4000ms");
        seekVideoToStartAndPlay(vid, ANIM_ZOOM_START_FRAC, 3600, videoSoundEnabled, true).catch(() => {});
      }
      updateStoryBarsForItem(cardEl, item, key, durationMs);
    } else if (key === "back" && item.image_back) {
      if (cardEl.dataset.gifMode === "on") toggleGifMode(cardEl, item, true);
      cardEl.dataset.side = "back";
      if (flipLabel) flipLabel.textContent = "FACE";
      void cardEl.offsetWidth;
      if (durationMs > 0) cardEl.classList.add("is-swipe-back-walk");
      updateStoryBarsForItem(cardEl, item, "back", durationMs);
    } else {
      if (cardEl.dataset.gifMode === "on") toggleGifMode(cardEl, item, true);
      cardEl.dataset.side = "front";
      if (flipLabel) flipLabel.textContent = item.image_back ? "DOS" : "+ DOS";
      void cardEl.offsetWidth;
      if (durationMs > 0) cardEl.classList.add("is-swipe-face-zoom");
      updateStoryBarsForItem(cardEl, item, "face", durationMs);
    }
  }

  function startSwipeLivingCycle(cardEl, item) {
    stopSwipeCycle();
    if (!cardEl || !item) return;
    const plan = getItemAssetsPlan(item);
    if (!swipeCycleEnabled || plan.length < 2) {
      updateStoryBarsForItem(cardEl, item, "face", 0);
      return;
    }

    swipeCycleRunId += 1;
    const runId = swipeCycleRunId;
    const isValid = () =>
      runId === swipeCycleRunId &&
      swipeCycleEnabled &&
      currentPage === "swipe" &&
      document.body.contains(cardEl) &&
      deck[0] && deck[0].id === item.id;

    let idx = 0;
    const nextStep = () => {
      idx = (idx + 1) % plan.length;
      step();
    };

    const step = async () => {
      if (!isValid()) return;
      if (cardEl.classList.contains("is-dragging")) {
        swipeCycleTimer = setTimeout(step, 350);
        return;
      }
      const entry = plan[idx % plan.length];

      if (entry.key === "face") {
        const dur = 4000;
        applySwipeAssetPhase(cardEl, item, "face", dur, true);
        swipeCycleTimer = setTimeout(nextStep, dur);
        return;
      }

      if (entry.key === "back") {
        const dur = 3000;
        applySwipeAssetPhase(cardEl, item, "back", dur, true);
        swipeCycleTimer = setTimeout(nextStep, dur);
        return;
      }

      if (entry.key === "anim") {
        const vidEl = cardEl.querySelector(".front-video");
        const imgEl = cardEl.querySelector(".front-img");
        const canvasEl = cardEl.querySelector(".creature-anim-canvas");
        applySwipeAssetPhase(cardEl, item, "anim", 0, true);
        if (isVideoAsset(entry.src) && vidEl) {
          detectElementAspect(cardEl, vidEl);
          let finished = false;
          const done = () => {
            if (finished) return;
            finished = true;
            vidEl.onended = null;
            if (swipeCycleTimer) {
              clearTimeout(swipeCycleTimer);
              swipeCycleTimer = null;
            }
            swipeCycleTimer = setTimeout(nextStep, 60);
          };
          vidEl.onended = done;
          const baseMs = await getAnimationDurationMs(entry.src, vidEl);
          if (!isValid() || finished) return;
          updateStoryBarsForItem(cardEl, item, "anim", baseMs + 60);
          swipeCycleTimer = setTimeout(done, baseMs + 900);
          return;
        }
        const baseMs = await getAnimationDurationMs(entry.src, null);
        if (!isValid()) return;
        updateStoryBarsForItem(cardEl, item, "anim", baseMs + 40);
        await playAnimatedSegment(entry.src, imgEl, canvasEl, 0.0, 1.0, baseMs, isValid, { keepLastFrame: true, containerEl: cardEl });
        if (!isValid()) return;
        swipeCycleTimer = setTimeout(nextStep, 40);
        return;
      }

      if (entry.key === "anim_zoom") {
        const vidEl = cardEl.querySelector(".front-video");
        const imgEl = cardEl.querySelector(".front-img");
        const canvasEl = cardEl.querySelector(".creature-anim-canvas");
        applySwipeAssetPhase(cardEl, item, "anim_zoom", 0, true);
        if (isVideoAsset(entry.src) && vidEl) {
          detectElementAspect(cardEl, vidEl);
          let finished = false;
          const done = () => {
            if (finished) return;
            finished = true;
            vidEl.onended = null;
            if (swipeCycleTimer) {
              clearTimeout(swipeCycleTimer);
              swipeCycleTimer = null;
            }
            swipeCycleTimer = setTimeout(nextStep, 120);
          };
          vidEl.onended = done;
          const estMs = await getAnimationDurationMs(entry.src, vidEl);
          if (!isValid() || finished) return;
          cardEl.style.setProperty("--zoom-dur", `${Math.max(1200, Math.round(estMs * (1 - ANIM_ZOOM_START_FRAC)))}ms`);
          const remMs = await seekVideoToStartAndPlay(vidEl, ANIM_ZOOM_START_FRAC, estMs, videoSoundEnabled, false);
          if (!isValid() || finished) return;
          cardEl.style.setProperty("--zoom-dur", `${Math.max(1200, remMs)}ms`);
          updateStoryBarsForItem(cardEl, item, "anim_zoom", remMs + 120);
          swipeCycleTimer = setTimeout(done, remMs + 900);
          return;
        }
        const baseMs = await getAnimationDurationMs(entry.src, null);
        if (!isValid()) return;
        const twoThirdsMs = Math.round(baseMs * (1 - ANIM_ZOOM_START_FRAC));
        cardEl.style.setProperty("--zoom-dur", `${Math.max(1200, twoThirdsMs)}ms`);
        updateStoryBarsForItem(cardEl, item, "anim_zoom", twoThirdsMs + 120);
        await playAnimatedSegment(entry.src, imgEl, canvasEl, ANIM_ZOOM_START_FRAC, 1.0, baseMs, isValid, { keepLastFrame: true, containerEl: cardEl });
        if (!isValid()) return;
        swipeCycleTimer = setTimeout(nextStep, 120);
      }
    };

    step();
  }


  /* =========================================================
     V3.2.5 : MOTEUR MULTI-PROFILS, ONBOARDING & PROFIL.JSON
     (Catalogue commun en lecture + profil isolé par utilisateur
      + clés API 100 % locales jamais exportées)
     ========================================================= */
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const V3_ACTIVE_PROFILE_KEY = "pokinder_v3_active_profile";
  const V3_PROFILES_INDEX_KEY = "pokinder_v3_profiles_index";
  const V3_LOCAL_AI_KEYS = "pokinder_local_ai_keys";

  let activeProfile = null;
  let pendingProfileImportData = null;
  let pendingOnboardingImportData = null;

  function slugifyProfileId(name) {
    const clean = String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28);
    return clean || "joueur";
  }

  function profileStorageKey(slug) {
    return `pokinder_v3_${slug}_profile`;
  }

  function getProfilesIndex() {
    try {
      const arr = JSON.parse(localStorage.getItem(V3_PROFILES_INDEX_KEY) || "[]");
      return Array.isArray(arr) ? arr.filter(p => p && p.user_id) : [];
    } catch { return []; }
  }

  function saveProfilesIndex(list) {
    try {
      localStorage.setItem(V3_PROFILES_INDEX_KEY, JSON.stringify(list));
    } catch { /* ignore */ }
  }

  function createEmptyProfile(displayName, slugOverride = null) {
    const cleanName = String(displayName || "Joueur").trim() || "Joueur";
    const slug = slugOverride ? slugifyProfileId(slugOverride) : slugifyProfileId(cleanName);
    const nowIso = new Date().toISOString();
    return {
      schema_version: 1,
      user_id: slug,
      display_name: cleanName,
      updated_at: nowIso,
      last_seen_catalog_rev: APP_VERSION,
      onboarding_completed_at: nowIso,
      lists: {
        pending: [],
        approved: [],
        rejected: [],
        super_liked: []
      },
      history: [],
      prefs: {
        swipe_cycle_enabled: swipeCycleEnabled,
        tcg_holo_mode: typeof tcgHoloMode === "string" ? tcgHoloMode : "rainbow",
        default_sort: currentSort || "recent"
      }
    };
  }

  function validateProfileSchema(obj) {
    if (!obj || typeof obj !== "object") return { ok: false, reason: "JSON invalide" };
    if (obj.schema_version !== 1) return { ok: false, reason: `schema_version incompatible (${obj.schema_version})` };
    if (!obj.lists || typeof obj.lists !== "object") return { ok: false, reason: "Champ 'lists' manquant" };
    const keys = ["pending", "approved", "rejected", "super_liked"];
    for (const k of keys) {
      if (!Array.isArray(obj.lists[k]) || !obj.lists[k].every(v => typeof v === "string")) {
        return { ok: false, reason: `lists.${k} doit être un tableau de chaînes` };
      }
    }
    return { ok: true };
  }

  function sanitizeProfileForExport(prof) {
    // SÉCURITÉ V3.2.5 : zéro apiKey, zéro token, uniquement le schéma profil.json
    const lists = prof.lists || {};
    return {
      schema_version: 1,
      user_id: slugifyProfileId(prof.user_id || prof.display_name || "joueur"),
      display_name: String(prof.display_name || prof.user_id || "Joueur").trim(),
      updated_at: prof.updated_at || new Date().toISOString(),
      last_seen_catalog_rev: APP_VERSION,
      onboarding_completed_at: prof.onboarding_completed_at || new Date().toISOString(),
      lists: {
        pending: Array.from(new Set(lists.pending || [])),
        approved: Array.from(new Set(lists.approved || [])),
        rejected: Array.from(new Set(lists.rejected || [])),
        super_liked: Array.from(new Set(lists.super_liked || []))
      },
      history: Array.isArray(prof.history) ? prof.history.slice(-250) : [],
      prefs: {
        swipe_cycle_enabled: Boolean(prof.prefs ? prof.prefs.swipe_cycle_enabled : swipeCycleEnabled),
        tcg_holo_mode: (prof.prefs && prof.prefs.tcg_holo_mode) || (typeof tcgHoloMode === "string" ? tcgHoloMode : "rainbow"),
        default_sort: (prof.prefs && prof.prefs.default_sort) || currentSort || "recent"
      }
    };
  }

  function loadStoredProfile(slug) {
    if (!slug) return null;
    try {
      const raw = localStorage.getItem(profileStorageKey(slug));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return validateProfileSchema(parsed).ok ? sanitizeProfileForExport(parsed) : null;
    } catch { return null; }
  }

  function persistActiveProfile() {
    if (!activeProfile) return;
    activeProfile = sanitizeProfileForExport(activeProfile);
    try {
      localStorage.setItem(profileStorageKey(activeProfile.user_id), JSON.stringify(activeProfile));
      localStorage.setItem(V3_ACTIVE_PROFILE_KEY, activeProfile.user_id);
      const idx = getProfilesIndex().filter(p => p.user_id !== activeProfile.user_id);
      idx.unshift({ user_id: activeProfile.user_id, display_name: activeProfile.display_name });
      saveProfilesIndex(idx);
    } catch { /* ignore */ }
    refreshProfileUi();
  }

  function getActiveProfileDisplayName() {
    return activeProfile ? activeProfile.display_name : "";
  }

  function mergeProfilesSmart(localProf, importedProf, mode = "merge") {
    const cleanImp = sanitizeProfileForExport(importedProf);
    if (mode === "replace") {
      return {
        ...cleanImp,
        user_id: localProf ? localProf.user_id : cleanImp.user_id,
        display_name: localProf ? localProf.display_name : cleanImp.display_name,
        updated_at: new Date().toISOString()
      };
    }
    const base = localProf ? sanitizeProfileForExport(localProf) : createEmptyProfile(cleanImp.display_name, cleanImp.user_id);
    const localTime = Date.parse(base.updated_at || "") || 0;
    const impTime = Date.parse(cleanImp.updated_at || "") || 0;
    const impWins = impTime >= localTime;

    const statusOf = (p, id) => {
      if (p.lists.approved.includes(id)) return "approved";
      if (p.lists.rejected.includes(id)) return "rejected";
      if (p.lists.pending.includes(id)) return "pending";
      return null;
    };
    const rank = { approved: 3, rejected: 2, pending: 1 };

    const allIds = new Set([
      ...base.lists.approved, ...base.lists.rejected, ...base.lists.pending, ...base.lists.super_liked,
      ...cleanImp.lists.approved, ...cleanImp.lists.rejected, ...cleanImp.lists.pending, ...cleanImp.lists.super_liked
    ]);

    const approvedIds = [];
    const rejectedIds = [];
    const pendingIds = [];
    const superSet = new Set([...base.lists.super_liked, ...cleanImp.lists.super_liked]);

    allIds.forEach(id => {
      const sLoc = statusOf(base, id);
      const sImp = statusOf(cleanImp, id);
      let chosen = sLoc || sImp || "pending";
      if (sLoc && sImp && sLoc !== sImp) {
        if (localTime !== impTime) {
          chosen = impWins ? sImp : sLoc;
        } else {
          chosen = (rank[sImp] || 0) >= (rank[sLoc] || 0) ? sImp : sLoc;
        }
      }
      if (chosen === "approved") {
        approvedIds.push(id);
      } else if (chosen === "rejected") {
        rejectedIds.push(id);
        superSet.delete(id);
      } else {
        pendingIds.push(id);
      }
    });

    const mergedHistory = [...(base.history || []), ...(cleanImp.history || [])]
      .sort((a, b) => (Date.parse(a.at || "") || 0) - (Date.parse(b.at || "") || 0))
      .slice(-250);

    return {
      ...base,
      updated_at: new Date().toISOString(),
      lists: {
        pending: pendingIds,
        approved: approvedIds,
        rejected: rejectedIds,
        super_liked: Array.from(superSet)
      },
      history: mergedHistory,
      prefs: impWins ? { ...base.prefs, ...cleanImp.prefs } : { ...cleanImp.prefs, ...base.prefs }
    };
  }

  function recordProfileAction(cardId, action) {
    if (!activeProfile || !cardId) return;
    const lists = activeProfile.lists;
    lists.pending = lists.pending.filter(id => id !== cardId);
    lists.approved = lists.approved.filter(id => id !== cardId);
    lists.rejected = lists.rejected.filter(id => id !== cardId);
    if (action === "superlike") {
      lists.approved.unshift(cardId);
      if (!lists.super_liked.includes(cardId)) lists.super_liked.unshift(cardId);
    } else if (action === "like") {
      lists.approved.unshift(cardId);
    } else if (action === "dislike") {
      lists.rejected.unshift(cardId);
      lists.super_liked = lists.super_liked.filter(id => id !== cardId);
    }
    activeProfile.history = [
      ...(activeProfile.history || []).slice(-249),
      { id: cardId, action, at: new Date().toISOString() }
    ];
    activeProfile.updated_at = new Date().toISOString();
    persistActiveProfile();
  }

  function seedProfileFromCurrentCatalogIfEmpty(prof, inheritV2State = false) {
    if (!prof || !sharedCatalogMap.size) return;
    const hasJudgments =
      prof.lists.approved.length > 0 ||
      prof.lists.rejected.length > 0 ||
      prof.lists.super_liked.length > 0 ||
      prof.lists.pending.length > 0;
    if (hasJudgments) return;

    if (inheritV2State) {
      prof.lists.approved = approved.map(x => x && x.id).filter(Boolean);
      prof.lists.super_liked = superlikes.map(x => x && x.id).filter(Boolean);
      prof.lists.rejected = remoteHistory.filter(x => x && x.id && x.status === "rejected").map(x => x.id);
      prof.lists.pending = deck.map(x => x && x.id).filter(Boolean);
    } else {
      prof.lists.pending = Array.from(sharedCatalogMap.keys());
    }
  }

  function applyActiveProfileToCatalog() {
    if (!activeProfile || !sharedCatalogMap.size) {
      refreshProfileUi();
      return;
    }
    const appSet = new Set(activeProfile.lists.approved || []);
    const rejSet = new Set(activeProfile.lists.rejected || []);
    const supSet = new Set(activeProfile.lists.super_liked || []);
    supSet.forEach(id => appSet.add(id));

    const newDeck = [];
    const newApproved = [];
    const newSuper = [];
    const newRejected = [];

    sharedCatalogMap.forEach((rawCard, id) => {
      if (appSet.has(id)) {
        const isSup = supSet.has(id);
        const card = { ...rawCard, status: "approved", super_liked: isSup };
        newApproved.push(card);
        if (isSup) newSuper.push(card);
      } else if (rejSet.has(id)) {
        newRejected.push({ ...rawCard, status: "rejected", super_liked: false });
      } else {
        newDeck.push({ ...rawCard, status: "pending", super_liked: false });
      }
    });

    deck = newDeck;
    approved = newApproved;
    superlikes = newSuper;
    remoteHistory = newRejected;
    activeProfile.lists.pending = newDeck.map(x => x.id);
    activeProfile.last_seen_catalog_rev = APP_VERSION;

    // Appliquer les préférences du profil actif
    if (activeProfile.prefs) {
      if (typeof activeProfile.prefs.swipe_cycle_enabled === "boolean") {
        swipeCycleEnabled = activeProfile.prefs.swipe_cycle_enabled;
        if (typeof refreshSwipeCycleUi === "function") refreshSwipeCycleUi();
      }
      if (activeProfile.prefs.default_sort && typeof SORT_LABELS !== "undefined" && SORT_LABELS[activeProfile.prefs.default_sort]) {
        currentSort = activeProfile.prefs.default_sort;
        if (typeof updateSortPickerUi === "function") updateSortPickerUi();
      }
    }

    persistActiveProfile();
  }

  function switchActiveProfile(slug) {
    const loaded = loadStoredProfile(slug);
    if (!loaded) return;
    activeProfile = loaded;
    localStorage.setItem(V3_ACTIVE_PROFILE_KEY, activeProfile.user_id);
    historyStack = [];
    replaySessionMode = null;
    applyActiveProfileToCatalog();
    updateCounters();
    renderDeck();
    if (currentPage === "matches") renderMatches();
    refreshProfileUi();
    showToast(`👤 Profil actif : ${activeProfile.display_name}`);
  }

  function refreshProfileUi() {
    const name = activeProfile ? activeProfile.display_name : "Non défini";
    const slug = activeProfile ? activeProfile.user_id : "joueur";
    const pathTxt = `users/${slug}/profil.json`;

    const quickName = document.getElementById("quickProfileName");
    const quickSub = document.getElementById("quickProfileSub");
    if (quickName) quickName.textContent = `Profil : ${name}`;
    if (quickSub) quickSub.textContent = `${pathTxt} • Changer / Importer / Exporter`;

    const setName = document.getElementById("settingsProfileName");
    const setPath = document.getElementById("settingsProfilePath");
    if (setName) setName.textContent = name;
    if (setPath) setPath.textContent = `${pathTxt} • Import / Export isolé`;

    const avatar = document.getElementById("profileAvatarLetter");
    const actName = document.getElementById("profileActiveDisplayName");
    const actPath = document.getElementById("profileActivePath");
    if (avatar) avatar.textContent = (name[0] || "P").toUpperCase();
    if (actName) actName.textContent = name;
    if (actPath) actPath.textContent = pathTxt;

    const lists = (activeProfile && activeProfile.lists) || { approved: [], super_liked: [], rejected: [], pending: [] };
    const elApp = document.getElementById("profStatApproved");
    const elSup = document.getElementById("profStatSuper");
    const elRej = document.getElementById("profStatRejected");
    const elPen = document.getElementById("profStatPending");
    if (elApp) elApp.textContent = lists.approved.length;
    if (elSup) elSup.textContent = lists.super_liked.length;
    if (elRej) elRej.textContent = lists.rejected.length;
    if (elPen) elPen.textContent = lists.pending.length;

    const switcher = document.getElementById("profileSwitcherList");
    if (switcher) {
      const idx = getProfilesIndex();
      switcher.innerHTML = idx.map(p =>
        `<button class="v3-profile-chip ${activeProfile && p.user_id === activeProfile.user_id ? "active" : ""}" type="button" data-switch-profile="${escapeHtml(p.user_id)}">${escapeHtml(p.display_name)}</button>`
      ).join("");
      switcher.querySelectorAll("[data-switch-profile]").forEach(btn => {
        btn.onclick = () => switchActiveProfile(btn.dataset.switchProfile);
      });
    }
  }

  function renderProfileImportPreview(data, targetEl, warnEl, confirmBtn) {
    const lists = data.lists || {};
    const cur = (activeProfile && activeProfile.lists) || { approved: [], super_liked: [], rejected: [], pending: [] };
    if (targetEl) {
      targetEl.innerHTML =
        `<strong>${escapeHtml(data.display_name || data.user_id)}</strong> (màj : ${escapeHtml((data.updated_at || "").slice(0, 16).replace("T", " "))})<br/>` +
        `💚 Likés : ${cur.approved.length} → <strong>${lists.approved.length}</strong> • ` +
        `★ Super : ${cur.super_liked.length} → <strong>${lists.super_liked.length}</strong> • ` +
        `✖ Rejetés : ${cur.rejected.length} → <strong>${lists.rejected.length}</strong>`;
      targetEl.hidden = false;
    }
    if (warnEl) {
      const localTs = activeProfile ? (Date.parse(activeProfile.updated_at || "") || 0) : 0;
      const impTs = Date.parse(data.updated_at || "") || 0;
      warnEl.hidden = !(localTs > 0 && impTs > 0 && impTs < localTs);
    }
    if (confirmBtn) confirmBtn.hidden = false;
  }

  function openOnboardingModal() {
    const idx = getProfilesIndex();
    const box = document.getElementById("onboardingExistingBox");
    const listEl = document.getElementById("onboardingExistingList");
    const nameInput = document.getElementById("onboardingNameInput");
    const hint = document.getElementById("onboardingSlugHint");
    const prevEl = document.getElementById("onboardingImportPreview");
    pendingOnboardingImportData = null;
    if (prevEl) prevEl.hidden = true;

    if (box && listEl) {
      box.hidden = idx.length === 0;
      listEl.innerHTML = idx.map(p =>
        `<button class="v3-profile-chip" type="button" data-onb-slug="${escapeHtml(p.user_id)}">👤 ${escapeHtml(p.display_name)}</button>`
      ).join("");
      listEl.querySelectorAll("[data-onb-slug]").forEach(btn => {
        btn.onclick = () => {
          closeModal("onboardingModal");
          switchActiveProfile(btn.dataset.onbSlug);
        };
      });
    }
    if (nameInput && !nameInput.value) {
      const hasV2 = Boolean(localStorage.getItem("pokinder_approved") || window.GitHubBridge.isConfigured());
      if (hasV2) nameInput.value = "Bastien";
    }
    if (hint && nameInput) {
      const sl = slugifyProfileId(nameInput.value || "mon-profil");
      hint.innerHTML = `Fichier dédié : <code>users/${escapeHtml(sl)}/profil.json</code>`;
    }
    openModal("onboardingModal");
  }

  function initLocalAiKeysUi() {
    const gemInput = document.getElementById("localGeminiKey");
    const falInput = document.getElementById("localFalKey");
    const saveBtn = document.getElementById("saveLocalAiKeysBtn");
    const clearBtn = document.getElementById("clearLocalAiKeysBtn");
    try {
      const saved = JSON.parse(localStorage.getItem(V3_LOCAL_AI_KEYS) || "{}");
      if (gemInput && saved.gemini) gemInput.value = saved.gemini;
      if (falInput && saved.fal) falInput.value = saved.fal;
    } catch { /* ignore */ }

    if (saveBtn) {
      saveBtn.onclick = () => {
        const payload = {
          gemini: (gemInput ? gemInput.value : "").trim(),
          fal: (falInput ? falInput.value : "").trim()
        };
        localStorage.setItem(V3_LOCAL_AI_KEYS, JSON.stringify(payload));
        showToast("🔒 Clés API enregistrées uniquement en local sur cet appareil");
      };
    }
    if (clearBtn) {
      clearBtn.onclick = () => {
        localStorage.removeItem(V3_LOCAL_AI_KEYS);
        if (gemInput) gemInput.value = "";
        if (falInput) falInput.value = "";
        showToast("🧹 Clés API locales effacées");
      };
    }
  }

  function wireV3ProfileControls() {
    const quickProfileBtn = document.getElementById("quickProfileBtn");
    if (quickProfileBtn) {
      quickProfileBtn.onclick = () => {
        closeModal("quickActionsModal");
        refreshProfileUi();
        openModal("profileModal");
      };
    }
    const settingsOpenProfileBtn = document.getElementById("settingsOpenProfileBtn");
    if (settingsOpenProfileBtn) {
      settingsOpenProfileBtn.onclick = () => {
        closeModal("settingsModal");
        refreshProfileUi();
        openModal("profileModal");
      };
    }
    const reopenOnboardingBtn = document.getElementById("reopenOnboardingBtn");
    if (reopenOnboardingBtn) {
      reopenOnboardingBtn.onclick = () => {
        closeModal("profileModal");
        openOnboardingModal();
      };
    }

    const onbName = document.getElementById("onboardingNameInput");
    const onbHint = document.getElementById("onboardingSlugHint");
    if (onbName && onbHint) {
      onbName.addEventListener("input", () => {
        const sl = slugifyProfileId(onbName.value || "mon-profil");
        onbHint.innerHTML = `Fichier dédié : <code>users/${escapeHtml(sl)}/profil.json</code>`;
      });
    }

    const onbFile = document.getElementById("onboardingImportFile");
    if (onbFile) {
      onbFile.onchange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text());
          const check = validateProfileSchema(parsed);
          if (!check.ok) return showToast(`⚠ profil.json invalide : ${check.reason}`);
          pendingOnboardingImportData = sanitizeProfileForExport(parsed);
          if (onbName && !onbName.value.trim()) onbName.value = pendingOnboardingImportData.display_name;
          renderProfileImportPreview(pendingOnboardingImportData, document.getElementById("onboardingImportPreview"), null, null);
          showToast("✅ profil.json prêt à être appliqué !");
        } catch {
          showToast("⚠ Impossible de lire ce fichier profil.json");
        }
        e.target.value = "";
      };
    }

    const onbStartBtn = document.getElementById("onboardingStartBtn");
    if (onbStartBtn) {
      onbStartBtn.onclick = () => {
        const chosenName = (onbName ? onbName.value : "").trim() || (pendingOnboardingImportData && pendingOnboardingImportData.display_name) || "Joueur";
        const slug = slugifyProfileId(chosenName);
        const isFirstEver = getProfilesIndex().length === 0;
        const hasV2Data = Boolean(localStorage.getItem("pokinder_approved") || window.GitHubBridge.isConfigured());

        let prof = loadStoredProfile(slug) || createEmptyProfile(chosenName, slug);
        if (pendingOnboardingImportData) {
          prof = mergeProfilesSmart(prof, pendingOnboardingImportData, "replace");
          prof.display_name = chosenName;
          prof.user_id = slug;
        } else {
          seedProfileFromCurrentCatalogIfEmpty(prof, isFirstEver && hasV2Data);
        }
        prof.onboarding_completed_at = new Date().toISOString();
        activeProfile = prof;
        persistActiveProfile();
        applyActiveProfileToCatalog();
        updateCounters();
        renderDeck();
        if (currentPage === "matches") renderMatches();
        closeModal("onboardingModal");
        showToast(`🚀 Bienvenue ${activeProfile.display_name} !`);
      };
    }

    const createProfileBtn = document.getElementById("createProfileBtn");
    const newProfileInput = document.getElementById("newProfileNameInput");
    if (createProfileBtn && newProfileInput) {
      createProfileBtn.onclick = () => {
        const nm = newProfileInput.value.trim();
        if (!nm) return showToast("Entre un prénom ou pseudo");
        const slug = slugifyProfileId(nm);
        if (loadStoredProfile(slug)) {
          switchActiveProfile(slug);
          newProfileInput.value = "";
          return;
        }
        const prof = createEmptyProfile(nm, slug);
        seedProfileFromCurrentCatalogIfEmpty(prof, false);
        activeProfile = prof;
        persistActiveProfile();
        applyActiveProfileToCatalog();
        updateCounters();
        renderDeck();
        if (currentPage === "matches") renderMatches();
        newProfileInput.value = "";
        showToast(`✨ Profil "${nm}" créé !`);
      };
    }

    const exportProfileBtn = document.getElementById("exportProfileBtn");
    if (exportProfileBtn) {
      exportProfileBtn.onclick = () => {
        if (!activeProfile) return showToast("Aucun profil actif");
        const clean = sanitizeProfileForExport(activeProfile);
        const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `profil-${clean.user_id}.json`;
        a.click();
        showToast(`⬇ profil-${clean.user_id}.json exporté (sans clés API)`);
      };
    }

    const profImportFile = document.getElementById("profileImportFile");
    if (profImportFile) {
      profImportFile.onchange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text());
          const check = validateProfileSchema(parsed);
          if (!check.ok) return showToast(`⚠ profil.json invalide : ${check.reason}`);
          pendingProfileImportData = sanitizeProfileForExport(parsed);
          renderProfileImportPreview(
            pendingProfileImportData,
            document.getElementById("profileImportPreview"),
            document.getElementById("profileRegressionWarn"),
            document.getElementById("confirmProfileImportBtn")
          );
        } catch {
          showToast("⚠ Fichier JSON invalide");
        }
        e.target.value = "";
      };
    }

    const fetchRepoProfileBtn = document.getElementById("fetchRepoProfileBtn");
    if (fetchRepoProfileBtn) {
      fetchRepoProfileBtn.onclick = async () => {
        if (!activeProfile) return;
        const rel = `./users/${activeProfile.user_id}/profil.json`;
        try {
          const res = await fetch(`${rel}?t=${Date.now()}`, { cache: "no-store" });
          if (!res.ok) return showToast(`Aucun fichier trouvé sur ${rel}`);
          const parsed = await res.json();
          const check = validateProfileSchema(parsed);
          if (!check.ok) return showToast(`⚠ profil.json distant invalide : ${check.reason}`);
          pendingProfileImportData = sanitizeProfileForExport(parsed);
          renderProfileImportPreview(
            pendingProfileImportData,
            document.getElementById("profileImportPreview"),
            document.getElementById("profileRegressionWarn"),
            document.getElementById("confirmProfileImportBtn")
          );
          showToast(`☁ Profil chargé depuis ${rel} — vérifie l'aperçu avant d'appliquer`);
        } catch {
          showToast(`Impossible de charger ${rel}`);
        }
      };
    }

    const confirmProfileImportBtn = document.getElementById("confirmProfileImportBtn");
    if (confirmProfileImportBtn) {
      confirmProfileImportBtn.onclick = () => {
        if (!pendingProfileImportData || !activeProfile) return;
        const warnEl = document.getElementById("profileRegressionWarn");
        if (warnEl && !warnEl.hidden) {
          const ok = window.confirm("Ce profil.json est plus ancien que ton état local. Confirmer quand même son application ?");
          if (!ok) return;
        }
        const modeEl = document.querySelector('input[name="profileImportMode"]:checked');
        const mode = modeEl ? modeEl.value : "merge";
        activeProfile = mergeProfilesSmart(activeProfile, pendingProfileImportData, mode);
        pendingProfileImportData = null;
        persistActiveProfile();
        applyActiveProfileToCatalog();
        updateCounters();
        renderDeck();
        if (currentPage === "matches") renderMatches();
        const prevEl = document.getElementById("profileImportPreview");
        if (prevEl) prevEl.hidden = true;
        if (warnEl) warnEl.hidden = true;
        confirmProfileImportBtn.hidden = true;
        showToast(`✅ Profil "${activeProfile.display_name}" mis à jour (${mode === "replace" ? "remplacé" : "fusionné"}) !`);
      };
    }

    initLocalAiKeysUi();
  }

  function bootV3Profiles() {
    wireV3ProfileControls();
    const activeSlug = localStorage.getItem(V3_ACTIVE_PROFILE_KEY);
    if (activeSlug) {
      activeProfile = loadStoredProfile(activeSlug);
    }
    refreshProfileUi();
    if (!activeProfile) {
      openOnboardingModal();
    }
  }


  /* =========================================================
     V3.2.5 : MENU "+ AJOUTER", DÉ CASINO, ANTI-DOUBLON & GEN
     ========================================================= */
  function openAssetActionModal(item, kind) {
    if (!item) return;
    const labels = { front: "Face", back: "Dos", gif: "Animation / GIF" };
    const lbl = labels[kind] || kind;
    const titleEl = document.getElementById("assetActionTitle");
    const subEl = document.getElementById("assetActionSub");
    const impLbl = document.getElementById("assetActImportLabel");
    const prmLbl = document.getElementById("assetActPromptLabel");
    const apiLbl = document.getElementById("assetActApiLabel");
    const apiSub = document.getElementById("assetActApiSub");
    const hasApi = Boolean(window.GitHubBridge && window.GitHubBridge.isConfigured());

    if (titleEl) titleEl.textContent = `Ajouter ${lbl} — ${item.name}`;
    if (subEl) subEl.textContent = `Choisis comment ajouter ${lbl} pour ${item.name} :`;
    if (impLbl) impLbl.textContent = kind === "gif" ? "Importer une vidéo / GIF" : `Importer une image (${lbl})`;
    if (prmLbl) prmLbl.textContent = `Récupérer le prompt ${lbl} pour IA`;
    if (apiLbl) apiLbl.textContent = `Générer ${lbl} par clé API`;
    if (apiSub) {
      apiSub.textContent = hasApi
        ? "Lance la génération automatique via GitHub Actions"
        : "🔒 Clé API / Mode Admin non renseigné dans Paramètres";
    }

    const impBtn = document.getElementById("assetActImportBtn");
    const prmBtn = document.getElementById("assetActPromptBtn");
    const apiBtn = document.getElementById("assetActApiBtn");

    if (impBtn) {
      impBtn.onclick = () => {
        closeModal("assetActionModal");
        const inputId = kind === "front" ? "upFront" : (kind === "back" ? "upBack" : "upGif");
        const inp = document.getElementById(inputId);
        if (inp) inp.click();
      };
    }

    if (prmBtn) {
      prmBtn.onclick = () => {
        closeModal("assetActionModal");
        if (kind === "front") {
          const p = (item.prompts && item.prompts.front) || `Sprite Pokémon 3D officiel de face de ${item.name}`;
          copyPrompt(p, "Face");
        } else if (kind === "back") {
          const p = (item.prompts && item.prompts.back) || `Sprite Pokémon 3D officiel de dos (orienté à droite) de ${item.name}`;
          copyPrompt(p, "Dos");
        } else {
          copyPrompt(buildSpecialGifPrompt(item), "GIF spécial");
        }
      };
    }

    if (apiBtn) {
      apiBtn.onclick = () => {
        if (!hasApi) {
          showToast("🔒 Clé API / Mode Admin non renseigné — configure-la dans Paramètres");
          return;
        }
        if (kind === "front") {
          showToast("ℹ La génération API directe concerne Dos & GIF ; utilise Importer ou Prompt pour Face");
          return;
        }
        closeModal("assetActionModal");
        closeModal("infoModal");
        requestAssetGeneration(item, kind);
      };
    }

    openModal("assetActionModal");
  }

  function findExistingFusionInCatalog(pa, pb, formMode) {
    const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const na = norm(pa);
    const nb = norm(pb);
    if (!na) return null;
    const all = getAllCreatures();
    return all.find(c => {
      if (!c) return false;
      const parents = Array.isArray(c.parents) ? c.parents.map(norm) : [];
      const cname = norm(c.name);
      if (formMode === "mega") {
        return (parents.includes(na) && parents.some(p => p.includes("mega"))) ||
               (cname.includes("mega") && cname.includes(na));
      }
      if (formMode === "alola") {
        return (parents.includes(na) && parents.some(p => p.includes("alola"))) ||
               (cname.includes("alola") && cname.includes(na));
      }
      if (parents.length >= 2 && nb) {
        return (parents[0] === na && parents[1] === nb) || (parents[0] === nb && parents[1] === na);
      }
      return false;
    }) || null;
  }

  function updateFusionDuplicateWarning() {
    const warnEl = document.getElementById("fusionDuplicateWarn");
    const txtEl = document.getElementById("fusionDuplicateText");
    const viewBtn = document.getElementById("fusionDuplicateViewBtn");
    if (!warnEl) return;
    const pa = selA ? selA.value : "";
    const pb = selB ? selB.value : "";
    const existing = findExistingFusionInCatalog(pa, pb, specialFormMode);
    if (!existing) {
      warnEl.hidden = true;
      return;
    }
    if (txtEl) txtEl.textContent = `⚠ Déjà en base : ${existing.name}`;
    if (viewBtn) {
      viewBtn.onclick = () => {
        closeModal("fusionModal");
        const all = getAllCreatures();
        const idx = all.findIndex(x => x && x.id === existing.id);
        openInfoModal(all, idx >= 0 ? idx : 0);
      };
    }
    warnEl.hidden = false;
  }



  /* =========================================================
     V3.2.5 : MOTEUR CRIS POKÉMON (POKÉAPI + FALLBACK MP3)
              & CONTRÔLE SON / MUTE GLOBAL UNIFIÉ
     ========================================================= */
  const CRY_OGG_BASE = "https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/";
  const CRY_MP3_BASE = "https://play.pokemonshowdown.com/audio/cries/";
  const CRY_SLUG_STORAGE_KEY = "pokinder_en_slugs_v1";

  const normPokeKey = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9♀♂]+/g, "")
      .trim();

  const POKEMON_DEX_IDS_NORM = {};
  Object.keys(POKEMON_DEX_IDS).forEach(name => {
    POKEMON_DEX_IDS_NORM[normPokeKey(name)] = POKEMON_DEX_IDS[name];
  });

  let cryAudioCtx = null;
  let cryPlayToken = 0;
  let activeCryNodes = [];
  let activeCryAudios = [];
  let activeCryTimer = null;
  let activeCryBtn = null;
  let lastAutoCryKey = "";
  let pendingAutoCryItem = null;
  let audioUnlockedByGesture = false;
  const cryBufferCache = new Map();
  let enSlugCache = {};
  try {
    enSlugCache = JSON.parse(localStorage.getItem(CRY_SLUG_STORAGE_KEY) || "{}") || {};
  } catch { enSlugCache = {}; }

  function safePlayVideo(videoEl, wantSound) {
    if (!videoEl) return;
    videoEl.muted = !wantSound;
    const p = videoEl.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        if (wantSound) {
          videoEl.muted = true;
          videoEl.play().catch(() => {});
        }
      });
    }
  }

  function getCryAudioContext() {
    if (cryAudioCtx) return cryAudioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      cryAudioCtx = new Ctx();
    } catch {
      cryAudioCtx = null;
    }
    return cryAudioCtx;
  }

  function stopActiveCry() {
    cryPlayToken += 1;
    if (activeCryTimer) {
      clearTimeout(activeCryTimer);
      activeCryTimer = null;
    }
    activeCryNodes.forEach(node => {
      try { node.stop(); } catch { /* ignore */ }
      try { node.disconnect(); } catch { /* ignore */ }
    });
    activeCryNodes = [];
    activeCryAudios.forEach(a => {
      try { a.pause(); a.src = ""; } catch { /* ignore */ }
    });
    activeCryAudios = [];
    if (activeCryBtn) {
      activeCryBtn.classList.remove("is-playing-cry");
      activeCryBtn = null;
    }
  }

  function hashStringSeed(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }

  function lookupDexIdByName(rawName) {
    if (!rawName) return 0;
    const direct = POKEMON_DEX_IDS[rawName];
    if (direct) return direct;
    const cleaned = normPokeKey(
      String(rawName)
        .replace(/^m[eé]ga[-\s]+/i, "")
        .replace(/\s*d[\x27\u2019]alola$/i, "")
        .replace(/\s*\(?alola\)?$/i, "")
    );
    return POKEMON_DEX_IDS_NORM[cleaned] || 0;
  }

  function resolveCryProfile(item) {
    if (!item) return { ids: [], isMega: false, isAlola: false, customUrl: "", seed: 0.5 };
    const parents = Array.isArray(item.parents) ? item.parents : [];
    const normParents = parents.map(p => normPokeKey(p));
    const normName = normPokeKey(item.name);

    const isAlola = normParents.some(p => p.includes("alola")) || normName.includes("alola");
    const isMega = normParents.some(p => p === "mega") || normName.startsWith("mega");

    const ids = [];
    parents.forEach(p => {
      const np = normPokeKey(p);
      if (!np || np === "alola" || np === "mega") return;
      const id = lookupDexIdByName(p);
      if (id && !ids.includes(id)) ids.push(id);
    });

    if (!ids.length && item.name) {
      const fromName = lookupDexIdByName(item.name);
      if (fromName) ids.push(fromName);
    }

    return {
      ids: ids.slice(0, 2),
      isMega,
      isAlola,
      customUrl: item.cry_url || item.sound_url || "",
      seed: hashStringSeed(item.id || item.name || "pokinder")
    };
  }

  async function resolveEnglishCrySlug(dexId) {
    const key = String(dexId);
    if (enSlugCache[key]) return enSlugCache[key];
    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${dexId}`);
      if (!res.ok) return "";
      const data = await res.json();
      const slug = String(data && data.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      if (slug) {
        enSlugCache[key] = slug;
        try { localStorage.setItem(CRY_SLUG_STORAGE_KEY, JSON.stringify(enSlugCache)); } catch { /* ignore */ }
      }
      return slug;
    } catch {
      return "";
    }
  }

  async function fetchAndDecodeCryUrl(ctx, url) {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrBuf = await res.arrayBuffer();
    return await new Promise((resolve, reject) => {
      const p = ctx.decodeAudioData(arrBuf.slice(0), resolve, reject);
      if (p && typeof p.then === "function") p.then(resolve, reject);
    });
  }

  async function loadCryBuffer(ctx, dexId, customUrl = "") {
    const cacheKey = customUrl ? `url:${customUrl}` : `id:${dexId}`;
    if (cryBufferCache.has(cacheKey)) return cryBufferCache.get(cacheKey);

    let decoded = null;
    if (customUrl) {
      try { decoded = await fetchAndDecodeCryUrl(ctx, customUrl); } catch { decoded = null; }
    } else if (dexId) {
      try {
        decoded = await fetchAndDecodeCryUrl(ctx, `${CRY_OGG_BASE}${dexId}.ogg`);
      } catch {
        decoded = null;
      }
      if (!decoded) {
        const slug = await resolveEnglishCrySlug(dexId);
        if (slug) {
          try {
            decoded = await fetchAndDecodeCryUrl(ctx, `${CRY_MP3_BASE}${slug}.mp3`);
          } catch {
            decoded = null;
          }
        }
      }
    }

    if (decoded) {
      if (cryBufferCache.size >= 60) {
        const oldest = cryBufferCache.keys().next().value;
        cryBufferCache.delete(oldest);
      }
      cryBufferCache.set(cacheKey, decoded);
    }
    return decoded;
  }

  async function playHtmlAudioFallback(profile, token, finishUi) {
    const urls = [];
    if (profile.customUrl) {
      urls.push(profile.customUrl);
    } else {
      for (const id of profile.ids) {
        const slug = await resolveEnglishCrySlug(id);
        if (token !== cryPlayToken) return;
        urls.push(slug ? `${CRY_MP3_BASE}${slug}.mp3` : `${CRY_OGG_BASE}${id}.ogg`);
      }
    }
    if (!urls.length || token !== cryPlayToken) {
      finishUi();
      return;
    }
    const playAt = (idx) => {
      if (token !== cryPlayToken || idx >= urls.length) {
        finishUi();
        return;
      }
      const a = new Audio(urls[idx]);
      a.volume = 0.8;
      if (profile.isMega) a.playbackRate = 0.9;
      else if (profile.isAlola) a.playbackRate = 1.08;
      activeCryAudios.push(a);
      a.onended = () => playAt(idx + 1);
      a.onerror = () => playAt(idx + 1);
      a.play().catch(() => finishUi());
    };
    playAt(0);
  }

  async function playPokemonCry(item, { force = false, triggerBtn = null } = {}) {
    if (!item) return;
    if (!force && !videoSoundEnabled) return;

    const profile = resolveCryProfile(item);
    if (!profile.customUrl && !profile.ids.length) {
      if (force) showToast("🔇 Aucun cri disponible pour ce Pokémon");
      return;
    }

    stopActiveCry();
    const token = cryPlayToken;

    const finishUi = () => {
      if (token === cryPlayToken && activeCryBtn) {
        activeCryBtn.classList.remove("is-playing-cry");
        activeCryBtn = null;
      }
    };

    if (triggerBtn) {
      activeCryBtn = triggerBtn;
      triggerBtn.classList.add("is-playing-cry");
    }

    const ctx = getCryAudioContext();
    if (!ctx) {
      await playHtmlAudioFallback(profile, token, finishUi);
      return;
    }

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch { /* ignore */ }
    }

    if (ctx.state !== "running") {
      if (!force) {
        pendingAutoCryItem = item;
        finishUi();
        return;
      }
      await playHtmlAudioFallback(profile, token, finishUi);
      return;
    }

    pendingAutoCryItem = null;

    let buffers = [];
    if (profile.customUrl) {
      const b = await loadCryBuffer(ctx, 0, profile.customUrl);
      if (b) buffers = [b];
    } else {
      const loaded = await Promise.all(profile.ids.map(id => loadCryBuffer(ctx, id)));
      buffers = loaded.filter(Boolean);
    }

    if (token !== cryPlayToken) return;
    if (!buffers.length) {
      await playHtmlAudioFallback(profile, token, finishUi);
      return;
    }

    const now = ctx.currentTime + 0.02;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.82, now);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-12, now);
    comp.ratio.setValueAtTime(4, now);
    master.connect(comp);
    comp.connect(ctx.destination);

    let totalEnd = now;

    const scheduleBuffer = (buf, startAt, rate, gainVal, fadeInSec = 0.01) => {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(rate, startAt);
      const dur = buf.duration / rate;
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(gainVal, startAt + Math.min(fadeInSec, dur * 0.25));
      g.gain.setValueAtTime(gainVal, Math.max(startAt + fadeInSec, startAt + dur - 0.06));
      g.gain.linearRampToValueAtTime(0.0001, startAt + dur);
      src.connect(g);
      g.connect(master);
      src.start(startAt);
      activeCryNodes.push(src);
      if (startAt + dur > totalEnd) totalEnd = startAt + dur;
      return dur;
    };

    if (buffers.length >= 2) {
      const pitchShiftA = 0.96 + (profile.seed * 0.09);
      const pitchShiftB = 0.95 + (((profile.seed * 7.31) % 1) * 0.1);
      const durA = scheduleBuffer(buffers[0], now, pitchShiftA, 0.78, 0.015);
      const offsetB = Math.max(0.2, Math.min(0.52, durA * 0.42));
      scheduleBuffer(buffers[1], now + offsetB, pitchShiftB, 0.78, 0.06);
    } else if (profile.isMega) {
      scheduleBuffer(buffers[0], now, 0.88, 0.82, 0.015);
      scheduleBuffer(buffers[0], now + 0.045, 0.94, 0.28, 0.04);
    } else if (profile.isAlola) {
      scheduleBuffer(buffers[0], now, 1.09, 0.82, 0.015);
    } else {
      scheduleBuffer(buffers[0], now, 1.0, 0.82, 0.015);
    }

    const totalMs = Math.max(300, Math.round((totalEnd - ctx.currentTime) * 1000) + 80);
    activeCryTimer = setTimeout(finishUi, totalMs);
  }

  function triggerAutoCryFor(item, scope = "swipe") {
    if (!item || !item.id) return;
    const onb = document.getElementById("onboardingModal");
    if (onb && onb.classList.contains("open")) return;
    const key = `${scope}:${item.id}`;
    if (key === lastAutoCryKey) return;
    lastAutoCryKey = key;
    if (!videoSoundEnabled) return;
    playPokemonCry(item, { force: false });
  }

  function syncAllVideoSoundState() {
    try {
      localStorage.setItem("pokinder_sound_enabled", videoSoundEnabled ? "on" : "off");
    } catch { /* ignore */ }

    if (!videoSoundEnabled) {
      stopActiveCry();
      pendingAutoCryItem = null;
    }

    document.querySelectorAll("video.tcg-sprite-gif, video.front-video").forEach(v => {
      v.muted = !videoSoundEnabled;
      if (videoSoundEnabled && !v.paused) {
        v.volume = 1;
      }
    });
    document.querySelectorAll(".tcg-sound-btn, .swipe-sound-btn").forEach(btn => {
      btn.classList.toggle("is-on", videoSoundEnabled);
      btn.setAttribute("aria-pressed", videoSoundEnabled ? "true" : "false");
      btn.textContent = videoSoundEnabled ? "🔊" : "🔇";
    });

    const swBtn = document.getElementById("soundToggleBtn");
    const swTxt = document.getElementById("soundToggleTxt");
    if (swBtn) {
      swBtn.classList.toggle("is-on", videoSoundEnabled);
      swBtn.setAttribute("aria-checked", videoSoundEnabled ? "true" : "false");
    }
    if (swTxt) swTxt.textContent = videoSoundEnabled ? "ON" : "OFF";
  }

  function toggleGlobalSound() {
    videoSoundEnabled = !videoSoundEnabled;
    syncAllVideoSoundState();
    showToast(videoSoundEnabled ? "🔊 Son & cris activés" : "🔇 Son coupé (muet)");
  }

  // Déverrouillage audio automatique dès le tout premier geste utilisateur
  function unlockAudioOnFirstGesture(e) {
    if (audioUnlockedByGesture) return;
    const isMuteClick = e && e.target && e.target.closest && e.target.closest(".tcg-sound-btn, .swipe-sound-btn, #soundToggleBtn");
    const ctx = getCryAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().then(() => {
        audioUnlockedByGesture = true;
        if (!isMuteClick && videoSoundEnabled && pendingAutoCryItem) {
          const toPlay = pendingAutoCryItem;
          pendingAutoCryItem = null;
          playPokemonCry(toPlay, { force: false });
        }
      }).catch(() => {});
    } else {
      audioUnlockedByGesture = true;
    }
  }
  document.addEventListener("pointerdown", unlockAudioOnFirstGesture, { passive: true });
  document.addEventListener("keydown", unlockAudioOnFirstGesture, { passive: true });

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest(".tcg-sound-btn, .swipe-sound-btn") : null;
    if (!btn) return;
    e.stopPropagation();
    toggleGlobalSound();
  });

  const soundToggleBtnEl = document.getElementById("soundToggleBtn");
  if (soundToggleBtnEl) {
    syncAllVideoSoundState();
    soundToggleBtnEl.onclick = () => toggleGlobalSound();
  }

  let casinoRollingState = false;
  function isCasinoRolling() { return casinoRollingState; }

  function runCasinoRoll(mode = "both") {
    if (casinoRollingState || POPULAR_PARENTS.length < 2) return;
    const rollA = mode === "both" || mode === "singleA";
    const rollB = (mode === "both" && !specialFormMode) || mode === "singleB";
    if (!rollA && !rollB) return;

    casinoRollingState = true;
    const casinoBtn = document.getElementById("casinoRollBtn");
    const diceA = document.getElementById("diceParentABtn");
    const diceB = document.getElementById("diceParentBBtn");
    const activeDice = mode === "singleA" ? diceA : (mode === "singleB" ? diceB : casinoBtn);
    if (activeDice) activeDice.classList.add("is-rolling");

    const cardA = document.getElementById("pickParentABtn");
    const cardB = document.getElementById("pickParentBBtn");
    if (rollA && cardA) cardA.classList.add("is-casino-slot");
    if (rollB && cardB) cardB.classList.add("is-casino-slot");

    const pickRandom = (exclude = "") => {
      let c = POPULAR_PARENTS[Math.floor(Math.random() * POPULAR_PARENTS.length)];
      let guard = 0;
      while (c === exclude && guard++ < 10) {
        c = POPULAR_PARENTS[Math.floor(Math.random() * POPULAR_PARENTS.length)];
      }
      return c;
    };

    let finalA = selA.value;
    let finalB = selB.value;

    if (rollA && rollB) {
      finalA = pickRandom();
      finalB = pickRandom(finalA);
      for (let attempt = 0; attempt < 25; attempt++) {
        const candA = pickRandom();
        const candB = pickRandom(candA);
        if (!findExistingFusionInCatalog(candA, candB, specialFormMode)) {
          finalA = candA;
          finalB = candB;
          break;
        }
      }
    } else if (rollA) {
      finalA = pickRandom(specialFormMode ? selA.value : selB.value);
      for (let attempt = 0; attempt < 25; attempt++) {
        const candA = pickRandom(specialFormMode ? selA.value : selB.value);
        if (candA !== selA.value && !findExistingFusionInCatalog(candA, selB.value, specialFormMode)) {
          finalA = candA;
          break;
        }
      }
    } else if (rollB) {
      finalB = pickRandom(selA.value);
      for (let attempt = 0; attempt < 25; attempt++) {
        const candB = pickRandom(selA.value);
        if (candB !== selB.value && !findExistingFusionInCatalog(selA.value, candB, null)) {
          finalB = candB;
          break;
        }
      }
    }

    const delays = mode === "both"
      ? [55, 60, 65, 75, 85, 100, 115, 135, 160, 195]
      : [50, 55, 65, 75, 90, 110, 135, 170];
    let step = 0;
    const tick = () => {
      if (step < delays.length) {
        if (rollA) {
          if (mode === "both" && step >= delays.length - 3) {
            selA.value = finalA;
            if (cardA) cardA.classList.remove("is-casino-slot");
          } else {
            selA.value = pickRandom();
          }
        }
        if (rollB) {
          selB.value = pickRandom(selA.value);
        }
        syncVisualFusionParents();
        setTimeout(tick, delays[step++]);
      } else {
        if (rollA) selA.value = finalA;
        if (rollB) selB.value = finalB;
        syncVisualFusionParents();
        hideFusionPromptPreview();
        if (cardA) cardA.classList.remove("is-casino-slot");
        if (cardB) cardB.classList.remove("is-casino-slot");
        if (activeDice) activeDice.classList.remove("is-rolling");
        casinoRollingState = false;
        if (mode === "both") {
          showToast(specialFormMode ? `🎰 ${finalA} (${specialFormMode.toUpperCase()}) tiré !` : `🎰 ${finalA} × ${finalB} !`);
        } else if (mode === "singleA") {
          showToast(specialFormMode ? `🎰 ${finalA} (${specialFormMode.toUpperCase()}) tiré !` : `🎰 Parent 1 : ${finalA} !`);
        } else {
          showToast(`🎰 Parent 2 : ${finalB} !`);
        }
      }
    };
    tick();
  }

  function wireV310Controls() {
    // Dé Casino central (et les dés individuels appellent aussi runCasinoRoll)
    const casinoBtn = document.getElementById("casinoRollBtn");
    if (casinoBtn) {
      casinoBtn.onclick = (e) => {
        e.stopPropagation();
        runCasinoRoll("both");
      };
    }

    // Filtres par génération dans le picker de parents
    const genBar = document.getElementById("pickerGenBar");
    if (genBar) {
      genBar.querySelectorAll(".picker-gen-pill").forEach(btn => {
        btn.onclick = () => {
          activePickerGen = btn.dataset.gen || "all";
          genBar.querySelectorAll(".picker-gen-pill").forEach(b => b.classList.toggle("active", b === btn));
          if (typeof renderPokemonPickerGrid === "function") renderPokemonPickerGrid(pokemonPickerSearch ? pokemonPickerSearch.value : "");
        };
      });
    }
  }

  refreshPwaUi();
  wireV310Controls();
  try {
    bootV3Profiles();
  } catch (e) {
    console.error("[Pokinder v3] bootV3Profiles error:", e);
  }
  loadDeck();
})();
