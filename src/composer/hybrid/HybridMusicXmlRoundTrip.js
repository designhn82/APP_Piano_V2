// src/composer/hybrid/HybridMusicXmlRoundTrip.js
// v184 — MusicXML Round-trip Verification
// Lightweight, deterministic verifier for Composer state -> MusicXML -> parsed snapshot.

import { exportComposerToMusicXml, midiToLabel } from '../ComposerEngine.js';

export const HYBRID_MUSICXML_ROUNDTRIP_VERSION = 'v184-musicxml-roundtrip-verification';

function xmlEscape(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));
}

function textBetween(xml = '', tag = '') {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = String(xml || '').match(re);
  return m ? m[1].replace(/<[^>]+>/g, '').trim() : '';
}

function noteBlocks(xml = '') {
  return Array.from(String(xml || '').matchAll(/<note\b[\s\S]*?<\/note>/gi)).map((m) => m[0]);
}

function measureBlocks(xml = '') {
  return Array.from(String(xml || '').matchAll(/<measure\b[^>]*number="?([^"\s>]*)"?[^>]*>([\s\S]*?)<\/measure>/gi)).map((m, i) => ({
    number: m[1] || String(i + 1),
    body: m[2] || '',
    index: i
  }));
}

function pitchToMidi(step = 'C', alter = 0, octave = 4) {
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return Math.max(0, Math.min(127, (Number(octave) + 1) * 12 + (semis[String(step).toUpperCase()] ?? 0) + Number(alter || 0)));
}

function staffFromNoteBlock(block = '') {
  const staff = Number(textBetween(block, 'staff'));
  return staff === 2 ? 2 : 1;
}

function parsePitchBlock(block = '') {
  if (/<rest\b/i.test(block)) return null;
  const pitch = block.match(/<pitch>([\s\S]*?)<\/pitch>/i)?.[1] || '';
  if (!pitch) return null;
  const step = textBetween(pitch, 'step') || 'C';
  const alter = Number(textBetween(pitch, 'alter') || 0);
  const octave = Number(textBetween(pitch, 'octave') || 4);
  return pitchToMidi(step, alter, octave);
}

function parseNotationFingerprint(block = '') {
  const out = {};
  const accidental = textBetween(block, 'accidental');
  const lyric = textBetween(block, 'text');
  const fingering = textBetween(block, 'fingering');
  const notehead = textBetween(block, 'notehead');
  if (accidental) out.accidental = accidental;
  if (lyric) out.lyric = lyric;
  if (fingering) out.fingering = fingering;
  if (notehead) out.notehead = notehead;
  if (/<tie\b[^>]*type="start"/i.test(block) || /<tied\b[^>]*type="start"/i.test(block)) out.tieStart = true;
  if (/<tie\b[^>]*type="stop"/i.test(block) || /<tied\b[^>]*type="stop"/i.test(block)) out.tieStop = true;
  if (/<slur\b[^>]*type="start"/i.test(block)) out.slurStart = true;
  if (/<slur\b[^>]*type="stop"/i.test(block)) out.slurStop = true;
  const articulation = block.match(/<articulations>\s*<([a-z0-9-]+)/i)?.[1];
  if (articulation) out.articulation = articulation;
  return out;
}

export function createHybridRoundTripSourceSnapshot(state = {}) {
  const measures = Array.isArray(state.measures) ? state.measures : [];
  const events = [];
  measures.forEach((m, measureIndex) => {
    [1, 2].forEach((staff) => {
      const list = m?.events?.[staff] || [];
      list.forEach((ev, eventIndex) => {
        events.push({
          id: ev.id || `${measureIndex}:${staff}:${eventIndex}`,
          measureIndex,
          staff,
          eventIndex,
          rest: Boolean(ev.rest),
          duration: Number(ev.duration || ev.ticks || 0),
          durationId: ev.durationId || '',
          pitches: ev.rest ? [] : (Array.isArray(ev.pitches) ? ev.pitches.map(Number) : []),
          label: ev.rest ? 'rest' : (ev.pitches || []).map(midiToLabel).join('+'),
          notation: { ...(ev.notation || {}) }
        });
      });
    });
  });
  return {
    version: HYBRID_MUSICXML_ROUNDTRIP_VERSION,
    title: state.title || '',
    tempo: Number(state.tempo || 90),
    timeSignature: state.timeSignature || '4/4',
    measureCount: measures.length,
    eventCount: events.length,
    noteCount: events.filter((e) => !e.rest).length,
    restCount: events.filter((e) => e.rest).length,
    events
  };
}

export function parseHybridMusicXmlSnapshot(xml = '') {
  const measures = measureBlocks(xml);
  const events = [];
  measures.forEach((measure, measureIndex) => {
    const notes = noteBlocks(measure.body);
    const staffCounters = { 1: 0, 2: 0 };
    notes.forEach((block) => {
      if (/print-object=\"no\"|print-object='no'/i.test(block)) return;
      const staff = staffFromNoteBlock(block);
      const rest = /<rest\b/i.test(block);
      const duration = Number(textBetween(block, 'duration') || 0);
      const midi = parsePitchBlock(block);
      const eventIndex = staffCounters[staff]++;
      events.push({
        measureIndex,
        staff,
        eventIndex,
        rest,
        duration,
        pitches: rest || midi == null ? [] : [midi],
        label: rest ? 'rest' : midiToLabel(midi),
        notation: parseNotationFingerprint(block)
      });
    });
  });
  return {
    version: HYBRID_MUSICXML_ROUNDTRIP_VERSION,
    title: textBetween(xml, 'movement-title') || textBetween(xml, 'work-title'),
    measureCount: measures.length,
    eventCount: events.length,
    noteCount: events.filter((e) => !e.rest).length,
    restCount: events.filter((e) => e.rest).length,
    events
  };
}

function diffSnapshots(source, parsed) {
  const issues = [];
  const assertSame = (code, a, b, message) => {
    if (a !== b) issues.push({ severity: 'error', code, expected: a, actual: b, message });
  };
  assertSame('MEASURE_COUNT', source.measureCount, parsed.measureCount, 'Số ô nhịp thay đổi sau export/import MusicXML');
  assertSame('EVENT_COUNT', source.eventCount, parsed.eventCount, 'Số note/rest thay đổi sau export/import MusicXML');
  assertSame('NOTE_COUNT', source.noteCount, parsed.noteCount, 'Số nốt thay đổi sau export/import MusicXML');
  assertSame('REST_COUNT', source.restCount, parsed.restCount, 'Số dấu nghỉ thay đổi sau export/import MusicXML');
  const n = Math.min(source.events.length, parsed.events.length);
  for (let i = 0; i < n; i += 1) {
    const a = source.events[i];
    const b = parsed.events[i];
    if (a.measureIndex !== b.measureIndex || a.staff !== b.staff || a.rest !== b.rest) {
      issues.push({ severity: 'error', code: 'EVENT_IDENTITY', index: i, expected: `${a.measureIndex}/${a.staff}/${a.rest}`, actual: `${b.measureIndex}/${b.staff}/${b.rest}`, message: 'Event bị đổi vị trí/staff/loại' });
    }
    if (Math.abs(Number(a.duration) - Number(b.duration)) > 1) {
      issues.push({ severity: 'error', code: 'EVENT_DURATION', index: i, expected: a.duration, actual: b.duration, message: 'Duration bị đổi sau round-trip' });
    }
    if (!a.rest && JSON.stringify(a.pitches) !== JSON.stringify(b.pitches)) {
      issues.push({ severity: 'error', code: 'EVENT_PITCH', index: i, expected: a.pitches, actual: b.pitches, message: 'Pitch bị đổi sau round-trip' });
    }
  }
  return issues;
}

export function verifyHybridMusicXmlRoundTrip(state = {}, options = {}) {
  const musicXml = options.musicXml || exportComposerToMusicXml(state);
  const source = createHybridRoundTripSourceSnapshot(state);
  const parsed = parseHybridMusicXmlSnapshot(musicXml);
  const issues = diffSnapshots(source, parsed);
  return {
    version: HYBRID_MUSICXML_ROUNDTRIP_VERSION,
    ok: issues.length === 0,
    musicXml,
    source,
    parsed,
    issues,
    summary: issues.length
      ? `Round-trip v184 còn ${issues.length} lỗi dữ liệu`
      : `Round-trip v184 OK: ${source.measureCount} ô, ${source.noteCount} nốt, ${source.restCount} nghỉ`
  };
}

export function buildHybridMusicXmlRoundTripReport(state = {}) {
  const report = verifyHybridMusicXmlRoundTrip(state);
  return JSON.stringify({
    version: HYBRID_MUSICXML_ROUNDTRIP_VERSION,
    ok: report.ok,
    summary: report.summary,
    issues: report.issues,
    source: report.source,
    parsed: report.parsed
  }, null, 2);
}

export function makeHybridMusicXmlCompatibilityStamp(state = {}) {
  const report = verifyHybridMusicXmlRoundTrip(state);
  return {
    version: HYBRID_MUSICXML_ROUNDTRIP_VERSION,
    ok: report.ok,
    label: report.ok ? 'MusicXML verified' : 'MusicXML needs review',
    detail: report.summary,
    issueCount: report.issues.length,
    escapedTitle: xmlEscape(state.title || 'Untitled')
  };
}
