import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export async function buildScenePrompt({ subject, details, duration, aspectRatio }) {
  const contract = await getTechnicalContract();
  const resolvedContract = contract.replace(/<DURATION_SECONDS>/g, String(duration));
  const framingGuidance =
    aspectRatio === '9:16'
      ? 'Portrait 9:16 vertical framing (1080x1920): position camera distance and vertical composition so the entire 3D subject sits comfortably centered in a tall vertical viewport.'
      : 'Landscape 16:9 widescreen framing (1920x1080): use balanced cinematic horizontal framing with rich depth.';

  return [
    `Create a visually stunning, museum-grade procedural 3D construction explainer animation in Three.js for the following subject:`,
    ``,
    `SUBJECT: ${subject}`,
    `ERA / STYLE DETAILS: ${details || 'Authentic period-accurate materials, crisp mechanical and architectural detailing'}`,
    `TARGET DURATION: ${duration} seconds`,
    `VIEWPORT ORIENTATION: ${framingGuidance}`,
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
