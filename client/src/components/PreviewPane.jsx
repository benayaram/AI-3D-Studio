import { useEffect, useId, useRef, useState } from 'react';
import {
  Box,
  Code2,
  Download,
  FileText,
  Film,
  Pause,
  Play,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import { ASPECT_RATIO_META } from '../config/studioOptions.js';

const TABS = [
  { id: 'scene', label: 'Live 3D Scene', icon: Box },
  { id: 'script', label: 'Narration Script', icon: FileText },
  { id: 'video', label: 'Final Video', icon: Film },
];

export default function PreviewPane({
  job,
  activeTab,
  onTabChange,
  scriptDraft,
  onScriptChange,
  onRegenerateTts,
  onRegenerateScene,
  isBusy,
  cloudSceneHtml,
  cloudAudioUrl,
  cloudVideoUrl,
}) {
  const baseId = useId();
  const iframeRef = useRef(null);
  const scrubRef = useRef(null);
  const tabRefs = useRef([]);

  const duration = job?.duration || 30;
  const aspectRatio = job?.aspectRatio || '9:16';
  const [scrubTime, setScrubTime] = useState(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState(true);
  const [showSourceCode, setShowSourceCode] = useState(false);

  const sceneSrc = job?.assets?.sceneUrl || null;
  const audioSrc = cloudAudioUrl || job?.assets?.audioUrl || null;
  const videoSrc = cloudVideoUrl || job?.assets?.videoUrl || null;
  const hasScene = Boolean(sceneSrc || cloudSceneHtml);

  useEffect(() => {
    setScrubTime(0);
    setIsPlayingPreview(true);
  }, [job?.id, sceneSrc, cloudSceneHtml]);

  useEffect(() => {
    const el = scrubRef.current;
    if (!el) return;
    el.style.setProperty('--attr-min', '0');
    el.style.setProperty('--attr-max', String(duration));
    el.style.setProperty('--control-value', String(scrubTime));
  }, [scrubTime, duration]);

  const callIframeSeek = (seconds) => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (win && typeof win.seekTo === 'function') {
        win.__MANUAL_RENDER__ = true;
        win.seekTo(seconds);
      }
    } catch {
      // Ignore cross-origin iframe restriction if backend runs on separate origin
    }
  };

  const handleScrub = (e) => {
    const next = Number(e.target.value);
    setScrubTime(next);
    setIsPlayingPreview(false);
    callIframeSeek(next);
  };

  const togglePlayPreview = () => {
    const nextPlaying = !isPlayingPreview;
    setIsPlayingPreview(nextPlaying);
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      if (nextPlaying) {
        win.__MANUAL_RENDER__ = false;
        // Reload iframe cleanly to resume built-in rAF loop
        iframeRef.current.src = iframeRef.current.src;
      } else {
        win.__MANUAL_RENDER__ = true;
        win.seekTo?.(scrubTime);
      }
    } catch {
      // Ignore cross-origin restriction
    }
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIdx = 0;
    if (e.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      tabRefs.current[nextIdx]?.focus();
      onTabChange(TABS[nextIdx].id);
    }
  };

  const wordCount = scriptDraft.trim() ? scriptDraft.trim().split(/\s+/).length : 0;

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white">
      {/* Tablist header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4">
        <div
          role="tablist"
          aria-label="Preview modes"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`${baseId}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected ? 'true' : 'false'}
                tabIndex={selected ? 0 : -1}
                onClick={() => onTabChange(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className="studio-tab flex min-h-[46px] shrink-0 items-center gap-2 px-3 text-sm font-medium text-slate-600 transition hover:text-slate-900"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {job && (
          <div className="flex items-center gap-2 py-2">
            <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
              {job.aspectRatio} · {job.fps} FPS
            </span>
            {hasScene && onRegenerateScene && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onRegenerateScene}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Regen Scene</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tab 1: Live 3D Scene */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-scene`}
        hidden={activeTab !== 'scene'}
        className="flex-1 overflow-hidden"
      >
        <div className="flex h-full flex-col p-4">
          {hasScene ? (
            <>
              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-950/5 p-3">
                {showSourceCode && cloudSceneHtml ? (
                  <pre className="studio-scroll font-mono-code h-full max-h-[62vh] w-full overflow-auto rounded bg-slate-950 p-4 text-xs text-slate-100">
                    {cloudSceneHtml}
                  </pre>
                ) : (
                  <div
                    style={{ aspectRatio: aspectRatio.replace(':', ' / ') }}
                    className={`relative overflow-hidden rounded-lg border border-slate-200 bg-slate-900 shadow-sm ${
                      ASPECT_RATIO_META[aspectRatio]?.isPortrait || aspectRatio === '1:1'
                        ? 'h-full max-h-[62vh] max-w-full'
                        : 'w-full max-w-4xl max-h-[62vh]'
                    }`}
                  >
                    <iframe
                      ref={iframeRef}
                      title={`Interactive 3D construction preview for ${job?.subject || 'scene'}`}
                      src={sceneSrc || undefined}
                      srcDoc={!sceneSrc && cloudSceneHtml ? cloudSceneHtml : undefined}
                      className="h-full w-full border-0 bg-white"
                      sandbox="allow-scripts allow-same-origin"
                    />
                  </div>
                )}
              </div>

              {/* Scrubber & Actions */}
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <button
                  type="button"
                  onClick={togglePlayPreview}
                  aria-label={isPlayingPreview ? 'Pause and scrub timeline' : 'Resume live playback'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                >
                  {isPlayingPreview ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                <div className="flex flex-1 items-center gap-3">
                  <label htmlFor={`${baseId}-scrub`} className="visually-hidden">
                    Scrub 3D animation timeline
                  </label>
                  <input
                    ref={scrubRef}
                    id={`${baseId}-scrub`}
                    type="range"
                    min={0}
                    max={duration}
                    step={0.1}
                    value={scrubTime}
                    aria-valuetext={`${scrubTime.toFixed(1)} of ${duration} seconds`}
                    onChange={handleScrub}
                    className="studio-range"
                  />
                  <span className="font-mono-code w-20 text-right text-xs text-slate-600">
                    {scrubTime.toFixed(1)}s / {duration}s
                  </span>
                </div>

                {cloudSceneHtml && (
                  <button
                    type="button"
                    onClick={() => setShowSourceCode((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showSourceCode ? '3D View' : 'HTML Source'}</span>
                  </button>
                )}

                {sceneSrc && (
                  <a
                    href={sceneSrc}
                    download={`${job?.id || 'scene'}.html`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>scene.html</span>
                  </a>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-xs">
                <Box className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                No 3D Scene Generated Yet
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Configure a subject on the left and click <strong>Generate Scene &amp; Script</strong>{' '}
                to build a deterministic Three.js construction animation with matching Gemini 3.8 TTS narration.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Tab 2: Narration Script Editor */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-script`}
        hidden={activeTab !== 'script'}
        className="flex-1 overflow-auto"
      >
        <div className="flex h-full flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Narration Script</h3>
              <p className="text-xs text-slate-500">
                Edit spoken lines and re-synthesize voiceover without regenerating the 3D scene.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-code rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
                {wordCount} words · target ~{Math.round(duration * 2.5)}
              </span>
              <button
                type="button"
                disabled={!scriptDraft.trim() || isBusy}
                onClick={onRegenerateTts}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Re-generate Voice</span>
              </button>
            </div>
          </div>

          <label htmlFor={`${baseId}-script-editor`} className="visually-hidden">
            Narration script text
          </label>
          <textarea
            id={`${baseId}-script-editor`}
            value={scriptDraft}
            onChange={(e) => onScriptChange(e.target.value)}
            placeholder="Your timed documentary voiceover script will appear here..."
            className="studio-scroll min-h-[240px] flex-1 resize-y rounded-lg border border-slate-300 bg-white p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
          />

          {audioSrc && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-700">
                <span>Generated Voiceover ({job?.voice || 'Charon'})</span>
                <a
                  href={audioSrc}
                  download={`${job?.id || 'voiceover'}.wav`}
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download WAV</span>
                </a>
              </div>
              <audio controls src={audioSrc} className="w-full" />
            </div>
          )}
        </div>
      </div>

      {/* Tab 3: Final Video Player */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-video`}
        hidden={activeTab !== 'video'}
        className="flex-1 overflow-hidden"
      >
        <div className="flex h-full flex-col p-4">
          {videoSrc ? (
            <>
              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-950 p-3">
                <video
                  key={videoSrc}
                  controls
                  src={videoSrc}
                  className="max-h-[60vh] max-w-full rounded"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="text-xs text-slate-600">
                  {job?.syncInfo?.tempo ? (
                    <span>
                      FFmpeg auto-sync applied:{' '}
                      <strong className="font-mono-code text-slate-900">
                        {job.syncInfo.atempoFilter}
                      </strong>{' '}
                      ({job.syncInfo.audDur?.toFixed(2)}s audio → {job.syncInfo.vidDur?.toFixed(2)}s video)
                    </span>
                  ) : (
                    <span>Ready for upload ({aspectRatio}, H.264)</span>
                  )}
                </div>
                <a
                  href={videoSrc}
                  download={`${(job?.subject || 'auto3d-video').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${
                    videoSrc.startsWith('blob:') ? 'webm' : 'mp4'
                  }`}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download {videoSrc.startsWith('blob:') ? 'WebM' : 'MP4'}</span>
                </a>
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-xs">
                <Film className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                No Exported Video Yet
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Preview your 3D scene and edit the script first, then click{' '}
                <strong>Export MP4</strong> to render deterministic frames and auto-sync audio.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
