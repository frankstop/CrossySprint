const KEYS = Object.freeze({
  bestScore: "crossySprint.bestScore",
  settings: "crossySprint.settings",
  seenHelp: "crossySprint.seenHelp",
});

export function loadProgress(storage = localStorage) {
  let bestScore = 0;
  let settings = {};
  let seenHelp = false;
  try {
    bestScore = Math.max(0, Number(storage.getItem(KEYS.bestScore)) || 0);
    settings = JSON.parse(storage.getItem(KEYS.settings) || "{}");
    seenHelp = storage.getItem(KEYS.seenHelp) === "true";
  } catch {
    settings = {};
  }
  return { bestScore, settings, seenHelp };
}

export function saveBestScore(value, storage = localStorage) {
  storage.setItem(KEYS.bestScore, String(Math.max(0, value)));
}

export function saveSettings(settings, storage = localStorage) {
  storage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function markHelpSeen(storage = localStorage) {
  storage.setItem(KEYS.seenHelp, "true");
}

export function resetBestScore(storage = localStorage) {
  storage.removeItem(KEYS.bestScore);
}
