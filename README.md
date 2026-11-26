# Auto3D Studio

Automated 3D Construction Video Pipeline: **Gemini Code Gen + Gemini 2.5 TTS + Playwright 60 FPS Renderer + FFmpeg Auto-Sync**.

## Quick Start (Local Full Studio)

### Prerequisites
- Node.js 20+
- `ffmpeg` and `ffprobe` on `PATH`
- Playwright Chromium (`npx --prefix server playwright install chromium`)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment
Copy `.env.example` to `.env` and add your Gemini API key:
```bash
cp .env.example .env
```
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_HTML_MODEL=gemini-2.5-pro
GEMINI_SCRIPT_MODEL=gemini-2.5-flash
GEMINI_TTS_MODEL=gemini-2.5-flash-preview-tts
PORT=3001
```

### 3. Run Development Server
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API & Workspace: `http://localhost:3001`

## Architecture
- `/docs` — `PRD.md`, `ARCHITECTURE.md`, and `TECHNICAL_CONTRACT.md`
- `/server` — Express API (`/api/jobs`, `/api/cloud`, `/api/health`, `/workspace`), `@google/genai` scene/script/TTS services, headless Playwright deterministic renderer (`window.seekTo(t)`), and FFmpeg `atempo` auto-sync pipeline
- `/client` — Vite + React 19 + Tailwind CSS minimalist studio dashboard
- `/api/index.js` & `vercel.json` — Single-project Vercel deployment serving `client/dist` and the Express API/Cloud Preview endpoints
