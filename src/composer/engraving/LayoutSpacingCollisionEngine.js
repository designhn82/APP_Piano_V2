// src/composer/engraving/LayoutSpacingCollisionEngine.js
// v162 — Full Engraving Layout / Spacing / Collision Engine Pro
// This module owns system breaking, measure width allocation, cross-staff tick alignment,
// and final collision-safe horizontal reflow. It deliberately avoids UI/CSS fixes.

export const LAYOUT_SPACING_COLLISION_VERSION = 'v176.2-stable-edit-grid-spacing-collision-reset';

const SHORT_DURATIONS = new Set(['eighth', 'sixteenth', 'thirtysecond', 'sixtyfourth']);
const VERY_SHORT_DURATIONS = new Set(['sixteenth', 'thirtysecond', 'sixtyfourth']);

function normalizeDurationId(durationId = 'quarter') {
  const d = String(durationId || 'quarter').toLowerCase().replace(/[-_\s]/g, '');
  if (d.includes('64') || d.includes('sixtyfour')) return 'sixtyfourth';
  if (d.includes('32') || d.includes('thirtysecond')) return 'thirtysecond';
  if (d.includes('16') || d.includes('sixteenth')) return 'sixteenth';
  if (d.includes('8') || d.includes('eighth')) return 'eighth';
  if (d.includes('half')) return 'half';
  if (d.includes('whole')) return 'whole';
  if (d.includes('breve')) return 'breve';
  return 'quarter';
}

function eventList(cell = {}) {
  return [ ...(cell?.events?.[1] || []), ...(cell?.events?.[2] || []) ];
}

function eventComplexity(ev = {}) {
  const d = normalizeDurationId(ev.durationId || 'quarter');
  const chord = Math.max(0, (ev.pitches?.length || 1) - 1);
  const notation = ev.notation || {};
  let c = ev.rest ? 0.62 : 1.0;
  if (d === 'breve' || d === 'whole') c += 0.20;
  if (d === 'half') c += 0.34;
  if (d === 'quarter') c += 0.64;
  if (d === 'eighth') c += 0.92;
  if (d === 'sixteenth') c += 1.22;
  if (d === 'thirtysecond') c += 1.55;
  if (d === 'sixtyfourth') c += 1.90;
  c += chord * 0.72;
  if (notation.accidental || ev.accidental) c += 0.58;
  if (notation.dots || ev.dots) c += 0.28 * Number(notation.dots || ev.dots || 1);
  if (notation.articulation) c += 0.22;
  if (notation.ornament) c += 0.42;
  if (notation.dynamic) c += 0.38;
  if (notation.lyric) c += 0.54;
  if (notation.grace || notation.cue) c += 0.26;
  return c;
}

export function measureEngravingComplexity(cell = {}) {
  const events = eventList(cell);
  const e1 = cell?.events?.[1]?.length || 0;
  const e2 = cell?.events?.[2]?.length || 0;
  const tickSlots = new Set(events.map((ev) => Number.isFinite(ev.tick) ? Number(ev.tick) : -1));
  const shortCount = events.filter((ev) => SHORT_DURATIONS.has(normalizeDurationId(ev.durationId))).length;
  const veryShortCount = events.filter((ev) => VERY_SHORT_DURATIONS.has(normalizeDurationId(ev.durationId))).length;
  const chordLoad = events.reduce((sum, ev) => sum + Math.max(0, (ev.pitches?.length || 1) - 1), 0);
  const notationLoad = events.reduce((sum, ev) => {
    const n = ev.notation || {};
    return sum + (n.accidental || ev.accidental ? 1 : 0) + (n.articulation ? 0.45 : 0) + (n.dynamic ? 0.55 : 0) + (n.ornament ? 0.65 : 0) + (n.lyric ? 0.95 : 0);
  }, 0);
  const weighted = events.reduce((sum, ev) => sum + eventComplexity(ev), 0);
  return {
    events: events.length,
    staffEvents: { 1: e1, 2: e2 },
    tickSlots: tickSlots.size,
    shortCount,
    veryShortCount,
    chordLoad,
    notationLoad,
    weighted,
    density: weighted + tickSlots.size * 0.52 + shortCount * 0.34 + veryShortCount * 0.44 + chordLoad * 0.42 + notationLoad * 0.55
  };
}

export function splitSystemsByLayoutComplexity(measures = [], cfg = {}) {
  const out = [];
  const maxMeasures = Math.max(1, Number(cfg.editMeasuresPerSystem || cfg.maxMeasuresPerSystem || cfg.systemMeasures || 4));
  const stableEdit = cfg.stableEditLayout !== false;
  let row = [];
  const flush = () => { if (row.length) out.push(row); row = []; };

  for (const m of measures) {
    const structure = m?.measure?.structure || m?.structure || {};
    if (row.length && (structure.systemBreak || structure.pageBreak)) flush();

    // v176.2: In edit mode, never reflow a normal bar into a one-measure system just
    // because the user added a few notes. That was the cause of barlines jumping wide
    // and palette hit-testing becoming wrong. Only explicit breaks or very extreme
    // imported bars may stand alone.
    if (!stableEdit) {
      const cx = measureEngravingComplexity(m);
      const idealDensity = Math.max(7, Number(cfg.idealSystemDensity || 10.8));
      const maxDensity = Math.max(8, Number(cfg.maxSystemDensity || 13.5));
      const soloThreshold = Math.max(9, Number(cfg.denseMeasureSoloThreshold || 11.6));
      if (cx.density >= soloThreshold || cx.events >= Number(cfg.denseMeasureEventCount || 48)) {
        flush();
        out.push([m]);
        continue;
      }
      if (row.length >= maxMeasures || (row.length && row.reduce((sum, r) => sum + measureEngravingComplexity(r).density, 0) + cx.density > maxDensity && cx.density > idealDensity)) flush();
      row.push(m);
      continue;
    }

    row.push(m);
    if (row.length >= maxMeasures) flush();
  }
  flush();
  return out;
}

export function buildSystemMeasureWidthPlan(system = [], cfg = {}) {
  const left = Number(cfg.staffLeft || 104);
  const right = Number(cfg.staffRight || 1068);
  const total = Math.max(1, right - left);
  const stableEdit = cfg.stableEditLayout !== false;
  const slotCount = stableEdit
    ? Math.max(1, Number(cfg.editMeasuresPerSystem || cfg.maxMeasuresPerSystem || 4))
    : Math.max(1, system.length);
  const complexities = system.map(measureEngravingComplexity);

  // v176.2 stable edit grid: normal editing must keep measure columns stable.
  // This makes palette hit-test, barlines and note insertion deterministic while the
  // user is entering notes, like MuseScore's stable edit grid.
  if (stableEdit) {
    const slotW = total / slotCount;
    return system.map((_, index) => ({
      index,
      x0: left + index * slotW,
      x1: left + (index + 1) * slotW,
      width: slotW,
      weight: 1,
      stableGrid: true,
      slotCount,
      complexity: complexities[index]
    }));
  }

  const weights = complexities.map((cx, i) => {
    const firstMeasureTax = i === 0 ? 0.42 : 0;
    return Math.max(0.82, 1 + firstMeasureTax + cx.density * 0.075 + cx.chordLoad * 0.045 + cx.notationLoad * 0.035);
  });
  const sum = Math.max(1, weights.reduce((a, b) => a + b, 0));
  let cursor = left;
  const raw = weights.map((w, index) => {
    const width = total * (w / sum);
    const item = { index, x0: cursor, x1: cursor + width, width, weight: w, complexity: complexities[index] };
    cursor += width;
    return item;
  });

  const minWidth = Math.min(total, Number(cfg.minMeasureWidth || 172));
  if (raw.length > 1) {
    let deficit = 0;
    raw.forEach((item) => {
      if (item.width < minWidth) {
        deficit += minWidth - item.width;
        item.width = minWidth;
      }
    });
    if (deficit > 0) {
      const flexible = raw.filter((item) => item.width > minWidth + 8);
      const flexTotal = flexible.reduce((sum, item) => sum + (item.width - minWidth), 0);
      if (flexTotal > 0) flexible.forEach((item) => { item.width -= deficit * ((item.width - minWidth) / flexTotal); });
    }
    cursor = left;
    raw.forEach((item) => { item.x0 = cursor; item.x1 = cursor + item.width; cursor = item.x1; });
    const scale = total / Math.max(1, raw[raw.length - 1].x1 - left);
    cursor = left;
    raw.forEach((item) => { item.width *= scale; item.x0 = cursor; item.x1 = cursor + item.width; cursor = item.x1; });
  }
  return raw;
}

function shiftBox(box, dx) {
  if (!box) return box;
  return { ...box, x1: box.x1 + dx, x2: box.x2 + dx };
}

export function shiftRenderItemX(item = {}, targetX = 0) {
  const dx = Number(targetX || 0) - Number(item.x || 0);
  if (!Number.isFinite(dx) || Math.abs(dx) < 0.001) return item;
  const shifted = {
    ...item,
    x: Number(item.x || 0) + dx,
    heads: (item.heads || []).map((h) => ({ ...h, noteX: h.noteX + dx, accidentalX: h.accidentalX + dx })),
    stem: item.stem ? { ...item.stem, stemX: item.stem.stemX + dx } : item.stem,
    dots: (item.dots || []).map((d) => ({ ...d, x: d.x + dx })),
    bbox: shiftBox(item.bbox, dx),
    lanes: Object.fromEntries(Object.entries(item.lanes || {}).map(([k, v]) => [k, { ...v, xOffset: Number(v.xOffset || 0) }]))
  };
  // Existing flag path geometry is tied to the old stem x. Drop it so renderer computes fallback from current stem.
  if (shifted.flagPaths) shifted.flagPaths = [];
  return shifted;
}

function requiredHorizontalGap(a = {}, b = {}, cfg = {}) {
  const ax2 = a.bbox?.x2 ?? (a.x + 10);
  const bx1 = b.bbox?.x1 ?? (b.x - 10);
  const base = Number(cfg.interEventCollisionPadding || 5.5);
  const accidental = (a.heads || []).some((h) => h.accidental) || (b.heads || []).some((h) => h.accidental) ? 4.5 : 0;
  const chord = Math.max((a.heads?.length || 1), (b.heads?.length || 1)) > 1 ? 3.5 : 0;
  return Math.max(Number(cfg.minEventGap || 22), (ax2 - (a.x || 0)) + ((b.x || 0) - bx1) + base + accidental + chord);
}

function reflowStaff(items = [], measureX = 0, measureW = 100, cfg = {}) {
  if (!items.length) return items;
  const left = measureX + Number(cfg.edgePadding || 30);
  const right = measureX + measureW - Number(cfg.edgePadding || 30);
  const sorted = [...items].sort((a, b) => (a.startTick - b.startTick) || (a.index - b.index));
  let out = sorted.map((it) => ({ ...it }));
  out[0] = shiftRenderItemX(out[0], Math.max(left, out[0].x));
  for (let i = 1; i < out.length; i += 1) {
    const prev = out[i - 1];
    const needed = requiredHorizontalGap(prev, out[i], cfg);
    if (out[i].x < prev.x + needed) out[i] = shiftRenderItemX(out[i], prev.x + needed);
  }
  const last = out[out.length - 1];
  const overflow = (last.bbox?.x2 ?? last.x) - right;
  if (overflow > 0 && out.length > 1) {
    const origin = out[0].x;
    const currentSpan = Math.max(1, last.x - origin);
    const targetSpan = Math.max(1, right - origin - 8);
    const compression = Math.max(Number(cfg.maxHorizontalCompression || 0.78), Math.min(1, targetSpan / currentSpan));
    out = out.map((it) => shiftRenderItemX(it, origin + (it.x - origin) * compression));
    const newLast = out[out.length - 1];
    const overflow2 = (newLast.bbox?.x2 ?? newLast.x) - right;
    if (overflow2 > 0) out = out.map((it) => shiftRenderItemX(it, it.x - overflow2));
  }
  if ((out[0].bbox?.x1 ?? out[0].x) < left) {
    const dx = left - (out[0].bbox?.x1 ?? out[0].x);
    out = out.map((it) => shiftRenderItemX(it, it.x + dx));
  }

  // v176.2 final safety: after large notation scaling, a rhythmically overloaded edit
  // measure may still not have enough horizontal room for all collision padding. Do not
  // let notes spill into the next measure and destroy barline/palette hit-testing. Fit
  // them back into the real measure bounds, accepting tighter spacing rather than
  // changing the system structure while the user is editing.
  const finalLast = out[out.length - 1];
  const finalOverflow = (finalLast?.bbox?.x2 ?? finalLast?.x ?? 0) - right;
  if (finalOverflow > 0 && out.length > 1) {
    const available = Math.max(1, right - left);
    const step = available / Math.max(1, out.length - 1);
    out = out.map((it, idx) => {
      const preferred = left + idx * step;
      const tickRatio = Number.isFinite(it.startTick) && Number.isFinite(it.measureTicks) && it.measureTicks > 0
        ? Math.max(0, Math.min(1, it.startTick / it.measureTicks))
        : idx / Math.max(1, out.length - 1);
      const target = left + (preferred - left) * 0.58 + (left + tickRatio * available - left) * 0.42;
      return shiftRenderItemX(it, Math.max(left, Math.min(right, target)));
    });
  }
  return items.map((item) => out.find((it) => it.index === item.index) || item);
}

export function alignGrandStaffByTick(layoutByStaff = {}, measureX = 0, measureW = 100, cfg = {}) {
  let s1 = [...(layoutByStaff[1] || [])];
  let s2 = [...(layoutByStaff[2] || [])];
  const tickMap = new Map();
  for (const staff of [1, 2]) {
    for (const item of (staff === 1 ? s1 : s2)) {
      const key = String(Number(item.startTick || 0));
      if (!tickMap.has(key)) tickMap.set(key, []);
      tickMap.get(key).push({ staff, item });
    }
  }
  for (const entries of tickMap.values()) {
    if (entries.length < 2) continue;
    const target = Math.max(...entries.map((e) => Number(e.item.x || 0)));
    entries.forEach(({ staff, item }) => {
      if (Math.abs(item.x - target) < 0.5) return;
      if (staff === 1) s1 = s1.map((it) => it.index === item.index ? shiftRenderItemX(it, target) : it);
      if (staff === 2) s2 = s2.map((it) => it.index === item.index ? shiftRenderItemX(it, target) : it);
    });
  }
  s1 = reflowStaff(s1, measureX, measureW, cfg);
  s2 = reflowStaff(s2, measureX, measureW, cfg);
  return { 1: s1, 2: s2 };
}

function intersects(a, b, pad = 0) {
  if (!a || !b) return false;
  return !(a.x2 + pad < b.x1 || b.x2 + pad < a.x1 || a.y2 + pad < b.y1 || b.y2 + pad < a.y1);
}

export function summarizeMeasureCollisions(measureCell = {}, cfg = {}) {
  const items = [ ...(measureCell.layout?.[1] || []), ...(measureCell.layout?.[2] || []) ];
  const boxes = items.map((it) => ({ ...it.bbox, owner: it.ev?.id || `${it.staff}:${it.index}` })).filter((b) => Number.isFinite(b.x1));
  const collisions = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      // Treble and bass boxes may overlap horizontally; only flag real box intersections.
      if (intersects(boxes[i], boxes[j], Number(cfg.collisionAuditPadding || 1.5))) collisions.push([boxes[i].owner, boxes[j].owner]);
    }
  }
  return {
    noteBoxes: boxes.length,
    noteCollisions: collisions.length,
    collisionPairs: collisions,
    density: measureEngravingComplexity({ events: { 1: measureCell.layout?.[1]?.map((it) => it.ev) || [], 2: measureCell.layout?.[2]?.map((it) => it.ev) || [] } }).density
  };
}
