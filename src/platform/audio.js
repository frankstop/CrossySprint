export class AudioManager {
  constructor() {
    this.context = null;
    this.muted = false;
    this.warningPlayed = new Set();
  }

  setMuted(muted) {
    this.muted = muted;
  }

  async unlock() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context) this.context = new Context();
    }
    if (this.context?.state === "suspended") await this.context.resume();
  }

  tone(frequency, duration, type = "square", gain = 0.045, glide = 0) {
    if (this.muted || !this.context) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (glide) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(30, frequency + glide),
        now + duration,
      );
    }
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(envelope).connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  hop() {
    this.tone(280, 0.08, "square", 0.035, 120);
  }

  pickup() {
    this.tone(620, 0.08, "triangle", 0.035, 180);
    window.setTimeout(() => this.tone(820, 0.1, "triangle", 0.03), 70);
  }

  button() {
    this.tone(420, 0.07, "triangle", 0.03, 60);
  }

  splash() {
    this.tone(150, 0.3, "sine", 0.06, -90);
  }

  crash() {
    this.tone(100, 0.35, "sawtooth", 0.06, -55);
  }

  warning() {
    this.tone(720, 0.13, "square", 0.05, 0);
    window.setTimeout(() => this.tone(720, 0.13, "square", 0.05), 190);
  }

  best() {
    this.tone(440, 0.12, "triangle", 0.04, 220);
    window.setTimeout(() => this.tone(660, 0.2, "triangle", 0.04, 220), 120);
  }
}
