import { useEffect, useId, useRef, useState } from 'react';
import { Film, Sparkles, Wand2, AlertCircle } from 'lucide-react';

const VOICES = [
  { id: 'Charon', label: 'Charon — Deep Documentary' },
  { id: 'Puck', label: 'Puck — Crisp & Energetic' },
  { id: 'Kore', label: 'Kore — Clear Editorial' },
  { id: 'Fenrir', label: 'Fenrir — Bold & Authoritative' },
];

const HTML_MODELS = [
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Recommended)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Fast)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
];

const PRESET_SUBJECTS = [
  {
    subject: '1948 Land Rover Defender',
    details: 'Series I olive drab aluminum body, exposed ladder chassis, canvas soft-top, vintage steel wheels',
  },
  {
    subject: 'Saturn V Rocket',
    details: '1969 Apollo launch stack, F-1 engine bells, interstage rings, black-and-white NASA roll pattern',
  },
  {
    subject: 'Eiffel Tower 1889',
    details: 'Wrought-iron lattice girders, riveted arches, limestone piers, warm Parisian bronze finish',
  },
];

export default function PromptForm({
  form,
  onChange,
  onGenerate,
  onExportMp4,
  isGenerating,
  isRendering,
  hasScene,
  capabilities,
}) {
  const formId = useId();
  const subjectRef = useRef(null);
  const rangeRef = useRef(null);
  const [subjectTouched, setSubjectTouched] = useState(false);
  const [subjectError, setSubjectError] = useState('');

  useEffect(() => {
    const el = rangeRef.current;
    if (!el) return;
    el.style.setProperty('--attr-min', el.min || '15');
    el.style.setProperty('--attr-max', el.max || '60');
    el.style.setProperty('--control-value', String(form.duration));
  }, [form.duration]);

  const validateSubject = (value) => {
    if (!value || !value.trim()) {
      return 'Enter a 3D subject to build (for example, 1948 Land Rover Defender).';
    }
    if (value.trim().length < 3) {
      return 'Subject must be at least 3 characters long.';
    }
    return '';
  };

  const handleSubjectBlur = () => {
    setSubjectTouched(true);
    const err = validateSubject(form.subject);
    setSubjectError(err);
    subjectRef.current?.setCustomValidity(err);
  };

  const handleSubjectInput = (e) => {
    const val = e.target.value;
    onChange({ subject: val });
    if (subjectTouched) {
      const err = validateSubject(val);
      setSubjectError(err);
      subjectRef.current?.setCustomValidity(err);
    } else {
      subjectRef.current?.setCustomValidity('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubjectTouched(true);
    const err = validateSubject(form.subject);
    setSubjectError(err);
    subjectRef.current?.setCustomValidity(err);
    if (err) {
      subjectRef.current?.focus();
      return;
    }
    onGenerate();
  };

  const isBusy = isGenerating || isRendering;
  const showSubjectError = subjectTouched && Boolean(subjectError);

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby={`${formId}-heading`}
      className="space-y-5"
    >
      <div className="flex items-center justify-between">
        <h2 id={`${formId}-heading`} className="text-sm font-semibold tracking-tight text-slate-900">
          Scene Configuration
        </h2>
        <div className="flex items-center gap-1.5">
          {PRESET_SUBJECTS.map((preset) => (
            <button
              key={preset.subject}
              type="button"
              onClick={() => {
                onChange({ subject: preset.subject, details: preset.details });
                setSubjectError('');
                subjectRef.current?.setCustomValidity('');
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
            >
              {preset.subject.split(' ').slice(0, 2).join(' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Subject */}
      <div>
        <label
          htmlFor={`${formId}-subject`}
          className="block text-xs font-medium text-slate-700"
        >
          Subject <span aria-hidden="true" className="text-red-600">*</span>
        </label>
        <p id={`${formId}-subject-hint`} className="mt-0.5 text-xs text-slate-500">
          Object, vehicle, or monument to assemble in 3D phases.
        </p>
        <input
          ref={subjectRef}
          id={`${formId}-subject`}
          name="subject"
          type="text"
          required
          minLength={3}
          value={form.subject}
          onChange={handleSubjectInput}
          onBlur={handleSubjectBlur}
          placeholder="e.g., 1948 Land Rover Defender"
          aria-invalid={showSubjectError ? 'true' : 'false'}
          aria-describedby={
            showSubjectError
              ? `${formId}-subject-hint ${formId}-subject-error`
              : `${formId}-subject-hint`
          }
          className={`studio-input mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 ${
            showSubjectError ? 'user-invalid-fallback' : ''
          }`}
        />
        <div id={`${formId}-subject-error`} className="field-error">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{subjectError || 'Please enter a valid 3D subject.'}</span>
        </div>
      </div>

      {/* Era / Details */}
      <div>
        <label
          htmlFor={`${formId}-details`}
          className="block text-xs font-medium text-slate-700"
        >
          Era &amp; Style Details
        </label>
        <p id={`${formId}-details-hint`} className="mt-0.5 text-xs text-slate-500">
          Materials, architectural era, lighting mood, or structural focus.
        </p>
        <textarea
          id={`${formId}-details`}
          name="details"
          rows={3}
          value={form.details}
          onChange={(e) => onChange({ details: e.target.value })}
          aria-describedby={`${formId}-details-hint`}
          placeholder="Series I olive drab aluminum body, exposed chassis rails, studio plinth..."
          className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600"
        />
      </div>

      {/* Duration slider */}
      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor={`${formId}-duration`}
            className="text-xs font-medium text-slate-700"
          >
            Target Duration
          </label>
          <span className="font-mono-code rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-800">
            {form.duration}s ({Math.round(form.duration * 2.5)} words)
          </span>
        </div>
        <input
          ref={rangeRef}
          id={`${formId}-duration`}
          name="duration"
          type="range"
          min={15}
          max={60}
          step={5}
          value={form.duration}
          aria-valuetext={`${form.duration} seconds`}
          onChange={(e) => onChange({ duration: Number(e.target.value) })}
          className="studio-range mt-1"
        />
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>15s</span>
          <span>30s</span>
          <span>45s</span>
          <span>60s</span>
        </div>
      </div>

      {/* Aspect Ratio & FPS */}
      <div className="grid grid-cols-2 gap-3">
        <fieldset>
          <legend className="text-xs font-medium text-slate-700">Aspect Ratio</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
            {[
              { value: '9:16', label: '9:16' },
              { value: '16:9', label: '16:9' },
            ].map((opt) => (
              <label
                key={opt.value}
                className={`flex min-h-[36px] cursor-pointer items-center justify-center rounded-md text-xs font-medium transition ${
                  form.aspectRatio === opt.value
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <input
                  type="radio"
                  name="aspectRatio"
                  value={opt.value}
                  checked={form.aspectRatio === opt.value}
                  onChange={() => onChange({ aspectRatio: opt.value })}
                  className="visually-hidden"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-medium text-slate-700">Frame Rate</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
            {[
              { value: 30, label: '30 FPS' },
              { value: 60, label: '60 FPS' },
            ].map((opt) => (
              <label
                key={opt.value}
                className={`flex min-h-[36px] cursor-pointer items-center justify-center rounded-md text-xs font-medium transition ${
                  form.fps === opt.value
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <input
                  type="radio"
                  name="fps"
                  value={opt.value}
                  checked={form.fps === opt.value}
                  onChange={() => onChange({ fps: opt.value })}
                  className="visually-hidden"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Voice & HTML Model */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <label htmlFor={`${formId}-voice`} className="block text-xs font-medium text-slate-700">
            Gemini 2.5 TTS Voice
          </label>
          <select
            id={`${formId}-voice`}
            name="voice"
            value={form.voice}
            onChange={(e) => onChange({ voice: e.target.value })}
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600"
          >
            {VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-model`} className="block text-xs font-medium text-slate-700">
            3D Scene Generator Model
          </label>
          <select
            id={`${formId}-model`}
            name="htmlModel"
            value={form.htmlModel}
            onChange={(e) => onChange({ htmlModel: e.target.value })}
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600"
          >
            {HTML_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary Action Triggers */}
      <div className="space-y-2.5 pt-1">
        <button
          type="submit"
          disabled={isBusy}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isGenerating ? (
            <>
              <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
              <span>Generating Scene &amp; Voice...</span>
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" aria-hidden="true" />
              <span>Generate Scene &amp; Script</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onExportMp4}
          disabled={!hasScene || isBusy}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Film className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <span>
            {isRendering
              ? 'Rendering Video...'
              : capabilities?.localRender
              ? `Export MP4 (${form.fps} FPS)`
              : 'Record Browser WebM'}
          </span>
        </button>
      </div>
    </form>
  );
}
