export const COMPOSER_VALIDATOR_VERSION = 61;

export function validateComposerDraft(state) {
  const issues = [];
  const warnings = [];
  const measures = Array.isArray(state?.measures) ? state.measures : [];
  const stats = {
    measures: measures.length,
    events: 0,
    notes: 0,
    rests: 0,
    chords: 0,
    overfilledMeasures: 0,
    emptyMeasures: 0
  };
  if (!state) {
    issues.push('Composer State chưa tồn tại.');
  }
  if (!measures.length) warnings.push('Composer chưa có ô nhịp nào.');
  if (!state?.title) warnings.push('Composer chưa có tiêu đề bản nhạc.');
  for (const measure of measures) {
    const events = Array.isArray(measure?.events) ? measure.events : [];
    if (!events.length) stats.emptyMeasures += 1;
    stats.events += events.length;
    for (const ev of events) {
      if (ev?.rest) stats.rests += 1;
      else stats.notes += 1;
      if (Array.isArray(ev?.pitches) && ev.pitches.length > 1) stats.chords += 1;
      if (Number(ev?.durationTicks || ev?.duration || 0) < 0) issues.push(`Ô ${measure.number || '?'} có event duration âm.`);
    }
    if (measure?.integrity?.overfilled) stats.overfilledMeasures += 1;
  }
  if (stats.overfilledMeasures) warnings.push(`${stats.overfilledMeasures} ô nhịp có thể vượt nhịp; nên chạy Smart Repair.`);
  const score = Math.max(0, 100 - issues.length * 35 - warnings.length * 8);
  return {
    version: COMPOSER_VALIDATOR_VERSION,
    status: issues.length ? 'fail' : warnings.length ? 'warn' : 'pass',
    score,
    issues,
    warnings,
    stats
  };
}
