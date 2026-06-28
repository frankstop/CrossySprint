import test from "node:test";
import assert from "node:assert/strict";
import {
  loadProgress,
  markHelpSeen,
  resetBestScore,
  saveBestScore,
  saveSettings,
} from "../src/platform/storage.js";

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, value);
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

test("progress round-trips through storage", () => {
  const storage = new MemoryStorage();
  saveBestScore(14, storage);
  saveSettings({ muted: true, reducedMotion: true }, storage);
  markHelpSeen(storage);
  assert.deepEqual(loadProgress(storage), {
    bestScore: 14,
    settings: { muted: true, reducedMotion: true },
    seenHelp: true,
  });
  resetBestScore(storage);
  assert.equal(loadProgress(storage).bestScore, 0);
});

test("invalid saved settings recover safely", () => {
  const storage = new MemoryStorage();
  storage.setItem("crossySprint.settings", "{broken");
  assert.deepEqual(loadProgress(storage).settings, {});
});
