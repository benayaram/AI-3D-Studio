# Product Requirements Document — Auto3D Studio

## 1.1 Overview & Problem Statement

Creating viral 3D construction explainer videos currently requires a fragmented, manual four-tool workflow: prompting Google AI Studio for Three.js HTML code, copying the HTML into a third-party Claude Artifact and bypassing its download paywall, generating a voiceover script and TTS audio separately, and manually adjusting clip speeds in CapCut to sync audio with video.

Auto3D Studio replaces that entire manual loop with a single local-first web application. Users enter a subject, era/style details, target duration, and aspect ratio; the system generates a self-contained Three.js 3D animation, synthesizes matching Gemini 2.5 TTS narration, captures deterministic 60 FPS video frames via headless Playwright, and auto-syncs audio and video into a ready-to-upload MP4 via FFmpeg.

## 1.2 Core User Flow

| Stage | User Action | System Behavior |
| :--- | :--- | :--- |
| 1. Configure | Enter Subject (e.g., `1948 Land Rover Defender`), Era/Details, Duration (15–60s), Aspect Ratio (`9:16` or `16:9`), FPS (`30` or `60`), and Voice. | Validates inputs and creates a unique workspace job directory (`workspace/<jobId>/`). |
| 2. Generate Assets | Click **Generate Scene & Script**. | Calls Gemini API to generate `scene.html` (strictly following Technical Contract), `script.txt` (~2.5 words/sec), and `voiceover.wav` (Gemini 2.5 TTS). |
| 3. Preview & Refine | Inspect live 3D scene in iframe and review/edit narration script. | Allows live scrubbing, script edits, and one-click audio or scene regeneration before expensive rendering. |
| 4. Render & Sync | Click **Export MP4**. | Launches headless Playwright, steps `window.seekTo(t)` frame-by-frame to capture PNGs, stitches H.264 MP4, and applies FFmpeg `atempo` audio sync. |
| 5. Download | Review final synced video and click Download. | Serves `final.mp4` directly from local storage and archives the project in the Job History gallery. |

## 1.3 Functional Requirements

| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| FR-1 | Configurable AI Models | Supports Gemini 2.5 Pro / Gemini 4 Hydrogen for HTML generation and `gemini-2.5-flash-preview-tts` for voice synthesis via `.env` or UI selector. |
| FR-2 | Real-Time Progress Tracking | Streams live status updates via Server-Sent Events (SSE) across 5 stages: HTML Gen, Script Gen, TTS Audio, Frame Capture (X/N frames), and FFmpeg Mux. |
| FR-3 | Deterministic Rendering | Captures zero-dropped-frame 30/60 FPS video using `window.seekTo(seconds)` rather than real-time screen recording. |
| FR-4 | Automatic Audio-Video Sync | Uses `ffprobe` to measure exact durations and FFmpeg `atempo` filters (safely chained if outside `0.5–2.0x`) so audio matches video length without pitch distortion. |
| FR-5 | Editable Script & Re-TTS | Users can tweak the generated narration text and re-run only the TTS + Mux steps without regenerating the 3D scene. |
| FR-6 | Job History Gallery | Lists previous renders from `workspace/` with subject metadata, timestamp, instant MP4 playback, and one-click download. |

## 1.4 UI / UX Design Direction

- **Visual Language**: Clean, light-mode minimalist editorial aesthetic inspired by Linear and Vercel Geist.
- **Color Palette**: Off-white canvas (`#FAFAFA`), crisp white cards (`#FFFFFF`), subtle 1px borders (`#E5E7EB`), deep slate primary text (`#0F172A`), muted secondary labels (`#64748B`), and a focused blue accent (`#2563EB`).
- **Layout**: Split-pane studio layout—Left sidebar (`380px`) for configuration inputs, action triggers, and the 5-stage live progress tracker; Right main pane for a tabbed preview switcher (`Live 3D Scene` iframe | `Narration Script` editor | `Final MP4` player).
