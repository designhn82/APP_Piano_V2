export const PLAYBACK_VALIDATOR_VERSION = 61;

export function validatePlaybackTimeline(tl = {}) {
  const issues = [];
  const warnings = [];
  const onsetEvents = Array.isArray(tl.onsetEvents) ? tl.onsetEvents : [];
  const playbackNotes = Array.isArray(tl.playbackNotes) ? tl.playbackNotes : [];
  const stats = {
    totalTicks: Number(tl.totalTicks || 0),
    onsetEvents: onsetEvents.length,
    playbackNotes: playbackNotes.length,
    emptyOnsets: 0,
    unsortedOnsets: 0,
    invalidNotes: 0,
    duplicateOnsetPitches: 0
  };
  if (!stats.totalTicks) warnings.push('Timeline totalTicks = 0; bản nhạc có thể chưa parse xong hoặc không có nốt.');
  if (!onsetEvents.length) warnings.push('Không có onsetEvents để playback/practice.');
  let prevTick = -Infinity;
  for (const ev of onsetEvents) {
    const tick = Number(ev?.tick ?? 0);
    if (tick < prevTick) stats.unsortedOnsets += 1;
    prevTick = tick;
    const notes = Array.isArray(ev?.notes) ? ev.notes.filter((n) => !n?.rest) : [];
    if (!notes.length) stats.emptyOnsets += 1;
    const seen = new Set();
    for (const n of notes) {
      const pitch = Number(n?.pitch);
      if (!Number.isFinite(pitch) || pitch < 0 || pitch > 127) stats.invalidNotes += 1;
      if (seen.has(pitch)) stats.duplicateOnsetPitches += 1;
      seen.add(pitch);
    }
  }
  if (stats.unsortedOnsets) issues.push(`${stats.unsortedOnsets} onset bị sai thứ tự tick.`);
  if (stats.invalidNotes) issues.push(`${stats.invalidNotes} note có pitch không hợp lệ.`);
  if (stats.emptyOnsets) warnings.push(`${stats.emptyOnsets} onset rỗng; Wait Mode có thể cần skip.`);
  if (stats.duplicateOnsetPitches) warnings.push(`${stats.duplicateOnsetPitches} pitch trùng trong cùng onset.`);
  const score = Math.max(0, 100 - issues.length * 35 - warnings.length * 8);
  return {
    version: PLAYBACK_VALIDATOR_VERSION,
    status: issues.length ? 'fail' : warnings.length ? 'warn' : 'pass',
    score,
    issues,
    warnings,
    stats
  };
}
