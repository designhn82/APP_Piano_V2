// src/composer/hybrid/HybridMusicXmlProfessionalVerification.js
// v191 — MusicXML Import/Export Professional Verification
// Purpose: verify that a real edited composer state can be exported to MusicXML,
// imported back to the internal composer model, and re-exported without losing the
// core notation objects that matter for piano composing/playback/practice.

import {
  COMPOSER_DIVISIONS,
  createEmptyComposerState,
  createEmptyMeasure,
  exportComposerToMusicXml,
  getDurationByTicks,
  getTimeSignature,
  midiToLabel,
  normalizeComposerState
} from '../ComposerEngine.js';

export const HYBRID_MUSICXML_PRO_VERIFICATION_VERSION = 'v191-musicxml-import-export-professional-verification';

function cleanText(value = '') {
  return String(value ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim();
}

function textBetween(xml = '', tag = '') {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = String(xml || '').match(re);
  return m ? cleanText(m[1]) : '';
}

function blocks(xml = '', tag = '') {
  const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
  return Array.from(String(xml || '').matchAll(re)).map((m) => m[0]);
}

function measureBlocks(xml = '') {
  return Array.from(String(xml || '').matchAll(/<measure\b[^>]*number=["']?([^"'\s>]*)["']?[^>]*>([\s\S]*?)<\/measure>/gi)).map((m, index) => ({
    number: m[1] || String(index + 1),
    body: m[2] || '',
    index
  }));
}

function attrValue(xml = '', name = '') {
  const m = String(xml || '').match(new RegExp(`${name}=["']([^"']+)["']`, 'i'));
  return m ? m[1] : '';
}

function pitchToMidi(step = 'C', alter = 0, octave = 4) {
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return Math.max(0, Math.min(127, (Number(octave) + 1) * 12 + (semis[String(step).toUpperCase()] ?? 0) + Number(alter || 0)));
}

function parsePitch(block = '') {
  const pitch = String(block || '').match(/<pitch>([\s\S]*?)<\/pitch>/i)?.[1] || '';
  if (!pitch) return null;
  return pitchToMidi(textBetween(pitch, 'step') || 'C', Number(textBetween(pitch, 'alter') || 0), Number(textBetween(pitch, 'octave') || 4));
}

function durationIdFromTicks(ticks) {
  return getDurationByTicks(Number(ticks || 0))?.id || 'custom';
}

function parseClefs(attributesXml = '') {
  const out = { clef1: undefined, clef2: undefined };
  for (const clef of blocks(attributesXml, 'clef')) {
    const n = Number(attrValue(clef, 'number') || 1);
    const sign = textBetween(clef, 'sign') || (n === 2 ? 'F' : 'G');
    const line = textBetween(clef, 'line') || (sign === 'F' ? '4' : '2');
    out[n === 2 ? 'clef2' : 'clef1'] = `${sign}${line}`;
  }
  return out;
}

function parseMeasureStructure(body = '', inherited = {}) {
  const structure = {};
  const attr = String(body || '').match(/<attributes>[\s\S]*?<\/attributes>/i)?.[0] || '';
  if (attr) {
    const fifths = textBetween(attr, 'fifths');
    if (fifths !== '') structure.keyFifths = Number(fifths || 0);
    const beats = textBetween(attr, 'beats');
    const beatType = textBetween(attr, 'beat-type');
    if (beats && beatType) structure.timeSignature = getTimeSignature(`${beats}/${beatType}`).id;
    Object.assign(structure, parseClefs(attr));
  }
  const leftBarline = String(body).match(/<barline\b[^>]*location=["']left["'][\s\S]*?<\/barline>/i)?.[0] || '';
  const rightBarline = String(body).match(/<barline\b[^>]*location=["']right["'][\s\S]*?<\/barline>/i)?.[0] || '';
  if (/<repeat\b[^>]*direction=["']forward["']/i.test(leftBarline)) structure.repeatStart = true;
  if (/<repeat\b[^>]*direction=["']backward["']/i.test(rightBarline)) {
    structure.repeatEnd = true;
    const times = attrValue(rightBarline, 'times');
    if (times) structure.repeatTimes = Number(times);
  }
  const barStyle = textBetween(rightBarline, 'bar-style');
  if (barStyle) structure.barStyle = barStyle;
  const ending = String(rightBarline).match(/<ending\b[^>]*>/i)?.[0] || '';
  if (ending) {
    structure.endingNumber = attrValue(ending, 'number') || '1';
    const endingType = attrValue(ending, 'type');
    if (endingType === 'start') structure.endingStart = true;
    if (endingType === 'stop') structure.endingStop = true;
    if (endingType === 'discontinue') structure.endingDiscontinue = true;
  }
  if (/<segno\s*\/>/i.test(body)) structure.segno = true;
  if (/<coda\s*\/>/i.test(body)) structure.coda = true;
  if (/fine=["']yes["']/i.test(body) || />\s*Fine\s*</i.test(body)) structure.fine = true;
  if (/dacapo=["']yes["']/i.test(body) || />\s*D\.C\.?\s*</i.test(body)) structure.dacapo = true;
  if (/dalsegno=/i.test(body) || />\s*D\.S\.?\s*</i.test(body)) structure.dalsegno = true;

  const paletteDirections = [];
  for (const direction of blocks(body, 'direction')) {
    const staff = Number(textBetween(direction, 'staff') || 1) === 2 ? 2 : 1;
    const words = textBetween(direction, 'words');
    const pedal = String(direction).match(/<pedal\b[^>]*>/i)?.[0] || '';
    const bpm = Number(textBetween(direction, 'per-minute') || attrValue(direction.match(/<sound\b[^>]*>/i)?.[0] || '', 'tempo') || 0);
    const dyn = String(direction).match(/<dynamics>\s*<([a-z]+)\s*\/>/i)?.[1] || '';
    if (bpm || words) {
      paletteDirections.push({ id: `dir_${paletteDirections.length}`, type: bpm ? 'tempo' : 'expression', value: words || (bpm ? `𝅘𝅥 = ${bpm}` : ''), tempoText: words || undefined, tempoBpm: bpm || undefined, staff, placement: attrValue(direction, 'placement') || 'above' });
    } else if (pedal) {
      paletteDirections.push({ id: `dir_${paletteDirections.length}`, type: 'pedal', value: attrValue(pedal, 'type') || 'start', staff: 2, placement: 'below' });
    } else if (dyn) {
      paletteDirections.push({ id: `dir_${paletteDirections.length}`, type: 'dynamic', value: dyn, staff, placement: attrValue(direction, 'placement') || 'below' });
    }
  }
  if (paletteDirections.length) structure.paletteDirections = paletteDirections;
  return { ...inherited, ...structure };
}

function parseNoteNotation(note = '') {
  const notation = {};
  const accidental = textBetween(note, 'accidental');
  const notehead = textBetween(note, 'notehead');
  const lyric = textBetween(note, 'text');
  const fingering = textBetween(note, 'fingering');
  const articulation = String(note).match(/<articulations>\s*<([a-z0-9-]+)/i)?.[1] || '';
  const dynamic = String(note).match(/<direction[\s\S]*?<dynamics>\s*<([a-z]+)\s*\/>/i)?.[1] || '';
  const ornament = String(note).match(/<ornaments>\s*<([a-z0-9-]+)/i)?.[1] || '';
  if (accidental) notation.accidental = accidental;
  if (notehead) notation.notehead = notehead;
  if (lyric) notation.lyric = lyric;
  if (fingering) notation.fingering = fingering;
  if (articulation) notation.articulation = articulation;
  if (dynamic) notation.dynamic = dynamic;
  if (ornament) notation.ornament = ornament;
  if (/<tie\b[^>]*type=["']start["']/i.test(note) || /<tied\b[^>]*type=["']start["']/i.test(note)) notation.tieStart = true;
  if (/<tie\b[^>]*type=["']stop["']/i.test(note) || /<tied\b[^>]*type=["']stop["']/i.test(note)) notation.tieStop = true;
  if (/<slur\b[^>]*type=["']start["']/i.test(note)) notation.slurStart = true;
  if (/<slur\b[^>]*type=["']stop["']/i.test(note)) notation.slurStop = true;
  if (/<grace\b/i.test(note)) notation.grace = true;
  return notation;
}

function comparableEvent(ev = {}) {
  return {
    staff: Number(ev.staff || 1) === 2 ? 2 : 1,
    rest: Boolean(ev.rest),
    duration: Number(ev.duration || 0),
    durationId: ev.durationId || durationIdFromTicks(ev.duration),
    pitches: ev.rest ? [] : (ev.pitches || []).map(Number).sort((a, b) => a - b),
    label: ev.rest ? 'rest' : (ev.pitches || []).map(midiToLabel).join('+'),
    notation: {
      accidental: ev.notation?.accidental || '',
      dynamic: ev.notation?.dynamic || '',
      articulation: ev.notation?.articulation || '',
      ornament: ev.notation?.ornament || '',
      notehead: ev.notation?.notehead || '',
      fingering: ev.notation?.fingering || '',
      lyric: ev.notation?.lyric || '',
      tieStart: Boolean(ev.notation?.tieStart),
      tieStop: Boolean(ev.notation?.tieStop),
      slurStart: Boolean(ev.notation?.slurStart),
      slurStop: Boolean(ev.notation?.slurStop)
    }
  };
}

export function createProfessionalMusicXmlSnapshot(state = {}) {
  const safe = normalizeComposerState(state);
  const measures = safe.measures.map((m, measureIndex) => ({
    measureIndex,
    number: m.number || measureIndex + 1,
    structure: {
      keyFifths: m.structure?.keyFifths ?? (measureIndex === 0 ? safe.keyFifths : undefined),
      timeSignature: m.structure?.timeSignature || (measureIndex === 0 ? safe.timeSignature : undefined),
      clef1: m.structure?.clef1 || (measureIndex === 0 ? 'G2' : undefined),
      clef2: m.structure?.clef2 || (measureIndex === 0 ? 'F4' : undefined),
      repeatStart: Boolean(m.structure?.repeatStart),
      repeatEnd: Boolean(m.structure?.repeatEnd),
      repeatTimes: m.structure?.repeatTimes || undefined,
      endingStart: Boolean(m.structure?.endingStart),
      endingStop: Boolean(m.structure?.endingStop),
      endingNumber: m.structure?.endingNumber || '',
      barStyle: m.structure?.barStyle || '',
      segno: Boolean(m.structure?.segno),
      coda: Boolean(m.structure?.coda),
      fine: Boolean(m.structure?.fine),
      dacapo: Boolean(m.structure?.dacapo),
      dalsegno: Boolean(m.structure?.dalsegno),
      directions: (m.structure?.paletteDirections || []).map((d) => ({ type: d.type, value: d.value || d.tempoText || d.expressionText || '', staff: Number(d.staff) === 2 ? 2 : 1, tempoBpm: d.tempoBpm || undefined }))
    },
    events: [1, 2].flatMap((staff) => (m.events?.[staff] || []).map((ev, eventIndex) => ({ measureIndex, eventIndex, ...comparableEvent({ ...ev, staff }) })))
  }));
  const events = measures.flatMap((m) => m.events);
  return {
    version: HYBRID_MUSICXML_PRO_VERIFICATION_VERSION,
    title: safe.title || '',
    composer: safe.composer || '',
    tempo: Number(safe.tempo || 90),
    timeSignature: safe.timeSignature || '4/4',
    keyFifths: Number(safe.keyFifths || 0),
    measureCount: measures.length,
    eventCount: events.length,
    noteCount: events.filter((e) => !e.rest).length,
    restCount: events.filter((e) => e.rest).length,
    measures,
    events,
    supportedObjects: summarizeSupportedMusicXmlObjects(measures, events)
  };
}

function summarizeSupportedMusicXmlObjects(measures = [], events = []) {
  const flatDirections = measures.flatMap((m) => m.structure.directions || []);
  return {
    notes: events.filter((e) => !e.rest).length,
    rests: events.filter((e) => e.rest).length,
    accidentals: events.filter((e) => e.notation.accidental).length,
    dynamics: events.filter((e) => e.notation.dynamic).length + flatDirections.filter((d) => d.type === 'dynamic').length,
    articulations: events.filter((e) => e.notation.articulation).length,
    ornaments: events.filter((e) => e.notation.ornament).length,
    lyrics: events.filter((e) => e.notation.lyric).length,
    fingering: events.filter((e) => e.notation.fingering).length,
    noteheads: events.filter((e) => e.notation.notehead).length,
    ties: events.filter((e) => e.notation.tieStart || e.notation.tieStop).length,
    slurs: events.filter((e) => e.notation.slurStart || e.notation.slurStop).length,
    clefs: measures.filter((m) => m.structure.clef1 || m.structure.clef2).length,
    keys: measures.filter((m) => m.structure.keyFifths !== undefined).length,
    times: measures.filter((m) => m.structure.timeSignature).length,
    repeats: measures.filter((m) => m.structure.repeatStart || m.structure.repeatEnd).length,
    endings: measures.filter((m) => m.structure.endingStart || m.structure.endingStop).length,
    barlines: measures.filter((m) => m.structure.barStyle).length,
    tempo: flatDirections.filter((d) => d.type === 'tempo' || d.tempoBpm).length,
    pedal: flatDirections.filter((d) => d.type === 'pedal').length,
    expressions: flatDirections.filter((d) => d.type === 'expression').length
  };
}

export function importHybridMusicXmlToComposerState(xml = '', options = {}) {
  const title = textBetween(xml, 'work-title') || textBetween(xml, 'movement-title') || options.title || 'Imported MusicXML';
  const composer = textBetween(xml, 'creator') || options.composer || 'MusicXML Import';
  const firstTempo = Number(textBetween(xml, 'per-minute') || attrValue(String(xml).match(/<sound\b[^>]*>/i)?.[0] || '', 'tempo') || options.tempo || 90);
  const measuresXml = measureBlocks(xml);
  let inherited = { keyFifths: Number(options.keyFifths || 0), timeSignature: options.timeSignature || '4/4', clef1: 'G2', clef2: 'F4' };
  const state = createEmptyComposerState({ title, composer, tempo: firstTempo, timeSignature: inherited.timeSignature, keyFifths: inherited.keyFifths, measureCount: Math.max(1, measuresXml.length || 1) });
  state.measures = measuresXml.map((m, measureIndex) => {
    const structure = parseMeasureStructure(m.body, {});
    inherited = { ...inherited, ...structure };
    const measure = createEmptyMeasure(measureIndex + 1, inherited.timeSignature);
    measure.structure = structure;
    const noteXml = blocks(m.body, 'note').filter((n) => !/print-object=["']no["']/i.test(n));
    let pendingDirections = [];
    for (const n of noteXml) {
      if (/<chord\s*\/>/i.test(n)) {
        const previousStaff = Number(textBetween(n, 'staff') || 1) === 2 ? 2 : 1;
        const prev = measure.events[previousStaff][measure.events[previousStaff].length - 1];
        const midi = parsePitch(n);
        if (prev && midi != null && !prev.rest) prev.pitches = Array.from(new Set([...(prev.pitches || []), midi])).sort((a, b) => a - b);
        continue;
      }
      const staff = Number(textBetween(n, 'staff') || 1) === 2 ? 2 : 1;
      const rest = /<rest\b/i.test(n);
      const duration = Number(textBetween(n, 'duration') || 0);
      const notation = { ...parseNoteNotation(n) };
      for (const d of pendingDirections) Object.assign(notation, d);
      pendingDirections = [];
      const ev = rest
        ? { id: `mx_rest_${measureIndex}_${staff}_${measure.events[staff].length}`, rest: true, duration, durationId: durationIdFromTicks(duration), voice: staff === 2 ? 2 : 1, notation }
        : { id: `mx_note_${measureIndex}_${staff}_${measure.events[staff].length}`, rest: false, pitches: [parsePitch(n)].filter((p) => p != null), duration, durationId: durationIdFromTicks(duration), voice: staff === 2 ? 2 : 1, velocity: 88, notation };
      if (duration > 0 || notation.grace) measure.events[staff].push(ev);
    }
    return measure;
  });
  return normalizeComposerState(state);
}

function structureSignature(structure = {}) {
  return JSON.stringify({
    keyFifths: structure.keyFifths,
    timeSignature: structure.timeSignature,
    clef1: structure.clef1,
    clef2: structure.clef2,
    repeatStart: Boolean(structure.repeatStart),
    repeatEnd: Boolean(structure.repeatEnd),
    repeatTimes: structure.repeatTimes || undefined,
    endingStart: Boolean(structure.endingStart),
    endingStop: Boolean(structure.endingStop),
    endingNumber: structure.endingNumber || '',
    barStyle: structure.barStyle || '',
    segno: Boolean(structure.segno),
    coda: Boolean(structure.coda),
    fine: Boolean(structure.fine),
    dacapo: Boolean(structure.dacapo),
    dalsegno: Boolean(structure.dalsegno)
  });
}

function eventSignature(ev = {}) {
  return JSON.stringify({
    staff: ev.staff,
    rest: ev.rest,
    duration: ev.duration,
    pitches: ev.pitches,
    accidental: ev.notation.accidental,
    articulation: ev.notation.articulation,
    ornament: ev.notation.ornament,
    notehead: ev.notation.notehead,
    fingering: ev.notation.fingering,
    lyric: ev.notation.lyric,
    tieStart: ev.notation.tieStart,
    tieStop: ev.notation.tieStop,
    slurStart: ev.notation.slurStart,
    slurStop: ev.notation.slurStop
  });
}

function compareProfessionalSnapshots(source, imported) {
  const issues = [];
  const push = (severity, code, message, expected, actual, path = '') => issues.push({ severity, code, message, expected, actual, path });
  if (source.measureCount !== imported.measureCount) push('error', 'MEASURE_COUNT', 'Số ô nhịp thay đổi sau export/import', source.measureCount, imported.measureCount, 'measures');
  if (source.noteCount !== imported.noteCount) push('error', 'NOTE_COUNT', 'Số nốt thay đổi sau export/import', source.noteCount, imported.noteCount, 'events.notes');
  if (source.restCount !== imported.restCount) push('error', 'REST_COUNT', 'Số dấu nghỉ thật thay đổi sau export/import', source.restCount, imported.restCount, 'events.rests');
  const mCount = Math.min(source.measures.length, imported.measures.length);
  for (let i = 0; i < mCount; i += 1) {
    const a = source.measures[i];
    const b = imported.measures[i];
    if (structureSignature(a.structure) !== structureSignature(b.structure)) {
      push('warning', 'MEASURE_STRUCTURE', `Cấu trúc ô ${i + 1} chưa khớp tuyệt đối`, a.structure, b.structure, `measures.${i}.structure`);
    }
  }
  const eCount = Math.min(source.events.length, imported.events.length);
  for (let i = 0; i < eCount; i += 1) {
    const a = source.events[i];
    const b = imported.events[i];
    if (eventSignature(a) !== eventSignature(b)) push('error', 'EVENT_MISMATCH', `Event ${i + 1} bị đổi dữ liệu`, a, b, `events.${i}`);
  }
  const s = source.supportedObjects;
  const t = imported.supportedObjects;
  for (const key of ['accidentals','articulations','ornaments','lyrics','fingering','noteheads','ties','slurs','repeats','endings','barlines']) {
    if (Number(s[key] || 0) !== Number(t[key] || 0)) push('warning', `OBJECT_${key.toUpperCase()}`, `Số lượng ${key} chưa giữ nguyên`, s[key], t[key], `supportedObjects.${key}`);
  }
  return issues;
}

export function verifyProfessionalMusicXmlImportExport(state = {}, options = {}) {
  const sourceState = normalizeComposerState(state);
  const exportedMusicXml = options.musicXml || exportComposerToMusicXml(sourceState);
  const importedState = importHybridMusicXmlToComposerState(exportedMusicXml, { title: sourceState.title, composer: sourceState.composer, tempo: sourceState.tempo, timeSignature: sourceState.timeSignature, keyFifths: sourceState.keyFifths });
  const reExportedMusicXml = exportComposerToMusicXml(importedState);
  const sourceSnapshot = createProfessionalMusicXmlSnapshot(sourceState);
  const importedSnapshot = createProfessionalMusicXmlSnapshot(importedState);
  const issues = compareProfessionalSnapshots(sourceSnapshot, importedSnapshot);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity !== 'error');
  return {
    version: HYBRID_MUSICXML_PRO_VERIFICATION_VERSION,
    ok: errors.length === 0,
    exportedMusicXml,
    importedState,
    reExportedMusicXml,
    sourceSnapshot,
    importedSnapshot,
    issues,
    errors,
    warnings,
    compatibility: {
      canExportMusicXml: exportedMusicXml.includes('<score-partwise'),
      canImportOwnMusicXml: importedSnapshot.measureCount === sourceSnapshot.measureCount,
      preservesPitchDuration: errors.filter((e) => e.code === 'EVENT_MISMATCH').length === 0,
      preservesCoreSymbols: warnings.length === 0,
      museScoreCheckRecommended: true
    },
    summary: errors.length
      ? `v191 MusicXML verification FAILED: ${errors.length} lỗi, ${warnings.length} cảnh báo`
      : warnings.length
        ? `v191 MusicXML verification OK core, còn ${warnings.length} cảnh báo ký hiệu nâng cao`
        : `v191 MusicXML verification OK: ${sourceSnapshot.measureCount} ô, ${sourceSnapshot.noteCount} nốt, ${sourceSnapshot.restCount} nghỉ`
  };
}

export function buildProfessionalMusicXmlVerificationReport(state = {}) {
  const report = verifyProfessionalMusicXmlImportExport(state);
  return JSON.stringify({
    version: report.version,
    ok: report.ok,
    summary: report.summary,
    compatibility: report.compatibility,
    errors: report.errors,
    warnings: report.warnings,
    supportedObjects: report.sourceSnapshot.supportedObjects,
    importedObjects: report.importedSnapshot.supportedObjects
  }, null, 2);
}
