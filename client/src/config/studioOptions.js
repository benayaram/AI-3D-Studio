export const DEFAULT_HTML_MODEL = 'gemini-3.1-pro-preview';
export const DEFAULT_SCRIPT_MODEL = 'gemini-3.8-flash';
export const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-tts';

export const ASPECT_RATIO_OPTIONS = [
  { value: '9:16', label: '9:16', hint: 'Shorts / Reels', isPortrait: true },
  { value: '16:9', label: '16:9', hint: 'YouTube HD', isPortrait: false },
  { value: '1:1', label: '1:1', hint: 'Square Feed', isPortrait: false },
  { value: '4:5', label: '4:5', hint: 'Social Portrait', isPortrait: true },
  { value: '3:4', label: '3:4', hint: 'Editorial', isPortrait: true },
  { value: '4:3', label: '4:3', hint: 'Classic 4:3', isPortrait: false },
  { value: '21:9', label: '21:9', hint: 'Ultrawide', isPortrait: false },
];

export const ASPECT_RATIO_META = Object.fromEntries(
  ASPECT_RATIO_OPTIONS.map((opt) => [opt.value, opt])
);

export const HTML_MODELS = [
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview (Recommended)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast & Capable)' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Stable)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Ultra Fast)' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Flagship Reasoning)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Frontier Speed)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Efficient Frontier)' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon (Fast Reasoning)' },
];

export const SCRIPT_MODELS = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Recommended)' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Stable)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Fast)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
];

export const TTS_MODELS = [
  { id: 'gemini-3.8-flash-tts', label: 'Gemini 3.8 Flash TTS (Recommended)' },
  { id: 'gemini-3.8-flash-lite-tts', label: 'Gemini 3.8 Flash-Lite TTS (Fast)' },
];

export const VOICES = [
  { id: 'Charon', label: 'Charon — Deep Documentary' },
  { id: 'Puck', label: 'Puck — Crisp & Energetic' },
  { id: 'Kore', label: 'Kore — Clear Editorial' },
  { id: 'Fenrir', label: 'Fenrir — Bold & Authoritative' },
  { id: 'Aoede', label: 'Aoede — Warm & Expressive' },
  { id: 'Zephyr', label: 'Zephyr — Bright & Conversational' },
  { id: 'Orus', label: 'Orus — Firm & Measured' },
  { id: 'Leda', label: 'Leda — Calm & Poised' },
];
