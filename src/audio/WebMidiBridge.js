// src/audio/WebMidiBridge.js
// Safe Web MIDI bridge for practice input + pro audio.
// It does not own practice logic. It only translates MIDI events into callbacks.

function hasWindow() {
  return typeof window !== "undefined";
}

function hasNavigator() {
  return typeof navigator !== "undefined";
}

function isSecureMidiContext() {
  if (!hasWindow()) return false;
  const host = window.location?.hostname || "";
  return window.isSecureContext || host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export class WebMidiBridge {
  constructor({
    onNoteOn = () => {},
    onNoteOff = () => {},
    onPedal = () => {},
    onStatus = () => {},
    audioEngine = null
  } = {}) {
    this.onNoteOn = onNoteOn;
    this.onNoteOff = onNoteOff;
    this.onPedal = onPedal;
    this.onStatus = onStatus;
    this.audioEngine = audioEngine;
    this.access = null;
    this.inputs = [];
    this.connected = false;
  }

  available() {
    return hasNavigator() && typeof navigator.requestMIDIAccess === "function";
  }

  checkEnvironment() {
    if (!hasWindow() || !hasNavigator()) {
      return { ok: false, message: "Web MIDI chỉ chạy trong trình duyệt." };
    }
    if (!isSecureMidiContext()) {
      return { ok: false, message: "Web MIDI cần localhost hoặc HTTPS. Hãy mở http://localhost:5173." };
    }
    if (!this.available()) {
      return { ok: false, message: "Trình duyệt chưa hỗ trợ Web MIDI. Hãy dùng Chrome/Edge desktop." };
    }
    return { ok: true, message: "MIDI OK. Có thể kết nối đàn." };
  }

  _refreshInputs() {
    this.inputs = this.access ? Array.from(this.access.inputs.values()) : [];
    for (const input of this.inputs) {
      input.onmidimessage = (event) => this._handleMessage(event, input);
    }
    return this.inputs;
  }

  async connect() {
    const env = this.checkEnvironment();
    if (!env.ok) {
      this.onStatus(env.message);
      return env;
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this._refreshInputs();

      if (!this.inputs.length) {
        const res = { ok: false, message: "Không thấy MIDI input. Bluetooth MIDI cần pair trong Windows/macOS trước." };
        this.onStatus(res.message);
        return res;
      }

      this.access.onstatechange = () => {
        this._refreshInputs();
        this.onStatus(`MIDI: ${this.inputs.length} input${this.inputs.length ? ` - ${this.inputs.map((x) => x.name || "Unknown").join(", ")}` : ""}`);
      };

      this.connected = true;
      const message = `Đã kết nối ${this.inputs.length} MIDI input: ${this.inputs.map((x) => x.name || "Unknown").join(", ")}`;
      this.onStatus(message);
      return { ok: true, message, inputs: this.inputs };
    } catch (e) {
      const message = `MIDI lỗi: ${e.message || e}`;
      this.onStatus(message);
      return { ok: false, message };
    }
  }

  disconnect() {
    for (const input of this.inputs || []) {
      input.onmidimessage = null;
    }
    if (this.access) this.access.onstatechange = null;
    this.inputs = [];
    this.connected = false;
    this.onStatus("Đã ngắt MIDI");
  }

  _handleMessage(event, input) {
    const data = Array.from(event?.data || []);
    if (data.length < 2) return;

    const [statusByte, data1, data2 = 0] = data;
    const command = statusByte & 0xf0;
    const channel = statusByte & 0x0f;
    const source = input?.name || "MIDI";

    // CC64 sustain pedal
    if (command === 0xb0 && data1 === 64) {
      const on = data2 >= 64;
      this.audioEngine?.setSustain?.(on);
      this.onPedal({ on, value: data2, source, channel });
      return;
    }

    // Note On
    if (command === 0x90 && data2 > 0) {
      this.audioEngine?.noteOn?.(data1, data2);
      this.onNoteOn({ midi: data1, velocity: data2, source, channel, raw: data });
      return;
    }

    // Note Off or Note On velocity 0
    if (command === 0x80 || (command === 0x90 && data2 === 0)) {
      this.audioEngine?.noteOff?.(data1);
      this.onNoteOff({ midi: data1, velocity: data2, source, channel, raw: data });
    }
  }
}

export default WebMidiBridge;
