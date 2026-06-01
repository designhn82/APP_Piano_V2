// src/midi/MidiToMusicXml.js
// MIDI -> professional-oriented piano MusicXML partwise converter.
// This converter intentionally keeps the existing app pipeline unchanged:
// MIDI -> MusicXML -> parseScore/buildTimeline/OSMD/waterfall/practice.

import { PPQ, DEFAULT_TEMPO } from "../core/constants.js";
import { quantizeMidiNotes, chooseBestQuantizeGrid } from "./MidiQuantizer.js";
import { splitMidiHands, allocateMidiVoices } from "./MidiHandSplitter.js";
import { resolveMidiConversionOptions, buildMidiAutoFixPlan } from "./MidiConversionProfiles.js";

const STEP_SHARP = [
  ["C", 0], ["C", 1], ["D", 0], ["D", 1], ["E", 0], ["F", 0],
  ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["A", 1], ["B", 0]
];
const STEP_FLAT = [
  ["C", 0], ["D", -1], ["D", 0], ["E", -1], ["E", 0], ["F", 0],
  ["G", -1], ["G", 0], ["A", -1], ["A", 0], ["B", -1], ["B", 0]
];

function esc(x = "") {
  return String(x)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pitchToXml(midi, fifths = 0) {
  const pc = ((Number(midi) % 12) + 12) % 12;
  const octave = Math.floor(Number(midi) / 12) - 1;
  const preferFlats = Number(fifths || 0) < 0;
  const [step, alter] = (preferFlats ? STEP_FLAT : STEP_SHARP)[pc];
  return { step, alter, octave };
}

function durationType(duration) {
  const d = Math.max(1, Math.round(duration));
  const base = [
    [PPQ * 4, "whole"],
    [PPQ * 2, "half"],
    [PPQ, "quarter"],
    [PPQ / 2, "eighth"],
    [PPQ / 4, "16th"],
    [PPQ / 8, "32nd"],
    [PPQ / 16, "64th"]
  ];
  for (const [ticks, type] of base) {
    if (Math.abs(d - ticks) <= 3) return { type, dots: 0, ticks };
    if (Math.abs(d - ticks * 1.5) <= 3) return { type, dots: 1, ticks: ticks * 1.5 };
    if (Math.abs(d - ticks * 1.75) <= 3) return { type, dots: 2, ticks: ticks * 1.75 };
  }
  if (d >= PPQ * 3) return { type: "whole", dots: 0, ticks: PPQ * 4 };
  if (d >= PPQ * 1.5) return { type: "half", dots: d >= PPQ * 3 ? 1 : 0, ticks: PPQ * 2 };
  if (d >= PPQ * 0.75) return { type: "quarter", dots: d >= PPQ * 1.4 ? 1 : 0, ticks: PPQ };
  if (d >= PPQ * 0.375) return { type: "eighth", dots: d >= PPQ * 0.7 ? 1 : 0, ticks: PPQ / 2 };
  if (d >= PPQ * 0.1875) return { type: "16th", dots: 0, ticks: PPQ / 4 };
  return { type: "32nd", dots: 0, ticks: PPQ / 8 };
}

function stemFor(staff, voice) {
  if (Number(voice) >= 3) return Number(voice) % 2 ? "up" : "down";
  return Number(staff) === 1 ? "up" : "down";
}

function beamXml(beam) {
  if (!beam) return "";
  return `\n        <beam number="1">${beam}</beam>`;
}

function noteXmlPitch(note, opts = {}) {
  const p = pitchToXml(note.pitch, opts.fifths || 0);
  const typeInfo = durationType(note.duration);
  const tieStart = note.tieStart ? `<tie type="start"/>` : "";
  const tieStop = note.tieStop ? `<tie type="stop"/>` : "";
  const notations = note.tieStart || note.tieStop
    ? `\n        <notations>${note.tieStop ? `<tied type="stop"/>` : ""}${note.tieStart ? `<tied type="start"/>` : ""}</notations>`
    : "";
  const stem = stemFor(note.staff || 1, note.voice || note.staff || 1);
  return `      <note>\n${note.chord ? "        <chord/>\n" : ""}        <pitch>\n          <step>${p.step}</step>${p.alter ? `\n          <alter>${p.alter}</alter>` : ""}\n          <octave>${p.octave}</octave>\n        </pitch>\n        <duration>${Math.round(note.duration)}</duration>${tieStop}${tieStart}\n        <voice>${note.voice || note.staff || 1}</voice>\n        <type>${typeInfo.type}</type>${"\n        <dot/>".repeat(typeInfo.dots)}\n        <stem>${stem}</stem>${beamXml(note.beam)}\n        <staff>${note.staff || 1}</staff>${notations}\n      </note>`;
}

function restXml(duration, staff = 1, voice = 1, options = {}) {
  const d = Math.max(1, Math.round(duration));
  const typeInfo = durationType(d);
  const hidden = options.hidden ? ` print-object="no" print-spacing="no"` : "";
  return `      <note${hidden}>\n        <rest/>\n        <duration>${d}</duration>\n        <voice>${voice}</voice>\n        <type>${typeInfo.type}</type>${"\n        <dot/>".repeat(typeInfo.dots)}\n        <staff>${staff}</staff>\n      </note>`;
}

function tempoDirection(bpm, offset = 0) {
  const safe = Math.max(20, Math.min(260, Math.round(Number(bpm) || DEFAULT_TEMPO)));
  const off = Math.max(0, Math.round(Number(offset) || 0));
  return `      <direction placement="above">${off ? `\n        <offset>${off}</offset>` : ""}\n        <direction-type><metronome parentheses="no"><beat-unit>quarter</beat-unit><per-minute>${safe}</per-minute></metronome></direction-type>\n        <sound tempo="${safe}"/>\n      </direction>`;
}

function normalizeTempoMap(tempos = []) {
  const sorted = (tempos || [])
    .filter((t) => Number.isFinite(Number(t.tick)) && Number.isFinite(Number(t.bpm)) && Number(t.bpm) > 0)
    .map((t) => ({ tick: Math.max(0, Math.round(Number(t.tick))), bpm: Number(t.bpm) }))
    .sort((a, b) => a.tick - b.tick);
  const out = [];
  for (const t of sorted) {
    const last = out[out.length - 1];
    if (last && last.tick === t.tick) last.bpm = t.bpm;
    else out.push({ ...t });
  }
  if (!out.length || out[0].tick > 0) out.unshift({ tick: 0, bpm: DEFAULT_TEMPO });
  return out;
}

function pedalDirectionsForMeasure(events = [], measureStart = 0) {
  return events.map((ev) => {
    const offset = Math.max(0, Math.round((ev.tick || 0) - measureStart));
    return `      <direction placement="below">\n        <direction-type><pedal type="${ev.on ? "start" : "stop"}" line="yes"/></direction-type>\n        <offset>${offset}</offset>\n      </direction>`;
  });
}

function splitAtMeasures(notes = [], measureTicks) {
  const out = [];
  for (const n of notes) {
    let cursor = Math.max(0, Math.round(n.start));
    const finalEnd = Math.max(cursor + 1, Math.round(n.end));
    let first = true;
    while (cursor < finalEnd) {
      const measureEnd = Math.floor(cursor / measureTicks) * measureTicks + measureTicks;
      const end = Math.min(finalEnd, measureEnd);
      out.push({
        ...n,
        start: cursor,
        end,
        duration: end - cursor,
        tieStop: !first,
        tieStart: end < finalEnd,
        segmentOf: n.id
      });
      first = false;
      cursor = end;
    }
  }
  return out;
}

function mostCommon(values = [], fallback = PPQ, minValue = 1) {
  const counts = new Map();
  for (const v of values) {
    const k = Math.max(minValue, Math.round(Number(v) || 0));
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let best = fallback;
  let score = -1;
  for (const [k, c] of counts.entries()) {
    if (c > score || (c === score && k > best)) {
      best = k;
      score = c;
    }
  }
  return best;
}

function noteKey(n) {
  return `${n.staff}:${n.start}:${n.end}:${n.pitch}:${n.trackIndex || 0}:${n.channel || 0}`;
}

function quantizedDurationLikeScore(rawDuration, grid, nextGap = Infinity) {
  const safeGrid = Math.max(1, Number(grid) || PPQ / 4);
  const minDur = Math.max(PPQ / 8, safeGrid);
  let dur = Math.max(minDur, Math.round(Number(rawDuration) || minDur));

  // A played MIDI file often contains performance sustain/legato. MuseScore-like
  // notation should normally end a note at the next notated attack inside the
  // same hand unless the overlap is very clearly intentional polyphony.
  if (Number.isFinite(nextGap) && nextGap > 0 && dur > nextGap + safeGrid * 0.4) {
    dur = Math.max(minDur, nextGap);
  }

  // Snap to readable values. This prevents many 17/31/47 tick fragments from
  // becoming ugly MusicXML durations that OSMD stretches across the measure.
  const allowed = [
    PPQ * 4, PPQ * 3, PPQ * 2, PPQ * 1.5, PPQ,
    PPQ * 0.75, PPQ * 0.5, PPQ * 0.375, PPQ * 0.25, PPQ * 0.125
  ].map((x) => Math.round(x)).filter((x) => x >= minDur);
  let best = Math.round(dur / safeGrid) * safeGrid;
  let bestScore = Math.abs(best - dur);
  for (const a of allowed) {
    const score = Math.abs(a - dur) + (a < PPQ / 4 ? PPQ * 0.02 : 0);
    if (score < bestScore) {
      best = a;
      bestScore = score;
    }
  }
  return Math.max(minDur, Math.round(best));
}

function medianNumber(values = [], fallback = 0) {
  const xs = values.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!xs.length) return fallback;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

function makePerformanceNotationNotes(notes = [], options = {}) {
  const grid = Math.max(1, Number(options.grid || PPQ / 4));
  const chordWindow = Math.max(10, Math.min(grid * 0.75, Number(options.chordWindow || grid * 0.38)));
  const out = [];

  const byStaff = new Map();
  for (const n of notes || []) {
    const staff = Number(n.staff || 1);
    if (!byStaff.has(staff)) byStaff.set(staff, []);
    byStaff.get(staff).push({ ...n, staff });
  }

  for (const [staff, staffNotes] of byStaff.entries()) {
    const ordered = staffNotes
      .filter((n) => Number.isFinite(Number(n.start)) && Number.isFinite(Number(n.end)) && Number(n.end) > Number(n.start))
      .sort((a, b) => a.start - b.start || a.pitch - b.pitch || a.end - b.end);

    // Cluster close attacks into a single notated chord. This is essential for
    // human-played MIDI where a chord is never exactly simultaneous.
    const clusters = [];
    for (const n of ordered) {
      const last = clusters[clusters.length - 1];
      if (last && Math.abs(Number(n.start) - last.anchor) <= chordWindow) {
        last.notes.push(n);
        last.anchor = Math.round(medianNumber(last.notes.map((x) => x.start), last.anchor) / grid) * grid;
      } else {
        clusters.push({ anchor: Math.round(Number(n.start) / grid) * grid, notes: [n] });
      }
    }

    // Remove repeated pedal/echo duplicates inside the same cluster.
    const cleanClusters = clusters.map((c) => {
      const byPitch = new Map();
      for (const n of c.notes) {
        const old = byPitch.get(n.pitch);
        if (!old || Number(n.end) > Number(old.end)) byPitch.set(n.pitch, n);
      }
      return { ...c, notes: Array.from(byPitch.values()).sort((a, b) => a.pitch - b.pitch) };
    }).filter((c) => c.notes.length);

    for (let i = 0; i < cleanClusters.length; i += 1) {
      const c = cleanClusters[i];
      const start = Math.max(0, Math.round(c.anchor));
      const nextStart = cleanClusters[i + 1]?.anchor ?? Infinity;
      const nextGap = Number.isFinite(nextStart) ? Math.max(grid, nextStart - start) : Infinity;

      const rawDur = medianNumber(c.notes.map((n) => Math.max(1, Number(n.end) - Number(n.start))), grid);
      let duration = quantizedDurationLikeScore(rawDur, grid, nextGap);

      // Do not let notation cross a nearby next attack in the same staff. Real
      // sustain should be represented by pedal/playback, not by unreadable ties.
      if (Number.isFinite(nextGap) && duration > nextGap) duration = nextGap;
      duration = Math.max(grid, Math.round(duration / grid) * grid);

      for (const n of c.notes) {
        out.push({
          ...n,
          staff,
          voice: staff === 1 ? 1 : 2,
          voiceLane: 0,
          start,
          end: start + duration,
          duration,
          notationCleaned: true
        });
      }
    }
  }

  return out
    .filter((n) => n.end > n.start)
    .sort((a, b) => a.start - b.start || a.staff - b.staff || a.pitch - b.pitch);
}

function professionalizeNotation(notes = [], options = {}) {
  const grid = Math.max(1, Number(options.grid || PPQ / 4));

  // Default to a MuseScore-like clean engraving pass. It intentionally avoids
  // dumping raw performance sustain into many MusicXML voices, because that is
  // exactly what makes the staff look broken/unprofessional in OSMD.
  // Even the "performance" profile still keeps one readable voice per staff;
  // performance nuance is preserved separately in performanceTimeline.
  const clean = makePerformanceNotationNotes(notes, options);

  const finalSeen = new Set();
  return clean
    .filter((n) => n.end > n.start)
    .filter((n) => {
      const k = `${n.staff}:${n.start}:${n.pitch}:${n.voice}`;
      if (finalSeen.has(k)) return false;
      finalSeen.add(k);
      return true;
    })
    .map((n, i) => ({ ...n, id: n.id || `midi_pro_${i}`, duration: Math.max(grid, n.end - n.start) }))
    .sort((a, b) => a.start - b.start || a.staff - b.staff || a.voice - b.voice || a.pitch - b.pitch);
}

function groupEventsForVoice(notes, measureStart, measureEnd, staff, voice) {
  const local = (notes || [])
    .filter((n) => n.staff === staff && Number(n.voice || staff) === Number(voice) && n.start < measureEnd && n.end > measureStart)
    .map((n) => ({ ...n, start: Math.max(n.start, measureStart), end: Math.min(n.end, measureEnd) }))
    .sort((a, b) => a.start - b.start || a.end - b.end || a.pitch - b.pitch);

  const groups = new Map();
  for (const n of local) {
    const key = `${n.start}:${n.end}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  }

  return Array.from(groups.entries())
    .map(([key, group]) => {
      const [start, end] = key.split(":").map(Number);
      return { type: "note", start, end, duration: Math.max(1, end - start), notes: group.sort((a, b) => a.pitch - b.pitch) };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

function applyBeams(events = [], measureStart = 0, measureTicks = PPQ * 4) {
  const beat = PPQ;
  let run = [];
  const flush = () => {
    if (run.length >= 2) {
      run.forEach((ev, i) => {
        ev.beam = i === 0 ? "begin" : i === run.length - 1 ? "end" : "continue";
      });
    }
    run = [];
  };

  for (const ev of events) {
    const info = durationType(ev.duration);
    const short = info.type === "eighth" || info.type === "16th" || info.type === "32nd" || info.type === "64th";
    const crossesBeat = Math.floor((ev.start - measureStart) / beat) !== Math.floor((Math.max(ev.start, ev.end - 1) - measureStart) / beat);
    if (ev.type === "note" && short && !crossesBeat) {
      const last = run[run.length - 1];
      if (last && (last.end !== ev.start || Math.floor((last.start - measureStart) / beat) !== Math.floor((ev.start - measureStart) / beat))) flush();
      run.push(ev);
    } else {
      flush();
    }
  }
  flush();
  return events;
}

function buildStaffVoiceXml(notes, measureStart, measureEnd, staff, voice, opts = {}) {
  const noteEvents = groupEventsForVoice(notes, measureStart, measureEnd, staff, voice);
  const events = [];
  let cursor = measureStart;
  const primaryVoice = Number(voice) === (Number(staff) === 1 ? 1 : 2);

  for (const g of noteEvents) {
    if (g.start > cursor) {
      events.push({ type: "rest", start: cursor, end: g.start, duration: g.start - cursor, hidden: !primaryVoice });
    }
    events.push(g);
    cursor = Math.max(cursor, g.end);
  }
  if (cursor < measureEnd) events.push({ type: "rest", start: cursor, end: measureEnd, duration: measureEnd - cursor, hidden: !primaryVoice });

  applyBeams(events, measureStart, measureEnd - measureStart);

  const lines = [];
  for (const ev of events) {
    if (ev.type === "rest") {
      lines.push(restXml(ev.duration, staff, voice, { hidden: ev.hidden }));
    } else {
      ev.notes.forEach((n, index) => {
        lines.push(noteXmlPitch({ ...n, chord: index > 0, duration: ev.duration, staff, voice, beam: ev.beam }, opts));
      });
    }
  }
  return lines;
}

function voicesForMeasure(notes = [], measureStart = 0, measureEnd = 0, staff = 1, fallbackVoice = 1) {
  const voices = Array.from(new Set((notes || [])
    .filter((n) => n.staff === staff && n.start < measureEnd && n.end > measureStart)
    .map((n) => Number(n.voice || fallbackVoice))
    .filter((v) => Number.isFinite(v) && v > 0)))
    .sort((a, b) => a - b);
  return voices.length ? voices : [];
}

function backupXml(duration) {
  return `      <backup><duration>${Math.max(1, Math.round(duration))}</duration></backup>`;
}

function guessTitle(midiData) {
  const names = (midiData.trackNames || []).filter(Boolean);
  const first = names.find((n) => !/^piano$/i.test(n)) || midiData.name || "Imported MIDI";
  return String(first).replace(/\.(mid|midi)$/i, "").slice(0, 90);
}

function normalizeTimeSignatures(midiData) {
  const raw = (midiData.timeSignatures || [])
    .filter((t) => Number.isFinite(Number(t.tick)) && Number(t.numerator) > 0 && Number(t.denominator) > 0)
    .sort((a, b) => a.tick - b.tick);
  if (!raw.length) return [{ tick: 0, numerator: 4, denominator: 4 }];
  if (raw[0].tick > 0) raw.unshift({ tick: 0, numerator: 4, denominator: 4 });
  return raw;
}

export function midiToMusicXml(midiData, options = {}) {
  const timeSigs = normalizeTimeSignatures(midiData);
  const timeSig = timeSigs[0] || { numerator: 4, denominator: 4 };
  const beats = Number(timeSig.numerator || 4);
  const beatType = Number(timeSig.denominator || 4);
  const measureTicks = Math.round(PPQ * beats * (4 / beatType));
  const key = midiData.keySignatures?.[0] || { fifths: 0, mode: "major" };
  const bestGrid = chooseBestQuantizeGrid(midiData.notes || []);
  const resolved = resolveMidiConversionOptions(midiData, { ...options, grid: options.grid || undefined });
  const grid = Number(resolved.grid || bestGrid.grid || PPQ / 4);

  const quantized = quantizeMidiNotes(midiData.notes || [], { grid, minDuration: resolved.minDuration || Math.max(PPQ / 8, grid) });
  const handed = splitMidiHands(quantized, midiData, resolved);
  const professional = professionalizeNotation(handed, { grid, chordWindow: resolved.chordWindow, profile: resolved.selectedProfile });
  const segmented = splitAtMeasures(professional, measureTicks);
  const totalTicks = Math.max(measureTicks, midiData.totalTicks || 0, ...segmented.map((n) => n.end || 0));
  const measureCount = Math.max(1, Math.ceil(totalTicks / measureTicks));
  const title = options.title || guessTitle(midiData);
  const tempoMap = normalizeTempoMap(midiData.tempos || []);
  const bpm = tempoMap[0]?.bpm || DEFAULT_TEMPO;
  const autoFixPlan = buildMidiAutoFixPlan(resolved.conversionAnalysis, resolved.selectedProfile);
  const warnings = [
    `MIDI→MusicXML Pro: ${professional.length} notes, ${measureCount} measures`,
    `Conversion profile: ${resolved.profileLabel} (${resolved.selectedProfile})`,
    `Profile reason: ${resolved.autoReason}`,
    `Notation grid: ${resolved.gridName || bestGrid.name}`,
    `MuseScore-like clean engraving: chordify/de-jitter/sustain cleanup/stem/beam enabled`,
    `Two-staff piano XML: one readable voice per staff, right >= C4, left < C4 unless track names indicate hands`
  ];

  const xml = [];
  xml.push(`<?xml version="1.0" encoding="UTF-8" standalone="no"?>`);
  xml.push(`<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">`);
  xml.push(`<score-partwise version="4.0">`);
  xml.push(`  <work><work-title>${esc(title)}</work-title></work>`);
  xml.push(`  <identification><creator type="software">Piano Engine MIDI Importer Pro</creator><encoding><software>Piano Engine MIDI Importer Pro</software></encoding></identification>`);
  xml.push(`  <defaults><scaling><millimeters>7.0</millimeters><tenths>40</tenths></scaling><page-layout><page-height>1683</page-height><page-width>1190</page-width></page-layout></defaults>`);
  xml.push(`  <part-list><score-part id="P1"><part-name>Piano</part-name><score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>1</midi-program></midi-instrument></score-part></part-list>`);
  xml.push(`  <part id="P1">`);

  for (let mi = 0; mi < measureCount; mi += 1) {
    const start = mi * measureTicks;
    const end = start + measureTicks;
    xml.push(`    <measure number="${mi + 1}">`);
    if (mi === 0) {
      xml.push(`      <attributes>`);
      xml.push(`        <divisions>${PPQ}</divisions>`);
      xml.push(`        <key><fifths>${Number(key.fifths || 0)}</fifths><mode>${esc(key.mode || "major")}</mode></key>`);
      xml.push(`        <time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>`);
      xml.push(`        <staves>2</staves>`);
      xml.push(`        <clef number="1"><sign>G</sign><line>2</line></clef>`);
      xml.push(`        <clef number="2"><sign>F</sign><line>4</line></clef>`);
      xml.push(`      </attributes>`);
    }

    const tempoEvents = tempoMap.filter((t) => t.tick >= start && t.tick < end);
    if (mi === 0 && !tempoEvents.some((t) => t.tick === 0)) tempoEvents.unshift({ tick: 0, bpm });
    for (const t of tempoEvents) xml.push(tempoDirection(t.bpm, t.tick - start));

    const pedals = (midiData.pedalEvents || []).filter((ev) => ev.tick >= start && ev.tick < end);
    xml.push(...pedalDirectionsForMeasure(pedals, start));

    // MuseScore-like piano engraving: write one clean voice per staff.
    // This avoids dozens of hidden secondary voices/rests that caused OSMD to
    // render broken-looking measures for performance MIDI files.
    xml.push(...buildStaffVoiceXml(segmented, start, end, 1, 1, { fifths: key.fifths || 0 }));
    xml.push(backupXml(measureTicks));
    xml.push(...buildStaffVoiceXml(segmented, start, end, 2, 2, { fifths: key.fifths || 0 }));

    xml.push(`    </measure>`);
  }

  xml.push(`  </part>`);
  xml.push(`</score-partwise>`);

  return {
    xml: xml.join("\n"),
    title: `${title} [MIDI converted]`,
    warnings,
    stats: {
      noteCount: professional.length,
      rawNoteCount: midiData.notes?.length || 0,
      measureCount,
      quantize: resolved.gridName || bestGrid.name,
      conversionProfile: resolved.selectedProfile,
      requestedProfile: resolved.requestedProfile,
      profileLabel: resolved.profileLabel,
      profileDescription: resolved.profileDescription,
      profileReason: resolved.autoReason,
      autoFixPlan,
      conversionAnalysis: resolved.conversionAnalysis,
      measureTicks,
      beats,
      beatType,
      tempoBpm: bpm,
      tempoChanges: tempoMap.length,
      proNotation: true
    }
  };
}

export default midiToMusicXml;
