// src/composer/engraving/PerformanceLargeScoreEngine.js
// v173 — Performance Optimization / Large Score Mode
// Keeps the internal engraving stack usable for long imported scores by adding:
// - deterministic score complexity profiling
// - large-score rendering presets
// - virtualized system/page windows
// - cache-key helpers for memoized renderer hosts
// - lightweight audit data for regression/QA

export const PERFORMANCE_LARGE_SCORE_VERSION = 'v173-performance-optimization-large-score-mode';

export const LARGE_SCORE_DEFAULTS = Object.freeze({
  measureThreshold: 48,
  eventThreshold: 900,
  systemThreshold: 24,
  visibleSystemBuffer: 2,
  maxVisibleSystems: 10,
  maxPreviewEventsPerSystem: 180,
  largeScoreMeasuresPerSystem: 2,
  minMeasureWidth: 175,
  disableBeatGuidesAfterMeasures: 80,
  disableMeasureHealthAfterMeasures: 120,
  disableDebugLanesAfterMeasures: 60,
  cacheKeyVersion: PERFORMANCE_LARGE_SCORE_VERSION
});

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function countEventsInMeasure(measure = {}) {
  const byStaff = measure.events || {};
  let events = 0;
  let chords = 0;
  let shortNotes = 0;
  let symbols = 0;
  for (const staff of Object.keys(byStaff)) {
    for (const ev of asArray(byStaff[staff])) {
      events += 1;
      const pitches = asArray(ev?.pitches);
      if (pitches.length > 1) chords += 1;
      const durationId = String(ev?.durationId || 'quarter');
      if (/eighth|sixteenth|thirty|sixty|64|32|16/.test(durationId)) shortNotes += 1;
      const notation = ev?.notation || {};
      symbols += Object.keys(notation).filter((key) => notation[key] !== undefined && notation[key] !== false && notation[key] !== '').length;
    }
  }
  return { events, chords, shortNotes, symbols };
}

export function profileLargeScore(stateOrModel = {}, options = {}) {
  const measures = asArray(stateOrModel?.scoreModel?.measures || stateOrModel?.measures);
  let eventCount = 0;
  let chordCount = 0;
  let shortNoteCount = 0;
  let symbolCount = 0;
  let maxMeasureEvents = 0;
  const measureProfiles = measures.map((measure, measureIndex) => {
    const p = countEventsInMeasure(measure);
    eventCount += p.events;
    chordCount += p.chords;
    shortNoteCount += p.shortNotes;
    symbolCount += p.symbols;
    maxMeasureEvents = Math.max(maxMeasureEvents, p.events);
    const density = p.events + p.shortNotes * 0.5 + p.chords * 0.85 + p.symbols * 0.35;
    return { measureIndex, ...p, density };
  });
  const threshold = { ...LARGE_SCORE_DEFAULTS, ...(options || {}) };
  const estimatedSystems = Math.ceil(measures.length / Math.max(1, threshold.largeScoreMeasuresPerSystem));
  const largeScore = Boolean(
    stateOrModel?.largeScoreMode === true ||
    measures.length >= threshold.measureThreshold ||
    eventCount >= threshold.eventThreshold ||
    estimatedSystems >= threshold.systemThreshold
  );
  return {
    version: PERFORMANCE_LARGE_SCORE_VERSION,
    measureCount: measures.length,
    eventCount,
    chordCount,
    shortNoteCount,
    symbolCount,
    maxMeasureEvents,
    estimatedSystems,
    largeScore,
    averageEventsPerMeasure: measures.length ? eventCount / measures.length : 0,
    measureProfiles,
    thresholds: threshold
  };
}

export function createLargeScoreConfig(baseCfg = {}, profile = {}, overrides = {}) {
  const cfg = { ...(baseCfg || {}) };
  const isLarge = Boolean(profile?.largeScore || overrides.largeScoreMode);
  if (!isLarge) {
    return {
      ...cfg,
      largeScoreMode: false,
      performanceLargeScore: PERFORMANCE_LARGE_SCORE_VERSION
    };
  }
  return {
    ...cfg,
    largeScoreMode: true,
    performanceLargeScore: PERFORMANCE_LARGE_SCORE_VERSION,
    stableEditLayout: false,
    preserveMeasureGrid: false,
    editMeasuresPerSystem: LARGE_SCORE_DEFAULTS.largeScoreMeasuresPerSystem,
    maxMeasuresPerSystem: Math.min(Number(cfg.maxMeasuresPerSystem || 3), LARGE_SCORE_DEFAULTS.largeScoreMeasuresPerSystem),
    minMeasureWidth: Math.max(Number(cfg.minMeasureWidth || 0), LARGE_SCORE_DEFAULTS.minMeasureWidth),
    beatGuideEnabled: profile.measureCount <= LARGE_SCORE_DEFAULTS.disableBeatGuidesAfterMeasures,
    measureHealthEnabled: profile.measureCount <= LARGE_SCORE_DEFAULTS.disableMeasureHealthAfterMeasures,
    symbolLaneMaxLanes: Math.min(Number(cfg.symbolLaneMaxLanes || 10), 6),
    maxVisibleSystems: Number(overrides.maxVisibleSystems || cfg.maxVisibleSystems || LARGE_SCORE_DEFAULTS.maxVisibleSystems),
    visibleSystemBuffer: Number(overrides.visibleSystemBuffer || cfg.visibleSystemBuffer || LARGE_SCORE_DEFAULTS.visibleSystemBuffer),
    renderDetail: overrides.renderDetail || cfg.renderDetail || 'balanced'
  };
}

export function createEngravingCacheKey(stateOrModel = {}, cfg = {}) {
  const measures = asArray(stateOrModel?.scoreModel?.measures || stateOrModel?.measures);
  const parts = [PERFORMANCE_LARGE_SCORE_VERSION, measures.length, cfg.largeScoreMode ? 'large' : 'normal', cfg.svgWidth || '', cfg.staffLeft || '', cfg.staffRight || ''];
  for (let i = 0; i < measures.length; i += 1) {
    const m = measures[i] || {};
    const p = countEventsInMeasure(m);
    const structure = m.structure || {};
    parts.push(`${i}:${m.id || ''}:${p.events}:${p.chords}:${p.symbols}:${structure.timeSignature || ''}:${structure.keyFifths ?? ''}:${structure.clef1 || ''}:${structure.clef2 || ''}`);
  }
  return parts.join('|');
}

export function buildVirtualizedSystemWindow(systems = [], viewport = {}, options = {}) {
  const list = asArray(systems);
  const maxVisible = Math.max(1, Number(options.maxVisibleSystems || LARGE_SCORE_DEFAULTS.maxVisibleSystems));
  const buffer = Math.max(0, Number(options.visibleSystemBuffer || LARGE_SCORE_DEFAULTS.visibleSystemBuffer));
  const current = Math.max(0, Math.min(list.length - 1, Number(viewport.systemIndex ?? viewport.currentSystemIndex ?? 0) || 0));
  const start = Math.max(0, current - buffer);
  const end = Math.min(list.length, Math.max(current + 1 + buffer, start + maxVisible));
  const visibleSystems = list.slice(start, end).map((system, offset) => ({ ...system, virtualIndex: start + offset, virtualized: true }));
  return {
    version: PERFORMANCE_LARGE_SCORE_VERSION,
    enabled: list.length > maxVisible,
    start,
    end,
    current,
    totalSystems: list.length,
    hiddenBefore: start,
    hiddenAfter: Math.max(0, list.length - end),
    visibleSystems
  };
}

export function buildLargeScoreRenderPlan(layout = {}, profile = {}, viewport = {}, options = {}) {
  const systems = asArray(layout.systems);
  const window = buildVirtualizedSystemWindow(systems, viewport, {
    maxVisibleSystems: options.maxVisibleSystems || layout?.config?.maxVisibleSystems,
    visibleSystemBuffer: options.visibleSystemBuffer || layout?.config?.visibleSystemBuffer
  });
  const totalLayoutItems = systems.reduce((sum, sys) => sum + asArray(sys.measures).reduce((mSum, m) => mSum + asArray(m.layout?.[1]).length + asArray(m.layout?.[2]).length, 0), 0);
  return {
    version: PERFORMANCE_LARGE_SCORE_VERSION,
    mode: profile.largeScore ? 'large-score' : 'normal',
    profile,
    cacheKey: createEngravingCacheKey({ measures: asArray(layout?.sourceMeasures || []) }, layout.config || {}),
    window,
    totalLayoutItems,
    estimatedDomNodes: totalLayoutItems * 6 + systems.length * 12,
    recommendations: {
      useSystemVirtualization: window.enabled,
      useMemoizedLayout: true,
      avoidDebugOverlays: Boolean(profile.largeScore),
      chunkPlaybackSync: Boolean(profile.largeScore)
    }
  };
}

export function attachPerformancePlanToLayout(layout = {}, stateOrModel = {}, viewport = {}, options = {}) {
  const profile = profileLargeScore(stateOrModel, options);
  const plan = buildLargeScoreRenderPlan(layout, profile, viewport, options);
  return {
    ...layout,
    performance: plan,
    largeScoreMode: profile.largeScore,
    visibleSystems: plan.window.enabled ? plan.window.visibleSystems : layout.systems
  };
}
