export function splitHandsByMidi(events = [], splitMidi = 60) {
  const split = Number(splitMidi) || 60;
  return (events || []).map((ev) => {
    const pitches = Array.isArray(ev.pitches) ? ev.pitches : [];
    const avg = pitches.reduce((a, b) => a + b, 0) / Math.max(1, pitches.length);
    return { ...ev, staff: avg < split ? 2 : 1, handSplitMidi: split };
  });
}

export function summarizeHandSplit(events = []) {
  const treble = events.filter((ev) => Number(ev.staff) === 1).length;
  const bass = events.filter((ev) => Number(ev.staff) === 2).length;
  return { treble, bass, total: events.length };
}
