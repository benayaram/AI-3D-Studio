import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import {
  ALLOWED_RATIOS,
  ALLOWED_VOICES,
  DEFAULT_HTML_MODEL,
  DEFAULT_SCRIPT_MODEL,
  DEFAULT_TTS_MODEL,
  resolveAspectRatio,
} from '../config/studioOptions.js';
import {
  generateSceneHtml,
  generateScript,
  generateTTS,
} from '../services/geminiService.js';
import { renderSceneFrames } from '../services/renderService.js';
import {
  remuxAudioWithExistingVideo,
  stitchAndMux,
} from '../services/ffmpegService.js';
import {
  emitJobUpdate,
  getJobDir,
  getJobEmitter,
  listAllJobs,
  readJobMetadata,
  writeJobMetadata,
} from '../services/jobStore.js';

const router = express.Router();

function sanitizeId(rawId) {
  if (!/^[a-zA-Z0-9_-]+$/.test(rawId)) {
    const err = new Error('Invalid job ID.');
    err.statusCode = 400;
    throw err;
  }
  return rawId;
}

function buildAssetUrls(jobId, flags = {}) {
  return {
    sceneUrl: flags.hasScene ? `/workspace/${jobId}/scene.html` : null,
    audioUrl: flags.hasAudio ? `/workspace/${jobId}/voiceover.wav` : null,
    videoUrl: flags.hasVideo ? `/workspace/${jobId}/final.mp4` : null,
  };
}

async function fileExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function hydrateJob(jobId) {
  const meta = await readJobMetadata(jobId);
  const jobDir = getJobDir(jobId);
  const [hasScene, hasAudio, hasVideo, scriptText] = await Promise.all([
    fileExists(path.join(jobDir, 'scene.html')),
    fileExists(path.join(jobDir, 'voiceover.wav')),
    fileExists(path.join(jobDir, 'final.mp4')),
    fs.readFile(path.join(jobDir, 'script.txt'), 'utf-8').catch(() => ''),
  ]);
  return {
    ...meta,
    script: scriptText,
    assets: buildAssetUrls(jobId, { hasScene, hasAudio, hasVideo }),
  };
}

async function updateAndEmit(jobId, patch) {
  const current = await readJobMetadata(jobId);
  const merged = {
    ...current,
    ...patch,
    stages: {
      ...current.stages,
      ...(patch.stages || {}),
    },
    progress: {
      ...current.progress,
      ...(patch.progress || {}),
    },
  };
  const saved = await writeJobMetadata(jobId, merged);
  const hydrated = await hydrateJob(jobId).catch(() => saved);
  emitJobUpdate(jobId, hydrated);
  return hydrated;
}

// GET /api/jobs - Job History gallery
router.get('/', async (_req, res, next) => {
  try {
    const jobs = await listAllJobs();
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id - Single job metadata & script
router.get('/:id', async (req, res, next) => {
  try {
    const jobId = sanitizeId(req.params.id);
    const job = await hydrateJob(jobId);
    res.json({ job });
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'Job not found.' });
    }
    next(err);
  }
});

// GET /api/jobs/:id/events - SSE live progress stream
router.get('/:id/events', async (req, res) => {
  let jobId;
  try {
    jobId = sanitizeId(req.params.id);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const snapshot = await hydrateJob(jobId);
    sendEvent(snapshot);
  } catch {
    sendEvent({ id: jobId, status: 'error', error: 'Job not found.' });
  }

  const emitter = getJobEmitter(jobId);
  const onUpdate = (payload) => sendEvent(payload);
  emitter.on('update', onUpdate);

  const heartbeat = setInterval(() => {
    res.write(': keep-alive\n\n');
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    emitter.off('update', onUpdate);
  });
});

// POST /api/jobs - Create job & run HTML Gen + Script Gen + TTS Audio
router.post('/', async (req, res, next) => {
  try {
    const {
      subject,
      details = '',
      duration = 30,
      aspectRatio = '9:16',
      fps = 30,
      voice = 'Charon',
      htmlModel,
      scriptModel,
      ttsModel,
      customScript = '',
      scriptMode,
    } = req.body || {};

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return res.status(400).json({ error: 'Subject is required.' });
    }

    const trimmedCustomScript = typeof customScript === 'string' ? customScript.trim() : '';
    const useCustomScript = Boolean(trimmedCustomScript) && scriptMode !== 'auto';

    const cleanDuration = Math.min(60, Math.max(15, Number(duration) || 30));
    const cleanRatio = resolveAspectRatio(aspectRatio);
    const cleanFps = Number(fps) === 60 ? 60 : 30;
    const cleanVoice = ALLOWED_VOICES.has(voice) ? voice : 'Charon';
    const resolvedHtmlModel = htmlModel || process.env.GEMINI_HTML_MODEL || DEFAULT_HTML_MODEL;
    const resolvedScriptModel = scriptModel || process.env.GEMINI_SCRIPT_MODEL || DEFAULT_SCRIPT_MODEL;
    const resolvedTtsModel = ttsModel || process.env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL;
    const apiKey = req.get('x-gemini-api-key') || undefined;

    const jobId = `job_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    const jobDir = getJobDir(jobId);
    await fs.mkdir(jobDir, { recursive: true });

    const initialMeta = {
      id: jobId,
      subject: subject.trim(),
      details: String(details || '').trim(),
      duration: cleanDuration,
      aspectRatio: cleanRatio,
      fps: cleanFps,
      voice: cleanVoice,
      htmlModel: resolvedHtmlModel,
      scriptModel: resolvedScriptModel,
      ttsModel: resolvedTtsModel,
      scriptMode: useCustomScript ? 'custom' : 'auto',
      status: 'generating',
      currentStage: 'html_gen',
      error: null,
      stages: {
        html_gen: 'active',
        script_gen: 'pending',
        tts_audio: 'pending',
        frame_capture: 'pending',
        ffmpeg_mux: 'pending',
      },
      progress: {
        frame: 0,
        totalFrames: cleanDuration * cleanFps,
        percent: 0,
      },
      createdAt: new Date().toISOString(),
    };

    if (useCustomScript) {
      await fs.writeFile(path.join(jobDir, 'script.txt'), trimmedCustomScript, 'utf-8');
    }

    const created = await writeJobMetadata(jobId, initialMeta);
    res.status(201).json({
      job: {
        ...created,
        script: useCustomScript ? trimmedCustomScript : '',
        assets: buildAssetUrls(jobId),
      },
    });

    // Execute Stage 1 -> 3 in background so SSE streams live updates
    (async () => {
      try {
        emitJobUpdate(jobId, {
          ...created,
          script: useCustomScript ? trimmedCustomScript : '',
          assets: buildAssetUrls(jobId),
        });

        // Stage 1: HTML Gen
        const sceneHtml = await generateSceneHtml({
          subject: initialMeta.subject,
          details: initialMeta.details,
          duration: cleanDuration,
          aspectRatio: cleanRatio,
          customScript: useCustomScript ? trimmedCustomScript : undefined,
          model: initialMeta.htmlModel,
          apiKey,
        });
        await fs.writeFile(path.join(jobDir, 'scene.html'), sceneHtml, 'utf-8');

        let script = trimmedCustomScript;
        if (useCustomScript) {
          await updateAndEmit(jobId, {
            currentStage: 'tts_audio',
            stages: { html_gen: 'done', script_gen: 'done', tts_audio: 'active' },
          });
        } else {
          await updateAndEmit(jobId, {
            currentStage: 'script_gen',
            stages: { html_gen: 'done', script_gen: 'active' },
          });

          // Stage 2: Script Gen
          script = await generateScript({
            subject: initialMeta.subject,
            details: initialMeta.details,
            duration: cleanDuration,
            model: initialMeta.scriptModel,
            apiKey,
          });
          await fs.writeFile(path.join(jobDir, 'script.txt'), script, 'utf-8');

          await updateAndEmit(jobId, {
            currentStage: 'tts_audio',
            stages: { script_gen: 'done', tts_audio: 'active' },
          });
        }

        // Stage 3: TTS Audio
        await generateTTS({
          script,
          voiceName: cleanVoice,
          outPath: path.join(jobDir, 'voiceover.wav'),
          model: initialMeta.ttsModel,
          apiKey,
        });

        await updateAndEmit(jobId, {
          status: 'assets_ready',
          currentStage: 'assets_ready',
          stages: { tts_audio: 'done' },
        });
      } catch (err) {
        console.error(`[job ${jobId}] asset generation failed:`, err);
        const cur = await readJobMetadata(jobId).catch(() => initialMeta);
        const failedStages = { ...cur.stages };
        if (cur.currentStage && failedStages[cur.currentStage] === 'active') {
          failedStages[cur.currentStage] = 'error';
        }
        await updateAndEmit(jobId, {
          status: 'error',
          error: err.message || 'Asset generation failed.',
          stages: failedStages,
        }).catch(() => {});
      }
    })();
  } catch (err) {
    next(err);
  }
});

// POST /api/jobs/:id/scene - Regenerate 3D scene HTML only
router.post('/:id/scene', async (req, res, next) => {
  try {
    const jobId = sanitizeId(req.params.id);
    const meta = await readJobMetadata(jobId);
    const jobDir = getJobDir(jobId);
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const htmlModel = req.body?.htmlModel || meta.htmlModel;

    await updateAndEmit(jobId, {
      status: 'generating',
      currentStage: 'html_gen',
      error: null,
      htmlModel,
      stages: { html_gen: 'active' },
    });

    res.status(202).json({ ok: true, jobId });

    (async () => {
      try {
        const sceneHtml = await generateSceneHtml({
          subject: meta.subject,
          details: meta.details,
          duration: meta.duration,
          aspectRatio: meta.aspectRatio,
          customScript:
            meta.scriptMode === 'custom'
              ? await fs.readFile(path.join(jobDir, 'script.txt'), 'utf-8').catch(() => undefined)
              : undefined,
          model: htmlModel,
          apiKey,
        });
        await fs.writeFile(path.join(jobDir, 'scene.html'), sceneHtml, 'utf-8');
        await updateAndEmit(jobId, {
          status: 'assets_ready',
          currentStage: 'assets_ready',
          stages: { html_gen: 'done' },
        });
      } catch (err) {
        await updateAndEmit(jobId, {
          status: 'error',
          error: err.message || 'Scene regeneration failed.',
          stages: { html_gen: 'error' },
        }).catch(() => {});
      }
    })();
  } catch (err) {
    next(err);
  }
});

// POST /api/jobs/:id/tts - Update script & regenerate TTS (and re-mux if final.mp4 exists)
router.post('/:id/tts', async (req, res, next) => {
  try {
    const jobId = sanitizeId(req.params.id);
    const meta = await readJobMetadata(jobId);
    const jobDir = getJobDir(jobId);
    const apiKey = req.get('x-gemini-api-key') || undefined;

    const nextScript =
      typeof req.body?.script === 'string' && req.body.script.trim()
        ? req.body.script.trim()
        : await fs.readFile(path.join(jobDir, 'script.txt'), 'utf-8');

    const nextVoice = ALLOWED_VOICES.has(req.body?.voice) ? req.body.voice : meta.voice;
    const nextTtsModel = req.body?.ttsModel || meta.ttsModel || DEFAULT_TTS_MODEL;

    await fs.writeFile(path.join(jobDir, 'script.txt'), nextScript, 'utf-8');
    await updateAndEmit(jobId, {
      status: 'generating',
      currentStage: 'tts_audio',
      voice: nextVoice,
      ttsModel: nextTtsModel,
      error: null,
      stages: { tts_audio: 'active' },
    });

    res.status(202).json({ ok: true, jobId });

    (async () => {
      try {
        const audioPath = path.join(jobDir, 'voiceover.wav');
        await generateTTS({
          script: nextScript,
          voiceName: nextVoice,
          outPath: audioPath,
          model: nextTtsModel,
          apiKey,
        });

        const finalPath = path.join(jobDir, 'final.mp4');
        const hasFinal = await fileExists(finalPath);
        if (hasFinal) {
          await updateAndEmit(jobId, {
            currentStage: 'ffmpeg_mux',
            stages: { tts_audio: 'done', ffmpeg_mux: 'active' },
          });
          const syncInfo = await remuxAudioWithExistingVideo({ finalPath, audioPath });
          await updateAndEmit(jobId, {
            status: 'completed',
            currentStage: 'completed',
            syncInfo,
            stages: { ffmpeg_mux: 'done' },
          });
        } else {
          await updateAndEmit(jobId, {
            status: 'assets_ready',
            currentStage: 'assets_ready',
            stages: { tts_audio: 'done' },
          });
        }
      } catch (err) {
        await updateAndEmit(jobId, {
          status: 'error',
          error: err.message || 'TTS regeneration failed.',
          stages: { tts_audio: 'error' },
        }).catch(() => {});
      }
    })();
  } catch (err) {
    next(err);
  }
});

// POST /api/jobs/:id/render - Playwright frame capture + FFmpeg stitch & auto-sync
router.post('/:id/render', async (req, res, next) => {
  try {
    const jobId = sanitizeId(req.params.id);
    const meta = await readJobMetadata(jobId);
    const jobDir = getJobDir(jobId);

    const scenePath = path.join(jobDir, 'scene.html');
    if (!(await fileExists(scenePath))) {
      return res.status(400).json({ error: 'Generate scene.html before rendering.' });
    }

    const fps = Number(req.body?.fps) === 60 ? 60 : meta.fps || 30;
    const aspectRatio = ALLOWED_RATIOS.has(req.body?.aspectRatio)
      ? req.body.aspectRatio
      : meta.aspectRatio || '9:16';
    const totalFrames = Math.max(1, Math.round(meta.duration * fps));

    await updateAndEmit(jobId, {
      status: 'rendering',
      currentStage: 'frame_capture',
      fps,
      aspectRatio,
      error: null,
      stages: {
        frame_capture: 'active',
        ffmpeg_mux: 'pending',
      },
      progress: {
        frame: 0,
        totalFrames,
        percent: 0,
      },
    });

    res.status(202).json({ ok: true, jobId });

    const serverOrigin = `${req.protocol}://${req.get('host')}`;
    const sceneUrl = `${serverOrigin}/workspace/${jobId}/scene.html`;
    const framesDir = path.join(jobDir, 'frames');
    const audioPath = path.join(jobDir, 'voiceover.wav');
    const videoOnlyPath = path.join(jobDir, 'video_only.mp4');
    const finalPath = path.join(jobDir, 'final.mp4');

    (async () => {
      try {
        let lastEmitAt = 0;
        await renderSceneFrames({
          sceneUrl,
          framesDir,
          duration: meta.duration,
          fps,
          aspectRatio,
          onProgress: ({ frame, totalFrames: total }) => {
            const now = Date.now();
            if (frame === 1 || frame === total || now - lastEmitAt >= 200) {
              lastEmitAt = now;
              const percent = Math.round((frame / total) * 100);
              updateAndEmit(jobId, {
                progress: { frame, totalFrames: total, percent },
              }).catch(() => {});
            }
          },
        });

        await updateAndEmit(jobId, {
          currentStage: 'ffmpeg_mux',
          stages: { frame_capture: 'done', ffmpeg_mux: 'active' },
          progress: { frame: totalFrames, totalFrames, percent: 100 },
        });

        const syncInfo = await stitchAndMux({
          framesDir,
          audioPath,
          videoOnlyPath,
          finalPath,
          fps,
        });

        await updateAndEmit(jobId, {
          status: 'completed',
          currentStage: 'completed',
          syncInfo,
          stages: { ffmpeg_mux: 'done' },
        });
      } catch (err) {
        console.error(`[job ${jobId}] render failed:`, err);
        const cur = await readJobMetadata(jobId).catch(() => meta);
        const failedStages = { ...cur.stages };
        if (cur.currentStage && failedStages[cur.currentStage] === 'active') {
          failedStages[cur.currentStage] = 'error';
        }
        await updateAndEmit(jobId, {
          status: 'error',
          error: err.message || 'Render pipeline failed.',
          stages: failedStages,
        }).catch(() => {});
      }
    })();
  } catch (err) {
    next(err);
  }
});

// DELETE /api/jobs/:id - Remove job from workspace
router.delete('/:id', async (req, res, next) => {
  try {
    const jobId = sanitizeId(req.params.id);
    await fs.rm(getJobDir(jobId), { recursive: true, force: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
