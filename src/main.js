import {
  FIXED_STEP,
  createGame,
  killPlayer,
  queueMove,
  resetRun,
  stepGame,
  transition,
} from "./game/core.js?v=5";
import { bindInputs, deviceContext } from "./input/inputs.js?v=5";
import { AudioManager } from "./platform/audio.js?v=5";
import {
  loadProgress,
  markHelpSeen,
  resetBestScore,
  saveBestScore,
  saveSettings,
} from "./platform/storage.js";
import { Renderer } from "./rendering/renderer.js?v=6";
import { GameUi } from "./ui/ui.js?v=5";

const canvas = document.querySelector("#game");
const app = document.querySelector("#app");
const renderer = new Renderer(canvas);
const ui = new GameUi(app);
const audio = new AudioManager();
const context = deviceContext();
const progress = loadProgress();
const state = createGame();

state.bestScore = progress.bestScore;
Object.assign(state.settings, progress.settings);
audio.setMuted(state.settings.muted);

let accumulator = 0;
let previousTime = performance.now();
let previousMode = state.mode;
let previousCoins = state.coins;

function persistSettings() {
  progress.settings = { ...state.settings };
  saveSettings(state.settings);
}

async function unlockAudio() {
  await audio.unlock();
}

function startRun() {
  resetRun(state, Date.now());
  state.bestScore = progress.bestScore = Math.max(
    progress.bestScore,
    state.bestScore,
  );
  state.settings = { ...state.settings, ...progress.settings };
  audio.setMuted(state.settings.muted);
  previousCoins = 0;
  ui.hideScreens();
  audio.button();
  if (window.embedAnalytics) {
    window.embedAnalytics.startRun("CrossySprint", () => state.score);
  }
}

function confirmAction() {
  if (state.mode === "menu" || state.mode === "dead") startRun();
}

function togglePause() {
  if (state.mode === "playing") {
    transition(state, "paused");
    ui.show("pause");
  } else if (state.mode === "paused") {
    transition(state, "playing");
    ui.hideScreens();
  }
  audio.button();
}

function toggleMute() {
  state.settings.muted = !state.settings.muted;
  audio.setMuted(state.settings.muted);
  persistSettings();
  ui.render(state, context);
  if (!state.settings.muted) audio.button();
}

bindInputs({
  target: window,
  canvas,
  onMove: (dx, dLane) => {
    if (queueMove(state, dx, dLane)) audio.hop();
  },
  onConfirm: confirmAction,
  onPause: togglePause,
  onMute: toggleMute,
  onUserGesture: unlockAudio,
});

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  unlockAudio();
  const action = button.dataset.action;
  if (action === "start" || action === "retry") startRun();
  if (action === "pause" || action === "resume") togglePause();
  if (action === "mute") toggleMute();
  if (action === "help") {
    ui.show("help");
    markHelpSeen();
  }
  if (action === "settings") ui.show("settings");
  if (action === "close") {
    const closingScreen = ui.activeScreen;
    ui.hideScreens();
    if (closingScreen === "help") markHelpSeen();
    if (state.mode === "paused") ui.show("pause");
    else ui.render(state, context);
  }
  if (action === "menu") {
    state.mode = "menu";
    ui.render(state, context);
  }
  if (action === "reset-score") {
    state.bestScore = 0;
    progress.bestScore = 0;
    resetBestScore();
    ui.render(state, context);
  }
  if (action === "reduced-motion") {
    state.settings.reducedMotion = !state.settings.reducedMotion;
    button.setAttribute("aria-pressed", String(state.settings.reducedMotion));
    persistSettings();
  }
  audio.button();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.mode === "playing") togglePause();
});

function checkTrainWarnings() {
  for (const lane of state.world.lanes) {
    if (!lane.warning) {
      audio.warningPlayed.delete(lane.index);
      continue;
    }
    if (!audio.warningPlayed.has(lane.index)) {
      audio.warningPlayed.add(lane.index);
      audio.warning();
    }
  }
}

function frame(now) {
  const delta = Math.min(0.1, (now - previousTime) / 1000);
  previousTime = now;
  accumulator += delta;
  while (accumulator >= FIXED_STEP) {
    stepGame(state, FIXED_STEP);
    accumulator -= FIXED_STEP;
  }

  if (previousMode !== state.mode && state.mode === "dead") {
    if (window.embedAnalytics) window.embedAnalytics.endRun("lose", state.score);
    saveBestScore(state.bestScore);
    progress.bestScore = state.bestScore;
    if (state.newBest) audio.best();
    else if (state.deathReason.includes("water")) audio.splash();
    else audio.crash();
  }
  if (state.coins > previousCoins) audio.pickup();
  previousCoins = state.coins;
  previousMode = state.mode;
  checkTrainWarnings();
  renderer.render(state);
  ui.render(state, context);
  requestAnimationFrame(frame);
}

if (!progress.seenHelp) {
  ui.show("help");
} else {
  ui.render(state, context);
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

window.__crossySprint = {
  state,
  startRun,
  kill: (reason = "Debug") => killPlayer(state, reason),
};

requestAnimationFrame(frame);
