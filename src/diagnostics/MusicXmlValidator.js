export const MUSIC_XML_VALIDATOR_VERSION = 61;

function parseXml(xmlText) {
  if (!xmlText || typeof xmlText !== 'string') {
    return { ok: false, error: 'XML rỗng hoặc không phải chuỗi.' };
  }
  if (typeof DOMParser === 'undefined') {
    const hasScore = /<score-partwise|<score-timewise/.test(xmlText);
    return { ok: hasScore, doc: null, warning: 'DOMParser không có trong môi trường test; đã kiểm tra bằng fallback text.' };
  }
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) return { ok: false, error: parserError.textContent?.slice(0, 240) || 'XML parsererror.' };
  return { ok: true, doc };
}

export function validateMusicXml(xmlText) {
  const issues = [];
  const warnings = [];
  const parsed = parseXml(xmlText);
  if (!parsed.ok) {
    return {
      version: MUSIC_XML_VALIDATOR_VERSION,
      status: 'fail',
      score: 0,
      issues: [parsed.error || 'Không parse được MusicXML.'],
      warnings,
      stats: { measures: 0, notes: 0, rests: 0, parts: 0 }
    };
  }
  if (parsed.warning) warnings.push(parsed.warning);
  const text = String(xmlText || '');
  const stats = {
    bytes: text.length,
    parts: 0,
    measures: 0,
    notes: 0,
    rests: 0,
    directions: 0,
    divisions: 0,
    durationsMissing: 0,
    negativeDurations: 0
  };

  if (parsed.doc) {
    const doc = parsed.doc;
    const root = doc.documentElement?.tagName || '';
    if (!['score-partwise', 'score-timewise'].includes(root)) issues.push(`Root MusicXML không chuẩn: ${root || 'không có root'}.`);
    stats.parts = doc.querySelectorAll('part').length;
    stats.measures = doc.querySelectorAll('measure').length;
    stats.notes = doc.querySelectorAll('note').length;
    stats.rests = doc.querySelectorAll('note rest').length;
    stats.directions = doc.querySelectorAll('direction').length;
    stats.divisions = doc.querySelectorAll('divisions').length;
    if (!doc.querySelector('part-list')) issues.push('Thiếu <part-list>.');
    if (!stats.parts) issues.push('Không có <part>.');
    if (!stats.measures) issues.push('Không có <measure>.');
    if (!stats.notes) warnings.push('Không có note/rest nào để phát hoặc luyện.');
    doc.querySelectorAll('note').forEach((note) => {
      const durationEl = note.querySelector(':scope > duration');
      if (!durationEl && !note.querySelector(':scope > grace')) stats.durationsMissing += 1;
      const duration = Number(durationEl?.textContent || 0);
      if (duration < 0) stats.negativeDurations += 1;
    });
  } else {
    stats.parts = (text.match(/<part[\s>]/g) || []).length;
    stats.measures = (text.match(/<measure[\s>]/g) || []).length;
    stats.notes = (text.match(/<note[\s>]/g) || []).length;
    stats.rests = (text.match(/<rest[\s/>]/g) || []).length;
    if (!/<part-list/.test(text)) issues.push('Thiếu <part-list>.');
    if (!stats.measures) issues.push('Không có <measure>.');
  }

  if (stats.durationsMissing > 0) warnings.push(`${stats.durationsMissing} note không có duration; có thể là grace note hoặc MusicXML thiếu dữ liệu.`);
  if (stats.negativeDurations > 0) issues.push(`${stats.negativeDurations} duration âm.`);
  if (!/<sound\s+tempo=/.test(text)) warnings.push('Không thấy <sound tempo>; playback có thể dùng tempo mặc định.');

  const score = Math.max(0, 100 - issues.length * 35 - warnings.length * 8);
  return {
    version: MUSIC_XML_VALIDATOR_VERSION,
    status: issues.length ? 'fail' : warnings.length ? 'warn' : 'pass',
    score,
    issues,
    warnings,
    stats
  };
}
