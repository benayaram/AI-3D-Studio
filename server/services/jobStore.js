import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const WORKSPACE_ROOT = process.env.VERCEL
  ? '/tmp/auto3d-workspace'
  : path.resolve(__dirname, '../../workspace');

const jobEmitters = new Map();

export function getJobDir(jobId) {
  return path.join(WORKSPACE_ROOT, jobId);
}

export function getJobEmitter(jobId) {
  if (!jobEmitters.has(jobId)) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(50);
    jobEmitters.set(jobId, emitter);
  }
  return jobEmitters.get(jobId);
}

export function emitJobUpdate(jobId, payload) {
  const emitter = getJobEmitter(jobId);
  emitter.emit('update', payload);
}

export async function ensureWorkspaceRoot() {
  await fs.mkdir(WORKSPACE_ROOT, { recursive: true });
}

export async function readJobMetadata(jobId) {
  const metaPath = path.join(getJobDir(jobId), 'metadata.json');
  const raw = await fs.readFile(metaPath, 'utf-8');
  return JSON.parse(raw);
}

export async function writeJobMetadata(jobId, metadata) {
  const jobDir = getJobDir(jobId);
  await fs.mkdir(jobDir, { recursive: true });
  const metaPath = path.join(jobDir, 'metadata.json');
  const next = {
    ...metadata,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(metaPath, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

export async function listAllJobs() {
  await ensureWorkspaceRoot();
  const entries = await fs.readdir(WORKSPACE_ROOT, { withFileTypes: true });
  const jobs = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      const meta = await readJobMetadata(entry.name);
      const jobDir = getJobDir(entry.name);
      const hasScene = await fileExists(path.join(jobDir, 'scene.html'));
      const hasAudio = await fileExists(path.join(jobDir, 'voiceover.wav'));
      const hasVideo = await fileExists(path.join(jobDir, 'final.mp4'));
      jobs.push({
        ...meta,
        assets: {
          sceneUrl: hasScene ? `/workspace/${entry.name}/scene.html` : null,
          audioUrl: hasAudio ? `/workspace/${entry.name}/voiceover.wav` : null,
          videoUrl: hasVideo ? `/workspace/${entry.name}/final.mp4` : null,
        },
      });
    } catch {
      // Ignore incomplete folders
    }
  }

  jobs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return jobs;
}

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}
