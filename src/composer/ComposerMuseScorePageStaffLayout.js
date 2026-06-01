// src/composer/ComposerMuseScorePageStaffLayout.js
// v178 — MuseScore-like white page grand-staff layout reset.
// Pure helpers only: keeps engraving deterministic and testable.

export const COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION = "v178-musescore-page-staff-engraving-reset";

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const MUSESCORE_PAGE_STAFF_DEFAULTS_V178 = Object.freeze({
  pageMode: true,
  svgWidth: 1600,
  svgHeight: 334,
  staffLeft: 178,
  staffRight: 1544,
  trebleY: 88,
  bassY: 214,
  lineGap: 7.2,
  systemOpeningWidth: 70,
  firstMeasureNotationInset: 72,
  normalMeasureNotationInset: 18,
  notationRightInset: 18,
  grandStaffBraceXOffset: 56,
  grandStaffBracketXOffset: 42,
  openingBarlineOffset: 10,
  systemClefXOffset: 18,
  systemLabelXOffset: 76,
  systemClefScale: 1.26,
  pagePaddingTop: 18,
  pagePaddingBottom: 18
});

export function applyMuseScorePageStaffDefaults(base = {}) {
  return {
    ...base,
    ...MUSESCORE_PAGE_STAFF_DEFAULTS_V178,
    // keep caller overrides after the v178 minimum page geometry is established
    svgWidth: num(base.svgWidth, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.svgWidth),
    svgHeight: Math.max(num(base.svgHeight, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.svgHeight), MUSESCORE_PAGE_STAFF_DEFAULTS_V178.svgHeight),
    staffLeft: Math.max(num(base.staffLeft, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.staffLeft), MUSESCORE_PAGE_STAFF_DEFAULTS_V178.staffLeft),
    staffRight: num(base.staffRight, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.staffRight),
    trebleY: num(base.trebleY, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.trebleY),
    bassY: num(base.bassY, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.bassY),
    lineGap: num(base.lineGap, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.lineGap)
  };
}

export function buildMuseScoreSystemOpening(system = [], cfg = {}) {
  const c = { ...MUSESCORE_PAGE_STAFF_DEFAULTS_V178, ...(cfg || {}) };
  const first = Array.isArray(system) ? system[0] : null;
  const measure = first?.measure || first?.modelMeasure || first || {};
  const structure = measure?.structure || {};
  const staffLeft = num(c.staffLeft, MUSESCORE_PAGE_STAFF_DEFAULTS_V178.staffLeft);
  const top = num(c.trebleY, 88) - 13;
  const bottom = num(c.bassY, 214) + num(c.lineGap, 7.2) * 4 + 13;
  const openingBarlineX = staffLeft - num(c.openingBarlineOffset, 10);
  return {
    version: COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION,
    staffLeft,
    staffRight: num(c.staffRight, 1544),
    top,
    bottom,
    openingBarlineX,
    braceX: staffLeft - num(c.grandStaffBraceXOffset, 56),
    bracketX: staffLeft - num(c.grandStaffBracketXOffset, 42),
    labelX: staffLeft - num(c.systemLabelXOffset, 76),
    trebleClefX: staffLeft - num(c.systemClefXOffset, 18),
    bassClefX: staffLeft - num(c.systemClefXOffset, 18),
    trebleClefY: num(c.trebleY, 88) + 25,
    bassClefY: num(c.bassY, 214) + 25,
    clefScale: num(c.systemClefScale, 1.26),
    clef1: structure.clef1 || "G2",
    clef2: structure.clef2 || "F4",
    label: structure.instrumentLabel || structure.partName || "Pno."
  };
}

export function buildMeasureNotationRegion(measureCell = {}, indexInSystem = 0, cfg = {}) {
  const c = { ...MUSESCORE_PAGE_STAFF_DEFAULTS_V178, ...(cfg || {}) };
  const x0 = num(measureCell.x0, 0);
  const x1 = num(measureCell.x1, x0 + num(measureCell.width, 1));
  const width = Math.max(1, num(measureCell.width, x1 - x0));
  const leftInset = indexInSystem === 0 ? num(c.firstMeasureNotationInset, 72) : num(c.normalMeasureNotationInset, 18);
  const rightInset = num(c.notationRightInset, 18);
  const notationX0 = Math.min(x1 - 24, x0 + Math.max(0, leftInset));
  const notationX1 = Math.max(notationX0 + 24, x1 - Math.max(0, rightInset));
  const notationWidth = Math.max(24, notationX1 - notationX0);
  return { x0, x1, width, notationX0, notationX1, notationWidth, leftInset, rightInset };
}

export function remapMeasureCellToNotationRegion(cell = {}, indexInSystem = 0, cfg = {}) {
  const region = buildMeasureNotationRegion(cell, indexInSystem, cfg);
  return {
    ...cell,
    notationX0: region.notationX0,
    notationX1: region.notationX1,
    notationWidth: region.notationWidth,
    notationInset: region.leftInset,
    notationRightInset: region.rightInset
  };
}
