import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function attachApiMiddleware(server) {
  server.middlewares.use(async (req, res, next) => {
    if (!req.url || !req.url.startsWith('/api/')) return next();
    try {
      const modPath = './server/core.js';
      const { handleApiRequest } = await import(/* @vite-ignore */ modPath);
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 1_000_000) req.destroy();
      });
      req.on('end', () => {
        let body = {};
        try {
          if (raw.trim()) body = JSON.parse(raw);
        } catch {}
        handleApiRequest(req, res, body);
      });
    } catch {
      next();
    }
  });
}

function motionSajidApiPlugin() {
  return {
    name: 'motion-sajid-local-api',
    configureServer: attachApiMiddleware,
    configurePreviewServer: attachApiMiddleware,
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), motionSajidApiPlugin()],
  build: {
    sourcemap: false,
  },
});
