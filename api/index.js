import {
  generateSceneHtml,
  generateScript,
  generateTTS,
} from '../server/services/geminiService.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-gemini-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const apiKey = req.headers['x-gemini-api-key'] || process.env.GEMINI_API_KEY;

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      return res.status(200).json({
        ok: true,
        mode: 'cloud',
        capabilities: {
          localRender: false,
          ffmpeg: false,
          ffprobe: false,
          playwright: false,
          geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        },
        models: {
          html: process.env.GEMINI_HTML_MODEL || 'gemini-2.5-pro',
          script: process.env.GEMINI_SCRIPT_MODEL || 'gemini-2.5-flash',
          tts: process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts',
        },
      });
    }

    if (pathname === '/api/cloud/scene' && req.method === 'POST') {
      const { subject, details = '', duration = 30, aspectRatio = '9:16', htmlModel } =
        req.body || {};
      if (!subject?.trim()) {
        return res.status(400).json({ error: 'Subject is required.' });
      }
      const sceneHtml = await generateSceneHtml({
        subject: subject.trim(),
        details: String(details || '').trim(),
        duration: Math.min(60, Math.max(15, Number(duration) || 30)),
        aspectRatio: aspectRatio === '16:9' ? '16:9' : '9:16',
        model: htmlModel,
        apiKey,
      });
      return res.status(200).json({ sceneHtml });
    }

    if (pathname === '/api/cloud/script' && req.method === 'POST') {
      const { subject, details = '', duration = 30 } = req.body || {};
      if (!subject?.trim()) {
        return res.status(400).json({ error: 'Subject is required.' });
      }
      const script = await generateScript({
        subject: subject.trim(),
        details: String(details || '').trim(),
        duration: Math.min(60, Math.max(15, Number(duration) || 30)),
        apiKey,
      });
      return res.status(200).json({ script });
    }

    if (pathname === '/api/cloud/tts' && req.method === 'POST') {
      const { script, voice = 'Charon' } = req.body || {};
      if (!script?.trim()) {
        return res.status(400).json({ error: 'Script is required.' });
      }
      const wavBuffer = await generateTTS({
        script: script.trim(),
        voiceName: voice,
        apiKey,
      });
      return res.status(200).json({
        audioBase64: wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
      });
    }

    return res.status(404).json({ error: 'Endpoint not found in Cloud Preview mode.' });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'Cloud API error.' });
  }
}
