// src/composer/ComposerPlaybackSemantics.js
// v122 — Playback Semantics Pro
// Deterministic playback plan for repeat/ending/DC/DS/Coda, dynamics, articulations,
// pedal sustain, tempo text, fermata, swing/humanize, metronome and MIDI/waterfall events.

import { getDuration, midiToLabel } from './ComposerEngine.js';

export const COMPOSER_PLAYBACK_SEMANTICS_VERSION = 122;

export const DYNAMIC_VELOCITY = {
  ppp: 28, pp: 38, p: 50, mp: 64, mf: 78, f: 94, ff: 108, fff: 120,
  sfz: 124, fp: 105, rfz: 118
};

export const ARTICULATION_DURATION_FACTOR = {
  staccatissimo: 0.34,
  staccato: 0.52,
  spiccato: 0.46,
  'detached-legato': 0.74,
  tenuto: 1.02,
  accent: 0.92,
  'strong-accent': 0.88,
  marcato: 0.84
};

export const ARTICULATION_VELOCITY_BOOST = {
  accent: 12,
  'strong-accent': 18,
  marcato: 16,
  sfz: 22
};

export function velocityForNotation(notation = {}, fallback = 88) {
  const base = notation.playbackVelocity ? Number(notation.playbackVelocity) : (notation.dynamic && DYNAMIC_VELOCITY[notation.dynamic] ? DYNAMIC_VELOCITY[notation.dynamic] : fallback);
  const boost = ARTICULATION_VELOCITY_BOOST[notation.articulation] || 0;
  return Math.max(1, Math.min(127, Math.round(base + boost)));
}

export function durationFactorForNotation(notation = {}) {
  let factor = ARTICULATION_DURATION_FACTOR[notation.articulation] || 0.90;
  if (notation.fermata) factor *= 1.65;
  if (notation.tenuto) factor = Math.max(factor, 1.02);
  return Math.max(0.12, Math.min(2.4, factor));
}

function readStructure(measure = {}) {
  return measure.structure || {};
}

function endingAllowsPass(structure = {}, pass = 1) {
  if (!structure.endingStart && !structure.endingNumber) return true;
  const nums = String(structure.endingNumber || "1").split(/[,\s]+/).map((x) => Number(x)).filter(Boolean);
  return nums.length ? nums.includes(pass) : pass === 1;
}

function findMeasureByStructure(measures, key) {
  return measures.findIndex((m) => readStructure(m)[key]);
}

export function expandMeasureOrderForPlayback(state = {}) {
  const measures = state.measures || [];
  const order = [];
  let repeatStart = 0;
  let jumpedDC = false;
  let jumpedDS = false;
  let jumpedCoda = false;
  let safety = 0;

  for (let i = 0; i < measures.length && safety < 3000; i += 1, safety += 1) {
    const structure = readStructure(measures[i]);
    const currentPass = order.filter((x) => x.measureIndex === i).length + 1;
    if (endingAllowsPass(structure, currentPass)) order.push({ measureIndex: i, pass: currentPass, reason: "linear" });

    if (structure.repeatStart) repeatStart = i;

    if (structure.repeatEnd) {
      const times = Math.max(2, Math.min(12, Number(structure.repeatTimes || 2)));
      for (let pass = 2; pass <= times; pass += 1) {
        for (let j = repeatStart; j <= i; j += 1) {
          const s = readStructure(measures[j]);
          if (endingAllowsPass(s, pass)) order.push({ measureIndex: j, pass, reason: "repeat" });
        }
      }
      repeatStart = i + 1;
    }

    if (structure.toCoda && !jumpedCoda) {
      const codaIndex = findMeasureByStructure(measures, "coda");
      if (codaIndex >= 0) {
        i = codaIndex - 1;
        jumpedCoda = true;
        continue;
      }
    }

    if (structure.dacapo && !jumpedDC) {
      i = -1;
      jumpedDC = true;
      continue;
    }

    if (structure.dalsegno && !jumpedDS) {
      const segnoIndex = findMeasureByStructure(measures, "segno");
      i = Math.max(-1, segnoIndex - 1);
      jumpedDS = true;
      continue;
    }

    if (structure.fine) break;
  }

  return order;
}

function tempoFromNotation(notation = {}, tempo) {
  let next = Number(tempo || 90);
  if (notation.tempoBpm) next = Number(notation.tempoBpm);
  const text = `${notation.tempoText || ""} ${notation.expression || ""}`.toLowerCase();
  if (/rit|ritard|rall/.test(text)) next = Math.max(28, next * 0.94);
  if (/accel|string/.test(text)) next = Math.min(260, next * 1.06);
  return next;
}

function humanizeOffsetMs(index, amount = 0) {
  if (!amount) return 0;
  const x = Math.sin((index + 1) * 12.9898) * 43758.5453;
  return Math.round((x - Math.floor(x) - 0.5) * amount * 2);
}

function swingDelayMs(cursorTicks, ticks, beatMs, swing = 0) {
  if (!swing) return 0;
  const eighth = 480;
  const onOffbeat = Math.floor(cursorTicks / eighth) % 2 === 1;
  return onOffbeat ? Math.round(beatMs * 0.18 * Math.max(0, Math.min(1, swing))) : 0;
}

export function buildPlaybackSemanticPlan(state = {}, options = {}) {
  const tempo0 = Math.max(30, Math.min(260, Number(state.tempo || options.tempo || 90)));
  const swing = Number(options.swing ?? state.playback?.swing ?? 0);
  const humanize = Number(options.humanizeMs ?? state.playback?.humanizeMs ?? 0);
  let tempo = tempo0;
  let sustain = false;
  let currentMs = 0;
  let eventIndex = 0;
  const order = expandMeasureOrderForPlayback(state);
  const events = [];
  const pedalEvents = [];
  const metronome = [];

  for (const item of order) {
    const measure = state.measures?.[item.measureIndex];
    if (!measure) continue;
    const measureStartMs = currentMs;
    const staffEvents = [1, 2].flatMap((staff) => (measure.events?.[staff] || []).map((ev) => ({ ...ev, staff })));
    for (const staff of [1, 2]) {
      let cursorTicks = 0;
      for (const ev of measure.events?.[staff] || []) {
        const notation = ev.notation || {};
        tempo = tempoFromNotation(notation, tempo);
        if (notation.pedalStart || notation.pedalLineStart || notation.pedal === "start") {
          sustain = true;
          pedalEvents.push({ atMs: Math.round(currentMs + cursorTicks / 960 * (60000 / tempo)), type: "sustain-on", measureIndex: item.measureIndex });
        }
        if (notation.pedalStop || notation.pedalLineStop || notation.pedal === "stop") {
          sustain = false;
          pedalEvents.push({ atMs: Math.round(currentMs + cursorTicks / 960 * (60000 / tempo)), type: "sustain-off", measureIndex: item.measureIndex });
        }
        const ticks = Number(ev.duration || getDuration(ev.durationId)?.ticks || 960);
        const beatMs = 60000 / Math.max(20, tempo);
        const fullMs = ticks / 960 * beatMs;
        if (!ev.rest) {
          const delay = swingDelayMs(cursorTicks, ticks, beatMs, swing) + humanizeOffsetMs(eventIndex, humanize);
          const atMs = Math.max(0, Math.round(currentMs + cursorTicks / 960 * beatMs + delay));
          const durationMs = Math.round(fullMs * durationFactorForNotation(notation));
          const velocity = velocityForNotation(notation, Number(ev.velocity || 88));
          events.push({
            id: ev.id || `pb-${item.measureIndex}-${staff}-${eventIndex}`,
            measureIndex: item.measureIndex,
            pass: item.pass,
            staff,
            voice: ev.voice || 1,
            atMs,
            durationMs,
            offMs: atMs + durationMs,
            sustain,
            tempo: Math.round(tempo),
            velocity,
            articulation: notation.articulation || '',
            dynamic: notation.dynamic || '',
            pitches: ev.pitches || [],
            label: (ev.pitches || []).map(midiToLabel).join('+'),
            waterfall: { startMs: atMs, endMs: atMs + durationMs, lane: staff, pitches: ev.pitches || [], velocity },
            keyboard88: (ev.pitches || []).map((midi) => ({ midi, onMs: atMs, offMs: atMs + durationMs, velocity }))
          });
          eventIndex += 1;
        }
        cursorTicks += ticks;
      }
    }

    const maxTicks = Math.max(...[1,2].map((staff) => (measure.events?.[staff] || []).reduce((s, ev) => s + Number(ev.duration || 0), 0)), 3840);
    const measureBeatMs = 60000 / Math.max(20, tempo);
    const beats = Math.max(1, Math.round(maxTicks / 960));
    for (let b = 0; b < beats; b += 1) {
      metronome.push({ atMs: Math.round(measureStartMs + b * measureBeatMs), measureIndex: item.measureIndex, beat: b + 1, accent: b === 0 });
    }
    currentMs += maxTicks / 960 * measureBeatMs;
  }

  return {
    version: COMPOSER_PLAYBACK_SEMANTICS_VERSION,
    tempoStart: tempo0,
    tempoEnd: Math.round(tempo),
    measuresInPlayback: order.length,
    order,
    events,
    pedalEvents,
    metronome,
    waterfallEvents: events.map((e) => e.waterfall),
    keyboard88Events: events.flatMap((e) => e.keyboard88),
    midiExportPlan: {
      ppq: 960,
      tracks: [
        { name: "Piano RH/LH", events: events.map((e) => ({ atMs: e.atMs, durationMs: e.durationMs, pitches: e.pitches, velocity: e.velocity })) },
        { name: "Pedal", events: pedalEvents },
        { name: "Metronome", events: metronome }
      ]
    },
    summary: `${events.length} sự kiện · ${order.length} lượt ô · dynamics/articulation/pedal/tempo/swing/metronome đã map`
  };
}
