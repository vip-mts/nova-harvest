// NOVA HARVEST — synthesized sound. No audio files: every effect is
// an oscillator or filtered noise built in WebAudio, and the music is a
// small step sequencer (bass pulse + pentatonic sparkle) that only runs
// while the game is being played. M toggles mute.

export class SoundEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.context = new Ctx();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
      this.unlocked = true;
    } catch {
      this.unlocked = false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.context.currentTime, 0.02);
    }
  }

  now() {
    return this.context ? this.context.currentTime : 0;
  }

  // A short oscillator blip with a pitch slide and an exponential fade.
  tone({ type = 'sine', from = 440, to = null, duration = 0.12, volume = 0.2, delay = 0 }) {
    if (!this.unlocked || this.muted) return;
    const t0 = this.now() + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  // Filtered white noise: explosions, impacts, the Maw's rumble.
  noise({ duration = 0.3, volume = 0.3, lowpass = 1200, delay = 0 }) {
    if (!this.unlocked || this.muted) return;
    const t0 = this.now() + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
  }

  shoot() {
    this.tone({ type: 'square', from: 880, to: 320, duration: 0.07, volume: 0.08 });
  }

  shatter(big) {
    this.noise({ duration: big ? 0.35 : 0.2, volume: big ? 0.35 : 0.22, lowpass: big ? 900 : 1600 });
    this.tone({ type: 'triangle', from: 220, to: 60, duration: 0.25, volume: 0.18 });
  }

  // Pickup blips climb with the combo so a hot streak sounds hot.
  pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 24));
    this.tone({ type: 'sine', from: base, to: base * 1.5, duration: 0.09, volume: 0.16 });
  }

  hit() {
    this.noise({ duration: 0.5, volume: 0.4, lowpass: 700 });
    this.tone({ type: 'sawtooth', from: 160, to: 40, duration: 0.4, volume: 0.25 });
  }

  powerup() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ type: 'triangle', from: f, duration: 0.14, volume: 0.16, delay: i * 0.06 }));
  }

  waveClear() {
    [392, 523, 659, 784].forEach((f, i) => this.tone({ type: 'triangle', from: f, duration: 0.18, volume: 0.18, delay: i * 0.08 }));
  }

  overdrive() {
    this.tone({ type: 'sawtooth', from: 220, to: 880, duration: 0.4, volume: 0.14 });
    this.tone({ type: 'sine', from: 440, to: 1760, duration: 0.4, volume: 0.1, delay: 0.05 });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone({ type: 'triangle', from: f, duration: 0.35, volume: 0.2, delay: i * 0.16 }));
  }

  dash() {
    this.noise({ duration: 0.12, volume: 0.12, lowpass: 3200 });
  }

  // Music: 8 steps a bar, 132 bpm. Bass on the beat, a sparkle note
  // every other bar. Quiet on purpose; the effects stay in front.
  startMusic() {
    if (!this.unlocked || this.musicTimer) return;
    const stepMs = 60000 / 132 / 2;
    const bass = [55, 0, 55, 0, 65.4, 0, 49, 0];
    const sparkle = [440, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25];
    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      const step = this.musicStep % 8;
      const bar = Math.floor(this.musicStep / 8) % 4;
      if (bass[step]) this.tone({ type: 'triangle', from: bass[step], duration: 0.22, volume: 0.1 });
      if (bar % 2 === 1 && step % 2 === 0) {
        this.tone({ type: 'sine', from: sparkle[(step + bar * 2) % 8], duration: 0.3, volume: 0.045 });
      }
      this.musicStep++;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
