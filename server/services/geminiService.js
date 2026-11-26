import fs from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_HTML_MODEL,
  DEFAULT_IMAGE_MODEL,
  DEFAULT_SCRIPT_MODEL,
  DEFAULT_TTS_MODEL,
  IMAGE_ASPECT_RATIO_MAP,
  resolveAspectRatio,
} from '../config/studioOptions.js';
import {
  buildMetadataPrompt,
  buildScenePrompt,
  buildScriptPrompt,
  buildThumbnailPrompt,
} from '../utils/promptBuilder.js';

function getClient(apiKeyOverride) {
  const apiKey = (apiKeyOverride || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add it to your .env file or enter your key in Studio Settings.'
    );
    err.statusCode = 400;
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

function extractText(response) {
  if (typeof response?.text === 'string' && response.text.trim()) {
    return response.text;
  }
  const parts = response?.candidates?.[0]?.content?.parts || [];
  return parts
    .map((p) => p.text || '')
    .join('')
    .trim();
}

export function cleanSceneHtml(rawText, duration) {
  let html = (rawText || '').trim();
  // Strip accidental markdown fences
  html = html.replace(/^```(?:html|HTML)?\s*\r?\n?/, '');
  html = html.replace(/\r?\n?```\s*$/, '');

  const docStart = html.search(/<!DOCTYPE\s+html/i);
  const htmlStart = html.search(/<html[\s>]/i);
  const startIdx = docStart !== -1 ? docStart : htmlStart;
  if (startIdx > 0) {
    html = html.slice(startIdx);
  }

  const endIdx = html.toLowerCase().lastIndexOf('</html>');
  if (endIdx !== -1) {
    html = html.slice(0, endIdx + '</html>'.length);
  }

  // Ensure window.DURATION exists as fallback if omitted
  if (!/window\.DURATION\s*=/.test(html)) {
    html = html.replace(
      /<\/body>/i,
      `<script>window.DURATION = window.DURATION || ${Number(duration) || 30};</script>\n</body>`
    );
  }

  return html.trim();
}

function createWavBuffer(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (PCM = 1)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function generateSceneHtml({
  subject,
  details,
  duration,
  aspectRatio,
  customScript,
  model,
  apiKey,
}) {
  const ai = getClient(apiKey);
  const resolvedModel = model || process.env.GEMINI_HTML_MODEL || DEFAULT_HTML_MODEL;
  const prompt = await buildScenePrompt({
    subject,
    details,
    duration,
    aspectRatio,
    customScript,
  });

  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents: prompt,
  });

  const cleaned = cleanSceneHtml(extractText(response), duration);
  if (!cleaned || !cleaned.toLowerCase().includes('<html')) {
    throw new Error('Gemini returned an invalid or empty HTML scene.');
  }
  return cleaned;
}

export async function generateScript({ subject, details, duration, model, apiKey }) {
  const ai = getClient(apiKey);
  const resolvedModel = model || process.env.GEMINI_SCRIPT_MODEL || DEFAULT_SCRIPT_MODEL;
  const prompt = buildScriptPrompt({ subject, details, duration });

  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents: prompt,
  });

  const script = extractText(response)
    .replace(/^```[\s\S]*?\n/, '')
    .replace(/\n```$/, '')
    .replace(/^["']|["']$/g, '')
    .trim();

  if (!script) {
    throw new Error('Gemini returned an empty narration script.');
  }
  return script;
}

export async function generateTTS({ script, voiceName = 'Charon', outPath, model, apiKey }) {
  const ai = getClient(apiKey);
  const resolvedModel = model || process.env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL;

  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents: [
      {
        parts: [
          {
            text: `Read the following narration smoothly, clearly, and at a natural documentary pace:\n\n${script}`,
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voiceName || 'Charon',
          },
        },
      },
    },
  });

  const parts = response?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((p) => p.inlineData?.data);
  if (!audioPart?.inlineData?.data) {
    throw new Error('Gemini TTS did not return audio data.');
  }

  const rawBuffer = Buffer.from(audioPart.inlineData.data, 'base64');
  const mimeType = audioPart.inlineData.mimeType || 'audio/L16;rate=24000';
  const isAlreadyWav = rawBuffer.slice(0, 4).toString('ascii') === 'RIFF';

  let wavBuffer = rawBuffer;
  if (!isAlreadyWav) {
    const rateMatch = mimeType.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    wavBuffer = createWavBuffer(rawBuffer, sampleRate, 1, 16);
  }

  if (outPath) {
    await fs.writeFile(outPath, wavBuffer);
  }

  return wavBuffer;
}

export async function generateMetadata({
  subject,
  details,
  duration,
  aspectRatio,
  script,
  model,
  apiKey,
}) {
  const ai = getClient(apiKey);
  const resolvedModel = model || process.env.GEMINI_SCRIPT_MODEL || DEFAULT_SCRIPT_MODEL;
  const prompt = buildMetadataPrompt({ subject, details, duration, aspectRatio, script });

  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
    },
  });

  const raw = extractText(response)
    .replace(/^```(?:json|JSON)?\s*\r?\n?/, '')
    .replace(/\r?\n?```\s*$/, '')
    .trim();

  if (!raw) {
    throw new Error('Gemini returned empty SEO metadata.');
  }

  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(raw.slice(start, end + 1));
    }
    throw new Error('Failed to parse generated SEO metadata JSON.');
  }
}

export async function generateThumbnail({
  subject,
  details,
  customPrompt,
  overlayText,
  aspectRatio = '16:9',
  model,
  outPath,
  apiKey,
}) {
  const ai = getClient(apiKey);
  const resolvedModel = model || process.env.GEMINI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
  const safeRatio = resolveAspectRatio(aspectRatio);
  const imageAspectRatio = IMAGE_ASPECT_RATIO_MAP[safeRatio] || '16:9';
  const prompt = buildThumbnailPrompt({
    subject,
    details,
    customPrompt,
    overlayText,
    aspectRatio: safeRatio,
  });

  const response = await ai.models.generateContent({
    model: resolvedModel,
    contents: prompt,
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: imageAspectRatio,
      },
    },
  });

  const parts = response?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((p) => p.inlineData?.data);
  if (!imagePart?.inlineData?.data) {
    throw new Error('Gemini did not return thumbnail image data.');
  }

  const mimeType = imagePart.inlineData.mimeType || 'image/png';
  const buffer = Buffer.from(imagePart.inlineData.data, 'base64');

  if (outPath) {
    await fs.writeFile(outPath, buffer);
  }

  return { buffer, mimeType };
}
