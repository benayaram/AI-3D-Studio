TECHNICAL CONTRACT (STRICT COMPLIANCE REQUIRED):

1. SINGLE-FILE OUTPUT:
   Output ONLY a single, self-contained HTML5 document (`<!DOCTYPE html>...</html>`).
   Do NOT include markdown code fences (```html), explanations, or commentary.

2. SELF-CONTAINED THREE.JS:
   Load Three.js from `https://unpkg.com/three@0.160.0/build/three.min.js` (or ES module importmap).
   Do NOT rely on external textures, HDRIs, audio files, or `.glb`/`.obj` URLs.
   Build all 3D geometry, procedural materials, and details purely in Three.js code.

3. FULL-BLEED VIEWPORT:
   CSS must enforce `margin: 0; padding: 0; overflow: hidden; width: 100vw; height: 100vh;`.
   Use `renderer.setPixelRatio(1)` and responsive resize handling for both 9:16 and 16:9 viewports.

4. STUDIO LIGHTING & VISUAL POLISH:
   Use studio-grade lighting (HemisphereLight + DirectionalLight with soft shadows + subtle rim light).
   Use a clean, high-contrast studio backdrop and smooth eased transitions (easeOutCubic / easeInOutQuad).

5. LOGICAL CONSTRUCTION PHASES:
   Break the subject into 5–7 chronological build stages (e.g., foundation/chassis -> structural frame
   -> core body -> exterior panels -> fine architectural/mechanical details -> final hero camera orbit).

6. DETERMINISTIC TIMELINE HOOK (CRITICAL FOR VIDEO EXPORT):
   - Expose `window.DURATION = <DURATION_SECONDS>;`
   - Expose `window.seekTo = function(seconds) { ... }` which computes the exact position, scale,
     rotation, opacity, and camera state for timestamp `seconds` (clamped 0 to window.DURATION)
     and immediately invokes `renderer.render(scene, camera)`.
   - NEVER rely solely on `requestAnimationFrame` delta time for state progression; `seekTo(t)` must
     be 100% pure and deterministic so calling `seekTo(7.25)` always renders the exact same frame.
   - Once the scene is initialized and the first frame is rendered, set `window.__SCENE_READY__ = true;`.
   - For interactive browser preview, run a `requestAnimationFrame` loop calling `window.seekTo(elapsed)`
     ONLY when `window.__MANUAL_RENDER__ !== true`.
