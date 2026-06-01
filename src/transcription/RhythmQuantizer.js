export const QUANTIZE_GRID_TICKS = Object.freeze({
  "1/4": 480,
  "1/8": 240,
  "1/16": 120,
  "1/32": 60
});

export function quantizeTranscriptionEvents(events = [], grid = "1/16", strength = 1) {
  const q = QUANTIZE_GRID_TICKS[grid] || QUANTIZE_GRID_TICKS["1/16"];
  const amount = Math.max(0, Math.min(1, Number(strength)));
  return (events || []).map((ev) => {
    const targetStart = Math.round(Number(ev.startTick || 0) / q) * q;
    const targetDuration = Math.max(q, Math.round(Number(ev.durationTicks || q) / q) * q);
    return {
      ...ev,
      startTick: Math.round((Number(ev.startTick || 0) * (1 - amount)) + (targetStart * amount)),
      durationTicks: Math.round((Number(ev.durationTicks || q) * (1 - amount)) + (targetDuration * amount)),
      quantized: true,
      quantizeGrid: grid
    };
  }).sort((a, b) => a.startTick - b.startTick || (a.staff || 1) - (b.staff || 1));
}
