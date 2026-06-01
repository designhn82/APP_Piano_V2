// src/composer/ComposerRhythmicMeasureLayout.js
// v132 — Rhythmic Measure Layout
// A dedicated spacing engine for notation editor measures.
// It places events by musical time, duration weight, beat anchors and collision constraints.

export const COMPOSER_RHYTHMIC_MEASURE_LAYOUT_VERSION = "v132-rhythmic-measure-layout";

export const RHYTHMIC_LAYOUT_DEFAULTS = {
  edgePadding: 24,
  minGap: 18,
  denseMinGap: 12,
  beatPadding: 5,
  durationWeightPower: 0.62,
  timeInfluence: 0.72,
  weightInfluence: 0.28,
  chordExtraGap: 8,
  accidentalExtraGap: 9,
  restExtraGap: 2,
  beamExtraGap: 1.5,
  maxCompression: 0.72
};

export function durationWeightFromTicks(ticks = 960) {
  const t = Math.max(1, Number(ticks || 960));
  if (t >= 3840) return 4.2;
  if (t >= 1920) return 3.1;
  if (t >= 960) return 2.05;
  if (t >= 480) return 1.35;
  if (t >= 240) return 0.95;
  if (t >= 120) return 0.75;
  return 0.62;
}

export function beatTicksForMeasure(measureTicks = 3840) {
  const ticks = Number(measureTicks || 3840);
  if ([2880, 4320, 5760].includes(ticks)) return 1440;
  return 960;
}

export function getEventVisualDemand(item = {}) {
  const ev = item.ev || {};
  let demand = 0;
  const pitches = ev.pitches || [];
  if (pitches.length > 1) demand += Math.min(20, (pitches.length - 1) * 4);
  if (ev.rest) demand += RHYTHMIC_LAYOUT_DEFAULTS.restExtraGap;
  if (ev.notation?.accidental || pitches.some((midi) => ![0,2,4,5,7,9,11].includes(((Number(midi) % 12) + 12) % 12))) {
    demand += RHYTHMIC_LAYOUT_DEFAULTS.accidentalExtraGap;
  }
  if (ev.notation?.dynamic) demand += 4;
  if (ev.notation?.articulation) demand += 3;
  if (ev.notation?.fingering) demand += 3;
  return demand;
}

export function buildRhythmicSegments(events = [], measureTicks = 3840) {
  const beatTicks = beatTicksForMeasure(measureTicks);
  let cursor = 0;
  return events.map((ev, index) => {
    const startTick = Number.isFinite(ev.tick) ? Number(ev.tick) : cursor;
    const duration = Math.max(1, Number(ev.duration || 0) || 960);
    cursor = Math.max(cursor, startTick + duration);
    const endTick = startTick + duration;
    return {
      index,
      startTick,
      endTick,
      duration,
      beatIndex: Math.floor(startTick / beatTicks),
      beatOffset: startTick % beatTicks,
      beatRatio: (startTick % beatTicks) / Math.max(1, beatTicks),
      durationWeight: durationWeightFromTicks(duration),
      isBeatStart: startTick % beatTicks === 0,
      isSyncopated: startTick % beatTicks !== 0 && duration >= beatTicks / 2
    };
  });
}

function weightedProgressPositions(segments, left, right, measureTicks, options) {
  const span = Math.max(1, right - left);
  const totalWeight = Math.max(1, segments.reduce((sum, seg) => sum + Math.pow(seg.durationWeight, options.durationWeightPower), 0));
  let cumulative = 0;
  return segments.map((seg) => {
    const weight = Math.pow(seg.durationWeight, options.durationWeightPower);
    const centerByWeight = left + ((cumulative + weight * 0.48) / totalWeight) * span;
    cumulative += weight;
    const centerTick = seg.startTick + seg.duration * 0.44;
    const centerByTime = left + Math.max(0, Math.min(1, centerTick / Math.max(1, measureTicks))) * span;
    return centerByTime * options.timeInfluence + centerByWeight * options.weightInfluence;
  });
}

function beatAnchorPositions(segments, left, right, measureTicks, options) {
  const span = Math.max(1, right - left);
  const beat = beatTicksForMeasure(measureTicks);
  return segments.map((seg) => {
    const beatStart = Math.floor(seg.startTick / beat) * beat;
    const beatStartX = left + Math.max(0, Math.min(1, beatStart / Math.max(1, measureTicks))) * span;
    const beatEndX = left + Math.max(0, Math.min(1, (beatStart + beat) / Math.max(1, measureTicks))) * span;
    const inBeatX = beatStartX + seg.beatRatio * Math.max(1, beatEndX - beatStartX);
    return seg.isBeatStart ? inBeatX + options.beatPadding : inBeatX;
  });
}

function requiredGap(prev = {}, current = {}, options) {
  if (!prev) return 0;
  const base = options.minGap;
  const weight = Math.max(prev.durationWeight || 1, current.durationWeight || 1);
  const demand = Math.max(prev.visualDemand || 0, current.visualDemand || 0);
  const beam = prev.beamCount || current.beamCount ? options.beamExtraGap : 0;
  return Math.max(options.denseMinGap, base + weight * 2.1 + demand + beam);
}

function forwardResolveCollisions(items, left, right, options) {
  if (!items.length) return items;
  const out = items.map((item) => ({ ...item }));
  out[0].x = Math.max(left, out[0].x);
  for (let i = 1; i < out.length; i += 1) {
    const minX = out[i - 1].x + requiredGap(out[i - 1], out[i], options);
    if (out[i].x < minX) out[i].x = minX;
  }

  const overflow = out[out.length - 1].x - right;
  if (overflow > 0) {
    const compressible = Math.max(1, out[out.length - 1].x - out[0].x);
    const targetSpan = Math.max(1, right - left);
    const compression = Math.max(options.maxCompression, Math.min(1, targetSpan / compressible));
    const origin = out[0].x;
    out.forEach((item) => {
      item.x = origin + (item.x - origin) * compression;
    });

    const overflow2 = out[out.length - 1].x - right;
    if (overflow2 > 0) out.forEach((item) => { item.x -= overflow2; });

    if (out[0].x < left) {
      const shift = left - out[0].x;
      out.forEach((item) => { item.x += shift; });
    }
  }

  // Final small backward pass to keep right-side spacing readable after compression.
  for (let i = out.length - 2; i >= 0; i -= 1) {
    const maxX = out[i + 1].x - requiredGap(out[i], out[i + 1], options) * 0.72;
    if (out[i].x > maxX) out[i].x = maxX;
  }
  if (out[0].x < left) {
    const shift = left - out[0].x;
    out.forEach((item) => { item.x += shift; });
  }
  return out;
}

export function buildRhythmicSpacingPlan(items = [], measureTicks = 3840, measureX = 0, measureW = 100, opts = {}) {
  const options = { ...RHYTHMIC_LAYOUT_DEFAULTS, ...(opts || {}) };
  const left = measureX + options.edgePadding;
  const right = measureX + Math.max(1, measureW) - options.edgePadding;
  const events = items.map((item) => item.ev || {});
  const segments = buildRhythmicSegments(events, measureTicks);
  const weighted = weightedProgressPositions(segments, left, right, measureTicks, options);
  const beatAnchors = beatAnchorPositions(segments, left, right, measureTicks, options);

  const raw = items.map((item, index) => {
    const seg = segments[index] || {};
    const beatAnchorX = beatAnchors[index] ?? item.x;
    const weightX = weighted[index] ?? item.x;
    const x = seg.isSyncopated ? beatAnchorX * 0.60 + weightX * 0.40 : beatAnchorX * 0.45 + weightX * 0.55;
    return {
      ...item,
      ...seg,
      x,
      idealX: x,
      beatAnchorX,
      weightX,
      visualDemand: getEventVisualDemand(item),
      rhythmicLayoutVersion: COMPOSER_RHYTHMIC_MEASURE_LAYOUT_VERSION
    };
  });

  const spaced = forwardResolveCollisions(raw, left, right, options);
  return {
    version: COMPOSER_RHYTHMIC_MEASURE_LAYOUT_VERSION,
    measureTicks,
    measureX,
    measureW,
    left,
    right,
    segments,
    items: spaced.map((item, index) => ({
      ...item,
      spacingShift: item.x - raw[index].x,
      spacingCompressed: Math.abs(item.x - raw[index].x) > 0.5
    }))
  };
}

export function applyRhythmicMeasureSpacing(items = [], measureTicks = 3840, measureX = 0, measureW = 100, opts = {}) {
  return buildRhythmicSpacingPlan(items, measureTicks, measureX, measureW, opts).items;
}
