// v169 — Playback Sync With Engraving Pro
// Deterministic mapping from playback events to engraved note/chord/rest positions.
// The engine is intentionally renderer-agnostic: it consumes buildScoreLayout() output
// plus buildPlaybackSemanticPlan() output and emits cursor/highlight/keyframe data.

import { buildPlaybackSemanticPlan } from '../ComposerPlaybackSemantics.js';
import { buildScoreLayout, ENGRAVING_DEFAULTS } from '../ComposerEngravingEngine.js';

export const PLAYBACK_SYNC_ENGRAVING_VERSION = 'v169-playback-sync-with-engraving-pro';

function keyFor(measureIndex, staff, eventId) {
  return `${Number(measureIndex)}:${Number(staff)}:${eventId || ''}`;
}

function bboxUnion(boxes = []) {
  const clean = boxes.filter(Boolean);
  if (!clean.length) return null;
  const x1 = Math.min(...clean.map((b) => Number(b.x1 ?? b.x ?? 0)));
  const y1 = Math.min(...clean.map((b) => Number(b.y1 ?? b.y ?? 0)));
  const x2 = Math.max(...clean.map((b) => Number(b.x2 ?? ((b.x ?? 0) + (b.width ?? 0)))));
  const y2 = Math.max(...clean.map((b) => Number(b.y2 ?? ((b.y ?? 0) + (b.height ?? 0)))));
  return { x1, y1, x2, y2, x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
}

function itemHighlightBox(item = {}) {
  const boxes = [];
  if (item.bbox) boxes.push(item.bbox);
  for (const head of item.heads || []) {
    boxes.push({ x1: head.noteX - 6, y1: head.y - 5, x2: head.noteX + 7, y2: head.y + 5 });
  }
  if (item.stem) {
    boxes.push({ x1: item.stem.stemX - 2, y1: Math.min(item.stem.y1, item.stem.y2), x2: item.stem.stemX + 2, y2: Math.max(item.stem.y1, item.stem.y2) });
  }
  if (!boxes.length) boxes.push({ x1: item.x - 7, y1: item.y - 9, x2: item.x + 7, y2: item.y + 9 });
  const box = bboxUnion(boxes);
  return box ? { ...box, padding: 5 } : null;
}

export function buildEngravingEventIndex(scoreLayout = {}) {
  const byEventId = new Map();
  const byMeasureStaffTick = new Map();
  const timeline = [];

  for (const system of scoreLayout.systems || []) {
    for (const measure of system.measures || []) {
      for (const staff of [1, 2]) {
        for (const item of measure.layout?.[staff] || []) {
          const ev = item.ev || {};
          const id = ev.id || item.id || `${measure.measureIndex}-${staff}-${item.index}`;
          const entry = {
            id,
            eventId: id,
            measureIndex: measure.measureIndex,
            staff,
            voice: ev.voice || 1,
            tick: Number(ev.tick ?? item.startTick ?? 0),
            startTick: Number(item.startTick ?? ev.tick ?? 0),
            endTick: Number(item.endTick ?? ((ev.tick || 0) + (ev.duration || 0))),
            x: Number(item.x || 0),
            y: Number(item.y || 0),
            systemIndex: system.index,
            systemY: Number(system.y || 0),
            measureX0: measure.x0,
            measureX1: measure.x1,
            measureWidth: measure.width,
            highlightBox: itemHighlightBox(item),
            pitches: ev.pitches || [],
            rest: !!ev.rest,
            durationId: ev.durationId || item.normalizedDurationId || 'quarter'
          };
          byEventId.set(keyFor(measure.measureIndex, staff, id), entry);
          const tickKey = `${measure.measureIndex}:${staff}:${entry.startTick}`;
          if (!byMeasureStaffTick.has(tickKey)) byMeasureStaffTick.set(tickKey, []);
          byMeasureStaffTick.get(tickKey).push(entry);
          timeline.push(entry);
        }
      }
    }
  }
  timeline.sort((a, b) => (a.measureIndex - b.measureIndex) || (a.startTick - b.startTick) || (a.staff - b.staff) || (a.voice - b.voice));
  return { byEventId, byMeasureStaffTick, timeline };
}

function matchPlaybackEvent(pb = {}, index) {
  const staff = Number(pb.staff || 1);
  const direct = index.byEventId.get(keyFor(pb.measureIndex, staff, pb.id));
  if (direct) return direct;
  const candidates = (index.timeline || []).filter((entry) => entry.measureIndex === pb.measureIndex && entry.staff === staff && !entry.rest);
  if (!candidates.length) return null;
  // Match by pitch set first, then nearest timeline order.
  const pitchSig = (pb.pitches || []).slice().sort((a, b) => a - b).join(',');
  const pitchMatch = candidates.find((entry) => (entry.pitches || []).slice().sort((a, b) => a - b).join(',') === pitchSig);
  return pitchMatch || candidates[0];
}

export function buildPlaybackEngravingSync(state = {}, options = {}) {
  const scoreLayout = options.scoreLayout || buildScoreLayout(state, options.engravingConfig || ENGRAVING_DEFAULTS);
  const playbackPlan = options.playbackPlan || buildPlaybackSemanticPlan(state, options.playbackOptions || {});
  const index = buildEngravingEventIndex(scoreLayout);
  const keyframes = [];
  const missing = [];

  for (const event of playbackPlan.events || []) {
    const engraved = matchPlaybackEvent(event, index);
    if (!engraved) {
      missing.push({ id: event.id, measureIndex: event.measureIndex, staff: event.staff, atMs: event.atMs });
      continue;
    }
    keyframes.push({
      id: `sync-${keyframes.length}`,
      eventId: event.id,
      measureIndex: event.measureIndex,
      pass: event.pass || 1,
      staff: event.staff,
      voice: event.voice || engraved.voice || 1,
      atMs: event.atMs,
      offMs: event.offMs,
      durationMs: event.durationMs,
      x: engraved.x,
      y: engraved.y,
      systemIndex: engraved.systemIndex,
      cursor: {
        x1: engraved.x,
        y1: Math.min(52, engraved.y - 48),
        x2: engraved.x,
        y2: Math.max(130, engraved.y + 48),
        measureIndex: engraved.measureIndex,
        staff: engraved.staff
      },
      highlightBox: engraved.highlightBox,
      pitches: event.pitches || [],
      velocity: event.velocity,
      dynamic: event.dynamic || '',
      articulation: event.articulation || '',
      waterfall: event.waterfall,
      keyboard88: event.keyboard88
    });
  }

  keyframes.sort((a, b) => (a.atMs - b.atMs) || (a.staff - b.staff));
  const cursorTrack = collapseCursorTrack(keyframes);
  const measureTrack = buildMeasurePlaybackTrack(playbackPlan.order || [], keyframes);
  return {
    version: PLAYBACK_SYNC_ENGRAVING_VERSION,
    playbackVersion: playbackPlan.version,
    scoreLayoutVersion: scoreLayout.version,
    keyframes,
    cursorTrack,
    measureTrack,
    highlightTrack: keyframes.map((k) => ({ atMs: k.atMs, offMs: k.offMs, box: k.highlightBox, eventId: k.eventId })),
    waterfallEvents: playbackPlan.waterfallEvents || [],
    keyboard88Events: playbackPlan.keyboard88Events || [],
    metronome: playbackPlan.metronome || [],
    audit: {
      ok: missing.length === 0,
      playbackEvents: (playbackPlan.events || []).length,
      mappedEvents: keyframes.length,
      missingEvents: missing.length,
      missing,
      monotonic: keyframes.every((k, i) => i === 0 || k.atMs >= keyframes[i - 1].atMs),
      hasCursorTrack: cursorTrack.length > 0,
      hasHighlightTrack: keyframes.length > 0
    }
  };
}

export function collapseCursorTrack(keyframes = []) {
  const track = [];
  for (const k of keyframes) {
    const last = track[track.length - 1];
    if (last && last.atMs === k.atMs && last.measureIndex === k.measureIndex) {
      last.x = Math.min(last.x, k.x);
      last.boxes.push(k.highlightBox);
      continue;
    }
    track.push({
      atMs: k.atMs,
      offMs: k.offMs,
      x: k.x,
      y1: k.cursor.y1,
      y2: k.cursor.y2,
      systemIndex: k.systemIndex,
      measureIndex: k.measureIndex,
      boxes: [k.highlightBox]
    });
  }
  return track;
}

export function buildMeasurePlaybackTrack(order = [], keyframes = []) {
  return order.map((item, index) => {
    const frames = keyframes.filter((k) => k.measureIndex === item.measureIndex && Number(k.pass || 1) === Number(item.pass || 1));
    return {
      index,
      measureIndex: item.measureIndex,
      pass: item.pass || 1,
      reason: item.reason || 'linear',
      startMs: frames.length ? Math.min(...frames.map((f) => f.atMs)) : null,
      endMs: frames.length ? Math.max(...frames.map((f) => f.offMs || f.atMs)) : null,
      eventCount: frames.length
    };
  });
}

export function frameAtTime(sync = {}, atMs = 0) {
  const t = Number(atMs || 0);
  const frames = sync.keyframes || [];
  let current = null;
  for (const frame of frames) {
    if (frame.atMs <= t) current = frame;
    if (frame.atMs > t) break;
  }
  return current;
}
