// src/composer/ComposerStaffInteractionGeometry.js
// v176.1 — Palette/staff interaction geometry cleanup.
// Keeps hit-testing aligned with variable-width systems from the engraving engine.

export const COMPOSER_STAFF_INTERACTION_GEOMETRY_VERSION = "v178-notation-region-hit-test-pro";

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function measureGeometryFromItem(item = {}, fallback = {}) {
  const x0 = num(item.x0, num(fallback.x0, 0));
  const x1 = num(item.x1, x0 + num(item.width, num(fallback.width, 1)));
  const width = Math.max(1, num(item.width, x1 - x0));
  const notationX0 = num(item.notationX0, x0);
  const notationWidth = Math.max(1, num(item.notationWidth, width));
  const notationX1 = num(item.notationX1, notationX0 + notationWidth);
  return { x0, x1: x0 + width, width, notationX0, notationX1, notationWidth };
}

export function resolveSystemMeasureAt(system = [], localX = 0, options = {}) {
  const measures = Array.isArray(system) ? system : [];
  const fallbackWidth = Math.max(1, num(options.measureWidth, 1));
  const staffLeft = num(options.staffLeft, 0);
  const lx = num(localX, staffLeft);
  if (!measures.length) return { idx: -1, item: null, localX: lx, x0: staffLeft, x1: staffLeft + fallbackWidth, width: fallbackWidth, beatRatio: 0 };

  let nearestIdx = 0;
  let nearestDist = Infinity;
  for (let i = 0; i < measures.length; i += 1) {
    const fallback = { x0: staffLeft + i * fallbackWidth, width: fallbackWidth };
    const g = measureGeometryFromItem(measures[i], fallback);
    if (lx >= g.x0 && lx <= g.x1) {
      const beatRatio = Math.max(0, Math.min(1, (lx - g.notationX0) / Math.max(1, g.notationWidth)));
      return { idx: i, item: measures[i], localX: lx, ...g, beatRatio };
    }
    const center = (g.x0 + g.x1) / 2;
    const dist = Math.abs(lx - center);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestIdx = i;
    }
  }
  const fallback = { x0: staffLeft + nearestIdx * fallbackWidth, width: fallbackWidth };
  const g = measureGeometryFromItem(measures[nearestIdx], fallback);
  const beatRatio = Math.max(0, Math.min(1, (lx - g.notationX0) / Math.max(1, g.notationWidth)));
  return { idx: nearestIdx, item: measures[nearestIdx], localX: lx, ...g, beatRatio };
}

export function resolveStaffFromLocalY(localY = 0, options = {}) {
  const y = num(localY, 0);
  const trebleCenter = num(options.trebleY, 52) + num(options.lineGap, 7.2) * 2;
  const bassCenter = num(options.bassY, 130) + num(options.lineGap, 7.2) * 2;
  return Math.abs(y - trebleCenter) <= Math.abs(y - bassCenter) ? 1 : 2;
}

export function buildStaffPointerGeometry(system = [], point = {}, options = {}) {
  const target = resolveSystemMeasureAt(system, point.x, options);
  const staff = resolveStaffFromLocalY(point.y, options);
  return {
    version: COMPOSER_STAFF_INTERACTION_GEOMETRY_VERSION,
    idx: target.idx,
    item: target.item,
    measureIndex: target.item?.measureIndex ?? target.idx,
    staff,
    measureX: target.notationX0,
    measureWidth: target.notationWidth,
    measureFrameX: target.x0,
    measureFrameWidth: target.width,
    notationX0: target.notationX0,
    notationWidth: target.notationWidth,
    beatRatio: target.beatRatio,
    localX: num(point.x, target.x0),
    localY: num(point.y, 0)
  };
}
