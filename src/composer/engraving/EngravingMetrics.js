// src/composer/engraving/EngravingMetrics.js
// v162 — Layout / Spacing / Collision Engine Pro
// One staff-space metric source for palette, score, preview and hit-testing.
// The constants below intentionally use staff-space proportions instead of ad-hoc pixels.

export const INTERNAL_SMUFL_ENGRAVING_VERSION = "v176.2-stable-score-edit-grid-large-notation";

export const STAFF_SPACE = 9.6;

export const ENGRAVING_METRICS_V160 = Object.freeze({
  version: INTERNAL_SMUFL_ENGRAVING_VERSION,
  staffSpace: STAFF_SPACE,
  scoreScale: 2.70,
  paletteScale: 1.12,
  stableEditLayout: true,
  editMeasuresPerSystem: 4,
  preserveMeasureGrid: true,

  staffLineGap: STAFF_SPACE,
  staffLineWidth: 0.52,
  barlineWidth: 0.72,

  // MuseScore-style proportions: head is wider than tall, stems are thin, beams are compact.
  noteheadWidth: STAFF_SPACE * 1.16,
  noteheadHeight: STAFF_SPACE * 0.72,
  hollowInnerWidth: STAFF_SPACE * 0.58,
  hollowInnerHeight: STAFF_SPACE * 0.24,
  noteheadAngle: -18,
  stemWidth: STAFF_SPACE * 0.074,
  stemLength: STAFF_SPACE * 3.55,
  stemOffsetX: STAFF_SPACE * 0.80,
  flagGap: STAFF_SPACE * 0.43,
  beamThickness: STAFF_SPACE * 0.48,
  beamGap: STAFF_SPACE * 0.56,

  ledgerWidth: STAFF_SPACE * 2.08,
  ledgerStroke: 0.48,
  dotRadius: STAFF_SPACE * 0.135,
  dotGap: STAFF_SPACE * 0.84,

  accidentalFontSize: STAFF_SPACE * 1.94,
  clefFontSize: STAFF_SPACE * 3.08,
  keySignatureStepX: STAFF_SPACE * 1.03,
  timeSignatureFontSize: STAFF_SPACE * 1.96,

  minEventGap: STAFF_SPACE * 4.85,
  edgePadding: STAFF_SPACE * 5.25,
  headShift: STAFF_SPACE * 0.74,
  accidentalColumnGap: STAFF_SPACE * 1.08,
  accidentalToHeadGap: STAFF_SPACE * 2.15,
  noteVisualWidth: STAFF_SPACE * 2.15,
  collisionPadding: STAFF_SPACE * 2.18,

  // Layout: fewer cramped imported bars, but not one bar per line unless the measure is dense.
  maxSystemDensity: 999,
  denseMeasureSoloThreshold: 999,
  idealSystemDensity: 999,
  maxMeasuresPerSystem: 4,
  denseMeasureEventCount: 48,
  minMeasureWidth: STAFF_SPACE * 18.5,
  interEventCollisionPadding: STAFF_SPACE * 1.05,
  maxHorizontalCompression: 0.80,
  collisionAuditPadding: STAFF_SPACE * 0.30,

  articulationLaneGap: STAFF_SPACE * 1.85,
  dynamicLaneGap: STAFF_SPACE * 2.35,
  lyricLaneGap: STAFF_SPACE * 3.15,
  symbolLaneMinXGap: STAFF_SPACE * 5.6
});

export function engravingMetric(name, fallback = 0) {
  return Number.isFinite(ENGRAVING_METRICS_V160[name]) ? ENGRAVING_METRICS_V160[name] : fallback;
}

export function scaledMetric(name, scale = 1, fallback = 0) {
  return engravingMetric(name, fallback) * (Number(scale) || 1);
}

export function staffSpace(value = 1) {
  return STAFF_SPACE * Number(value || 0);
}
