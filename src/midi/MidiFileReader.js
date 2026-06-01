// src/midi/MidiFileReader.js
// Lightweight Standard MIDI File parser, no external dependency.
// Supports: format 0/1, note on/off, tempo, time signature, key signature, track names, sustain CC64.

import { PPQ, DEFAULT_TEMPO } from "../core/constants.js";

function readAscii(bytes, offset, length) {
  return Array.from(bytes.slice(offset, offset + length)).map((x) => String.fromCharCode(x)).join("");
}

function readU16(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readS8(x) {
  return x > 127 ? x - 256 : x;
}

function readU32(bytes, offset) {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

function readVarLen(bytes, cursor) {
  let value = 0;
  let i = cursor;
  let guard = 0;
  while (i < bytes.length && guard < 5) {
    const b = bytes[i++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
    guard += 1;
  }
  return { value, offset: i };
}

function decodeText(data) {
  try {
    return new TextDecoder("utf-8").decode(data).replace(/\0/g, "").trim();
  } catch {
    return Array.from(data).map((x) => String.fromCharCode(x)).join("").replace(/\0/g, "").trim();
  }
}

function pushTempo(tempos, tick, mpqn) {
  if (!Number.isFinite(mpqn) || mpqn <= 0) return;
  const bpm = Math.round((60000000 / mpqn) * 1000) / 1000;
  tempos.push({ tick, bpm });
}

function makeNoteId(trackIndex, channel, note, startTick, index) {
  return `midi_t${trackIndex}_c${channel}_n${note}_${startTick}_${index}`;
}
function normalizeMidiTempos(events = []) {
  // MIDI files often put the real tempo at tick 0. Do not keep a fake
  // 120 BPM entry in front of it, otherwise conversion to MusicXML can play
  // exactly 2x too fast when the real tempo is 60 BPM.
  const sorted = (events || [])
    .filter((t) => Number.isFinite(Number(t.tick)) && Number.isFinite(Number(t.bpm)) && Number(t.bpm) > 0)
    .map((t) => ({ tick: Math.max(0, Math.round(Number(t.tick))), bpm: Number(t.bpm) }))
    .sort((a, b) => a.tick - b.tick);

  const merged = [];
  for (const t of sorted) {
    const last = merged[merged.length - 1];
    if (last && last.tick === t.tick) last.bpm = t.bpm; // last event at same tick wins
    else merged.push({ ...t });
  }

  if (!merged.length || merged[0].tick > 0) {
    merged.unshift({ tick: 0, bpm: DEFAULT_TEMPO });
  }
  return merged;
}


export async function parseMidiFile(fileOrBuffer) {
  let arrayBuffer;
  let name = "Imported MIDI";
  if (fileOrBuffer instanceof ArrayBuffer) {
    arrayBuffer = fileOrBuffer;
  } else if (fileOrBuffer?.arrayBuffer) {
    name = fileOrBuffer.name || name;
    arrayBuffer = await fileOrBuffer.arrayBuffer();
  } else {
    throw new Error("Không đọc được MIDI buffer");
  }

  const bytes = new Uint8Array(arrayBuffer);
  if (readAscii(bytes, 0, 4) !== "MThd") {
    throw new Error("File không phải Standard MIDI File hợp lệ");
  }

  const headerLength = readU32(bytes, 4);
  const format = readU16(bytes, 8);
  const trackCount = readU16(bytes, 10);
  const divisionRaw = readU16(bytes, 12);

  if (divisionRaw & 0x8000) {
    throw new Error("MIDI SMPTE time division chưa được hỗ trợ trong bản này");
  }

  const ppq = divisionRaw || PPQ;
  const scale = PPQ / ppq;
  let offset = 8 + headerLength;

  const notes = [];
  const rawEvents = [];
  const temposRaw = [];
  const timeSignaturesRaw = [];
  const keySignaturesRaw = [];
  const pedalEventsRaw = [];
  const trackNames = [];
  const warnings = [];
  let noteIndex = 0;

  for (let t = 0; t < trackCount && offset < bytes.length; t += 1) {
    const chunkId = readAscii(bytes, offset, 4);
    const chunkLen = readU32(bytes, offset + 4);
    offset += 8;

    if (chunkId !== "MTrk") {
      warnings.push(`Bỏ qua chunk ${chunkId || "unknown"}`);
      offset += chunkLen;
      continue;
    }

    const end = offset + chunkLen;
    let pos = offset;
    let tick = 0;
    let runningStatus = null;
    const active = new Map();

    const getActiveStack = (channel, note) => {
      const key = `${channel}:${note}`;
      if (!active.has(key)) active.set(key, []);
      return active.get(key);
    };

    const closeNote = (channel, note, velocityOff = 0) => {
      const stack = getActiveStack(channel, note);
      const started = stack.shift();
      if (!started) return;
      const endTick = Math.max(tick, started.startTick + Math.max(1, Math.round(ppq / 16)));
      const start = Math.round(started.startTick * scale);
      const endScaled = Math.max(start + Math.round(PPQ / 32), Math.round(endTick * scale));
      notes.push({
        id: makeNoteId(t, channel, note, start, noteIndex++),
        source: "midi",
        trackIndex: t,
        channel,
        pitch: note,
        velocity: started.velocity,
        velocityOff,
        start,
        end: endScaled,
        duration: endScaled - start,
        rawStartTick: started.startTick,
        rawEndTick: endTick,
        rawPpq: ppq,
        rest: false
      });
    };

    while (pos < end) {
      const delta = readVarLen(bytes, pos);
      tick += delta.value;
      pos = delta.offset;
      if (pos >= end) break;

      let status = bytes[pos++];
      if (status < 0x80) {
        if (runningStatus === null) throw new Error(`MIDI running status lỗi ở track ${t}`);
        pos -= 1;
        status = runningStatus;
      } else if (status < 0xf0) {
        runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = bytes[pos++];
        const len = readVarLen(bytes, pos);
        pos = len.offset;
        const data = bytes.slice(pos, pos + len.value);
        pos += len.value;

        if (metaType === 0x03) {
          const text = decodeText(data);
          if (text) trackNames[t] = text;
        } else if (metaType === 0x51 && data.length >= 3) {
          const mpqn = (data[0] << 16) | (data[1] << 8) | data[2];
          pushTempo(temposRaw, Math.round(tick * scale), mpqn);
        } else if (metaType === 0x58 && data.length >= 2) {
          const numerator = data[0] || 4;
          const denominator = Math.pow(2, data[1] || 2);
          timeSignaturesRaw.push({ tick: Math.round(tick * scale), numerator, denominator });
        } else if (metaType === 0x59 && data.length >= 2) {
          keySignaturesRaw.push({ tick: Math.round(tick * scale), fifths: readS8(data[0]), mode: data[1] === 1 ? "minor" : "major" });
        }
        continue;
      }

      if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen(bytes, pos);
        pos = len.offset + len.value;
        continue;
      }

      const command = status & 0xf0;
      const channel = status & 0x0f;
      const d1 = bytes[pos++];
      const needsTwo = command !== 0xc0 && command !== 0xd0;
      const d2 = needsTwo ? bytes[pos++] : 0;

      rawEvents.push({ tick: Math.round(tick * scale), command, channel, data1: d1, data2: d2, trackIndex: t });

      if (command === 0x90 && d2 > 0) {
        getActiveStack(channel, d1).push({ startTick: tick, velocity: d2 });
      } else if (command === 0x80 || (command === 0x90 && d2 === 0)) {
        closeNote(channel, d1, d2);
      } else if (command === 0xb0 && d1 === 64) {
        pedalEventsRaw.push({ tick: Math.round(tick * scale), on: d2 >= 64, value: d2, channel, trackIndex: t });
      }
    }

    for (const [key, stack] of active.entries()) {
      const [channel, note] = key.split(":").map(Number);
      for (const started of stack) {
        const fallbackEnd = Math.max(tick, started.startTick + ppq);
        const start = Math.round(started.startTick * scale);
        const endScaled = Math.max(start + PPQ / 4, Math.round(fallbackEnd * scale));
        notes.push({
          id: makeNoteId(t, channel, note, start, noteIndex++),
          source: "midi",
          trackIndex: t,
          channel,
          pitch: note,
          velocity: started.velocity,
          start,
          end: endScaled,
          duration: endScaled - start,
          rest: false,
          repaired: true
        });
      }
    }

    offset = end;
  }

  const tempos = normalizeMidiTempos(temposRaw);
  const timeSignatures = timeSignaturesRaw.length ? timeSignaturesRaw.sort((a, b) => a.tick - b.tick) : [{ tick: 0, numerator: 4, denominator: 4 }];
  const keySignatures = keySignaturesRaw.length ? keySignaturesRaw.sort((a, b) => a.tick - b.tick) : [{ tick: 0, fifths: 0, mode: "major" }];
  const cleanNotes = notes
    .filter((n) => Number.isFinite(n.start) && Number.isFinite(n.end) && n.end > n.start && n.pitch >= 0 && n.pitch <= 127)
    .sort((a, b) => a.start - b.start || a.pitch - b.pitch || a.end - b.end);

  const totalTicks = Math.max(PPQ * 4, ...cleanNotes.map((n) => n.end), ...rawEvents.map((e) => e.tick), 0);

  return {
    type: "midi",
    name,
    format,
    trackCount,
    ppq,
    internalPpq: PPQ,
    scale,
    trackNames,
    notes: cleanNotes,
    rawEvents,
    tempos,
    timeSignatures,
    keySignatures,
    pedalEvents: pedalEventsRaw.sort((a, b) => a.tick - b.tick),
    totalTicks,
    warnings
  };
}

export default parseMidiFile;
