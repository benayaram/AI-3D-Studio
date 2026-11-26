import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASPECT_RATIOS, resolveAspectRatio } from '../config/studioOptions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS_CONTRACT_PATH = path.resolve(__dirname, '../../docs/TECHNICAL_CONTRACT.md');
const LOCAL_CONTRACT_PATH = path.resolve(__dirname, '../TECHNICAL_CONTRACT.md');

let cachedContract = null;

export async function getTechnicalContract() {
  if (!cachedContract) {
    try {
      cachedContract = await fs.readFile(DOCS_CONTRACT_PATH, 'utf-8');
    } catch {
      cachedContract = await fs.readFile(LOCAL_CONTRACT_PATH, 'utf-8');
    }
  }
  return cachedContract;
}

export async function buildScenePrompt({
  subject,
  details,
  duration,
  aspectRatio,
  customScript,
}) {
  const contract = await getTechnicalContract();
  const resolvedContract = contract.replace(/<DURATION_SECONDS>/g, String(duration));
  const safeRatio = resolveAspectRatio(aspectRatio);
  const framingGuidance = ASPECT_RATIOS[safeRatio].guidance;

  const scriptContext =
    typeof customScript === 'string' && customScript.trim()
      ? [
          ``,
          `NARRATION SCRIPT TO MATCH:`,
          `Synchronize the 3D construction phases and pacing to complement this narration:`,
          `"""`,
          customScript.trim(),
          `"""`,
        ]
      : [];

  return [
    `Create a visually stunning, museum-grade procedural 3D construction explainer animation in Three.js for the following subject:`,
    ``,
    `SUBJECT: ${subject}`,
    `ERA / STYLE DETAILS: ${details || 'Authentic period-accurate materials, crisp mechanical and architectural detailing'}`,
    `TARGET DURATION: ${duration} seconds`,
    `VIEWPORT ORIENTATION: ${framingGuidance}`,
    ...scriptContext,
    ``,
    `ANIMATION & VISUAL DIRECTION:`,
    `- Show the subject being constructed piece-by-piece in 5 to 7 logical chronological phases across the ${duration}-second timeline.`,
    `- Each component should animate smoothly into place (subtle drop/assemble, scale-in, or slide with easeOutCubic/easeInOutQuad) with realistic PBR materials (MeshStandardMaterial / MeshPhysicalMaterial with distinct roughness, metalness, and subtle accent colors).`,
    `- Include a clean architectural studio plinth or subtle grid floor that receives soft shadows, plus subtle camera orbit/dolly progression that ends in a dramatic hero reveal.`,
    `- Ensure zero NaN values, zero uncaught runtime errors, and immediate first-frame readiness.`,
    ``,
    resolvedContract,
  ].join('\n');
}

export function buildScriptPrompt({ subject, details, duration }) {
  const targetWords = Math.max(25, Math.round(duration * 2.5));

  return [
    `Write a punchy, authoritative, cinematic voiceover narration script for a ${duration}-second 3D construction explainer video.`,
    ``,
    `SUBJECT: ${subject}`,
    `ERA / STYLE DETAILS: ${details || 'Period-accurate engineering and design craft'}`,
    `TARGET LENGTH: Approximately ${targetWords} words (spoken at ~2.5 words per second for ${duration} seconds).`,
    ``,
    `STRUCTURE:`,
    `- Follow 5–6 chronological construction beats (foundation/chassis -> core frame -> primary body -> mechanical/architectural details -> final finished reveal).`,
    `- Make every sentence vivid, concise, and tailored to sync cleanly with visual assembly.`,
    ``,
    `STRICT OUTPUT RULES:`,
    `- Output ONLY the plain spoken narration text.`,
    `- Do NOT include timestamps, stage directions, speaker labels, brackets, markdown formatting, bullet points, or quotation marks.`,
  ].join('\n');
}

export function buildMetadataPrompt({ subject, details, duration, aspectRatio, script }) {
  const scriptBlock =
    typeof script === 'string' && script.trim()
      ? [`NARRATION SCRIPT:`, `"""`, script.trim(), `"""`, ``]
      : [];

  return [
    `You are an expert video SEO strategist and social media growth copywriter.`,
    `Generate a complete, high-CTR upload metadata pack for a ${duration}-second 3D construction explainer video (${aspectRatio} format).`,
    ``,
    `SUBJECT: ${subject}`,
    `ERA / STYLE DETAILS: ${details || 'Engineering, craftsmanship, and 3D visual storytelling'}`,
    ...scriptBlock,
    `Return ONLY valid JSON matching this exact structure (no markdown fences):`,
    `{`,
    `  "youtube": {`,
    `    "titles": ["3 distinct high-CTR SEO title options under 70 characters each"],`,
    `    "description": "Engaging 2-3 paragraph YouTube SEO description with hook, key engineering details, call to action, and 5 relevant hashtags at the bottom",`,
    `    "tags": ["12 to 15 comma-friendly SEO keyword tags"]`,
    `  },`,
    `  "shortsAndReels": {`,
    `    "hookTitle": "Short punchy hook under 50 characters for Shorts/Reels/TikTok",`,
    `    "caption": "Scroll-stopping vertical video caption with emoji and CTA",`,
    `    "hashtags": ["#3danimation", "#engineering", "...8 to 12 niche hashtags"]`,
    `  },`,
    `  "whatsapp": {`,
    `    "shareMessage": "Ready-to-forward WhatsApp message using *bold* highlights, short hook, and [Video Link] placeholder",`,
    `    "statusCaption": "Short punchy WhatsApp Status caption under 140 characters"`,
    `  },`,
    `  "socialX": {`,
    `    "post": "Concise LinkedIn / X post under 260 characters with 3-4 hashtags"`,
    `  },`,
    `  "thumbnailIdeas": {`,
    `    "overlayText": "2 to 4 bold uppercase words for thumbnail text overlay",`,
    `    "visualPrompt": "Detailed studio photography / 3D render art-direction prompt for generating a high-CTR thumbnail of this subject"`,
    `  }`,
    `}`,
  ].join('\n');
}

export function buildThumbnailPrompt({ subject, details, customPrompt, overlayText, aspectRatio }) {
  const basePrompt =
    typeof customPrompt === 'string' && customPrompt.trim()
      ? customPrompt.trim()
      : `Dramatic museum-grade 3D architectural studio hero render of ${subject}. ${
          details || 'Authentic period-accurate materials and crisp mechanical detailing.'
        } Dramatic rim lighting, rich contrast, clean dark-to-warm studio backdrop, photorealistic PBR materials, ultra-sharp focal subject framed cleanly for a ${aspectRatio} video thumbnail.`;

  const textDirective =
    typeof overlayText === 'string' && overlayText.trim()
      ? ` Include clean, bold, high-contrast editorial typography reading "${overlayText.trim()}" positioned neatly without obscuring the main subject.`
      : ` Do not add any random text or watermarks.`;

  return `${basePrompt}${textDirective}`;
}
