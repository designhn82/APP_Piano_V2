// v164 — Symbol Attachment & Collision Pro
// A dedicated semantic layer for note-attached and measure-attached symbols.
// It keeps articulations/ornaments above, dynamics/pedal/lyrics below, reserves
// note/rest bounding boxes, and emits stable anchors the renderer can use.

export const SYMBOL_ATTACHMENT_COLLISION_VERSION = 'v164-symbol-attachment-collision-pro';

export const SYMBOL_ATTACHMENT_TYPES = Object.freeze({
  ARTICULATION: 'articulation',
  ORNAMENT: 'ornament',
  FINGERING: 'fingering',
  DYNAMIC: 'dynamic',
  EXPRESSION: 'expression',
  LYRIC: 'lyric',
  PEDAL: 'pedal',
  TREMOLO: 'tremolo',
  ARPEGGIO: 'arpeggio',
  DIRECTION: 'direction',
  HAIRPIN: 'hairpin',
  LINE: 'line'
});

export const DEFAULT_SYMBOL_ATTACHMENT_CONFIG = Object.freeze({
  notePad: 3,
  symbolPad: 4,
  aboveFirstGap: 7,
  belowFirstGap: 12,
  aboveLaneStep: 12,
  belowLaneStep: 14,
  maxLanes: 9,
  minHorizontalGap: 8,
  dynamicWidth: 22,
  articulationWidth: 13,
  ornamentWidth: 22,
  textWidthPerChar: 6,
  hairpinHeight: 9,
  hairpinMinWidth: 34,
  slurClearance: 10
});

function n(v, fallback = 0) {
  const x = Number(v);
  return Number.isFinite(x) ? x : fallback;
}

function staffTopY(staff = 1, cfg = {}) {
  return Number(staff) === 2 ? n(cfg.bassY, 90) : n(cfg.trebleY, 35);
}

function staffBottomY(staff = 1, cfg = {}) {
  return staffTopY(staff, cfg) + n(cfg.lineGap, 7) * 4;
}

function box(x, y, w, h, type = 'symbol', side = 'above') {
  return { x1: x - w / 2, x2: x + w / 2, y1: y - h / 2, y2: y + h / 2, width: w, height: h, type, side };
}

function intersects(a, b, pad = 0) {
  if (!a || !b) return false;
  return !(a.x2 + pad < b.x1 || b.x2 + pad < a.x1 || a.y2 + pad < b.y1 || b.y2 + pad < a.y1);
}

function textWidth(value = '', font = 11) {
  const s = String(value || '');
  return Math.max(12, s.length * font * 0.55 + 7);
}

export function normalizeAttachmentValue(type = '', value = '') {
  const t = String(type || '').toLowerCase();
  const v = String(value || '').trim();
  if (!v) return '';
  if (t === 'dynamic') return v.toLowerCase().replace(/[^a-z]/g, '').slice(0, 5) || v;
  if (t === 'pedal') {
    const lc = v.toLowerCase();
    if (lc.includes('stop') || v === '*') return '*';
    if (lc.includes('change') || v === '^') return '^';
    return 'Ped.';
  }
  if (t === 'hairpin') {
    const lc = v.toLowerCase();
    return lc.includes('dim') || lc.includes('decresc') || lc === '>' ? 'diminuendo' : 'crescendo';
  }
  return v;
}

function sideFor(desc = {}, item = {}, staff = 1) {
  if (desc.placement === 'below') return 'below';
  if (desc.placement === 'above') return 'above';
  if ([SYMBOL_ATTACHMENT_TYPES.DYNAMIC, SYMBOL_ATTACHMENT_TYPES.EXPRESSION, SYMBOL_ATTACHMENT_TYPES.LYRIC, SYMBOL_ATTACHMENT_TYPES.PEDAL, SYMBOL_ATTACHMENT_TYPES.HAIRPIN].includes(desc.type)) return 'below';
  if (desc.type === SYMBOL_ATTACHMENT_TYPES.ARTICULATION) {
    // MuseScore-like default: articulations live outside the notehead/stem side.
    return item.direction === 'down' ? 'below' : 'above';
  }
  return 'above';
}

function baseFor(desc = {}, item = {}, staff = 1, cfg = {}, ac = DEFAULT_SYMBOL_ATTACHMENT_CONFIG) {
  const noteBox = item.bbox || { x1: n(item.x) - 6, x2: n(item.x) + 6, y1: n(item.y) - 8, y2: n(item.y) + 8 };
  const side = sideFor(desc, item, staff);
  if (side === 'above') {
    const staffTop = staffTopY(staff, cfg);
    const y = Math.min(noteBox.y1 - ac.aboveFirstGap, staffTop - ac.aboveFirstGap);
    return { x: n(desc.x, item.x), y, side };
  }
  const staffBottom = staffBottomY(staff, cfg);
  const y = Math.max(noteBox.y2 + ac.belowFirstGap, staffBottom + ac.belowFirstGap);
  return { x: n(desc.x, item.x), y, side };
}

function descriptorSize(desc = {}, ac = DEFAULT_SYMBOL_ATTACHMENT_CONFIG) {
  switch (desc.type) {
    case SYMBOL_ATTACHMENT_TYPES.ARTICULATION: return { w: ac.articulationWidth, h: 13 };
    case SYMBOL_ATTACHMENT_TYPES.ORNAMENT: return { w: ac.ornamentWidth, h: 13 };
    case SYMBOL_ATTACHMENT_TYPES.FINGERING: return { w: 13, h: 12 };
    case SYMBOL_ATTACHMENT_TYPES.DYNAMIC: return { w: Math.max(ac.dynamicWidth, textWidth(desc.value, 13)), h: 14 };
    case SYMBOL_ATTACHMENT_TYPES.PEDAL: return { w: textWidth(desc.value || 'Ped.', 12), h: 13 };
    case SYMBOL_ATTACHMENT_TYPES.LYRIC: return { w: textWidth(desc.value, 11), h: 12 };
    case SYMBOL_ATTACHMENT_TYPES.EXPRESSION: return { w: textWidth(desc.value, 11), h: 12 };
    case SYMBOL_ATTACHMENT_TYPES.TREMOLO: return { w: 18, h: 18 };
    case SYMBOL_ATTACHMENT_TYPES.ARPEGGIO: return { w: 15, h: Math.max(24, n(desc.height, 26)) };
    case SYMBOL_ATTACHMENT_TYPES.HAIRPIN: return { w: Math.max(ac.hairpinMinWidth, n(desc.width, 50)), h: ac.hairpinHeight };
    default: return { w: textWidth(desc.value || desc.type, 11), h: 13 };
  }
}

function reserveNotes(measureCell = {}, ac = DEFAULT_SYMBOL_ATTACHMENT_CONFIG) {
  // v164: note/rest boxes are not put into the same occupancy set as outside-staff
  // symbols. Earlier lane engines treated the full stem bbox as a hard obstacle,
  // forcing every articulation/ornament into overflow lanes. The base positions
  // are already outside the staff/note bbox; this occupancy set is reserved for
  // symbol-vs-symbol collision only.
  return [];
}

function placeDescriptor(desc = {}, item = {}, staff = 1, cfg = {}, occupied = [], options = {}) {
  const ac = { ...DEFAULT_SYMBOL_ATTACHMENT_CONFIG, ...(options || {}) };
  const base = baseFor(desc, item, staff, cfg, ac);
  const size = descriptorSize(desc, ac);
  const step = base.side === 'above' ? ac.aboveLaneStep : ac.belowLaneStep;
  for (let lane = 0; lane < ac.maxLanes; lane += 1) {
    const y = base.side === 'above' ? base.y - lane * step : base.y + lane * step;
    const b = box(base.x, y, size.w, size.h, desc.type, base.side);
    if (!occupied.some((other) => intersects(b, other, ac.symbolPad))) {
      occupied.push({ ...b, lane, staff, owner: desc.owner, key: desc.key });
      return { x: base.x, y, side: base.side, lane, bbox: b, width: size.w, height: size.h };
    }
  }
  const lane = ac.maxLanes;
  const y = base.side === 'above' ? base.y - lane * step : base.y + lane * step;
  const b = box(base.x, y, size.w, size.h, desc.type, base.side);
  occupied.push({ ...b, lane, staff, owner: desc.owner, key: desc.key });
  return { x: base.x, y, side: base.side, lane, bbox: b, width: size.w, height: size.h, overflow: true };
}

export function buildEventAttachmentDescriptors(item = {}, staff = 1) {
  const ev = item.ev || {};
  const ntn = ev.notation || {};
  const x = n(item.x, 0);
  const descriptors = [];
  const base = { owner: 'event', eventIndex: item.index, eventId: ev.id, staff, x };
  if (ntn.ornament) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.ORNAMENT, key: 'ornament', value: ntn.ornament });
  if (ntn.articulation) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.ARTICULATION, key: 'articulation', value: ntn.articulation });
  if (ntn.fingering) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.FINGERING, key: 'fingering', value: ntn.fingering });
  if (ntn.dynamic) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.DYNAMIC, key: 'dynamic', value: normalizeAttachmentValue('dynamic', ntn.dynamic), placement: 'below' });
  if (ntn.expressionText || ntn.expression) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.EXPRESSION, key: 'expression', value: ntn.expressionText || ntn.expression, placement: 'below' });
  if (ntn.lyric) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.LYRIC, key: 'lyric', value: ntn.lyric, placement: 'below' });
  if (ntn.pedalStart || ntn.pedalStop || ntn.pedalLineStart || ntn.pedalChange) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.PEDAL, key: 'pedal', value: normalizeAttachmentValue('pedal', ntn.pedalStop ? '*' : ntn.pedalChange ? '^' : 'Ped.'), placement: 'below' });
  if (ntn.tremolo) descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.TREMOLO, key: 'tremolo', value: ntn.tremolo });
  if (ntn.arpeggio) {
    const heads = item.heads || [];
    const ys = heads.map((h) => n(h.y, item.y));
    const top = Math.min(...ys, n(item.y, 0));
    const bottom = Math.max(...ys, n(item.y, 0));
    descriptors.push({ ...base, type: SYMBOL_ATTACHMENT_TYPES.ARPEGGIO, key: 'arpeggio', value: ntn.arpeggio, x: x - 18, y1: top, y2: bottom, height: Math.max(24, bottom - top + 16), placement: 'above' });
  }
  return descriptors;
}

export function buildDirectionAttachmentDescriptors(measureCell = {}) {
  const dirs = measureCell.measure?.structure?.paletteDirections || [];
  const out = [];
  for (let idx = 0; idx < dirs.length; idx += 1) {
    const dir = dirs[idx] || {};
    const type = String(dir.type || 'direction');
    const staff = Number(dir.staff) === 2 ? 2 : 1;
    const x = n(measureCell.x0) + Math.max(0, Math.min(1, n(dir.beatRatio, 0))) * n(measureCell.width, 1);
    const placement = dir.placement || (['dynamic', 'pedal', 'hairpin'].includes(type) ? 'below' : 'above');
    const key = type;
    const value = normalizeAttachmentValue(type, dir.value || dir.symbol || dir.label || dir.tempoText || type);
    out.push({ owner: 'direction', directionIndex: idx, directionId: dir.id, type: type === 'hairpin' ? SYMBOL_ATTACHMENT_TYPES.HAIRPIN : type === 'dynamic' ? SYMBOL_ATTACHMENT_TYPES.DYNAMIC : type === 'pedal' ? SYMBOL_ATTACHMENT_TYPES.PEDAL : SYMBOL_ATTACHMENT_TYPES.DIRECTION, key, value, rawType: type, raw: dir, staff, x, placement, width: type === 'hairpin' ? Math.max(38, n(dir.endBeatRatio, 0.55) * n(measureCell.width, 1) - Math.max(0, n(dir.beatRatio, 0)) * n(measureCell.width, 1)) : undefined });
  }
  return out;
}

export function applySymbolAttachmentCollisionToMeasure(measureCell = {}, cfg = {}, options = {}) {
  const occupied = reserveNotes(measureCell, options);
  const placements = [];
  const nextLayout = { 1: [], 2: [] };

  for (const staff of [1, 2]) {
    nextLayout[staff] = (measureCell.layout?.[staff] || []).map((item) => {
      const descriptors = buildEventAttachmentDescriptors(item, staff);
      const anchors = {};
      const lanes = { ...(item.lanes || {}) };
      for (const desc of descriptors) {
        const placed = placeDescriptor(desc, item, staff, cfg, occupied, options);
        const attachment = { ...desc, ...placed, symbolAttachmentVersion: SYMBOL_ATTACHMENT_COLLISION_VERSION };
        placements.push(attachment);
        anchors[desc.key] = attachment;
        lanes[desc.key] = {
          xOffset: placed.x - n(item.x, 0),
          y: placed.y,
          lane: placed.lane,
          side: placed.side,
          bbox: placed.bbox,
          attachment: true
        };
      }
      return { ...item, lanes, attachmentAnchors: anchors };
    });
  }

  const directionPlacements = [];
  const directionDescriptors = buildDirectionAttachmentDescriptors(measureCell);
  for (const desc of directionDescriptors) {
    const pseudo = { x: desc.x, y: desc.placement === 'below' ? staffBottomY(desc.staff, cfg) : staffTopY(desc.staff, cfg), bbox: { x1: desc.x - 8, x2: desc.x + 8, y1: staffTopY(desc.staff, cfg), y2: staffBottomY(desc.staff, cfg) } };
    const placed = placeDescriptor(desc, pseudo, desc.staff, cfg, occupied, options);
    directionPlacements.push({ ...desc, ...placed, symbolAttachmentVersion: SYMBOL_ATTACHMENT_COLLISION_VERSION });
  }

  const all = [...placements, ...directionPlacements];
  let overlaps = 0;
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      if (intersects(all[i].bbox, all[j].bbox, 1)) overlaps += 1;
    }
  }

  return {
    ...measureCell,
    layout: nextLayout,
    symbolPlacements: placements,
    directionPlacements,
    collisionBoxes: occupied,
    symbolAttachmentVersion: SYMBOL_ATTACHMENT_COLLISION_VERSION,
    symbolAttachmentAudit: {
      version: SYMBOL_ATTACHMENT_COLLISION_VERSION,
      eventAttachments: placements.length,
      directionAttachments: directionPlacements.length,
      overlaps,
      overflow: all.filter((p) => p.overflow).length,
      lanes: all.reduce((m, p) => Math.max(m, Number(p.lane || 0)), 0)
    }
  };
}

export function summarizeSymbolAttachmentCollision(measureCell = {}) {
  return measureCell.symbolAttachmentAudit || {
    version: SYMBOL_ATTACHMENT_COLLISION_VERSION,
    eventAttachments: measureCell.symbolPlacements?.length || 0,
    directionAttachments: measureCell.directionPlacements?.length || 0,
    overlaps: 0,
    overflow: 0,
    lanes: 0
  };
}
