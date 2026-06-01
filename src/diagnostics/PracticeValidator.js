export const PRACTICE_VALIDATOR_VERSION = 61;

export function validatePracticeContext(ctx = {}) {
  const issues = [];
  const warnings = [];
  const tl = ctx.tl || {};
  const onsetEvents = Array.isArray(tl.onsetEvents) ? tl.onsetEvents : [];
  const stepIndex = Number(ctx.practiceStepIndex || 0);
  const current = onsetEvents[stepIndex];
  const expected = Array.isArray(ctx.expectedPracticePitches) ? ctx.expectedPracticePitches : [];
  const stats = {
    practiceStepMode: Boolean(ctx.practiceStepMode),
    practiceModeSource: ctx.practiceModeSource || 'off',
    stepIndex,
    totalSteps: onsetEvents.length,
    expectedPitches: expected.length,
    hitPitches: Array.isArray(ctx.practiceHitSet) ? ctx.practiceHitSet.length : 0
  };
  if (stats.practiceStepMode && !onsetEvents.length) issues.push('Wait Mode đang bật nhưng không có onsetEvents.');
  if (stats.practiceStepMode && (stepIndex < 0 || stepIndex >= onsetEvents.length)) issues.push('practiceStepIndex nằm ngoài timeline.');
  if (stats.practiceStepMode && current && !expected.length) warnings.push('Step hiện tại không có expected pitches; nên skip onset rỗng.');
  if (ctx.practiceStats && Number(ctx.practiceStats.wrong || 0) > Number(ctx.practiceStats.correct || 0) * 3 + 10) warnings.push('Tỉ lệ sai cao; Coach nên đề xuất loop/tempo thấp hơn.');
  const score = Math.max(0, 100 - issues.length * 35 - warnings.length * 8);
  return {
    version: PRACTICE_VALIDATOR_VERSION,
    status: issues.length ? 'fail' : warnings.length ? 'warn' : 'pass',
    score,
    issues,
    warnings,
    stats
  };
}
