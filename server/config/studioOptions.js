export const DEFAULT_HTML_MODEL = 'gemini-3.1-pro-preview';
export const DEFAULT_SCRIPT_MODEL = 'gemini-3.8-flash';
export const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-tts';
export const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-image';

export const IMAGE_ASPECT_RATIO_MAP = {
  '9:16': '9:16',
  '16:9': '16:9',
  '1:1': '1:1',
  '4:5': '3:4',
  '3:4': '3:4',
  '4:3': '4:3',
  '21:9': '16:9',
};

export const ASPECT_RATIOS = {
  '9:16': {
    width: 1080,
    height: 1920,
    guidance:
      'Portrait 9:16 vertical framing (1080x1920): position camera distance and vertical composition so the entire 3D subject sits comfortably centered in a tall vertical viewport.',
  },
  '16:9': {
    width: 1920,
    height: 1080,
    guidance:
      'Landscape 16:9 widescreen framing (1920x1080): use balanced cinematic horizontal framing with rich depth.',
  },
  '1:1': {
    width: 1080,
    height: 1080,
    guidance:
      'Square 1:1 framing (1080x1080): keep the 3D subject centered symmetrically with even headroom and margin on all four sides.',
  },
  '4:5': {
    width: 1080,
    height: 1350,
    guidance:
      'Portrait 4:5 social feed framing (1080x1350): compose slightly taller than square so the subject fills the vertical center without clipping top or sides.',
  },
  '3:4': {
    width: 1080,
    height: 1440,
    guidance:
      'Portrait 3:4 editorial framing (1080x1440): frame with clean vertical balance and generous camera margin.',
  },
  '4:3': {
    width: 1440,
    height: 1080,
    guidance:
      'Classic 4:3 framing (1440x1080): compose a balanced studio framing with clear foreground-to-background depth.',
  },
  '21:9': {
    width: 2520,
    height: 1080,
    guidance:
      'Ultrawide 21:9 cinema framing (2520x1080): use a sweeping wide-angle studio camera composition that showcases horizontal scale without clipping vertically.',
  },
};

export const ALLOWED_RATIOS = new Set(Object.keys(ASPECT_RATIOS));

export const ALLOWED_VOICES = new Set([
  'Charon',
  'Puck',
  'Kore',
  'Fenrir',
  'Aoede',
  'Zephyr',
  'Orus',
  'Leda',
]);

export function resolveAspectRatio(ratio) {
  return ALLOWED_RATIOS.has(ratio) ? ratio : '9:16';
}
