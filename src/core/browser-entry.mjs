import { createLocalCore } from './core.mjs';
import { LegacyDataAdapter } from './legacy-adapter.mjs';

try {
  const core = await createLocalCore({ sessionStorage: window.sessionStorage });
  window.AccountingCore = core;
  const adapter = new LegacyDataAdapter({ core, ui: window.LegacyAppUI, storage: window.localStorage });
  window.LegacyAppAdapter = adapter;
  await adapter.start();
} catch (error) {
  if (window.LegacyAppUI) window.LegacyAppUI.showFatal(error.message || 'Gagal membuka penyimpanan lokal.');
  else throw error;
}
