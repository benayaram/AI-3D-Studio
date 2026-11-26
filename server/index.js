import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { chromium } from 'playwright';
import jobsRouter from './routes/jobs.js';
import { checkMediaTools } from './services/ffmpegService.js';
import { ensureWorkspaceRoot, WORKSPACE_ROOT } from './services/jobStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;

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
  const media = await checkMediaTools();
  let playwrightReady = false;
  try {
    const execPath = chromium.executablePath();
    await fs.access(execPath);
    playwrightReady = true;
  } catch {
    playwrightReady = false;
  }

  res.json({
    ok: true,
    mode: 'local',
    capabilities: {
      localRender: media.ffmpeg && media.ffprobe && playwrightReady,
      ffmpeg: media.ffmpeg,
      ffprobe: media.ffprobe,
      playwright: playwrightReady,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    models: {
      html: process.env.GEMINI_HTML_MODEL || 'gemini-2.5-pro',
      script: process.env.GEMINI_SCRIPT_MODEL || 'gemini-2.5-flash',
      tts: process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts',
    },
  });
});

app.use('/api/jobs', jobsRouter);

// Serve built frontend in production if client/dist exists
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

app.use((err, _req, res, _next) => {
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Auto3D Studio server listening on http://localhost:${PORT}`);
});
