// src/audio/PianoAudioEngine.js
// SMPLR STABLE AUDIO ENGINE
// Yêu cầu cài: npm install smplr
// Mục tiêu: dùng SplendidGrandPiano nhưng vẫn giữ API cũ của app:
// ensure / preloadForPlayback / loadSamples / play / playPracticeNote / noteOn / noteOff / setSustain / panic.
// Fix chính:
// - Không dynamic import -> Vite build ổn sau khi đã cài smplr.
// - Playback one-shot chỉ gọi piano.start({ duration }), KHÔNG gọi stop sau duration để tránh tiếng release bị nghe như lặp nốt.
// - MIDI/phím giữ mới dùng noteOn/noteOff.
// - Chặn double trigger cùng nốt trong thời gian ngắn.
// - Reverb tắt mặc định để tránh vang/lặp/choé; có thể bật sau bằng setReverbMix().

import { SplendidGrandPiano, Reverb } from "smplr";

function clamp(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (Number(midi) - 69) / 12);
}

function normalizeMidi(note) {
  const midi = Number(note);
  if (!Number.isFinite(midi)) return null;
  return Math.max(0, Math.min(127, Math.round(midi)));
}

function normalizeVelocity(velocity, volume = 0.55) {
  const raw = Number.isFinite(Number(velocity)) ? Number(velocity) : 84;
  const v127 = raw <= 1 ? raw * 127 : raw;
  // Đừng để 120-127 đập thẳng vào sample lúc đầu bài -> dễ choé.
  return Math.round(clamp(v127, 28, 118) * clamp(volume * 1.08, 0.08, 1.18));
}

export class PianoAudioEngine {
  constructor(addLog = () => {}, setSampleStatus = () => {}) {
    this.addLog = addLog;
    this.setSampleStatus = setSampleStatus;

    this.ctx = null;
    this.volume = 0.82;
    this.sustain = false;

    // Giữ field cũ để PlaybackLab/PlaybackScheduler không vỡ.
    this.samples = new Map();
    this.proBuffers = new Map();
    this.proMode = true;
    this.sampleReadyForPlayback = false;

    this.piano = null;
    this.reverb = null;
    this.reverbMix = 0; // TẮT mặc định. Bật nhẹ 0.04-0.08 sau khi audio sạch.
    this.masterGain = null;
    this.compressor = null;

    this._loadingPromise = null;
    this._recent = new Map();
    this._activeHeld = new Set();
    this._fallbackActive = new Map();
  }

  ensure() {
    if (!this.ctx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) {
        this.setSampleStatus("Trình duyệt không hỗ trợ Web Audio");
        return null;
      }

      this.ctx = new AudioContextCtor({ latencyHint: "interactive" });

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = clamp(this.volume, 0, 1) * 1.18;

      // Compressor nhẹ để tránh clip khi nhiều nốt/hợp âm.
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.18;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  async preloadForPlayback() {
    const ctx = this.ensure();
    if (!ctx) return false;

    if (this.sampleReadyForPlayback && this.piano) return true;
    if (this._loadingPromise) return this._loadingPromise;

    this._loadingPromise = this._loadSmplrPiano()
      .then(() => true)
      .catch((err) => {
        this.sampleReadyForPlayback = true; // fallback vẫn phát được
        this.samples.set("fallback-osc", true);
        this.setSampleStatus("smplr lỗi, dùng fallback oscillator");
        this.addLog(`SMPLR LOAD ERROR: ${err?.message || err}`);
        return true;
      })
      .finally(() => {
        this._loadingPromise = null;
      });

    return this._loadingPromise;
  }

  async _loadSmplrPiano() {
    const ctx = this.ensure();
    if (!ctx) return;

    this.setSampleStatus("Đang tải Splendid Grand Piano...");

    // volume của smplr tự quản, masterGain bên ngoài điều khiển âm lượng chung.
    this.piano = new SplendidGrandPiano(ctx, {
      volume: 92,
      decayTime: 0.65
    });

    // Kết nối output của smplr vào chain compressor nếu thư viện hỗ trợ.
    try {
      if (this.piano.output?.node && this.masterGain) {
        this.piano.output.node.disconnect?.();
        this.piano.output.node.connect(this.masterGain);
      }
    } catch {}

    // Tạo reverb nhưng mix = 0 để không gây vang/lặp. Có thể bật bằng setReverbMix().
    try {
      this.reverb = new Reverb(ctx);
      this.piano.output?.addEffect?.("room", this.reverb, this.reverbMix);
    } catch {}

    if (this.piano.load && typeof this.piano.load.then === "function") {
      await this.piano.load;
    } else if (typeof this.piano.loaded === "function") {
      await this.piano.loaded();
    }

    this.sampleReadyForPlayback = true;
    this.samples.set("smplr-splendid-grand", true);
    this.proBuffers.set("smplr-splendid-grand", true);
    this.setSampleStatus("Splendid Grand Piano sẵn sàng");
    this.addLog("SMPLR PIANO READY");
  }

  loadSamples() {
    return this.preloadForPlayback();
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.masterGain) this.masterGain.gain.value = this.volume * 1.18;
  }

  setReverbMix(v = 0) {
    this.reverbMix = clamp(v, 0, 0.35);
    try {
      this.piano?.output?.sendEffect?.("room", this.reverbMix);
    } catch {}
  }

  setSustain(on) {
    this.sustain = Boolean(on);
    // smplr không cần stop one-shot khi sustain. Với held notes: nhả sustain thì stop các note đang giữ.
    if (!this.sustain) {
      for (const midi of Array.from(this._activeHeld)) this.noteOff(midi, true);
    }
  }

  _isDuplicate(midi, when, source) {
    const ctx = this.ensure();
    const now = ctx?.currentTime || 0;
    const t = Math.max(now, Number(when) || now);
    const key = `${source}:${midi}`;
    const last = this._recent.get(key) ?? -Infinity;

    // Chặn double fire do mouse/touch/MIDI/scheduler, nhưng không chặn repeated notes hợp lệ.
    const gate = source === "score" ? 0.045 : 0.075;
    if (t - last >= 0 && t - last < gate) return true;

    this._recent.set(key, t);
    if (this._recent.size > 600) {
      for (const [k, v] of this._recent) if (t - v > 5) this._recent.delete(k);
    }
    return false;
  }

  play(note, when = 0, duration = 0.45, audioOn = true, force = false) {
    if (!audioOn && !force) return;
    if (!note || note.rest || !note.pitch) return;

    const ctx = this.ensure();
    if (!ctx) return;

    const midi = normalizeMidi(note.pitch);
    if (midi === null) return;

    const startAt = Math.max(ctx.currentTime + 0.004, Number(when) || ctx.currentTime);
    const dur = Math.max(0.055, Math.min(6, Number(duration) || 0.45));
    const velocity = normalizeVelocity(note.velocity ?? note.vel ?? 84, this.volume);

    if (this._isDuplicate(midi, startAt, "score")) return;

    if (this.piano && this.sampleReadyForPlayback) {
      try {
        // QUAN TRỌNG: one-shot có duration, không gọi stop sau đó.
        this.piano.start({ note: midi, velocity, time: startAt, duration: dur });
        return;
      } catch (err) {
        this.addLog(`SMPLR PLAY FALLBACK: ${err?.message || err}`);
      }
    }

    this._playFallbackTone(midi, velocity, startAt, dur);
  }

  playPracticeNote(midi, velocity = 84, opts = {}) {
    const ctx = this.ensure();
    if (!ctx) return;

    const pitch = normalizeMidi(midi);
    if (pitch === null) return;

    const startAt = ctx.currentTime + 0.006;
    const dur = Math.max(0.08, Math.min(3, Number(opts.duration) || 0.75));
    const vel = normalizeVelocity(velocity, this.volume);

    if (this._isDuplicate(pitch, startAt, "practice")) return;

    if (this.piano && this.sampleReadyForPlayback) {
      try {
        this.piano.start({ note: pitch, velocity: vel, time: startAt, duration: dur });
        return;
      } catch (err) {
        this.addLog(`SMPLR PRACTICE FALLBACK: ${err?.message || err}`);
      }
    }

    this._playFallbackTone(pitch, vel, startAt, dur);
  }

  noteOn(midi, velocity = 84) {
    const ctx = this.ensure();
    if (!ctx) return;

    const pitch = normalizeMidi(midi);
    if (pitch === null) return;
    if (this._activeHeld.has(pitch)) return;

    const vel = normalizeVelocity(velocity, this.volume);
    this._activeHeld.add(pitch);

    if (this.piano && this.sampleReadyForPlayback) {
      try {
        this.piano.start({ note: pitch, velocity: vel, time: ctx.currentTime + 0.003 });
        return;
      } catch (err) {
        this.addLog(`SMPLR NOTEON FALLBACK: ${err?.message || err}`);
      }
    }

    this._startFallbackHeld(pitch, vel);
  }

  noteOff(midi, force = false) {
    const pitch = normalizeMidi(midi);
    if (pitch === null) return;

    if (this.sustain && !force) return;
    this._activeHeld.delete(pitch);

    if (this.piano && this.sampleReadyForPlayback) {
      try {
        this.piano.stop({ note: pitch });
      } catch {}
    }

    this._stopFallbackHeld(pitch);
  }

  _playFallbackTone(midi, velocity, when, duration) {
    const nodes = this._createFallbackTone(midi, velocity, when, duration, false);
    if (!nodes) return;
  }

  _startFallbackHeld(midi, velocity) {
    const ctx = this.ensure();
    const nodes = this._createFallbackTone(midi, velocity, ctx.currentTime + 0.004, 2.0, true);
    if (nodes) this._fallbackActive.set(midi, nodes);
  }

  _stopFallbackHeld(midi) {
    const ctx = this.ctx;
    const nodes = this._fallbackActive.get(midi);
    if (!ctx || !nodes) return;
    const now = ctx.currentTime;
    try {
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setTargetAtTime(0.0001, now, 0.045);
      nodes.osc1.stop(now + 0.18);
      nodes.osc2.stop(now + 0.18);
    } catch {}
    this._fallbackActive.delete(midi);
  }

  _createFallbackTone(midi, velocity, when, duration, held = false) {
    const ctx = this.ensure();
    if (!ctx) return null;

    const start = Math.max(ctx.currentTime, Number(when) || ctx.currentTime);
    const dur = Math.max(0.055, Math.min(4, Number(duration) || 0.45));
    const v = clamp((Number(velocity) || 84) / 127, 0.08, 0.75);
    const freq = midiToFreq(midi);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "triangle";
    osc2.type = "sine";
    osc1.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 2, start);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1700 + v * 2200, start);
    filter.Q.value = 0.35;

    const amp = 0.15 * v;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(amp, start + 0.012);

    if (held) {
      gain.gain.setTargetAtTime(Math.max(0.0002, amp * 0.38), start + 0.08, 0.55);
    } else {
      const releaseExtra = this.sustain ? 0.45 : 0.08;
      const end = start + dur + releaseExtra;
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp * 0.42), start + Math.min(0.12, dur * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc1.stop(end + 0.04);
      osc2.stop(end + 0.04);
    }

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain || ctx.destination);

    osc1.start(start);
    osc2.start(start);

    return { osc1, osc2, filter, gain };
  }

  panic() {
    for (const midi of Array.from(this._activeHeld)) {
      this.noteOff(midi, true);
    }
    for (const midi of Array.from(this._fallbackActive.keys())) {
      this._stopFallbackHeld(midi);
    }
    this._activeHeld.clear();
    this._fallbackActive.clear();
    this._recent.clear();

    // Không gọi stop toàn bộ sample one-shot của smplr để tránh artifact release hàng loạt.
    // Các one-shot sẽ tự hết theo duration đã cấp.
  }
}

export default PianoAudioEngine;
