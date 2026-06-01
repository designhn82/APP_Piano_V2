// src/composer/ComposerPluginSystem.js
// v127 — Plugin / Automation System

export const COMPOSER_PLUGIN_SYSTEM_VERSION = 127;

export function createComposerPlugin({ id, name, description = "", version = "1.0.0", category = "utility", run }) {
  if (!id || !name || typeof run !== "function") throw new Error("Plugin cần id, name và run()");
  return { id, name, description, version, category, run };
}

export function createPluginRegistry(plugins = []) {
  const map = new Map();
  plugins.forEach((p) => map.set(p.id, p));
  return { version: COMPOSER_PLUGIN_SYSTEM_VERSION, plugins: map };
}

export async function runComposerPlugin(registry, pluginId, context = {}) {
  const plugin = registry?.plugins?.get(pluginId);
  if (!plugin) return { ok: false, error: `Không thấy plugin ${pluginId}` };
  try {
    const result = await plugin.run(context);
    return { ok: true, pluginId, result };
  } catch (err) {
    return { ok: false, pluginId, error: String(err?.message || err) };
  }
}

export const DEFAULT_COMPOSER_PLUGINS = [
  createComposerPlugin({
    id: "auto-fingering-basic",
    name: "Auto Fingering Basic",
    category: "fingering",
    description: "Đề xuất ngón tay cơ bản theo thứ tự pitch.",
    run: ({ state }) => ({ suggestions: (state.measures || []).flatMap((m, mi) => [1,2].flatMap((staff) => (m.events?.[staff] || []).map((ev, ei) => ({ measureIndex: mi, staff, eventIndex: ei, fingering: ev.rest ? "" : "1-2-3-4-5".split("-")[ei % 5] })) )) })
  }),
  createComposerPlugin({
    id: "harmony-analysis-basic",
    name: "Harmony Analysis Basic",
    category: "analysis",
    description: "Nhận diện hợp âm đơn giản từ pitch class.",
    run: ({ state }) => ({ chords: (state.measures || []).map((m, mi) => ({ measureIndex: mi, pitchCount: [1,2].flatMap((s) => m.events?.[s] || []).flatMap((e) => e.pitches || []).length })) })
  }),
  createComposerPlugin({
    id: "quantize-rhythm-basic",
    name: "Quantize Rhythm Basic",
    category: "midi-cleanup",
    description: "Báo cáo trường độ hiện tại để chuẩn bị quantize.",
    run: ({ state }) => ({ durations: (state.measures || []).flatMap((m) => [1,2].flatMap((s) => (m.events?.[s] || []).map((e) => e.durationId))) })
  })
];

export const DEFAULT_PLUGIN_REGISTRY = createPluginRegistry(DEFAULT_COMPOSER_PLUGINS);
