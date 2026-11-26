import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

function runCommand(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      reject(new Error(`Failed to start ${cmd}: ${err.message}`));
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(-800)}`));
      }
    });
  });
}

export async function checkMediaTools() {
  const results = { ffmpeg: false, ffprobe: false };
  try {
    await runCommand('ffmpeg', ['-version']);
    results.ffmpeg = true;
  } catch {
    results.ffmpeg = false;
  }
  try {
    await runCommand('ffprobe', ['-version']);
    results.ffprobe = true;
  } catch {
    results.ffprobe = false;
  }
  return results;
}

export async function probeDuration(filePath) {
  const { stdout } = await runCommand('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  const dur = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error(`Unable to determine media duration for ${path.basename(filePath)}`);
  }
  return dur;
}

export function buildAtempoChain(tempo) {
  if (!Number.isFinite(tempo) || tempo <= 0) {
    return 'atempo=1.0';
  }
  const filters = [];
  let remaining = tempo;

  while (remaining > 2.0) {
    filters.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }

  filters.push(`atempo=${remaining.toFixed(6)}`);
  return filters.join(',');
}

async function fileExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function stitchAndMux({
  framesDir,
  audioPath,
  videoOnlyPath,
  finalPath,
  fps = 30,
}) {
  const inputPattern = path.join(framesDir, 'frame_%05d.png');

  await runCommand('ffmpeg', [
    '-y',
    '-framerate',
    String(fps),
    '-i',
    inputPattern,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '18',
    '-preset',
    'medium',
    '-movflags',
    '+faststart',
    videoOnlyPath,
  ]);

  const hasAudio = audioPath && (await fileExists(audioPath));
  let syncInfo = { vidDur: null, audDur: null, tempo: 1 };

  if (hasAudio) {
    const [vidDur, audDur] = await Promise.all([
      probeDuration(videoOnlyPath),
      probeDuration(audioPath),
    ]);
    const tempo = audDur / vidDur;
    const atempoFilter = buildAtempoChain(tempo);
    syncInfo = { vidDur, audDur, tempo, atempoFilter };

    await runCommand('ffmpeg', [
      '-y',
      '-i',
      videoOnlyPath,
      '-i',
      audioPath,
      '-filter_complex',
      `[1:a]${atempoFilter}[a]`,
      '-map',
      '0:v',
      '-map',
      '[a]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      finalPath,
    ]);
  } else {
    await fs.copyFile(videoOnlyPath, finalPath);
  }

  // Clean up temporary frames and video_only.mp4
  await fs.rm(framesDir, { recursive: true, force: true });
  await fs.rm(videoOnlyPath, { force: true });

  return syncInfo;
}

export async function remuxAudioWithExistingVideo({ finalPath, audioPath }) {
  const hasFinal = await fileExists(finalPath);
  const hasAudio = await fileExists(audioPath);
  if (!hasFinal || !hasAudio) {
    return null;
  }

  const tempOut = `${finalPath}.remux.mp4`;
  const [vidDur, audDur] = await Promise.all([
    probeDuration(finalPath),
    probeDuration(audioPath),
  ]);
  const tempo = audDur / vidDur;
  const atempoFilter = buildAtempoChain(tempo);

  await runCommand('ffmpeg', [
    '-y',
    '-i',
    finalPath,
    '-i',
    audioPath,
    '-filter_complex',
    `[1:a]${atempoFilter}[a]`,
    '-map',
    '0:v',
    '-map',
    '[a]',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-shortest',
    '-movflags',
    '+faststart',
    tempOut,
  ]);

  await fs.rename(tempOut, finalPath);
  return { vidDur, audDur, tempo, atempoFilter };
}
