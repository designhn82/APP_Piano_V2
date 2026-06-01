import { runAppHealthCheck } from './AppHealthCheck.js';

export const DEBUG_PACKAGE_EXPORTER_VERSION = 61;

function safeJsonClone(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch { return String(value); }
}

export function createDebugPackage(context = {}) {
  const health = context.health || runAppHealthCheck(context);
  return {
    version: DEBUG_PACKAGE_EXPORTER_VERSION,
    appVersion: 'v61-diagnostics-quality-center',
    generatedAt: new Date().toISOString(),
    fileName: context.fileName || '',
    status: context.status || '',
    sampleStatus: context.sampleStatus || '',
    cursorStatus: context.cursorStatus || '',
    midiStatus: context.midiStatus || '',
    health,
    timelineSummary: {
      totalTicks: context.tl?.totalTicks || 0,
      onsetEvents: context.tl?.onsetEvents?.length || 0,
      playbackNotes: context.tl?.playbackNotes?.length || 0,
      measures: context.tl?.score?.measures?.length || 0,
      warnings: context.tl?.warnings || []
    },
    practice: {
      stepMode: context.practiceStepMode,
      source: context.practiceModeSource,
      stepIndex: context.practiceStepIndex,
      stats: safeJsonClone(context.practiceStats || {})
    },
    midiImportReport: safeJsonClone(context.lastMidiImportReport || null),
    practiceReport: safeJsonClone(context.lastPracticeReport || null),
    library: {
      count: context.scoreLibrary?.length || 0,
      items: (context.scoreLibrary || []).slice(0, 100).map((item) => ({ id: item.id, name: item.name, savedAt: item.savedAt, sourceType: item.sourceType, storage: item.storage }))
    },
    xmlPreview: String(context.xml || '').slice(0, 5000),
    log: Array.isArray(context.log) ? context.log.slice(-200) : []
  };
}

export function downloadDebugPackage(context = {}) {
  const pack = createDebugPackage(context);
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `piano-debug-package-v61-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
  return pack;
}
