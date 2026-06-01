// src/composer/engraving/VoiceBeamTupletEngine.js
// v163 — Voice / Beam / Tuplet Engine Pro
// Owns voice-aware stem direction, beam grouping, secondary beams and tuplet bracket metadata.
// This module is intentionally data-only: renderers consume the returned geometry.

export const VOICE_BEAM_TUPLET_VERSION = 'v163-voice-beam-tuplet-engine-pro';

const BEAMABLE_DURATIONS = new Set(['eighth', 'sixteenth', 'thirtysecond', 'sixtyfourth']);
const BEAM_LEVEL = { eighth: 1, sixteenth: 2, thirtysecond: 3, sixtyfourth: 4 };

function durationId(ev = {}) {
  const raw = String(ev.durationId || ev.duration || 'quarter').toLowerCase().replace(/[\s_-]+/g, '');
  if (raw.includes('64') || raw.includes('sixtyfour')) return 'sixtyfourth';
  if (raw.includes('32') || raw.includes('thirtysecond')) return 'thirtysecond';
  if (raw.includes('16') || raw.includes('sixteenth')) return 'sixteenth';
  if (raw.includes('8') || raw.includes('eighth')) return 'eighth';
  if (raw.includes('half')) return 'half';
  if (raw.includes('whole')) return 'whole';
  if (raw.includes('breve')) return 'breve';
  return 'quarter';
}

export function beamLevelForEvent(ev = {}) {
  return BEAM_LEVEL[durationId(ev)] || 0;
}

export function eventVoice(ev = {}, fallback = 1) {
  const raw = ev.voice ?? ev.notation?.voice ?? fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.min(4, Math.max(1, Math.round(n))) : fallback;
}

export function voiceStemDirection(voice = 1, staff = 1, fallback = 'up') {
  const v = Number(voice || 1);
  if (v === 1) return 'up';
  if (v === 2) return 'down';
  if (v === 3) return Number(staff) === 2 ? 'down' : 'up';
  if (v === 4) return Number(staff) === 2 ? 'up' : 'down';
  return fallback === 'down' ? 'down' : 'up';
}

export function normalizeTimeSignatureForBeaming(timeSignature = '4/4') {
  const parts = String(timeSignature || '4/4').split('/').map((v) => Number(v));
  const num = Number.isFinite(parts[0]) ? parts[0] : 4;
  const den = Number.isFinite(parts[1]) ? parts[1] : 4;
  const measureTicks = Math.round(num * (3840 / den));
  let beatTicks = 960;
  let beamUnitTicks = 960;
  if (den === 8 && num % 3 === 0 && num > 3) {
    beatTicks = 1440; // compound beat: dotted quarter
    beamUnitTicks = 1440;
  } else if (den === 8) {
    beatTicks = 480;
    beamUnitTicks = num === 3 ? 1440 : 960;
  } else if (den === 2) {
    beatTicks = 1920;
    beamUnitTicks = 1920;
  } else if (den === 16) {
    beatTicks = 240;
    beamUnitTicks = num % 3 === 0 ? 720 : 960;
  }
  return { num, den, measureTicks, beatTicks, beamUnitTicks };
}

function stemFromHeads(heads = [], direction = 'up', cfg = {}) {
  if (!heads.length) return null;
  const xs = heads.map((h) => Number(h.noteX ?? h.x ?? 0));
  const ys = heads.map((h) => Number(h.y ?? 0));
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const staffSpace = Number(cfg.lineGap || cfg.staffSpace || 7.2);
  const stemLength = Number(cfg.stemLength || staffSpace * 3.05);
  const stemOffset = Number(cfg.stemOffsetX || staffSpace * 0.54);
  const headX = direction === 'up' ? Math.max(...xs) : Math.min(...xs);
  const stemX = headX + (direction === 'up' ? stemOffset : -stemOffset);
  return direction === 'up'
    ? { stemX, y1: bottom + staffSpace * 0.18, y2: top - stemLength, direction }
    : { stemX, y1: top - staffSpace * 0.18, y2: bottom + stemLength, direction };
}

function updateBBoxForStem(item = {}) {
  const stem = item.stem;
  if (!stem || !item.bbox) return item;
  return {
    ...item,
    bbox: {
      ...item.bbox,
      x1: Math.min(item.bbox.x1, stem.stemX - 2),
      x2: Math.max(item.bbox.x2, stem.stemX + 2),
      y1: Math.min(item.bbox.y1, stem.y1, stem.y2),
      y2: Math.max(item.bbox.y2, stem.y1, stem.y2)
    }
  };
}

export function applyVoiceDirections(layout = [], staff = 1, cfg = {}) {
  return (layout || []).map((item, index) => {
    const ev = item.ev || {};
    const voice = eventVoice(ev, item.voice || 1);
    if (ev.rest) return { ...item, voice, voiceRole: voice === 1 ? 'upper-rest' : 'lower-rest' };
    const direction = voiceStemDirection(voice, staff, item.direction || 'up');
    const stem = item.stem ? stemFromHeads(item.heads || [], direction, cfg) : item.stem;
    const next = {
      ...item,
      index,
      voice,
      direction,
      stem,
      voiceRole: voice === 1 ? 'upper' : voice === 2 ? 'lower' : `voice-${voice}`
    };
    return updateBBoxForStem(next);
  });
}

function itemBeamUnit(item = {}, sig) {
  const tick = Number(item.startTick || 0);
  return Math.floor(tick / Math.max(1, sig.beamUnitTicks));
}

function canBeam(item = {}) {
  const ev = item.ev || {};
  return !ev.rest && BEAMABLE_DURATIONS.has(durationId(ev)) && beamLevelForEvent(ev) > 0;
}

function stemEnd(item = {}, direction = 'up') {
  const s = item.stem || {};
  return Number.isFinite(s.y2) ? s.y2 : (direction === 'up' ? Number(item.y || 0) - 22 : Number(item.y || 0) + 22);
}

function stemX(item = {}, direction = 'up') {
  const s = item.stem || {};
  return Number.isFinite(s.stemX) ? s.stemX : Number(item.x || 0) + (direction === 'up' ? 4 : -4);
}

function buildGroupGeometry(group = {}, cfg = {}) {
  const items = group.items || [];
  const first = items[0];
  const last = items[items.length - 1];
  const direction = group.direction || 'up';
  const x1 = stemX(first, direction);
  const x2 = stemX(last, direction);
  const rawY1 = stemEnd(first, direction);
  const rawY2 = stemEnd(last, direction);
  const maxSlope = Math.max(0.02, Number(cfg.beamMaxSlope || 0.08));
  const dx = Math.max(1, Math.abs(x2 - x1));
  const dy = Math.max(-dx * maxSlope, Math.min(dx * maxSlope, rawY2 - rawY1));
  const y1 = rawY1;
  const y2 = rawY1 + dy;
  const levels = Math.max(1, Math.min(...items.map((it) => beamLevelForEvent(it.ev || {}))));
  const beamGap = Number(cfg.beamGap || 4.0);
  const segments = [];
  for (let level = 1; level <= levels; level += 1) {
    const offset = direction === 'up' ? (level - 1) * beamGap : -(level - 1) * beamGap;
    segments.push({ level, x1, x2, y1: y1 + offset, y2: y2 + offset, full: true });
  }
  // Secondary partial beams for 16th/32nd/64th notes, split at duration changes.
  const maxLevel = Math.max(...items.map((it) => beamLevelForEvent(it.ev || {})));
  for (let level = levels + 1; level <= maxLevel; level += 1) {
    for (let i = 0; i < items.length; i += 1) {
      const current = items[i];
      if (beamLevelForEvent(current.ev || {}) < level) continue;
      const prev = items[i - 1];
      const next = items[i + 1];
      const pairNext = next && beamLevelForEvent(next.ev || {}) >= level;
      const pairPrev = prev && beamLevelForEvent(prev.ev || {}) >= level;
      let sx1 = stemX(current, direction);
      let sx2 = sx1 + (direction === 'up' ? 14 : -14);
      if (pairNext) sx2 = stemX(next, direction);
      else if (pairPrev) { sx2 = sx1; sx1 = stemX(prev, direction); }
      const t1 = (sx1 - x1) / Math.max(1, x2 - x1);
      const t2 = (sx2 - x1) / Math.max(1, x2 - x1);
      const oy = direction === 'up' ? (level - 1) * beamGap : -(level - 1) * beamGap;
      segments.push({
        level,
        x1: sx1,
        x2: sx2,
        y1: y1 + (y2 - y1) * t1 + oy,
        y2: y1 + (y2 - y1) * t2 + oy,
        full: pairNext || pairPrev
      });
      if (pairNext) i += 1;
    }
  }
  return { ...group, x1, x2, y1, y2, beamCount: levels, segments };
}

export function buildVoiceAwareBeamGroups(layout = [], staff = 1, cfg = {}, timeSignature = '4/4') {
  const sig = normalizeTimeSignatureForBeaming(timeSignature);
  const byVoice = new Map();
  for (const item of (layout || [])) {
    if (!canBeam(item)) continue;
    const voice = eventVoice(item.ev || {}, item.voice || 1);
    if (!byVoice.has(voice)) byVoice.set(voice, []);
    byVoice.get(voice).push(item);
  }
  const groups = [];
  for (const [voice, voiceItems] of byVoice.entries()) {
    const sorted = [...voiceItems].sort((a, b) => (a.startTick - b.startTick) || (a.index - b.index));
    let current = null;
    const close = () => {
      if (current?.items?.length >= 2) groups.push(buildGroupGeometry(current, cfg));
      current = null;
    };
    for (const item of sorted) {
      const unit = itemBeamUnit(item, sig);
      const direction = item.direction || voiceStemDirection(voice, staff, 'up');
      const level = beamLevelForEvent(item.ev || {});
      const previous = current?.items?.[current.items.length - 1];
      const tickGap = previous ? Number(item.startTick || 0) - Number(previous.startTick || 0) : 0;
      const shouldStart = !current
        || current.unit !== unit
        || current.direction !== direction
        || Math.abs(Number(item.x || 0) - Number(previous?.x || 0)) > Number(cfg.maxBeamGroupDistance || 122)
        || tickGap > sig.beamUnitTicks;
      if (shouldStart) close();
      if (!current) current = { staff, voice, unit, direction, beamLevel: level, items: [item] };
      else {
        current.items.push(item);
        current.beamLevel = Math.min(current.beamLevel, level);
      }
    }
    close();
  }
  return groups.sort((a, b) => (a.voice - b.voice) || (a.x1 - b.x1));
}

function markItemsBeamed(layout = [], groups = []) {
  const ids = new Set();
  groups.forEach((g) => g.items.forEach((it) => ids.add(it.index)));
  return layout.map((it) => ids.has(it.index) ? { ...it, beamed: true } : { ...it, beamed: false });
}

function tupletSignature(ev = {}) {
  const n = ev.notation || {};
  const raw = ev.tuplet || n.tuplet || n.tupletActual || n.tupletNumber || '';
  if (raw) {
    if (typeof raw === 'object') {
      const actual = Number(raw.actual || raw.actualNotes || raw.number || 3);
      const normal = Number(raw.normal || raw.normalNotes || 2);
      return { actual: actual || 3, normal: normal || 2, label: String(raw.label || actual || 3) };
    }
    const num = Number(String(raw).match(/\d+/)?.[0] || 3);
    return { actual: num, normal: num === 3 ? 2 : Math.max(1, num - 1), label: String(num) };
  }
  const d = String(ev.durationId || '').toLowerCase();
  if (d.includes('triplet')) return { actual: 3, normal: 2, label: '3' };
  return null;
}

export function buildTupletGroups(layout = [], staff = 1, cfg = {}) {
  const items = [...(layout || [])].sort((a, b) => (a.startTick - b.startTick) || (a.voice - b.voice) || (a.index - b.index));
  const out = [];
  let cur = null;
  const flush = () => {
    if (!cur) return;
    if (cur.items.length >= 2) {
      const first = cur.items[0];
      const last = cur.items[cur.items.length - 1];
      const up = cur.direction === 'up';
      const minY = Math.min(...cur.items.map((it) => Number(it.bbox?.y1 ?? it.y ?? 0)));
      const maxY = Math.max(...cur.items.map((it) => Number(it.bbox?.y2 ?? it.y ?? 0)));
      const y = up ? minY - Number(cfg.tupletBracketGap || 16) : maxY + Number(cfg.tupletBracketGap || 16);
      out.push({
        staff,
        voice: cur.voice,
        label: cur.sig.label,
        actual: cur.sig.actual,
        normal: cur.sig.normal,
        x1: Number(first.bbox?.x1 ?? first.x) - 4,
        x2: Number(last.bbox?.x2 ?? last.x) + 4,
        y,
        direction: cur.direction,
        items: cur.items.map((it) => it.index)
      });
    }
    cur = null;
  };
  for (const item of items) {
    const sig = tupletSignature(item.ev || {});
    const voice = eventVoice(item.ev || {}, item.voice || 1);
    if (!sig) { flush(); continue; }
    const direction = item.direction || voiceStemDirection(voice, staff, 'up');
    if (!cur || cur.voice !== voice || cur.sig.label !== sig.label || cur.items.length >= sig.actual || Number(item.startTick || 0) - Number(cur.items[cur.items.length - 1]?.startTick || 0) > Number(cfg.tupletMaxTickGap || 720)) flush();
    if (!cur) cur = { staff, voice, sig, direction, items: [item] };
    else cur.items.push(item);
    if (cur.items.length >= sig.actual) flush();
  }
  flush();
  return out;
}

export function applyVoiceBeamTupletToMeasure(measureCell = {}, cfg = {}, timeSignature = '4/4') {
  const layout = measureCell.layout || {};
  const nextLayout = { 1: [], 2: [] };
  const beams = { 1: [], 2: [] };
  const tuplets = { 1: [], 2: [] };
  const audit = { voices: {}, beamGroups: 0, tuplets: 0, forcedStemDirections: 0 };
  for (const staff of [1, 2]) {
    const withVoices = applyVoiceDirections(layout[staff] || [], staff, cfg);
    const beamGroups = buildVoiceAwareBeamGroups(withVoices, staff, cfg, timeSignature);
    const marked = markItemsBeamed(withVoices, beamGroups);
    const tupletGroups = buildTupletGroups(marked, staff, cfg);
    nextLayout[staff] = marked;
    beams[staff] = beamGroups;
    tuplets[staff] = tupletGroups;
    for (const it of marked) audit.voices[it.voice] = (audit.voices[it.voice] || 0) + 1;
    audit.beamGroups += beamGroups.length;
    audit.tuplets += tupletGroups.length;
    audit.forcedStemDirections += marked.filter((it) => !it.ev?.rest && ((it.voice === 1 && it.direction === 'up') || (it.voice === 2 && it.direction === 'down'))).length;
  }
  return {
    ...measureCell,
    layout: nextLayout,
    beams,
    tuplets,
    voiceBeamTupletAudit: audit,
    voiceBeamTupletEngine: VOICE_BEAM_TUPLET_VERSION
  };
}
