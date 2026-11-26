import { useEffect, useId, useRef } from 'react';
import { Clock, Download, Film, Trash2, X } from 'lucide-react';

export default function HistoryList({
  isOpen,
  onClose,
  jobs,
  activeJobId,
  onSelectJob,
  onDeleteJob,
}) {
  const dialogRef = useRef(null);
  const sheetRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleBackdropClick = (e) => {
    if (sheetRef.current && !sheetRef.current.contains(e.target)) {
      onClose();
    }
  };

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      id="job-history-drawer"
      aria-labelledby={titleId}
      onClick={handleBackdropClick}
      onCancel={handleCancel}
      className="history-drawer"
    >
      <div ref={sheetRef} className="history-drawer-sheet">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h2 id={titleId} className="text-sm font-semibold text-slate-900">
              Job History ({jobs.length})
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close job history"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="studio-scroll flex-1 overflow-y-auto p-4">
          {jobs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <Film className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <p className="mt-2 text-xs font-medium text-slate-700">No saved jobs yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Generated scenes and MP4 renders appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {jobs.map((item) => {
                const isActive = item.id === activeJobId;
                return (
                  <li
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition ${
                      isActive
                        ? 'border-blue-600 bg-blue-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectJob(item.id);
                          onClose();
                        }}
                        className="flex-1 text-left"
                      >
                        <p className="text-sm font-medium text-slate-900 line-clamp-1">
                          {item.subject}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.duration}s · {item.aspectRatio} · {item.fps} FPS · {item.voice}
                        </p>
                      </button>

                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'error'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                      <span className="text-[11px] text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {item.assets?.videoUrl && (
                          <a
                            href={item.assets.videoUrl}
                            download={`${item.id}.mp4`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            <span>MP4</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteJob(item.id)}
                          aria-label={`Delete ${item.subject}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
