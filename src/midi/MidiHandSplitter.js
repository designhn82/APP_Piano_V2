// src/midi/MidiHandSplitter.js
// MIDI hand splitting + simple polyphonic voice allocation for piano MusicXML output.

function trackNameLooks(name = "", words = []) {
  const s = String(name || "").toLowerCase();
  return words.some((w) => s.includes(w));
}

function initialStaffForNote(note, midiData = {}, options = {}) {
  const splitPoint = Number(options.splitPoint || 60); // C4
  const trackNames = midiData.trackNames || [];
  const name = trackNames[note.trackIndex] || "";

  if (trackNameLooks(name, ["right", "rh", "treble", "melody", "mano destra", "main droite"])) return 1;
  if (trackNameLooks(name, ["left", "lh", "bass", "mano sinistra", "main gauche"])) return 2;
  return Number(note.pitch) >= splitPoint ? 1 : 2;
}

function voiceNumberForLane(staff, lane) {
  // Odd voices for treble/right hand, even voices for bass/left hand.
  return staff === 1 ? lane * 2 + 1 : lane * 2 + 2;
}

export function allocateMidiVoices(notes = []) {
  const byStaff = new Map();
  for (const n of notes) {
    const staff = Number(n.staff || 1);
    if (!byStaff.has(staff)) byStaff.set(staff, []);
    byStaff.get(staff).push(n);
  }

  const out = [];
  for (const [staff, staffNotes] of byStaff.entries()) {
    const groups = new Map();
    for (const n of staffNotes) {
      const key = `${Math.round(n.start || 0)}:${Math.round(n.end || 0)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    }

    const orderedGroups = Array.from(groups.entries())
      .map(([key, group]) => {
        const [start, end] = key.split(":").map(Number);
        return { start, end, group: group.sort((a, b) => Number(a.pitch) - Number(b.pitch)) };
      })
      .sort((a, b) => a.start - b.start || a.end - b.end || a.group[0].pitch - b.group[0].pitch);

    const laneEnds = [];
    for (const g of orderedGroups) {
      let lane = laneEnds.findIndex((end) => end <= g.start);
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.push(0);
      }
      laneEnds[lane] = Math.max(laneEnds[lane], g.end);
      const voice = voiceNumberForLane(Number(staff), lane);
      for (const n of g.group) out.push({ ...n, voice, voiceLane: lane });
    }
  }

  return out.sort((a, b) => a.start - b.start || a.staff - b.staff || a.voice - b.voice || a.pitch - b.pitch);
}

export function splitMidiHands(notes = [], midiData = {}, options = {}) {
  const withStaff = (notes || []).map((n) => {
    const staff = n.staff || initialStaffForNote(n, midiData, options);
    return {
      ...n,
      staff,
      hand: staff === 1 ? "right" : "left",
      partIndex: 0
    };
  });

  return allocateMidiVoices(withStaff);
}
