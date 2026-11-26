import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { chromium } from 'playwright';
import {
  DEFAULT_HTML_MODEL,
  DEFAULT_SCRIPT_MODEL,
  DEFAULT_TTS_MODEL,
} from './config/studioOptions.js';
import cloudRouter from './routes/cloud.js';
import jobsRouter from './routes/jobs.js';
import { checkMediaTools } from './services/ffmpegService.js';
import { ensureWorkspaceRoot, WORKSPACE_ROOT } from './services/jobStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const isVercel = Boolean(process.env.VERCEL);

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Static workspace serving so frontend and Playwright can access scene.html, voiceover.wav, final.mp4
await ensureWorkspaceRoot();
app.use(
  '/workspace',
  express.static(WORKSPACE_ROOT, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
      }
    },
  })
);

app.get('/api/health', async (_req, res) => {
  let media = { ffmpeg: false, ffprobe: false };
  let playwrightReady = false;

  if (!isVercel) {
    media = await checkMediaTools();
    try {
      const execPath = chromium.executablePath();
      await fs.access(execPath);
      playwrightReady = true;
    } catch {
      playwrightReady = false;
    }
  }

  const localRender = !isVercel && media.ffmpeg && media.ffprobe && playwrightReady;

  res.json({
    ok: true,
    mode: localRender ? 'local' : 'cloud',
    capabilities: {
      localRender,
      ffmpeg: media.ffmpeg,
      ffprobe: media.ffprobe,
      playwright: playwrightReady,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    models: {
      html: process.env.GEMINI_HTML_MODEL || DEFAULT_HTML_MODEL,
      script: process.env.GEMINI_SCRIPT_MODEL || DEFAULT_SCRIPT_MODEL,
      tts: process.env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL,
    },
  });
});

app.use('/api/cloud', cloudRouter);
app.use('/api/jobs', jobsRouter);

// Serve built frontend locally in single-server production mode (Vercel routes client separately)
if (!isVercel) {
  const clientDist = path.resolve(__dirname, '../client/dist');
  try {
    await fs.access(clientDist);
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/workspace/')) {
        return next();
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  } catch {
    // Dev mode runs Vite separately
  }
}

app.use((err, _req, res, _next) => {
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

if (!isVercel) {
  app.listen(PORT, () => {
    console.log(`Auto3D Studio server listening on http://localhost:${PORT}`);
  });
}

export default app;
