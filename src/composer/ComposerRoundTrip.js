// src/composer/ComposerRoundTrip.js
// v121 — MusicXML Round-trip Pro
// Validates original/exported MusicXML, analyzes preserved notation structure,
// and produces a diff report useful for Composer import/export QA.

export const COMPOSER_ROUNDTRIP_VERSION = 121;

const DYNAMIC_TAGS = ['ppp','pp','p','mp','mf','f','ff','fff','sfz','fp','rfz'];

function parseXml(xmlText) {
  if (typeof DOMParser === 'undefined') return null;
  const doc = new DOMParser().parseFromString(String(xmlText || ''), 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) throw new Error(err.textContent?.slice(0, 240) || 'XML parsererror');
  return doc;
}

function countRegex(xml, re) {
  return (String(xml || '').match(re) || []).length;
}

function firstText(doc, selector, fallback = '') {
  return (doc?.querySelector?.(selector)?.textContent || fallback || '').trim();
}

function allText(doc, selector) {
  return doc ? [...doc.querySelectorAll(selector)].map((n) => (n.textContent || '').trim()).filter(Boolean) : [];
}

function numberText(node, selector, fallback = 0) {
  const n = Number((node?.querySelector?.(selector)?.textContent || '').trim());
  return Number.isFinite(n) ? n : fallback;
}

export function validateMusicXmlText(xmlText) {
  const xml = String(xmlText || '');
  const errors = [];
  const warnings = [];
  if (!xml.trim()) errors.push('XML rỗng');
  if (!/<score-partwise\b|<score-timewise\b/i.test(xml)) errors.push('Không thấy <score-partwise> hoặc <score-timewise>');
  if (!/<part\b/i.test(xml)) errors.push('Không thấy <part>');
  if (!/<measure\b/i.test(xml)) errors.push('Không thấy <measure>');

  let doc = null;
  try { doc = parseXml(xml); } catch (err) { errors.push(`XML syntax: ${err?.message || err}`); }

  if (doc) {
    const root = doc.documentElement?.tagName || '';
    if (!['score-partwise', 'score-timewise'].includes(root)) errors.push(`Root không phải MusicXML score: ${root}`);
    const notes = doc.querySelectorAll('note').length;
    const measures = doc.querySelectorAll('part > measure, measure').length;
    const parts = doc.querySelectorAll('score-part').length;
    if (!parts) warnings.push('Không thấy score-part trong part-list');
    if (!notes) warnings.push('Không có note/rest nào trong score');
    if (!measures) errors.push('Không có measure');
    doc.querySelectorAll('measure').forEach((m, idx) => {
      const n = m.querySelectorAll('note').length;
      if (!n) warnings.push(`Ô ${idx + 1} không có note/rest`);
      m.querySelectorAll('note').forEach((note, ni) => {
        if (!note.querySelector(':scope > duration') && !note.querySelector(':scope > grace')) {
          warnings.push(`Ô ${idx + 1} note ${ni + 1} thiếu duration`);
        }
      });
    });
  }

  return { version: COMPOSER_ROUNDTRIP_VERSION, ok: errors.length === 0, errors, warnings };
}

function extractPitchSequence(doc, xml) {
  if (!doc) return [];
  return [...doc.querySelectorAll('note')].map((note) => {
    if (note.querySelector(':scope > rest')) return 'R';
    const pitch = note.querySelector(':scope > pitch');
    if (!pitch) return 'X';
    const step = firstText(pitch, 'step');
    const alter = firstText(pitch, 'alter');
    const octave = firstText(pitch, 'octave');
    return `${step}${alter ? Number(alter) > 0 ? '#' : 'b' : ''}${octave}`;
  });
}

function sequenceDigest(seq = []) {
  return {
    length: seq.length,
    head: seq.slice(0, 24),
    tail: seq.slice(-24),
    signature: seq.join('|').slice(0, 4000)
  };
}

function collectMeasureNumbers(doc) {
  if (!doc) return [];
  return [...doc.querySelectorAll('part > measure')].map((m, idx) => m.getAttribute('number') || String(idx + 1));
}

function collectTimeSignatures(doc) {
  if (!doc) return [];
  return [...doc.querySelectorAll('attributes > time')].map((t) => `${firstText(t,'beats')}/${firstText(t,'beat-type')}`).filter((x) => x !== '/');
}

function collectKeySignatures(doc) {
  if (!doc) return [];
  return [...doc.querySelectorAll('attributes > key')].map((k) => firstText(k, 'fifths', '0'));
}

function collectClefs(doc) {
  if (!doc) return [];
  return [...doc.querySelectorAll('attributes > clef')].map((c) => `${firstText(c,'sign')}${firstText(c,'line')}`);
}

function collectVoices(doc) {
  if (!doc) return [];
  return [...new Set([...doc.querySelectorAll('note > voice')].map((v) => (v.textContent || '').trim()).filter(Boolean))];
}

function dynamicCounts(xml) {
  return DYNAMIC_TAGS.reduce((acc, d) => {
    acc[d] = countRegex(xml, new RegExp(`<${d}\\s*/?>`, 'gi'));
    return acc;
  }, {});
}

export function analyzeMusicXmlStructure(xmlText) {
  const xml = String(xmlText || '');
  let doc = null;
  try { doc = parseXml(xml); } catch {}

  const pitchSeq = extractPitchSequence(doc, xml);
  const durations = doc ? [...doc.querySelectorAll('note > duration')].map((d) => Number(d.textContent || 0)).filter((n) => Number.isFinite(n)) : [];
  const measureNumbers = collectMeasureNumbers(doc);

  return {
    title: doc ? firstText(doc, 'work-title') || firstText(doc, 'movement-title') : '',
    composer: doc ? allText(doc, 'creator[type="composer"], creator').join(' · ') : '',
    parts: doc ? doc.querySelectorAll('score-part').length : countRegex(xml, /<score-part(?=[\s>])/gi),
    measures: doc ? doc.querySelectorAll('part > measure').length : countRegex(xml, /<measure(?=[\s>])/gi),
    measureNumbers,
    notes: doc ? doc.querySelectorAll('note').length : countRegex(xml, /<note(?=[\s>])/gi),
    pitchedNotes: doc ? doc.querySelectorAll('note > pitch').length : countRegex(xml, /<pitch\b/gi),
    rests: countRegex(xml, /<rest\b/gi),
    chords: countRegex(xml, /<chord\b/gi),
    voices: collectVoices(doc),
    uniqueVoiceCount: collectVoices(doc).length,
    staves: doc ? [...new Set([...doc.querySelectorAll('note > staff')].map((s) => s.textContent.trim()).filter(Boolean))].length : countRegex(xml, /<staff>/gi),
    ties: countRegex(xml, /<tie\b|<tied\b/gi),
    slurs: countRegex(xml, /<slur\b/gi),
    beams: countRegex(xml, /<beam\b/gi),
    articulations: countRegex(xml, /<articulations\b/gi),
    ornaments: countRegex(xml, /<ornaments\b/gi),
    dynamics: dynamicCounts(xml),
    dynamicTotal: Object.values(dynamicCounts(xml)).reduce((a, b) => a + b, 0),
    pedal: countRegex(xml, /<pedal\b/gi),
    repeats: countRegex(xml, /<repeat\b/gi),
    endings: countRegex(xml, /<ending\b/gi),
    segno: countRegex(xml, /<segno\b|dalsegno=/gi),
    coda: countRegex(xml, /<coda\b|tocoda=/gi),
    directions: countRegex(xml, /<direction\b/gi),
    directionWords: countRegex(xml, /<words\b/gi),
    harmonies: countRegex(xml, /<harmony\b/gi),
    lyrics: countRegex(xml, /<lyric\b/gi),
    timeChanges: collectTimeSignatures(doc),
    keyChanges: collectKeySignatures(doc),
    clefChanges: collectClefs(doc),
    divisions: doc ? [...doc.querySelectorAll('attributes > divisions')].map((d) => d.textContent.trim()).filter(Boolean) : [],
    durationSum: durations.reduce((a, b) => a + b, 0),
    pitchDigest: sequenceDigest(pitchSeq),
    rawBytes: xml.length
  };
}

function compareNumber(label, original, exported, severity = 'warn') {
  const delta = Number(exported || 0) - Number(original || 0);
  return { label, original, exported, delta, ok: delta === 0, severity };
}

function compareArray(label, original = [], exported = [], severity = 'warn') {
  const before = Array.isArray(original) ? original : [];
  const after = Array.isArray(exported) ? exported : [];
  const missing = before.filter((x) => !after.includes(x));
  const added = after.filter((x) => !before.includes(x));
  return {
    label,
    original: before,
    exported: after,
    delta: after.length - before.length,
    missing,
    added,
    ok: missing.length === 0 && added.length === 0,
    severity
  };
}

function comparePitchDigest(before, after) {
  const ok = before.signature === after.signature && before.length === after.length;
  return {
    label: 'pitch/rest sequence',
    original: before.length,
    exported: after.length,
    delta: after.length - before.length,
    ok,
    severity: 'error',
    headBefore: before.head,
    headAfter: after.head,
    tailBefore: before.tail,
    tailAfter: after.tail
  };
}

export function diffMusicXmlRoundTrip(originalXml, exportedXml) {
  const beforeValidation = validateMusicXmlText(originalXml);
  const afterValidation = validateMusicXmlText(exportedXml);
  const before = analyzeMusicXmlStructure(originalXml);
  const after = analyzeMusicXmlStructure(exportedXml);

  const checks = [
    compareNumber('parts', before.parts, after.parts, 'error'),
    compareNumber('measures', before.measures, after.measures, 'error'),
    compareNumber('notes', before.notes, after.notes, 'error'),
    compareNumber('pitched notes', before.pitchedNotes, after.pitchedNotes, 'error'),
    compareNumber('rests', before.rests, after.rests, 'warn'),
    compareNumber('chords', before.chords, after.chords, 'warn'),
    compareNumber('voices', before.uniqueVoiceCount, after.uniqueVoiceCount, 'warn'),
    compareNumber('staves', before.staves, after.staves, 'warn'),
    compareNumber('duration sum', before.durationSum, after.durationSum, 'error'),
    comparePitchDigest(before.pitchDigest, after.pitchDigest),
    compareNumber('ties/tieds', before.ties, after.ties),
    compareNumber('slurs', before.slurs, after.slurs),
    compareNumber('beams', before.beams, after.beams),
    compareNumber('articulation blocks', before.articulations, after.articulations),
    compareNumber('ornament blocks', before.ornaments, after.ornaments),
    compareNumber('dynamic total', before.dynamicTotal, after.dynamicTotal),
    compareNumber('pedal marks', before.pedal, after.pedal),
    compareNumber('repeat barlines', before.repeats, after.repeats, 'error'),
    compareNumber('endings', before.endings, after.endings),
    compareNumber('segno', before.segno, after.segno),
    compareNumber('coda', before.coda, after.coda),
    compareNumber('harmony symbols', before.harmonies, after.harmonies),
    compareNumber('lyrics', before.lyrics, after.lyrics),
    compareNumber('directions/text', before.directions, after.directions),
    compareNumber('direction words', before.directionWords, after.directionWords),
    compareArray('measure numbers', before.measureNumbers, after.measureNumbers, 'warn'),
    compareArray('time signatures', before.timeChanges, after.timeChanges, 'error'),
    compareArray('key signatures', before.keyChanges, after.keyChanges, 'warn'),
    compareArray('clefs', before.clefChanges, after.clefChanges, 'warn')
  ];

  const failed = checks.filter((c) => !c.ok);
  const lost = checks.filter((c) => Number(c.delta || 0) < 0 || c.missing?.length);
  const gained = checks.filter((c) => Number(c.delta || 0) > 0 || c.added?.length);
  const critical = failed.filter((c) => c.severity === 'error');

  return {
    version: COMPOSER_ROUNDTRIP_VERSION,
    generatedAt: new Date().toISOString(),
    ok: beforeValidation.ok && afterValidation.ok && critical.length === 0,
    beforeValidation,
    afterValidation,
    before,
    after,
    checks,
    failed,
    lost,
    gained,
    critical,
    summary: critical.length
      ? `Còn lỗi round-trip quan trọng: ${critical.map((c) => c.label).join(', ')}`
      : failed.length
        ? `Không mất cấu trúc chính, nhưng còn khác biệt phụ: ${failed.slice(0, 8).map((c) => c.label).join(', ')}`
        : 'Round-trip ổn: không thấy mất cấu trúc.'
  };
}

export function buildRoundTripQualityScore(report) {
  if (!report) return 0;
  let score = 100;
  for (const c of report.checks || []) {
    if (c.ok) continue;
    score -= c.severity === 'error' ? 18 : 6;
  }
  score -= (report.beforeValidation?.errors?.length || 0) * 20;
  score -= (report.afterValidation?.errors?.length || 0) * 20;
  return Math.max(0, Math.min(100, score));
}

export function downloadRoundTripReport(report, filename = 'musicxml-roundtrip-diff-report.json') {
  const blob = new Blob([JSON.stringify(report || {}, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
