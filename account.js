// From game-kit, packages/testing. A stand-in for the player's Claude account, for tests in a
// browser: "inject": ["account.js", "steps.js"] in dev/checks.json.
// The "account" is localStorage "CLOUD". In a step: cloud() reads it, elsewhere(s) is another
// device saving s, behind(s) is another device saving s while this one sleeps and hears nothing.
// fail = 1 breaks the next write, writes counts them, overlaps counts those that began before the
// last one had ended. path is where the page looks. localStorage "OUT" is a player who is signed out.
(() => {
  const KEY = "CLOUD";
  const listeners = [];
  let writing = false;

  const stored = () => JSON.parse(localStorage.getItem(KEY));
  const store = (save) => localStorage.setItem(KEY, JSON.stringify(save));

  const snapshot = () => {
    const save = stored();
    return {
      exists: !!save,
      data: () => save || undefined,
      metadata: { fromCache: false },
    };
  };
  const nothingYet = { exists: false, data: () => undefined, metadata: { fromCache: true } };
  const tellAll = () => listeners.forEach((listener) => listener(snapshot()));

  Object.assign(window, {
    writes: 0,
    overlaps: 0,
    fail: 0,
    cloud: stored,
    behind: store,
    elsewhere: (save) => {
      store(save);
      tellAll();
    },
  });
  if (localStorage.getItem("OUT")) return;

  const doc = (path) => ({
    get: async () => snapshot(),
    onSnapshot: (listener) => {
      window.path = path;
      listeners.push(listener);
      setTimeout(() => listener(nothingYet), 50);
      setTimeout(() => listener(snapshot()), 300);
    },
    set: async (save) => {
      if (writing) window.overlaps += 1;
      writing = true;
      await new Promise((resolve) => setTimeout(resolve, 120));
      writing = false;
      if (window.fail) {
        window.fail = 0;
        throw { code: "unavailable" };
      }
      window.writes += 1;
      store(save);
      tellAll();
    },
  });

  const parts = { user: { id: async () => "u1" }, db: { doc } };
  window.claude = { use: async (name) => parts[name] || null };
})();
