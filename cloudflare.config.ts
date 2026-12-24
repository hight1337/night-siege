import { defineConfig } from 'cf/config';

// Cloudflare serves the built game as static files; there is no server code.
export default defineConfig({ worker: { name: 'night-siege', compatibilityDate: '2026-12-01' } });
