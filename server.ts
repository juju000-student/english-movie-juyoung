import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import healthHandler from './api/health';
import generateScriptHandler from './api/script/generate';
import regenerateBeatHandler from './api/script/regenerate-beat';
import ttsLineHandler from './api/tts/line';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Mount the same serverless handlers used on Vercel so local dev & production stay 100% in sync
  app.all('/api/health', (req, res) => healthHandler(req, res));
  app.all('/api/script/generate', (req, res) => void generateScriptHandler(req, res));
  app.all('/api/script/regenerate-beat', (req, res) => void regenerateBeatHandler(req, res));
  app.all('/api/tts/line', (req, res) => void ttsLineHandler(req, res));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My Movie Expression Clip server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
