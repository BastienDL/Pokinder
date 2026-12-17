window.GitHubBridge = (() => {
  const KEY_REPO = "pokinder_gh_repo";
  const KEY_TOKEN = "pokinder_gh_token";

  function getConfig() {
    return {
      repo: (localStorage.getItem(KEY_REPO) || "").trim(),
      token: (localStorage.getItem(KEY_TOKEN) || "").trim()
    };
  }

  function isConfigured() {
    const { repo, token } = getConfig();
    return Boolean(repo && token && repo.includes("/"));
  }

  function saveConfig(repo, token) {
    localStorage.setItem(KEY_REPO, repo.trim());
    localStorage.setItem(KEY_TOKEN, token.trim());
  }

  function clearConfig() {
    localStorage.removeItem(KEY_REPO);
    localStorage.removeItem(KEY_TOKEN);
  }

  async function dispatch(eventType, payload) {
    const { repo, token } = getConfig();
    if (!repo || !token) {
      return { ok: false, reason: "unconfigured" };
    }
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
        method: "POST",
        headers: {
          "Accept": "application/vnd.github+json",
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          event_type: eventType,
          client_payload: payload
        })
      });
      if (!res.ok) {
        return { ok: false, reason: `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err.message || "network_error" };
    }
  }

  return { getConfig, isConfigured, saveConfig, clearConfig, dispatch };
})();
