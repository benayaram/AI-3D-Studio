# System Architecture — Auto3D Studio

## 2.1 Technology Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| Frontend | React 19 + Vite + Tailwind CSS | Minimalist studio dashboard, live 3D iframe preview, SSE progress listener, and MP4 player. |
| Backend | Node.js (ES Modules) + Express | REST API for job orchestration, SSE progress streaming, and static file serving. |
| AI Engine | `@google/genai` SDK | Generates Three.js HTML scenes, timed narration scripts, and Gemini 2.5 Preview TTS audio. |
| Renderer | Playwright (Headless Chromium) | Renders WebGL via SwiftShader/ANGLE and captures deterministic PNG frames via `window.seekTo`. |
| Media Pipeline | FFmpeg & FFprobe (CLI) | Encodes PNG sequences to H.264 (`yuv420p`), calculates duration ratios, and muxes synced audio. |

## 2.2 Monorepo Directory Structure

```text
auto3d-studio/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── TECHNICAL_CONTRACT.md
├── server/
│   ├── index.js                 # Express app, static workspace serving, CORS
│   ├── routes/
│   │   └── jobs.js              # POST /api/jobs, POST /api/jobs/:id/render, GET SSE
│   ├── services/
│   │   ├── geminiService.js     # HTML generation, script generation, Gemini 2.5 TTS
│   │   ├── renderService.js     # Playwright deterministic frame-by-frame capture
│   │   └── ffmpegService.js     # PNG->MP4 stitch, ffprobe, atempo audio sync
│   └── utils/
│       └── promptBuilder.js     # Merges user subject + TECHNICAL_CONTRACT.md
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── PromptForm.jsx   # Subject, era, duration, aspect ratio, voice
│   │   │   ├── ProgressBar.jsx  # 5-stage pipeline tracker + frame counter
│   │   │   ├── PreviewPane.jsx  # Live 3D iframe | Script Editor | Final MP4
│   │   │   └── HistoryList.jsx  # Saved projects sidebar/drawer
│   │   └── index.css
├── workspace/                   # Auto-created job folders (gitignored)
│   └── <jobId>/
│       ├── metadata.json
│       ├── scene.html
│       ├── script.txt
│       ├── voiceover.wav
│       ├── frames/              # Temporary PNGs (deleted after successful mux)
│       └── final.mp4
├── .env.example                 # GEMINI_API_KEY=, PORT=3001
└── package.json                 # Root scripts using concurrently
```

## 2.3 End-to-End Execution & Media Flow

1. **Step 1 — `POST /api/jobs`**: Creates `workspace/<jobId>/`, runs `geminiService.generateSceneHtml()`, `generateScript()`, and `generateTTS()`. Saves `scene.html`, `script.txt`, `voiceover.wav`, and `metadata.json`.
2. **Step 2 — `POST /api/jobs/:id/render` (Playwright)**: Launches headless Chromium with `--use-gl=angle --use-angle=swiftshader`. Sets viewport to `1080x1920` (`9:16`) or `1920x1080` (`16:9`). Injects `window.__MANUAL_RENDER__ = true` via `page.addInitScript`, opens `scene.html`, and awaits `window.__SCENE_READY__ === true`.
3. **Step 3 — Deterministic Frame Capture**: Loops `frame = 0` to `duration * fps - 1`. On each tick, executes `await page.evaluate(t => window.seekTo(t), frame / fps)`, saves `frames/frame_%05d.png`, and pushes frame progress over SSE.
4. **Step 4 — FFmpeg Stitch & Auto-Sync**: Encodes `frames/frame_%05d.png` into `video_only.mp4` (`-c:v libx264 -pix_fmt yuv420p -crf 18`). Runs `ffprobe` on both `video_only.mp4` and `voiceover.wav`, calculates `tempo = audDur / vidDur`, applies chained `atempo` filters if needed, muxes `final.mp4`, and deletes temporary `frames/`.
