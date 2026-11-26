import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { ASPECT_RATIOS, resolveAspectRatio } from '../config/studioOptions.js';

export async function renderSceneFrames({
  sceneUrl,
  framesDir,
  duration,
  fps = 30,
  aspectRatio = '9:16',
  onProgress,
}) {
  await fs.rm(framesDir, { recursive: true, force: true });
  await fs.mkdir(framesDir, { recursive: true });

  const ratioSpec = ASPECT_RATIOS[resolveAspectRatio(aspectRatio)];
  const viewport = { width: ratioSpec.width, height: ratioSpec.height };

  const totalFrames = Math.max(1, Math.round(duration * fps));
  let browser;

  try {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--no-sandbox',
      ],
    });

    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
    });

    await context.addInitScript(() => {
      window.__MANUAL_RENDER__ = true;
    });

    const page = await context.newPage();

    page.on('pageerror', (err) => {
      console.error('[renderService] scene pageerror:', err.message);
    });

    await page.goto(sceneUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    try {
      await page.waitForFunction(() => window.__SCENE_READY__ === true, {
        timeout: 15000,
      });
    } catch {
      // Fallback: wait briefly for Three.js script initialization and check seekTo
      await page.waitForTimeout(1500);
      const hasSeek = await page.evaluate(() => typeof window.seekTo === 'function');
      if (!hasSeek) {
        throw new Error(
          '3D scene failed to expose window.seekTo() or signal __SCENE_READY__ within 15s.'
        );
      }
    }

    for (let frame = 0; frame < totalFrames; frame += 1) {
      const t = frame / fps;
      await page.evaluate((seconds) => {
        if (typeof window.seekTo === 'function') {
          window.seekTo(seconds);
        }
      }, t);

      const frameName = `frame_${String(frame).padStart(5, '0')}.png`;
      await page.screenshot({
        path: path.join(framesDir, frameName),
        type: 'png',
      });

      if (onProgress) {
        onProgress({
          frame: frame + 1,
          totalFrames,
        });
      }
    }

    return { totalFrames, viewport };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
