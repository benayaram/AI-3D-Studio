import { useEffect, useId, useRef, useState } from 'react';
import { KeyRound, Server, X } from 'lucide-react';

export default function SettingsModal({
  isOpen,
  onClose,
  apiKey,
  serverUrl,
  onSave,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const keyId = useId();
  const urlId = useId();
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftUrl, setDraftUrl] = useState(serverUrl);

  useEffect(() => {
    setDraftKey(apiKey);
    setDraftUrl(serverUrl);
  }, [apiKey, serverUrl, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      apiKey: draftKey.trim(),
      serverUrl: draftUrl.trim().replace(/\/+$/, ''),
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-xs"
    >
      <form onSubmit={handleSubmit} className="p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 id={titleId} className="text-sm font-semibold text-slate-900">
            Studio Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor={keyId} className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <KeyRound className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Gemini API Key (Optional Override)</span>
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              Stored locally in your browser. Leave blank to use the server&apos;s{' '}
              <code className="font-mono-code">.env</code> key.
            </p>
            <input
              id={keyId}
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor={urlId} className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Server className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Local Render Server URL (Optional)</span>
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              Point hosted Vercel UI to your local Playwright + FFmpeg server (e.g.,{' '}
              <code className="font-mono-code">http://localhost:3001</code>). Leave empty for default.
            </p>
            <input
              id={urlId}
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="http://localhost:3001"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            Save Settings
          </button>
        </div>
      </form>
    </dialog>
  );
}
