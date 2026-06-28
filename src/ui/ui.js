export class GameUi {
  constructor(root) {
    this.root = root;
    this.activeScreen = null;
    this.score = root.querySelector("[data-score]");
    this.pickups = root.querySelector("[data-pickups]");
    this.best = root.querySelectorAll("[data-best]");
    this.menu = root.querySelector("[data-screen='menu']");
    this.dead = root.querySelector("[data-screen='dead']");
    this.pause = root.querySelector("[data-screen='pause']");
    this.help = root.querySelector("[data-screen='help']");
    this.settings = root.querySelector("[data-screen='settings']");
    this.deadScore = root.querySelector("[data-dead-score]");
    this.deathReason = root.querySelector("[data-death-reason]");
    this.newBest = root.querySelector("[data-new-best]");
    this.pauseButton = root.querySelector("[data-action='pause']");
    this.muteButton = root.querySelector("[data-action='mute']");
    this.settingsMuteButton = root.querySelector(
      "[data-screen='settings'] [data-action='mute']",
    );
    this.audioState = root.querySelector("[data-audio-state]");
    this.reducedMotionButton = root.querySelector(
      "[data-action='reduced-motion']",
    );
    this.touchHint = root.querySelector("[data-touch-hint]");
  }

  hideScreens() {
    this.root.querySelectorAll("[data-screen]").forEach((screen) => {
      screen.hidden = true;
    });
    this.activeScreen = null;
  }

  show(name) {
    this.hideScreens();
    const screen = this.root.querySelector(`[data-screen='${name}']`);
    if (screen) {
      screen.hidden = false;
      this.activeScreen = name;
      screen.querySelector("button")?.focus({ preventScroll: true });
    }
  }

  render(state, context) {
    this.score.textContent = String(state.score);
    this.pickups.textContent = String(state.coins);
    this.best.forEach((node) => {
      node.textContent = String(state.bestScore);
    });
    this.pauseButton.hidden = state.mode !== "playing";
    this.muteButton.setAttribute(
      "aria-label",
      state.settings.muted ? "Unmute audio" : "Mute audio",
    );
    this.muteButton.dataset.muted = String(state.settings.muted);
    this.settingsMuteButton.setAttribute(
      "aria-pressed",
      String(!state.settings.muted),
    );
    this.audioState.textContent = state.settings.muted ? "Off" : "On";
    this.reducedMotionButton.setAttribute(
      "aria-pressed",
      String(state.settings.reducedMotion),
    );
    this.root.dataset.reducedMotion = String(state.settings.reducedMotion);
    this.touchHint.hidden =
      state.mode !== "playing" ||
      !context.hasTouch ||
      !state.settings.showTouchHints;

    if (
      ["help", "settings", "pause"].includes(this.activeScreen) &&
      state.mode !== "dead"
    ) {
      return;
    }
    if (state.mode === "menu") this.show("menu");
    else if (state.mode === "dead") {
      this.show("dead");
      this.deadScore.textContent = String(state.score);
      this.deathReason.textContent = state.deathReason;
      this.newBest.hidden = !state.newBest;
    } else {
      this.hideScreens();
    }
  }
}
