import express from 'express';
import { ALLOWED_VOICES, resolveAspectRatio } from '../config/studioOptions.js';
import {
  generateSceneHtml,
  generateScript,
  generateTTS,
} from '../services/geminiService.js';

const router = express.Router();

router.post('/scene', async (req, res, next) => {
  try {
    const {
      subject,
      details = '',
      duration = 30,
      aspectRatio = '9:16',
      htmlModel,
      customScript,
      scriptMode,
    } = req.body || {};
    if (!subject?.trim()) {
      return res.status(400).json({ error: 'Subject is required.' });
    }
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const trimmedScript =
      typeof customScript === 'string' && scriptMode !== 'auto' ? customScript.trim() : '';
    const sceneHtml = await generateSceneHtml({
      subject: subject.trim(),
      details: String(details || '').trim(),
      duration: Math.min(60, Math.max(15, Number(duration) || 30)),
      aspectRatio: resolveAspectRatio(aspectRatio),
      customScript: trimmedScript || undefined,
      model: htmlModel,
      apiKey,
    });
    res.json({ sceneHtml });
  } catch (err) {
    next(err);
  }
});

router.post('/script', async (req, res, next) => {
  try {
    const { subject, details = '', duration = 30, scriptModel } = req.body || {};
    if (!subject?.trim()) {
      return res.status(400).json({ error: 'Subject is required.' });
    }
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const script = await generateScript({
      subject: subject.trim(),
      details: String(details || '').trim(),
      duration: Math.min(60, Math.max(15, Number(duration) || 30)),
      model: scriptModel,
      apiKey,
    });
    res.json({ script });
  } catch (err) {
    next(err);
  }
});

router.post('/tts', async (req, res, next) => {
  try {
    const { script, voice = 'Charon', ttsModel } = req.body || {};
    if (!script?.trim()) {
      return res.status(400).json({ error: 'Script is required.' });
    }
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const wavBuffer = await generateTTS({
      script: script.trim(),
      voiceName: ALLOWED_VOICES.has(voice) ? voice : 'Charon',
      model: ttsModel,
      apiKey,
    });
    res.json({
      audioBase64: wavBuffer.toString('base64'),
      mimeType: 'audio/wav',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
