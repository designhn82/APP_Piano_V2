import process from 'node:process';

async function optionalImport(spec) {
  try {
    await import(spec);
    return { spec, ok: true };
  } catch (error) {
    return { spec, ok: false, error: error?.code || error?.message || String(error) };
  }
}

async function verify() {
  const results = [];
  for (const spec of ['verovio/wasm', 'verovio/esm', 'verovio']) {
    results.push(await optionalImport(spec));
  }
  const hasPreferred = results.find((r) => r.spec === 'verovio/wasm')?.ok && results.find((r) => r.spec === 'verovio/esm')?.ok;
  const hasRoot = results.find((r) => r.spec === 'verovio')?.ok;
  if (hasPreferred || hasRoot) {
    console.log('[v180 dependency check] Verovio available:', results.filter(r => r.ok).map(r => r.spec).join(', '));
    return;
  }
  console.warn('\n[v180 dependency check] Verovio chưa sẵn sàng, app sẽ dùng fallback SVG renderer để không chết Vite.');
  console.warn('Muốn render Verovio thật, chạy trong thư mục piano_v177_pro:');
  console.warn('  npm install verovio@6.2.0');
  console.warn('Chi tiết:');
  for (const item of results) console.warn(`- ${item.spec}: ${item.ok ? 'OK' : item.error}`);
  // Do not fail CI/dev server because the bridge is optional and Vite-safe.
  process.exit(0);
}

verify();
