import { ONSET_TOLERANCE_TICKS } from "../constants.js";

export function buildOnsetEvents(notes, tolerance = ONSET_TOLERANCE_TICKS) {
  const bucket = new Map();

  for (const note of notes) {
    if (note.rest || note.pitch <= 0) continue;

    const existing = [...bucket.keys()].find((k) => Math.abs(k - note.start) <= tolerance);
    const key = existing ?? Math.round(note.start);

    if (!bucket.has(key)) bucket.set(key, []);
    bucket.get(key).push(note);
  }

  return [...bucket.entries()]
    .map(([tick, group]) => ({
      tick,
      displayTick: group[0]?.displayStart ?? tick,
      notes: group.sort((a, b) => a.partIndex - b.partIndex || a.staff - b.staff || a.voice - b.voice || a.pitch - b.pitch),
      maxEnd: Math.max(...group.map((n) => n.end)),
      minEnd: Math.min(...group.map((n) => n.end))
    }))
    .sort((a, b) => a.tick - b.tick);
}

export function activeEventAt(events, tick) {
  let active = null;
  for (const ev of events) {
    if (ev.tick <= tick + ONSET_TOLERANCE_TICKS) active = ev;
    else break;
  }
  return active;
}


// Visual/audible note-state helper for keyboard and waterfall highlighting.
// activeEventAt() intentionally returns the last onset event for cursor/status,
// but piano keys must release when a note ends or when the next onset/chord takes over.
export function activeNotesAt(events, tick, opts = {}) {
  const list = Array.isArray(events) ? events : [];
  const t = Number(tick) || 0;
  const tolerance = Number(opts.tolerance ?? 8);
  const releaseTicks = Math.max(0, Number(opts.releaseTicks ?? 18));
  const clipToNextOnset = opts.clipToNextOnset !== false;
  const out = [];
  const seen = new Set();

  for (let i = 0; i < list.length; i += 1) {
    const ev = list[i];
    const notes = Array.isArray(ev?.notes) ? ev.notes : [];
    if (!notes.length) continue;

    const evTick = Number(ev.tick ?? notes[0]?.start ?? 0);
    if (evTick > t + tolerance) break;

    const nextTick = Number(list[i + 1]?.tick ?? Infinity);

    for (const n of notes) {
      if (!n || n.rest || !n.pitch) continue;
      const start = Number(n.start ?? ev.tick ?? 0);
      const rawEnd = Math.max(start + 1, Number(n.end ?? ev.maxEnd ?? (start + 240)));
      let visualEnd = rawEnd;

      // MIDI imports and pedal/legato often create long overlapping note ends.
      // For live keyboard highlighting, release previous notes when the next chord/onset arrives.
      // This prevents "stuck" green keys while the cursor already moved to another chord.
      if (clipToNextOnset && Number.isFinite(nextTick) && nextTick > start + tolerance) {
        visualEnd = Math.min(visualEnd, Math.max(start + 1, nextTick - releaseTicks));
      }

      if (t >= start - tolerance && t < visualEnd - tolerance) {
        const key = `${n.pitch}:${n.staff ?? ''}:${n.voice ?? ''}:${start}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(n);
        }
      }
    }
  }

  return out;
}

export function activePitchesAt(events, tick, opts = {}) {
  return [...new Set(activeNotesAt(events, tick, opts).map((n) => n.pitch).filter(Boolean))].sort((a, b) => a - b);
}
