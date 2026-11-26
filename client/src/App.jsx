import { useCallback, useEffect, useRef, useState } from 'react';
import { Cuboid, History, Settings } from 'lucide-react';
import HistoryList from './components/HistoryList.jsx';
import PreviewPane from './components/PreviewPane.jsx';
import ProgressBar from './components/ProgressBar.jsx';
import PromptForm from './components/PromptForm.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import {
  DEFAULT_HTML_MODEL,
  DEFAULT_SCRIPT_MODEL,
  DEFAULT_TTS_MODEL,
} from './config/studioOptions.js';

const DEFAULT_FORM = {
  subject: '1948 Land Rover Defender',
  details:
    'Series I olive drab aluminum body, exposed ladder chassis, canvas soft-top, vintage steel wheels',
  duration: 30,
  aspectRatio: '9:16',
  fps: 30,
  voice: 'Charon',
  htmlModel: DEFAULT_HTML_MODEL,
  scriptModel: DEFAULT_SCRIPT_MODEL,
  ttsModel: DEFAULT_TTS_MODEL,
  scriptMode: 'auto',
  customScript: '',
};

function base64ToBlobUrl(base64, mimeType) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export default function App() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [health, setHealth] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [activeTab, setActiveTab] = useState('scene');
  const [scriptDraft, setScriptDraft] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Cloud Preview fallback states when hosted on Vercel without a local Playwright/FFmpeg server
  const [cloudSceneHtml, setCloudSceneHtml] = useState('');
  const [cloudAudioUrl, setCloudAudioUrl] = useState('');
  const [cloudVideoUrl, setCloudVideoUrl] = useState('');

  const [apiKey, setApiKey] = useState(() => localStorage.getItem('auto3d_gemini_key') || '');
  const [serverUrl, setServerUrl] = useState(() => localStorage.getItem('auto3d_server_url') || '');

  const eventSourceRef = useRef(null);

  const apiBase = serverUrl || '';
  const resolveAssetUrl = useCallback(
    (relUrl) => {
      if (!relUrl) return null;
      if (relUrl.startsWith('http') || relUrl.startsWith('blob:')) return relUrl;
      return `${apiBase}${relUrl}`;
    },
    [apiBase]
  );

  const hydrateJobUrls = useCallback(
    (job) => {
      if (!job) return null;
      return {
        ...job,
        assets: {
          sceneUrl: resolveAssetUrl(job.assets?.sceneUrl),
          audioUrl: resolveAssetUrl(job.assets?.audioUrl),
          videoUrl: resolveAssetUrl(job.assets?.videoUrl),
        },
      };
    },
    [resolveAssetUrl]
  );

  const buildHeaders = useCallback(() => {
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers['x-gemini-api-key'] = apiKey;
    return headers;
  }, [apiKey]);

  const fetchHealthAndJobs = useCallback(async () => {
    try {
      const hRes = await fetch(`${apiBase}/api/health`);
      if (hRes.ok) {
        const hData = await hRes.json();
        setHealth(hData);
        if (hData.mode === 'local') {
          const jRes = await fetch(`${apiBase}/api/jobs`);
          if (jRes.ok) {
            const jData = await jRes.json();
            setJobs((jData.jobs || []).map(hydrateJobUrls));
          }
        }
      }
    } catch {
      setHealth({ ok: false, mode: 'offline', capabilities: { localRender: false } });
    }
  }, [apiBase, hydrateJobUrls]);

  useEffect(() => {
    fetchHealthAndJobs();
    return () => {
      eventSourceRef.current?.close();
    };
  }, [fetchHealthAndJobs]);

  const subscribeToJobEvents = useCallback(
    (jobId) => {
      eventSourceRef.current?.close();
      const es = new EventSource(`${apiBase}/api/jobs/${jobId}/events`);
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const updated = hydrateJobUrls(JSON.parse(event.data));
          setActiveJob(updated);
          if (updated.script !== undefined) {
            setScriptDraft((prev) => (updated.script ? updated.script : prev));
          }
          if (updated.status === 'assets_ready') {
            setStatusMessage(`3D scene and voiceover ready for ${updated.subject}.`);
            fetchHealthAndJobs();
          } else if (updated.status === 'completed') {
            setStatusMessage(`Exported MP4 ready for ${updated.subject}.`);
            setActiveTab('video');
            fetchHealthAndJobs();
            es.close();
          } else if (updated.status === 'error') {
            setStatusMessage(`Pipeline error: ${updated.error}`);
            es.close();
          }
        } catch {
          // Ignore malformed keep-alive payload
        }
      };

      es.onerror = () => {
        // Keep connection resilient; SSE auto-reconnects unless closed
      };
    },
    [apiBase, fetchHealthAndJobs, hydrateJobUrls]
  );

  const handleSelectJob = async (jobId) => {
    try {
      const res = await fetch(`${apiBase}/api/jobs/${jobId}`);
      if (!res.ok) return;
      const { job } = await res.json();
      const hydrated = hydrateJobUrls(job);
      setActiveJob(hydrated);
      setScriptDraft(hydrated.script || '');
      setCloudSceneHtml('');
      setCloudAudioUrl('');
      setCloudVideoUrl('');
      setForm({
        subject: hydrated.subject,
        details: hydrated.details || '',
        duration: hydrated.duration,
        aspectRatio: hydrated.aspectRatio,
        fps: hydrated.fps,
        voice: hydrated.voice,
        htmlModel: hydrated.htmlModel || DEFAULT_HTML_MODEL,
        scriptModel: hydrated.scriptModel || DEFAULT_SCRIPT_MODEL,
        ttsModel: hydrated.ttsModel || DEFAULT_TTS_MODEL,
        scriptMode: hydrated.scriptMode || 'auto',
        customScript: hydrated.scriptMode === 'custom' ? hydrated.script || '' : '',
      });
      if (hydrated.assets?.videoUrl) {
        setActiveTab('video');
      } else {
        setActiveTab('scene');
      }
      if (hydrated.status === 'generating' || hydrated.status === 'rendering') {
        subscribeToJobEvents(hydrated.id);
      }
    } catch {
      // Ignore
    }
  };

  const handleDeleteJob = async (jobId) => {
    await fetch(`${apiBase}/api/jobs/${jobId}`, { method: 'DELETE' });
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    if (activeJob?.id === jobId) {
      setActiveJob(null);
      setScriptDraft('');
    }
  };

  // Cloud mode stateless generation (used when deployed on Vercel without local server)
  const runCloudGeneration = async () => {
    setCloudSceneHtml('');
    setCloudAudioUrl('');
    setCloudVideoUrl('');
    const tempJob = {
      id: `cloud_${Date.now()}`,
      ...form,
      status: 'generating',
      currentStage: 'html_gen',
      error: null,
      stages: {
        html_gen: 'active',
        script_gen: 'pending',
        tts_audio: 'pending',
        frame_capture: 'pending',
        ffmpeg_mux: 'pending',
      },
      progress: { frame: 0, totalFrames: form.duration * form.fps, percent: 0 },
    };
    setActiveJob(tempJob);

    try {
      const sceneRes = await fetch(`${apiBase}/api/cloud/scene`, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(form),
      });
      const sceneData = await sceneRes.json();
      if (!sceneRes.ok) throw new Error(sceneData.error || 'Scene generation failed.');
      setCloudSceneHtml(sceneData.sceneHtml);
      setActiveTab('scene');

      setActiveJob((prev) => ({
        ...prev,
        currentStage: 'script_gen',
        stages: { ...prev.stages, html_gen: 'done', script_gen: 'active' },
      }));

      const useCustomScript = form.scriptMode === 'custom' && form.customScript.trim();
      let finalScript = '';

      if (useCustomScript) {
        finalScript = form.customScript.trim();
        setScriptDraft(finalScript);
      } else {
        const scriptRes = await fetch(`${apiBase}/api/cloud/script`, {
          method: 'POST',
          headers: buildHeaders(),
          body: JSON.stringify(form),
        });
        const scriptData = await scriptRes.json();
        if (!scriptRes.ok) throw new Error(scriptData.error || 'Script generation failed.');
        finalScript = scriptData.script;
        setScriptDraft(finalScript);
      }

      setActiveJob((prev) => ({
        ...prev,
        currentStage: 'tts_audio',
        stages: { ...prev.stages, script_gen: 'done', tts_audio: 'active' },
      }));

      const ttsRes = await fetch(`${apiBase}/api/cloud/tts`, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          script: finalScript,
          voice: form.voice,
          ttsModel: form.ttsModel,
        }),
      });
      const ttsData = await ttsRes.json();
      if (!ttsRes.ok) throw new Error(ttsData.error || 'TTS failed.');
      setCloudAudioUrl(base64ToBlobUrl(ttsData.audioBase64, ttsData.mimeType));

      setActiveJob((prev) => ({
        ...prev,
        status: 'assets_ready',
        currentStage: 'assets_ready',
        stages: { ...prev.stages, tts_audio: 'done' },
      }));
      setStatusMessage(`Cloud 3D scene and voiceover ready for ${form.subject}.`);
    } catch (err) {
      setActiveJob((prev) => ({
        ...prev,
        status: 'error',
        error: err.message,
      }));
    }
  };

  const handleGenerate = async () => {
    if (health?.mode !== 'local') {
      return runCloudGeneration();
    }

    setCloudSceneHtml('');
    setCloudAudioUrl('');
    setCloudVideoUrl('');
    setScriptDraft(form.scriptMode === 'custom' ? form.customScript.trim() : '');

    try {
      const res = await fetch(`${apiBase}/api/jobs`, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start job.');
      const job = hydrateJobUrls(data.job);
      setActiveJob(job);
      setActiveTab('scene');
      subscribeToJobEvents(job.id);
    } catch (err) {
      setActiveJob({
        id: 'error',
        ...form,
        status: 'error',
        error: err.message,
        stages: {
          html_gen: 'error',
          script_gen: 'pending',
          tts_audio: 'pending',
          frame_capture: 'pending',
          ffmpeg_mux: 'pending',
        },
      });
    }
  };

  const handleRegenerateScene = async () => {
    if (!activeJob?.id) return;
    if (health?.mode !== 'local') {
      return runCloudGeneration();
    }
    const res = await fetch(`${apiBase}/api/jobs/${activeJob.id}/scene`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ htmlModel: form.htmlModel }),
    });
    if (res.ok) {
      subscribeToJobEvents(activeJob.id);
    }
  };

  const handleRegenerateTts = async () => {
    if (!scriptDraft.trim()) return;
    if (health?.mode !== 'local') {
      setActiveJob((prev) => ({
        ...prev,
        status: 'generating',
        stages: { ...prev.stages, tts_audio: 'active' },
      }));
      try {
        const ttsRes = await fetch(`${apiBase}/api/cloud/tts`, {
          method: 'POST',
          headers: buildHeaders(),
          body: JSON.stringify({
            script: scriptDraft,
            voice: form.voice,
            ttsModel: form.ttsModel,
          }),
        });
        const ttsData = await ttsRes.json();
        if (!ttsRes.ok) throw new Error(ttsData.error || 'TTS failed.');
        setCloudAudioUrl(base64ToBlobUrl(ttsData.audioBase64, ttsData.mimeType));
        setActiveJob((prev) => ({
          ...prev,
          status: 'assets_ready',
          stages: { ...prev.stages, tts_audio: 'done' },
        }));
      } catch (err) {
        setActiveJob((prev) => ({ ...prev, status: 'error', error: err.message }));
      }
      return;
    }

    if (!activeJob?.id) return;
    const res = await fetch(`${apiBase}/api/jobs/${activeJob.id}/tts`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({
        script: scriptDraft,
        voice: form.voice,
        ttsModel: form.ttsModel,
      }),
    });
    if (res.ok) {
      subscribeToJobEvents(activeJob.id);
    }
  };

  const handleExportMp4 = async () => {
    if (health?.mode === 'local' && activeJob?.id) {
      const res = await fetch(`${apiBase}/api/jobs/${activeJob.id}/render`, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({ fps: form.fps, aspectRatio: form.aspectRatio }),
      });
      if (res.ok) {
        subscribeToJobEvents(activeJob.id);
      }
      return;
    }

    // Cloud Browser WebM Fallback using iframe canvas captureStream
    const iframe = document.querySelector('iframe');
    const canvas = iframe?.contentDocument?.querySelector('canvas');
    if (!canvas || !canvas.captureStream) {
      setActiveJob((prev) => ({
        ...prev,
        status: 'error',
        error:
          'Playwright/FFmpeg MP4 export requires the local Node server. Connect http://localhost:3001 in Settings to export H.264 MP4.',
      }));
      return;
    }

    try {
      setActiveJob((prev) => ({
        ...prev,
        status: 'rendering',
        currentStage: 'frame_capture',
        stages: { ...prev.stages, frame_capture: 'active' },
      }));

      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise((resolve) => {
        recorder.onstop = resolve;
      });

      const win = iframe.contentWindow;
      win.__MANUAL_RENDER__ = true;
      recorder.start();

      const totalMs = (activeJob?.duration || 15) * 1000;
      const start = performance.now();
      await new Promise((resolve) => {
        const tick = (now) => {
          const elapsedSec = (now - start) / 1000;
          win.seekTo?.(elapsedSec);
          if (now - start < totalMs) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });

      recorder.stop();
      await donePromise;

      const blob = new Blob(chunks, { type: 'video/webm' });
      setCloudVideoUrl(URL.createObjectURL(blob));
      setActiveJob((prev) => ({
        ...prev,
        status: 'completed',
        currentStage: 'completed',
        stages: { ...prev.stages, frame_capture: 'done', ffmpeg_mux: 'done' },
      }));
      setActiveTab('video');
    } catch (err) {
      setActiveJob((prev) => ({ ...prev, status: 'error', error: err.message }));
    }
  };

  const handleSaveSettings = ({ apiKey: nextKey, serverUrl: nextUrl }) => {
    setApiKey(nextKey);
    setServerUrl(nextUrl);
    if (nextKey) localStorage.setItem('auto3d_gemini_key', nextKey);
    else localStorage.removeItem('auto3d_gemini_key');
    if (nextUrl) localStorage.setItem('auto3d_server_url', nextUrl);
    else localStorage.removeItem('auto3d_server_url');
  };

  const isGenerating = activeJob?.status === 'generating';
  const isRendering = activeJob?.status === 'rendering';
  const hasScene = Boolean(activeJob?.assets?.sceneUrl || cloudSceneHtml);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      {/* Polite live region for task completion announcements */}
      <div role="status" aria-live="polite" className="visually-hidden">
        {statusMessage}
      </div>

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Cuboid className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-slate-900">
                Auto3D Studio
              </h1>
              <p className="hidden text-[11px] text-slate-500 sm:block">
                Gemini 3D Scene Gen · Gemini 3.8 TTS · Playwright Renderer · FFmpeg Sync
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
                health?.capabilities?.localRender
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : health?.mode === 'cloud'
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health?.capabilities?.localRender
                    ? 'bg-emerald-500'
                    : health?.mode === 'cloud'
                    ? 'bg-blue-500'
                    : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              {health?.capabilities?.localRender
                ? 'Local 60 FPS Studio Ready'
                : health?.mode === 'cloud'
                ? 'Cloud Preview Mode'
                : 'Checking Server...'}
            </span>

            {health?.mode === 'local' && (
              <button
                type="button"
                aria-expanded={historyOpen ? 'true' : 'false'}
                aria-controls="job-history-drawer"
                onClick={() => setHistoryOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>History</span>
                {jobs.length > 0 && (
                  <span className="font-mono-code rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                    {jobs.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Studio settings"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Split-pane Studio Layout */}
      <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-[380px_1fr]">
        {/* Left Sidebar: 380px Configuration + Progress */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <PromptForm
              form={form}
              onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
              onGenerate={handleGenerate}
              onExportMp4={handleExportMp4}
              isGenerating={isGenerating}
              isRendering={isRendering}
              hasScene={hasScene}
              capabilities={health?.capabilities}
            />
          </div>

          <ProgressBar job={activeJob} />
        </aside>

        {/* Right Main Pane: Tabbed Preview Switcher */}
        <section aria-label="Studio preview workspace" className="min-h-[620px]">
          <PreviewPane
            job={activeJob}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            scriptDraft={scriptDraft}
            onScriptChange={setScriptDraft}
            onRegenerateTts={handleRegenerateTts}
            onRegenerateScene={handleRegenerateScene}
            isBusy={isGenerating || isRendering}
            cloudSceneHtml={cloudSceneHtml}
            cloudAudioUrl={cloudAudioUrl}
            cloudVideoUrl={cloudVideoUrl}
          />
        </section>
      </main>

      <HistoryList
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        jobs={jobs}
        activeJobId={activeJob?.id}
        onSelectJob={handleSelectJob}
        onDeleteJob={handleDeleteJob}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        serverUrl={serverUrl}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
