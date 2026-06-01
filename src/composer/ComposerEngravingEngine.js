// src/composer/ComposerEngravingEngine.js
// v131 — Professional Note Engraving Core
// Focus:
// - cleaner rhythmic spacing
// - better chord head placement
// - accidental columns
// - more stable stem/beam geometry
// - render metadata prepared in engine instead of ad-hoc in the view

import { getTimeSignature } from "./ComposerEngine.js";
import { buildFlagPaths, flagCountForDuration, measureCapacityStatus, normalizeDurationId, shouldRenderStemForDuration } from "./ComposerDurationRenderingEngine.js";
import { beamCount, durationSymbol, shouldStem } from "./ComposerSymbolSystem.js";
import { ensureScoreModel, flattenModelEvents } from "./ComposerScoreRuntime.js";
import { applyRhythmicMeasureSpacing } from "./ComposerRhythmicMeasureLayout.js";
import { buildLineObjectRenderPaths } from "./ComposerLineEditingEngine.js";
import { applySymbolLaneLayoutToMeasure } from "./ComposerCollisionAvoidanceEngine.js";
import { accidentalDisplay } from "./ComposerNotationRendererCore.js";
import { ENGRAVING_METRICS_V160 } from "./engraving/EngravingMetrics.js";
import { stemForHeads } from "./engraving/SmuflGlyphMap.js";
import { applyVoiceBeamTupletToMeasure, VOICE_BEAM_TUPLET_VERSION } from "./engraving/VoiceBeamTupletEngine.js";
import { applySymbolAttachmentCollisionToMeasure, SYMBOL_ATTACHMENT_COLLISION_VERSION } from "./engraving/SymbolAttachmentCollisionEngine.js";
import {
  LAYOUT_SPACING_COLLISION_VERSION,
  splitSystemsByLayoutComplexity,
  buildSystemMeasureWidthPlan,
  alignGrandStaffByTick,
  summarizeMeasureCollisions
} from "./engraving/LayoutSpacingCollisionEngine.js";
import {
  PERFORMANCE_LARGE_SCORE_VERSION,
  profileLargeScore,
  createLargeScoreConfig,
  attachPerformancePlanToLayout
} from "./engraving/PerformanceLargeScoreEngine.js";
import {
  COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION,
  applyMuseScorePageStaffDefaults,
  remapMeasureCellToNotationRegion
} from "./ComposerMuseScorePageStaffLayout.js";

export const COMPOSER_ENGRAVING_ENGINE_VERSION = "v178-musescore-page-staff-engraving-reset-v173-compatible";

export const ENGRAVING_DEFAULTS = {
  systemMeasures: ENGRAVING_METRICS_V160.maxMeasuresPerSystem,
  svgWidth: 1600,
  svgHeight: 334,
  staffLeft: 178,
  staffRight: 1544,
  trebleY: 88,
  bassY: 214,
  lineGap: ENGRAVING_METRICS_V160.staffLineGap,
  minMidi: 21,
  maxMidi: 108,
  minEventGap: ENGRAVING_METRICS_V160.minEventGap,
  edgePadding: ENGRAVING_METRICS_V160.edgePadding,
  beatGrouping: true,
  beamEnabled: true,
  collisionPadding: ENGRAVING_METRICS_V160.collisionPadding,
  beatGuideEnabled: true,
  measureHealthEnabled: true,
  beamMaxSlope: 0.08,
  justification: true,
  laneCollisionEnabled: true,
  articulationLaneGap: ENGRAVING_METRICS_V160.articulationLaneGap,
  dynamicLaneGap: ENGRAVING_METRICS_V160.dynamicLaneGap,
  fingeringLaneGap: 13.5,
  headShift: ENGRAVING_METRICS_V160.headShift,
  accidentalColumnGap: ENGRAVING_METRICS_V160.accidentalColumnGap,
  accidentalToHeadGap: ENGRAVING_METRICS_V160.accidentalToHeadGap,
  noteVisualWidth: ENGRAVING_METRICS_V160.noteVisualWidth,
  dotGap: ENGRAVING_METRICS_V160.dotGap,
  dotRadius: ENGRAVING_METRICS_V160.dotRadius,
  stemLength: ENGRAVING_METRICS_V160.stemLength,
  rhythmicSpacingEnabled: true,
  rhythmicTimeInfluence: 0.90,
  rhythmicWeightInfluence: 0.10,
  symbolLaneEnabled: true,
  symbolLaneMinXGap: ENGRAVING_METRICS_V160.symbolLaneMinXGap,
  symbolLaneMaxLanes: 10,
  maxSystemDensity: ENGRAVING_METRICS_V160.maxSystemDensity,
  denseMeasureSoloThreshold: ENGRAVING_METRICS_V160.denseMeasureSoloThreshold,
  minMeasureWidth: ENGRAVING_METRICS_V160.minMeasureWidth,
  maxMeasuresPerSystem: ENGRAVING_METRICS_V160.maxMeasuresPerSystem,
  idealSystemDensity: ENGRAVING_METRICS_V160.idealSystemDensity,
  interEventCollisionPadding: ENGRAVING_METRICS_V160.interEventCollisionPadding,
  maxHorizontalCompression: ENGRAVING_METRICS_V160.maxHorizontalCompression,
  collisionAuditPadding: ENGRAVING_METRICS_V160.collisionAuditPadding,
  layoutSpacingCollision: LAYOUT_SPACING_COLLISION_VERSION,
  voiceBeamTuplet: VOICE_BEAM_TUPLET_VERSION,
  symbolAttachmentCollision: SYMBOL_ATTACHMENT_COLLISION_VERSION,
  tupletBracketGap: 16,
  tupletMaxTickGap: 720,
  maxBeamGroupDistance: 124,
  performanceLargeScore: PERFORMANCE_LARGE_SCORE_VERSION,
  largeScoreMode: false,
  maxVisibleSystems: 10,
  visibleSystemBuffer: 2,
  stableEditLayout: ENGRAVING_METRICS_V160.stableEditLayout,
  editMeasuresPerSystem: ENGRAVING_METRICS_V160.editMeasuresPerSystem,
  preserveMeasureGrid: ENGRAVING_METRICS_V160.preserveMeasureGrid,
  museScorePageStaffLayout: COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION,
  pageMode: true,
  firstMeasureNotationInset: 72,
  normalMeasureNotationInset: 18,
  notationRightInset: 18
};

const NATURAL_PC = new Set([0, 2, 4, 5, 7, 9, 11]);
const DIATONIC_STEPS = ["C", "D", "E", "F", "G", "A", "B"];
const STEP_FROM_PC = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];

export function clampMidi(midi, cfg = ENGRAVING_DEFAULTS) {
  return Math.max(cfg.minMidi, Math.min(cfg.maxMidi, Math.round(Number(midi) || 60)));
}

export function midiToDiatonic(midi = 60) {
  const n = Number(midi || 60);
  const pc = ((n % 12) + 12) % 12;
  return {
    step: STEP_FROM_PC[pc],
    octave: Math.floor(n / 12) - 1,
    accidental: NATURAL_PC.has(pc) ? "" : "#"
  };
}

// Helper: Get key signature accidentals
export function getKeyAccidentals(keySig = "C") {
  const map = {
    "C": {}, "G": { 5: "#" }, "D": { 5: "#", 11: "#" },
    "A": { 5: "#", 11: "#", 4: "#" }, "E": { 5: "#", 11: "#", 4: "#", 10: "#" },
    "B": { 5: "#", 11: "#", 4: "#", 10: "#", 3: "#" },
    "F#": { 5: "#", 11: "#", 4: "#", 10: "#", 3: "#", 9: "#" },
    "C#": { 5: "#", 11: "#", 4: "#", 10: "#", 3: "#", 9: "#", 2: "#" },
    "F": { 11: "b" }, "Bb": { 11: "b", 4: "b" }, "Eb": { 11: "b", 4: "b", 9: "b" },
    "Ab": { 11: "b", 4: "b", 9: "b", 3: "b" }, "Db": { 11: "b", 4: "b", 9: "b", 3: "b", 8: "b" },
    "Gb": { 11: "b", 4: "b", 9: "b", 3: "b", 8: "b", 1: "b" },
    "Cb": { 11: "b", 4: "b", 9: "b", 3: "b", 8: "b", 1: "b", 6: "b" }
  };
  return map[keySig] || {};
}

export function keyNameFromFifths(fifths = 0) {
  const names = { "-7": "Cb", "-6": "Gb", "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F", 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", 6: "F#", 7: "C#" };
  const n = Math.max(-7, Math.min(7, Number(fifths || 0)));
  return names[n] || "C";
}

function activeKeyNameForMeasure(model, measureIndex = 0) {
  let fifths = Number(model?.defaults?.keyFifths ?? model?.keyFifths ?? 0);
  for (let i = 0; i <= Math.max(0, Number(measureIndex || 0)); i += 1) {
    const s = model?.measures?.[i]?.structure || {};
    if (s.keyFifths !== undefined) fifths = Number(s.keyFifths);
  }
  return keyNameFromFifths(fifths);
}

// Build accidental context tracker per-measure (v135 integrated: key signature + voice-aware)
// V1/V2 accidental contexts are intentionally independent inside the same measure.
// Context is keyed by staff position (step+octave), not raw MIDI pitch class, so F# and F natural
// correctly cancel each other while C#/Db remain distinct notational positions.
export function buildAccidentalContext(events = [], keySignature = "C") {
  const ctxByVoice = {}; // { voiceKey: { staffPositionKey: 'natural' | '#' | 'b' } }
  const keyAccidentals = getKeyAccidentals(keySignature);
  const naturalPcByStep = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  return events.map((ev) => {
    const accidentals = {};
    const pitches = ev.pitches || [];
    const voiceKey = String(ev.voice || "1");
    if (!ctxByVoice[voiceKey]) ctxByVoice[voiceKey] = {};
    const ctx = ctxByVoice[voiceKey];

    for (const midi of pitches) {
      const nat = midiToDiatonic(midi);
      const staffKey = `${nat.step}${nat.octave}`;
      const naturalPc = naturalPcByStep[nat.step] ?? (((midi % 12) + 12) % 12);
      const expectedAcc = keyAccidentals[naturalPc] || "";
      const currentCtx = ctx[staffKey];
      const actualAcc = nat.accidental || "natural";

      let acc = "";
      if (nat.accidental) {
        if (expectedAcc === nat.accidental && currentCtx === undefined) {
          acc = ""; // key signature already shows it
        } else if (currentCtx !== actualAcc) {
          acc = nat.accidental;
        }
      } else {
        if (expectedAcc && currentCtx === undefined) {
          acc = "♮"; // natural overrides key signature
        } else if (currentCtx && currentCtx !== "natural") {
          acc = "♮"; // cancel previous accidental in same voice/staff position
        }
      }

      ctx[staffKey] = actualAcc;
      accidentals[midi] = { pc: naturalPc, acc, expected: expectedAcc, voice: voiceKey, staffKey };
    }

    return { ...ev, accidentals };
  });
}

// v135 integrated: cross-measure tie path between adjacent measures in the same system.
// This deliberately does not fake ties across system breaks yet; that remains a later phase.
export function buildCrossMeasureTiePaths(prevMeasureLayout, nextMeasureLayout, staff = 1, systemRightX, nextSystemLeftX, cfg = ENGRAVING_DEFAULTS) {
  const paths = [];
  if (!prevMeasureLayout?.length || !nextMeasureLayout?.length) return paths;

  for (let pi = prevMeasureLayout.length - 1; pi >= 0; pi -= 1) {
    const prev = prevMeasureLayout[pi];
    if (!prev?.ev?.notation?.tieStart) continue;
    const prevPitches = prev.ev.pitches || [];
    if (!prevPitches.length) continue;

    for (let ni = 0; ni < nextMeasureLayout.length; ni += 1) {
      const next = nextMeasureLayout[ni];
      const nextPitches = next?.ev?.pitches || [];
      if (!nextPitches.length) continue;

      for (const pitch of prevPitches) {
        if (!nextPitches.includes(pitch)) continue;
        const y = pitchY(pitch, staff, cfg);
        const x1 = prev.x + 12;
        const x2 = next.x - 8;
        if (x2 <= x1) continue;
        const cx = (x1 + x2) / 2;
        const cy = Number(staff) === 1 ? y - 14 : y + 14;
        paths.push({
          type: "tie",
          d: `M ${x1} ${y} Q ${cx} ${cy} ${x2} ${y}`,
          staff,
          pitch,
          crossMeasure: true,
          fromMeasureEnd: true
        });
      }
      break;
    }
    break;
  }

  return paths;
}

// Detect clef changes within a measure's events (v134: NEW)
export function detectClefChanges(layoutItems = [], prevClef = "G2") {
  const changes = [];
  let currentClef = prevClef;
  for (let i = 0; i < layoutItems.length; i++) {
    const ev = layoutItems[i].ev || {};
    const newClef = ev.notation?.clef;
    if (newClef && newClef !== currentClef) {
      changes.push({
        index: i,
        clef: newClef,
        x: layoutItems[i].x,
        prevClef: currentClef
      });
      currentClef = newClef;
    }
  }
  return changes;
}

export function diatonicIndex(note) {
  return Number(note.octave || 4) * 7 + DIATONIC_STEPS.indexOf(note.step || "C");
}

export function pitchY(midi, staff = 1, cfg = ENGRAVING_DEFAULTS) {
  const note = midiToDiatonic(midi);
  const anchor = Number(staff) === 2 ? { step: "A", octave: 3 } : { step: "F", octave: 5 };
  const base = Number(staff) === 2 ? cfg.bassY : cfg.trebleY;
  const pos = diatonicIndex(anchor) - diatonicIndex(note);
  return base + pos * (cfg.lineGap / 2);
}

export function nearestMidiFromStaffY(localY, staff = 1, sharp = false, flat = false, cfg = ENGRAVING_DEFAULTS) {
  const base = Number(staff) === 2 ? cfg.bassY : cfg.trebleY;
  const anchor = Number(staff) === 2 ? { step: "A", octave: 3 } : { step: "F", octave: 5 };
  const anchorIndex = diatonicIndex(anchor);
  const diatonic = Math.round((base - localY) / (cfg.lineGap / 2) + anchorIndex);
  const octave = Math.floor(diatonic / 7);
  const step = DIATONIC_STEPS[((diatonic % 7) + 7) % 7];
  const naturalPc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[step] || 0;
  let midi = (octave + 1) * 12 + naturalPc;
  if (sharp) midi += 1;
  if (flat) midi -= 1;
  return clampMidi(midi, cfg);
}

export function ledgerLinesFor(y, staff = 1, cfg = ENGRAVING_DEFAULTS) {
  const base = Number(staff) === 2 ? cfg.bassY : cfg.trebleY;
  const out = [];
  const top = base;
  const bottom = base + cfg.lineGap * 4;
  for (let ly = base - cfg.lineGap * 5; ly <= base + cfg.lineGap * 9; ly += cfg.lineGap) {
    if ((ly < top - 1 || ly > bottom + 1) && Math.abs(y - ly) <= cfg.lineGap * 0.55) out.push(ly);
  }
  return out;
}

export function noteDirection(midi, staff, cfg = ENGRAVING_DEFAULTS) {
  const y = pitchY(midi, staff, cfg);
  const mid = (Number(staff) === 2 ? cfg.bassY : cfg.trebleY) + cfg.lineGap * 2;
  return y < mid ? "down" : "up";
}

export function durationClass(ev = {}) {
  const d = normalizeDurationId(ev.durationId || "quarter");
  const beams = flagCountForDuration(d);
  return `${d} beam-${beams}`;
}

function timeSignatureForMeasure(model, measureIndex = 0) {
  let ts = model?.defaults?.timeSignature || "4/4";
  for (let i = 0; i <= measureIndex; i += 1) {
    const s = model?.measures?.[i]?.structure;
    if (s?.timeSignature) ts = s.timeSignature;
  }
  return getTimeSignature(ts);
}

function normalizedMeasuresFromState(state = {}) {
  const model = ensureScoreModel(state);
  return model.measures.map((measure, measureIndex) => ({
    measure,
    measureIndex,
    structure: measure.structure || {},
    events: {
      1: [1, 2, 3, 4].flatMap((voiceIndex) => flattenModelEvents(model, measureIndex, 1, voiceIndex)).sort((a, b) => (a.tick - b.tick) || (a.voice - b.voice)),
      2: [1, 2, 3, 4].flatMap((voiceIndex) => flattenModelEvents(model, measureIndex, 2, voiceIndex)).sort((a, b) => (a.tick - b.tick) || (a.voice - b.voice))
    },
    modelMeasure: measure
  }));
}

function measureEventDensity(measureCell = {}) {
  const e1 = Array.isArray(measureCell?.events?.[1]) ? measureCell.events[1].length : 0;
  const e2 = Array.isArray(measureCell?.events?.[2]) ? measureCell.events[2].length : 0;
  const all = [...(measureCell?.events?.[1] || []), ...(measureCell?.events?.[2] || [])];
  const chordLoad = all.reduce((sum, ev) => sum + Math.max(0, (ev?.pitches?.length || 1) - 1), 0);
  const shortLoad = all.reduce((sum, ev) => { const d = String(ev?.durationId || "quarter").toLowerCase(); return sum + (d.includes("sixteenth") || d.includes("32") || d.includes("64") ? 0.70 : d.includes("eighth") ? 0.38 : 0); }, 0);
  const accidentalLoad = all.reduce((sum, ev) => sum + (ev?.notation?.accidental || ev?.accidental ? 0.42 : 0), 0);
  return e1 + e2 + chordLoad * 0.85 + shortLoad + accidentalLoad;
}

export function splitSystems(measures = [], cfg = ENGRAVING_DEFAULTS) {
  // v162 — system breaking now lives in the layout/spacing/collision engine.
  // It uses event density, short-note load, chord load and notation load instead of
  // fixed measure counts, so imported MusicXML does not become cramped.
  return splitSystemsByLayoutComplexity(measures, cfg);
}

export function eventIndexFromLocalX(localX, measureX, measureW, eventCount) {
  if (!eventCount) return null;
  const ratio = Math.max(0, Math.min(1, (localX - measureX) / Math.max(1, measureW)));
  return Math.max(0, Math.min(eventCount, Math.round(ratio * eventCount)));
}

export function measureWidth(systemLength, cfg = ENGRAVING_DEFAULTS) {
  return (cfg.staffRight - cfg.staffLeft) / Math.max(1, Number(systemLength) || 1);
}

function beatTicksFor(measureTicks = 3840) {
  if (measureTicks === 2880) return 1440; // 6/8
  if (measureTicks === 4320) return 1440; // 9/8
  if (measureTicks === 5760) return 1440; // 12/8
  return 960;
}

function durationWeight(ev = {}) {
  const d = normalizeDurationId(ev.durationId || "quarter");
  const chord = Math.max(0, (ev?.pitches?.length || 1) - 1) * 0.48;
  const map = { breve: 4.2, whole: 3.4, half: 2.55, quarter: 1.82, eighth: 1.20, sixteenth: 0.98, thirtysecond: 0.84, sixtyfourth: 0.74 };
  return (map[d] || 1) + chord;
}

function durationSum(events = []) {
  return events.reduce((sum, ev) => sum + Math.max(0, Number(ev?.duration || 0)), 0);
}

function buildMeasureHealth(measure, eventsByStaff, ticks) {
  const total1 = durationSum(eventsByStaff?.[1] || []);
  const total2 = durationSum(eventsByStaff?.[2] || []);
  const maxTotal = Math.max(total1, total2);
  const staff1Capacity = measureCapacityStatus(eventsByStaff?.[1] || [], ticks);
  const staff2Capacity = measureCapacityStatus(eventsByStaff?.[2] || [], ticks);
  return {
    ticks,
    staff1Ticks: total1,
    staff2Ticks: total2,
    maxTicks: maxTotal,
    underfilled: maxTotal > 0 && maxTotal < ticks,
    overflow: maxTotal > ticks,
    fillRatio: ticks ? Math.min(1.5, maxTotal / ticks) : 0,
    diff: maxTotal - ticks,
    staff1Capacity,
    staff2Capacity,
    firstOverflowIndex: staff1Capacity.firstOverflowIndex ?? staff2Capacity.firstOverflowIndex
  };
}

function buildBeatGuides(measureX, measureW, ticks, cfg = ENGRAVING_DEFAULTS) {
  if (!cfg.beatGuideEnabled) return [];
  const beat = beatTicksFor(ticks);
  const count = Math.floor(ticks / Math.max(1, beat));
  const usableW = Math.max(24, measureW - cfg.edgePadding * 2);
  const out = [];
  for (let i = 1; i < count; i += 1) {
    const ratio = (i * beat) / Math.max(1, ticks);
    out.push({ x: measureX + cfg.edgePadding + ratio * usableW, beat: i + 1 });
  }
  return out;
}

function rawXByTick(tick, duration, ticks, measureX, measureW, cfg) {
  const usableW = Math.max(24, measureW - cfg.edgePadding * 2);
  const ratio = (Number(tick || 0) + Number(duration || 0) * 0.45) / Math.max(1, ticks);
  return measureX + cfg.edgePadding + Math.max(0, Math.min(1, ratio)) * usableW;
}

function rhythmicAnchorX(entry, left, right, ticks) {
  const span = Math.max(1, right - left);
  const centerTick = (entry.startTick || 0) + Math.max(1, Number(entry.ev?.duration || 0)) * 0.45;
  const tickRatio = Math.max(0, Math.min(1, centerTick / Math.max(1, ticks)));
  return left + tickRatio * span;
}

function distributeClusters(layout = [], cfg = ENGRAVING_DEFAULTS) {
  const groups = new Map();
  layout.forEach((item) => {
    const key = `${item.startTick}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  const out = layout.map((item) => ({ ...item }));
  groups.forEach((cluster) => {
    if (cluster.length < 2) return;
    const sorted = [...cluster].sort((a, b) => a.index - b.index);
    const half = (sorted.length - 1) / 2;
    sorted.forEach((entry, idx) => {
      const target = out.find((it) => it.index === entry.index);
      if (target) target.x += (idx - half) * 8;
    });
  });
  return out;
}

function justifyLayout(layout, measureX, measureW, ticks, cfg) {
  if (!cfg.justification || layout.length <= 1) return layout;
  const left = measureX + cfg.edgePadding;
  const right = measureX + measureW - cfg.edgePadding;
  const span = Math.max(1, right - left);
  const totalWeight = layout.reduce((sum, it) => sum + Math.max(0.6, Number(it.weight || 1)), 0);
  let progressive = left;
  return layout.map((it, idx) => {
    const expected = rhythmicAnchorX(it, left, right, ticks);
    const widthShare = (Math.max(0.6, Number(it.weight || 1)) / totalWeight) * span;
    if (idx > 0) progressive += widthShare * 0.7;
    const blended = idx === 0 ? expected : expected * 0.72 + progressive * 0.28;
    return { ...it, x: blended };
  });
}

function avoidCollisions(layout, measureX, measureW, cfg = ENGRAVING_DEFAULTS) {
  if (!layout.length) return layout;
  const out = layout.map((it) => ({ ...it }));
  const leftLimit = measureX + cfg.edgePadding;
  const rightLimit = measureX + measureW - cfg.edgePadding;
  let cursor = leftLimit;
  for (let i = 0; i < out.length; i += 1) {
    const prev = out[i - 1];
    const current = out[i];
    const currentGap = Math.max(cfg.minEventGap, 14 + Math.max(prev?.weight || 0, current.weight || 0) * 4);
    const desired = Math.max(current.x, i === 0 ? leftLimit : cursor + currentGap);
    current.x = desired;
    cursor = current.x;
  }
  const overflow = out[out.length - 1].x - rightLimit;
  if (overflow > 0) {
    for (let i = out.length - 1; i >= 0; i -= 1) {
      const next = out[i + 1];
      const current = out[i];
      const shift = i === out.length - 1 ? overflow : Math.max(0, current.x - (next.x - cfg.minEventGap));
      current.x -= shift;
    }
  }
  if (out[0].x < leftLimit) {
    const shift = leftLimit - out[0].x;
    out.forEach((item) => { item.x += shift; });
  }
  return out;
}

function restYFor(staff, cfg = ENGRAVING_DEFAULTS) {
  return (Number(staff) === 2 ? cfg.bassY : cfg.trebleY) + cfg.lineGap * 2;
}

function notationLanes(ev, staff, y, direction, cfg) {
  const base = Number(staff) === 2 ? cfg.bassY : cfg.trebleY;
  const out = {};
  const aboveY = Math.min(y - cfg.articulationLaneGap, base - 11);
  const belowY = Math.max(y + cfg.dynamicLaneGap, base + cfg.lineGap * 4 + 17);
  if (ev?.notation?.articulation) out.articulation = { xOffset: 0, y: direction === "up" ? aboveY : belowY };
  if (ev?.notation?.dynamic) out.dynamic = { xOffset: 0, y: base + cfg.lineGap * 4 + 28 };
  if (ev?.notation?.fingering) out.fingering = { xOffset: 0, y: direction === "up" ? aboveY - cfg.fingeringLaneGap : belowY + cfg.fingeringLaneGap };
  return out;
}

function normalizeDotCount(ev = {}) {
  if (Number.isFinite(ev.dots)) return Math.max(0, Math.min(3, Number(ev.dots)));
  const token = String(ev.durationId || "").toLowerCase();
  if (token.includes("double-dotted")) return 2;
  if (token.includes("dotted")) return 1;
  return 0;
}

function stemDirectionFromChord(pitches = [], staff = 1, cfg = ENGRAVING_DEFAULTS) {
  if (!pitches.length) return "up";
  const ys = pitches.map((midi) => pitchY(midi, staff, cfg));
  const chordCenter = ys.reduce((a, b) => a + b, 0) / ys.length;
  const mid = (Number(staff) === 2 ? cfg.bassY : cfg.trebleY) + cfg.lineGap * 2;
  return chordCenter < mid ? "down" : "up";
}

function computeChordHeads(pitches = [], staff = 1, x = 0, direction = "up", cfg = ENGRAVING_DEFAULTS, accidentalsMap = null, notationAccidental = "") {
  const shiftDir = direction === "up" ? -cfg.headShift : cfg.headShift;
  const sorted = [...new Set((pitches || []).map((v) => Number(v)).filter(Number.isFinite))].sort((a, b) => a - b);
  const heads = sorted.map((midi, index) => {
    const y = pitchY(midi, staff, cfg);
    const info = midiToDiatonic(midi);
    const previous = index > 0 ? pitchY(sorted[index - 1], staff, cfg) : null;
    const tooClose = previous != null && Math.abs(y - previous) < cfg.lineGap * 0.76;
    // v134: Use accidental context if available (handles ♮, key sig awareness)
    const contextAcc = accidentalsMap?.[midi];
    const displayAccidental = accidentalDisplay(notationAccidental) || accidentalDisplay(contextAcc !== undefined ? contextAcc.acc : (info.accidental || ""));
    return {
      midi,
      y,
      xOffset: tooClose ? shiftDir : 0,
      accidental: displayAccidental,
      step: info.step,
      octave: info.octave,
      accidentalColumn: 0,
      noteX: x,
      accidentalX: x,
      ledgerLines: ledgerLinesFor(y, staff, cfg)
    };
  });

  const accidentalHeads = heads
    .filter((head) => head.accidental)
    .sort((a, b) => a.y - b.y);
  const columns = [];
  accidentalHeads.forEach((head) => {
    let column = 0;
    while (columns[column] != null && Math.abs(columns[column] - head.y) < cfg.lineGap * 2.35) column += 1;
    columns[column] = head.y;
    head.accidentalColumn = column;
  });

  heads.forEach((head) => {
    head.noteX = x + head.xOffset;
    head.accidentalX = head.noteX - cfg.accidentalToHeadGap - head.accidentalColumn * cfg.accidentalColumnGap;
  });
  return heads;
}

function computeStemGeometryFromHeads(heads = [], direction = "up") {
  return stemForHeads(heads, direction);
}

function computeEventBBox(x, heads = [], stem = null, restY = 0) {
  if (!heads.length) {
    const top = restY - 16;
    const bottom = restY + 16;
    return { x1: x - 14, y1: top, x2: x + 14, y2: bottom, width: 28, height: bottom - top };
  }
  const xs = heads.flatMap((head) => [head.noteX - 7.8, head.noteX + 7.8, head.accidental ? head.accidentalX - 6.5 : head.noteX - 10.5]);
  const ys = heads.flatMap((head) => [head.y - 6.2, head.y + 6.2, ...head.ledgerLines.map((ly) => ly)]);
  if (stem) {
    xs.push(stem.stemX - 2, stem.stemX + 2);
    ys.push(stem.y1, stem.y2);
  }
  const x1 = Math.min(...xs);
  const x2 = Math.max(...xs);
  const y1 = Math.min(...ys);
  const y2 = Math.max(...ys);
  return { x1, y1, x2, y2, width: x2 - x1, height: y2 - y1 };
}

function attachRenderGeometry(item, staff, cfg = ENGRAVING_DEFAULTS) {
  const ev = item.ev || {};
  const pitches = ev.rest ? [] : (ev.pitches?.length ? ev.pitches : [Number(staff) === 2 ? 48 : 60]);
  const cleanPitches = pitches.map((m) => Number(m)).filter(Number.isFinite);
  const primary = cleanPitches[0] ?? (Number(staff) === 2 ? 48 : 60);
  const y = ev.rest ? restYFor(staff, cfg) : pitchY(primary, staff, cfg);
  const direction = ev.rest ? "none" : stemDirectionFromChord(cleanPitches, staff, cfg);
  const heads = ev.rest ? [] : computeChordHeads(cleanPitches, staff, item.x, direction, cfg, ev.accidentals || null, ev.notation?.accidental || "");
  const stem = ev.rest || !shouldRenderStemForDuration(ev.durationId || "quarter") ? null : computeStemGeometryFromHeads(heads, direction);
  const dotCount = normalizeDotCount(ev);
  const dots = ev.rest
    ? []
    : Array.from({ length: dotCount }).map((_, idx) => ({
        x: Math.max(...heads.map((head) => head.noteX)) + cfg.dotGap + idx * 4.4,
        y: heads[0]?.y ?? y
      }));
  const enriched = {
    ...item,
    staff,
    pitches: cleanPitches,
    y,
    direction,
    heads,
    stem,
    dots,
    dotCount,
    ledgerLines: ev.rest ? [] : [...new Set(heads.flatMap((head) => head.ledgerLines))].sort((a, b) => a - b),
    restY: restYFor(staff, cfg),
    beamCount: flagCountForDuration(ev.durationId || "quarter"),
    normalizedDurationId: normalizeDurationId(ev.durationId || "quarter"),
    lanes: notationLanes(ev, staff, y, direction, cfg),
    bbox: computeEventBBox(item.x, heads, stem, restYFor(staff, cfg))
  };
  return { ...enriched, flagPaths: buildFlagPaths(enriched) };
}

function buildBeamGroups(layout = [], staff = 1, cfg = ENGRAVING_DEFAULTS) {
  if (!cfg.beamEnabled) return [];
  const groups = [];
  let current = null;
  for (const item of layout) {
    const ev = item.ev || {};
    const bCount = flagCountForDuration(ev.durationId || "quarter");
    const beamable = !ev.rest && bCount > 0;
    const beat = Math.floor((item.startTick || 0) / beatTicksFor(item.measureTicks));
    if (!beamable) {
      // v135 integrated: a rest inside the same beat should not automatically destroy the beam group.
      // Only close the group when the rest starts in a different beat.
      if (current) {
        const restBeat = Math.floor((item.startTick || 0) / beatTicksFor(item.measureTicks));
        if (restBeat !== current.beat) {
          if (current.items.length >= 2) groups.push(current);
          current = null;
        }
      }
      continue;
    }
    const sameBeat = current && current.beat === beat;
    const close = current && item.x - current.items[current.items.length - 1].x <= 96;
    const sameDirection = current && current.direction === item.direction;
    if (!current || !sameBeat || !close || !sameDirection) {
      if (current?.items?.length >= 2) groups.push(current);
      current = { staff, beat, beamCount: bCount, direction: item.direction, items: [item] };
    } else {
      current.items.push(item);
      current.beamCount = Math.min(current.beamCount, bCount);
    }
  }
  if (current?.items?.length >= 2) groups.push(current);
  return groups.map((group) => {
    const first = group.items[0];
    const last = group.items[group.items.length - 1];
    const dir = first.direction === "down" ? "down" : "up";
    const desired1 = dir === "up" ? (first.stem?.y2 ?? first.y - cfg.stemLength) : (first.stem?.y2 ?? first.y + cfg.stemLength);
    const desired2 = dir === "up" ? (last.stem?.y2 ?? last.y - cfg.stemLength) : (last.stem?.y2 ?? last.y + cfg.stemLength);
    const dx = Math.max(1, Math.abs((last.stem?.stemX ?? last.x) - (first.stem?.stemX ?? first.x)));
    const maxDy = dx * cfg.beamMaxSlope;
    const dy = Math.max(-maxDy, Math.min(maxDy, desired2 - desired1));
    return {
      ...group,
      x1: first.stem?.stemX ?? (first.x + (dir === "up" ? 7 : -7)),
      x2: last.stem?.stemX ?? (last.x + (dir === "up" ? 7 : -7)),
      y1: desired1,
      y2: desired1 + dy,
      direction: dir
    };
  });
}

function markBeamedItems(layout, groups) {
  const set = new Set();
  groups.forEach((g) => g.items.forEach((it) => set.add(it.index)));
  return layout.map((it) => set.has(it.index) ? { ...it, beamed: true } : it);
}

// ===== TIE/SLUR CONSTRUCTION =====
export function buildTieSlurPaths(layout = [], staff = 1, cfg = ENGRAVING_DEFAULTS) {
  const paths = [];
  if (!layout || layout.length < 2) return paths;
  
  for (let i = 0; i < layout.length - 1; i++) {
    const current = layout[i];
    const next = layout[i + 1];
    
    if (!current.ev || !next.ev) continue;
    
    // Tie: nốt cùng pitch, tieStart = true
    if (current.ev.notation?.tieStart && next.ev.pitches?.length > 0) {
      const currentPitches = current.ev.pitches || [];
      for (let pi = 0; pi < currentPitches.length; pi++) {
        const pitch = currentPitches[pi];
        const nextPitches = next.ev.pitches || [];
        if (nextPitches.includes(pitch)) {
          const y1 = pitchY(pitch, staff, cfg);
          const x1 = current.x + 12; // cuối notehead
          const x2 = next.x - 8;     // đầu notehead
          const cx = (x1 + x2) / 2;
          const cy = staff === 1 ? y1 - 14 : y1 + 14; // cong lên/xuống
          
          paths.push({
            type: 'tie',
            d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y1}`,
            staff,
            pitch,
            index: i
          });
        }
      }
    }
    
    // Slur: nốt khác pitch, slurStart = true
    if (current.ev.notation?.slurStart && next.ev.pitches?.length > 0) {
      const y1 = current.y;
      const y2 = next.y;
      const x1 = current.x + 12;
      const x2 = next.x - 8;
      const cx = (x1 + x2) / 2;
      const cy = Math.min(y1, y2) - 18; // luôn cong lên
      
      paths.push({
        type: 'slur',
        d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
        staff,
        index: i
      });
    }
  }
  
  return paths;
}

export function buildEventLayoutForMeasure(events = [], measureTicks = 3840, measureX = 0, measureW = 100, cfg = ENGRAVING_DEFAULTS, staff = 1) {
  const raw = [];
  const safeTicks = Math.max(1, Number(measureTicks) || 3840);
  let cursorFallback = 0;
  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i] || {};
    const duration = Math.max(1, Number(ev.duration || 0));
    const startTick = Number.isFinite(ev.tick) ? Number(ev.tick) : cursorFallback;
    raw.push({
      ev,
      index: i,
      x: rawXByTick(startTick, duration, safeTicks, measureX, measureW, cfg),
      startTick,
      endTick: startTick + duration,
      measureTicks: safeTicks,
      durationClass: durationClass(ev),
      symbol: durationSymbol(ev.durationId || "quarter"),
      shouldStem: shouldRenderStemForDuration(ev.durationId || "quarter"),
      normalizedDurationId: normalizeDurationId(ev.durationId || "quarter"),
      overflow: startTick + duration > safeTicks,
      weight: durationWeight(ev)
    });
    cursorFallback = Math.max(cursorFallback, startTick + duration);
  }
  const rhythmic = cfg.rhythmicSpacingEnabled
    ? applyRhythmicMeasureSpacing(raw, safeTicks, measureX, measureW, {
        edgePadding: cfg.edgePadding,
        minGap: cfg.minEventGap,
        timeInfluence: cfg.rhythmicTimeInfluence,
        weightInfluence: cfg.rhythmicWeightInfluence
      })
    : justifyLayout(raw, measureX, measureW, safeTicks, cfg);
  const laidOut = avoidCollisions(distributeClusters(rhythmic, cfg), measureX, measureW, cfg);
  return laidOut.map((it) => attachRenderGeometry(it, staff, cfg));
}

export function buildSystemLayout(system = [], model, cfg = ENGRAVING_DEFAULTS) {
  const widthPlan = buildSystemMeasureWidthPlan(system, cfg);
  const mw = widthPlan.length ? widthPlan.reduce((sum, item) => sum + item.width, 0) / widthPlan.length : measureWidth(system.length, cfg);

  const builtMeasures = system.map((systemCell, i) => {
    const measure = systemCell.measure || systemCell.modelMeasure || systemCell;
    const measureIndex = systemCell.measureIndex ?? i;
    const plan = widthPlan[i] || { x0: cfg.staffLeft + i * mw, width: mw, x1: cfg.staffLeft + (i + 1) * mw, complexity: null };
    const x0 = plan.x0;
    const measureW = plan.width;
    const notationRegion = remapMeasureCellToNotationRegion({ x0, x1: plan.x1, width: measureW }, i, cfg);
    const notationX0 = notationRegion.notationX0;
    const notationW = notationRegion.notationWidth;
    const ticks = timeSignatureForMeasure(model, measureIndex).measureTicks;
    const eventsByStaff = systemCell.events || {
      1: [1, 2, 3, 4].flatMap((voiceIndex) => flattenModelEvents(model, measureIndex, 1, voiceIndex)).sort((a, b) => (a.tick - b.tick) || (a.voice - b.voice)),
      2: [1, 2, 3, 4].flatMap((voiceIndex) => flattenModelEvents(model, measureIndex, 2, voiceIndex)).sort((a, b) => (a.tick - b.tick) || (a.voice - b.voice))
    };

    // Keep v133/v134 key-fifths awareness, then apply v135 voice-aware accidental context.
    const keySig = activeKeyNameForMeasure(model, measureIndex);
    const events1WithAcc = buildAccidentalContext(eventsByStaff[1] || [], keySig);
    const events2WithAcc = buildAccidentalContext(eventsByStaff[2] || [], keySig);
    const laid1 = buildEventLayoutForMeasure(events1WithAcc, ticks, notationX0, notationW, cfg, 1);
    const laid2 = buildEventLayoutForMeasure(events2WithAcc, ticks, notationX0, notationW, cfg, 2);
    const aligned = alignGrandStaffByTick({ 1: laid1, 2: laid2 }, notationX0, notationW, cfg);
    const raw1 = aligned[1];
    const raw2 = aligned[2];
    const beams1 = buildBeamGroups(raw1, 1, cfg);
    const beams2 = buildBeamGroups(raw2, 2, cfg);
    const ties1 = buildTieSlurPaths(raw1, 1, cfg);
    const ties2 = buildTieSlurPaths(raw2, 2, cfg);
    const clefChanges1 = detectClefChanges(raw1, measure?.structure?.clef1 || "G2");
    const clefChanges2 = detectClefChanges(raw2, measure?.structure?.clef2 || "F4");

    const cell = {
      measure,
      measureIndex,
      x0,
      x1: plan.x1,
      width: measureW,
      notationX0,
      notationX1: notationRegion.notationX1,
      notationWidth: notationW,
      notationInset: notationRegion.notationInset,
      notationRightInset: notationRegion.notationRightInset,
      widthWeight: plan.weight,
      layoutComplexity: plan.complexity,
      ticks,
      health: buildMeasureHealth(measure, eventsByStaff, ticks),
      beatGuides: buildBeatGuides(notationX0, notationW, ticks, cfg),
      layout: {
        1: markBeamedItems(raw1, beams1),
        2: markBeamedItems(raw2, beams2)
      },
      beams: { 1: beams1, 2: beams2 },
      tieSlurs: { 1: ties1, 2: ties2 },
      lineObjects: [],
      layoutAudit: null,
      clefChanges: { 1: clefChanges1, 2: clefChanges2 },
      _raw: { 1: raw1, 2: raw2 },
      modelMeasureId: measure?.id
    };
    cell.lineObjects = buildLineObjectRenderPaths(cell);
    const withLanes = cfg.symbolLaneEnabled
      ? applySymbolLaneLayoutToMeasure(cell, cfg, { minXGap: cfg.symbolLaneMinXGap, maxLanes: cfg.symbolLaneMaxLanes })
      : cell;
    const withVoiceBeamTuplet = applyVoiceBeamTupletToMeasure(withLanes, cfg, timeSignatureForMeasure(model, measureIndex).id || measure?.structure?.timeSignature || model?.defaults?.timeSignature || '4/4');
    const withSymbolAttachments = applySymbolAttachmentCollisionToMeasure(withVoiceBeamTuplet, cfg, {
      minHorizontalGap: cfg.symbolLaneMinXGap,
      maxLanes: cfg.symbolLaneMaxLanes
    });
    return { ...withSymbolAttachments, layoutAudit: summarizeMeasureCollisions(withSymbolAttachments, cfg) };
  });

  // v135 integrated: second pass adds ties across adjacent measures in the same system.
  for (let i = 0; i < builtMeasures.length - 1; i += 1) {
    const cur = builtMeasures[i];
    const nxt = builtMeasures[i + 1];
    for (const staff of [1, 2]) {
      const crossTies = buildCrossMeasureTiePaths(cur._raw[staff], nxt._raw[staff], staff, cur.x1, nxt.x0, cfg);
      if (crossTies.length) cur.tieSlurs[staff] = [...(cur.tieSlurs[staff] || []), ...crossTies];
    }
  }

  return {
    width: cfg.svgWidth,
    height: cfg.svgHeight,
    measureWidth: mw,
    widthPlan,
    layoutEngine: LAYOUT_SPACING_COLLISION_VERSION,
    measures: builtMeasures.map(({ _raw, ...rest }) => rest)
  };
}

export function buildScoreLayout(state, cfg = ENGRAVING_DEFAULTS) {
  const model = ensureScoreModel(state || {});
  const pageCfg = applyMuseScorePageStaffDefaults({ ...ENGRAVING_DEFAULTS, ...(cfg || {}) });
  const profile = profileLargeScore({ ...(state || {}), scoreModel: model }, pageCfg);
  const optimizedCfg = applyMuseScorePageStaffDefaults(createLargeScoreConfig(pageCfg, profile, state?.performance || {}));
  const normalized = normalizedMeasuresFromState({ ...state, scoreModel: model });
  const systems = splitSystems(normalized, optimizedCfg);
  const layout = {
    version: COMPOSER_ENGRAVING_ENGINE_VERSION,
    modelVersion: model.modelVersion,
    schemaVersion: model.schemaVersion,
    config: optimizedCfg,
    layoutEngine: LAYOUT_SPACING_COLLISION_VERSION,
    performanceLargeScore: PERFORMANCE_LARGE_SCORE_VERSION,
    systems: systems.map((system, index) => ({ index, ...buildSystemLayout(system, model, optimizedCfg) })),
    sourceMeasures: normalized.map((cell) => cell.measure || cell.modelMeasure || cell)
  };
  const withPerformance = attachPerformancePlanToLayout(layout, { ...(state || {}), scoreModel: model }, state?.viewport || {}, state?.performance || {});
  const { sourceMeasures, ...publicLayout } = withPerformance;
  return publicLayout;
}
