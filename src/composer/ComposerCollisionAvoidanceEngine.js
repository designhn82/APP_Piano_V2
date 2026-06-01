// src/composer/ComposerCollisionAvoidanceEngine.js
// v141 — Collision Avoidance + Symbol Lane Layout
// Computes stable symbol lanes for note-attached and measure-attached marks.
// Goal: prevent dynamic/text/articulation/ornament/pedal/line marks from stacking on top
// of each other while keeping deterministic coordinates for tests and rendering.

export const COMPOSER_COLLISION_AVOIDANCE_VERSION = "v142-complete-palette-symbol-lane-layout";

export const SYMBOL_LANE_TYPES = Object.freeze({
  ORNAMENT: "ornament",
  ARTICULATION: "articulation",
  FINGERING: "fingering",
  TEXT_ABOVE: "textAbove",
  TEXT_BELOW: "textBelow",
  DYNAMIC: "dynamic",
  LYRIC: "lyric",
  PEDAL: "pedal",
  HAIRPIN: "hairpin",
  LINE_ABOVE: "lineAbove",
  LINE_BELOW: "lineBelow"
});

export const DEFAULT_LANE_CONFIG = Object.freeze({
  minXGap: 24,
  boxPadding: 4,
  staffTopPadding: 14,
  staffBottomPadding: 18,
  laneStep: 13,
  textLaneStep: 15,
  dynamicLaneStep: 16,
  lineLaneStep: 14,
  maxLanes: 8
});

function boxIntersects(a, b, pad = 0) {
  if (!a || !b) return false;
  return !(a.x2 + pad < b.x1 || b.x2 + pad < a.x1 || a.y2 + pad < b.y1 || b.y2 + pad < a.y1);
}

function approxTextWidth(text = "", font = 11) {
  const s = String(text || "");
  return Math.max(14, s.length * font * 0.56 + 8);
}

function staffBaseY(staff = 1, cfg = {}) {
  return Number(staff) === 2 ? Number(cfg.bassY || 90) : Number(cfg.trebleY || 35);
}

function staffBottomY(staff = 1, cfg = {}) {
  return staffBaseY(staff, cfg) + Number(cfg.lineGap || 7) * 4;
}

function sideForType(type = "", staff = 1) {
  if ([SYMBOL_LANE_TYPES.DYNAMIC, SYMBOL_LANE_TYPES.LYRIC, SYMBOL_LANE_TYPES.PEDAL, SYMBOL_LANE_TYPES.TEXT_BELOW, SYMBOL_LANE_TYPES.LINE_BELOW, SYMBOL_LANE_TYPES.HAIRPIN].includes(type)) return "below";
  return "above";
}

function laneStepForType(type = "", lc = DEFAULT_LANE_CONFIG) {
  if ([SYMBOL_LANE_TYPES.DYNAMIC, SYMBOL_LANE_TYPES.LYRIC].includes(type)) return lc.dynamicLaneStep;
  if ([SYMBOL_LANE_TYPES.TEXT_ABOVE, SYMBOL_LANE_TYPES.TEXT_BELOW].includes(type)) return lc.textLaneStep;
  if ([SYMBOL_LANE_TYPES.LINE_ABOVE, SYMBOL_LANE_TYPES.LINE_BELOW, SYMBOL_LANE_TYPES.HAIRPIN, SYMBOL_LANE_TYPES.PEDAL].includes(type)) return lc.lineLaneStep;
  return lc.laneStep;
}

function baseYForType(type = "", staff = 1, cfg = {}, lc = DEFAULT_LANE_CONFIG) {
  const top = staffBaseY(staff, cfg);
  const bottom = staffBottomY(staff, cfg);
  const side = sideForType(type, staff);
  if (side === "below") {
    if (type === SYMBOL_LANE_TYPES.DYNAMIC) return bottom + lc.staffBottomPadding + 11;
    if (type === SYMBOL_LANE_TYPES.LYRIC) return bottom + lc.staffBottomPadding + 27;
    if (type === SYMBOL_LANE_TYPES.PEDAL) return bottom + lc.staffBottomPadding + 36;
    if (type === SYMBOL_LANE_TYPES.HAIRPIN || type === SYMBOL_LANE_TYPES.LINE_BELOW) return bottom + lc.staffBottomPadding + 24;
    return bottom + lc.staffBottomPadding + 16;
  }
  if (type === SYMBOL_LANE_TYPES.ORNAMENT) return top - lc.staffTopPadding - 25;
  if (type === SYMBOL_LANE_TYPES.FINGERING) return top - lc.staffTopPadding - 15;
  if (type === SYMBOL_LANE_TYPES.ARTICULATION) return top - lc.staffTopPadding - 3;
  if (type === SYMBOL_LANE_TYPES.LINE_ABOVE) return top - lc.staffTopPadding - 34;
  return top - lc.staffTopPadding - 16;
}

function makeLaneBox({ x, y, type, label = "", placement = "above", width = null, height = 12 }) {
  const w = width ?? approxTextWidth(label, type === SYMBOL_LANE_TYPES.DYNAMIC ? 13 : 11);
  return {
    x1: x - w / 2,
    x2: x + w / 2,
    y1: placement === "below" ? y - height : y - height,
    y2: placement === "below" ? y + 4 : y + 4,
    width: w,
    height: height + 4
  };
}

function reserveBox(occupied, box) {
  occupied.push(box);
  return box;
}

function placeBox({ x, type, label = "", staff = 1, cfg = {}, occupied, config = {} }) {
  const lc = { ...DEFAULT_LANE_CONFIG, ...(config || {}) };
  const side = sideForType(type, staff);
  const base = baseYForType(type, staff, cfg, lc);
  const step = laneStepForType(type, lc);
  for (let lane = 0; lane < lc.maxLanes; lane += 1) {
    const y = side === "below" ? base + lane * step : base - lane * step;
    const box = makeLaneBox({ x, y, type, label, placement: side });
    if (!occupied.some((other) => boxIntersects(box, other, lc.boxPadding))) {
      reserveBox(occupied, { ...box, type, label, lane, side });
      return { x, y, lane, side, bbox: box };
    }
  }
  const fallbackLane = lc.maxLanes;
  const y = side === "below" ? base + fallbackLane * step : base - fallbackLane * step;
  const box = makeLaneBox({ x, y, type, label, placement: side });
  reserveBox(occupied, { ...box, type, label, lane: fallbackLane, side });
  return { x, y, lane: fallbackLane, side, bbox: box, overflow: true };
}

export function buildEventSymbolDescriptors(item = {}, staff = 1, cfg = {}) {
  const ev = item.ev || {};
  const n = ev.notation || {};
  const x = Number(item.x || 0);
  const out = [];
  if (n.ornament) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.ORNAMENT, key: "ornament", value: n.ornament, label: n.ornament, x, staff });
  if (n.articulation) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.ARTICULATION, key: "articulation", value: n.articulation, label: n.articulation, x, staff });
  if (n.fingering) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.FINGERING, key: "fingering", value: n.fingering, label: n.fingering, x, staff });
  if (n.dynamic) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.DYNAMIC, key: "dynamic", value: n.dynamic, label: n.dynamic, x, staff });
  if (n.expressionText || n.expression) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.TEXT_BELOW, key: "expression", value: n.expressionText || n.expression, label: n.expressionText || n.expression, x, staff });
  if (n.lyric) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.LYRIC, key: "lyric", value: n.lyric, label: n.lyric, x, staff });
  if (n.pedalStart || n.pedalStop || n.pedalLineStart || n.pedalChange) out.push({ owner: "event", eventIndex: item.eventIndex, type: SYMBOL_LANE_TYPES.PEDAL, key: "pedal", value: n.pedalStop ? "*" : "Ped.", label: n.pedalStop ? "*" : "Ped.", x, staff });
  return out;
}

export function buildMeasureDirectionDescriptors(measureCell = {}, cfg = {}) {
  const dirs = measureCell?.measure?.structure?.paletteDirections || [];
  const x0 = Number(measureCell.x0 || 0);
  const width = Number(measureCell.width || 1);
  return dirs.map((dir, idx) => {
    const staff = Number(dir.staff) === 2 ? 2 : 1;
    const x = x0 + Math.max(0, Math.min(1, Number(dir.beatRatio || 0))) * width;
    const type = String(dir.type || "direction");
    let laneType = dir.placement === "below" ? SYMBOL_LANE_TYPES.TEXT_BELOW : SYMBOL_LANE_TYPES.TEXT_ABOVE;
    if (type === "dynamic") laneType = SYMBOL_LANE_TYPES.DYNAMIC;
    if (type === "hairpin") laneType = SYMBOL_LANE_TYPES.HAIRPIN;
    if (type === "pedal") laneType = SYMBOL_LANE_TYPES.PEDAL;
    if (type === "tempoText" || type === "rehearsal") laneType = SYMBOL_LANE_TYPES.TEXT_ABOVE;
    return {
      owner: "direction",
      directionIndex: idx,
      directionId: dir.id,
      type: laneType,
      key: type,
      value: dir.value,
      label: dir.symbol || dir.label || dir.tempoText || dir.value || type,
      x,
      staff,
      raw: dir
    };
  });
}

export function applySymbolLaneLayoutToMeasure(measureCell = {}, cfg = {}, options = {}) {
  const occupied = [];
  const symbolPlacements = [];
  const layoutsByStaff = measureCell.layout || {};
  for (const staff of [1, 2]) {
    for (const item of layoutsByStaff[staff] || []) {
      if (item.bbox) reserveBox(occupied, { ...item.bbox, type: "note", staff });
      for (const desc of buildEventSymbolDescriptors(item, staff, cfg)) {
        const placement = placeBox({ x: desc.x, type: desc.type, label: desc.label, staff, cfg, occupied, config: options });
        symbolPlacements.push({ ...desc, ...placement });
        item.symbolLanes = { ...(item.symbolLanes || {}), [desc.key]: placement };
        item.lanes = {
          ...(item.lanes || {}),
          [desc.key]: {
            xOffset: placement.x - Number(item.x || 0),
            y: placement.y,
            lane: placement.lane,
            side: placement.side,
            bbox: placement.bbox
          }
        };
      }
    }
  }

  const directionPlacements = [];
  for (const desc of buildMeasureDirectionDescriptors(measureCell, cfg)) {
    const placement = placeBox({ x: desc.x, type: desc.type, label: desc.label, staff: desc.staff, cfg, occupied, config: options });
    directionPlacements.push({ ...desc, ...placement });
  }

  return {
    ...measureCell,
    symbolPlacements,
    directionPlacements,
    collisionBoxes: occupied
  };
}

export function summarizeCollisionLayout(measureCell = {}) {
  const placements = [...(measureCell.symbolPlacements || []), ...(measureCell.directionPlacements || [])];
  const overlaps = [];
  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      if (boxIntersects(placements[i].bbox, placements[j].bbox, 1)) overlaps.push([placements[i].key, placements[j].key]);
    }
  }
  return {
    placements: placements.length,
    directions: measureCell.directionPlacements?.length || 0,
    eventSymbols: measureCell.symbolPlacements?.length || 0,
    overlaps: overlaps.length,
    overlapPairs: overlaps
  };
}
