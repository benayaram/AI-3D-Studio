import { useId } from 'react';
import { CheckCircle2, Circle, Loader2, XCircle } from 'lucide-react';

const STAGES = [
  { key: 'html_gen', label: '1. Three.js HTML Gen' },
  { key: 'script_gen', label: '2. Narration Script' },
  { key: 'tts_audio', label: '3. Gemini 3.8 TTS Audio' },
  { key: 'frame_capture', label: '4. Frame Capture' },
  { key: 'ffmpeg_mux', label: '5. FFmpeg Audio Sync' },
];

export default function ProgressBar({ job }) {
  const progressId = useId();
  const stages = job?.stages || {};
  const frameProgress = job?.progress || { frame: 0, totalFrames: 0, percent: 0 };

  const isCapturing = stages.frame_capture === 'active';
  const isIndeterminate =
    job?.status === 'generating' ||
    (job?.status === 'rendering' && !isCapturing);

  const completedCount = STAGES.filter((s) => stages[s.key] === 'done').length;
  const overallPercent = isCapturing
    ? frameProgress.percent
    : Math.round((completedCount / STAGES.length) * 100);

  return (
    <section aria-labelledby={`${progressId}-title`} className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${progressId}-title`} className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Pipeline Status
        </h2>
        <span className="font-mono-code text-xs font-medium text-slate-700">
          {isCapturing
            ? `${frameProgress.frame}/${frameProgress.totalFrames} frames`
            : job?.status === 'completed'
            ? 'Ready'
            : job?.status === 'assets_ready'
            ? '3/5 Ready'
            : job
            ? `${completedCount}/5`
            : 'Idle'}
        </span>
      </div>

      <div className="mt-3">
        <label htmlFor={progressId} className="visually-hidden">
          Pipeline render progress
        </label>
        <progress
          id={progressId}
          className="studio-progress"
          max={100}
          value={isIndeterminate ? undefined : overallPercent}
        />
      </div>

      <ol className="mt-3.5 space-y-2">
        {STAGES.map((stage) => {
          const state = stages[stage.key] || 'pending';
          return (
            <li
              key={stage.key}
              className="flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-2">
                {state === 'done' && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                )}
                {state === 'active' && (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
                )}
                {state === 'error' && (
                  <XCircle className="h-4 w-4 text-red-600" aria-hidden="true" />
                )}
                {state === 'pending' && (
                  <Circle className="h-4 w-4 text-slate-300" aria-hidden="true" />
                )}
                <span
                  className={
                    state === 'active'
                      ? 'font-medium text-slate-900'
                      : state === 'done'
                      ? 'text-slate-700'
                      : state === 'error'
                      ? 'font-medium text-red-700'
                      : 'text-slate-400'
                  }
                >
                  {stage.label}
                </span>
              </div>

              {stage.key === 'frame_capture' && (state === 'active' || state === 'done') && (
                <span className="font-mono-code text-[11px] text-slate-500">
                  {frameProgress.frame}/{frameProgress.totalFrames}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {job?.error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {job.error}
        </div>
      )}
    </section>
  );
}
