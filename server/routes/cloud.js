import express from 'express';
import {
  generateSceneHtml,
  generateScript,
  generateTTS,
} from '../services/geminiService.js';

const router = express.Router();

router.post('/scene', async (req, res, next) => {
  try {
    const { subject, details = '', duration = 30, aspectRatio = '9:16', htmlModel } =
      req.body || {};
    if (!subject?.trim()) {
      return res.status(400).json({ error: 'Subject is required.' });
    }
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const sceneHtml = await generateSceneHtml({
      subject: subject.trim(),
      details: String(details || '').trim(),
      duration: Math.min(60, Math.max(15, Number(duration) || 30)),
      aspectRatio: aspectRatio === '16:9' ? '16:9' : '9:16',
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
    const { subject, details = '', duration = 30 } = req.body || {};
    if (!subject?.trim()) {
      return res.status(400).json({ error: 'Subject is required.' });
    }
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const script = await generateScript({
      subject: subject.trim(),
      details: String(details || '').trim(),
      duration: Math.min(60, Math.max(15, Number(duration) || 30)),
      apiKey,
    });
    res.json({ script });
  } catch (err) {
    next(err);
  }
});

router.post('/tts', async (req, res, next) => {
  try {
    const { script, voice = 'Charon' } = req.body || {};
    if (!script?.trim()) {
      return res.status(400).json({ error: 'Script is required.' });
    }
    const apiKey = req.get('x-gemini-api-key') || undefined;
    const wavBuffer = await generateTTS({
      script: script.trim(),
      voiceName: voice,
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
