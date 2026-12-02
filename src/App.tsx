import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Upload,
  Clipboard,
  Shuffle,
  Key,
  ChevronDown,
  ChevronUp,
  Trash2,
  RotateCcw,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Code2,
  Download,
  Copy,
  Check,
  BookmarkPlus,
  FileUp,
  Camera,
  Monitor,
  Smartphone,
  Square,
  Wand2,
  Sliders,
  Palette,
  Tag,
  Film,
  X,
  Play,
  Pause,
  Loader2,
  Layers,
  Eye,
  EyeOff,
  FileCode2,
  Cpu,
  Image as ImageIcon,
  Volume2,
  VolumeX,
  Music,
  Type,
  Clock,
  SlidersHorizontal,
  Video,
  FileImage,
  StopCircle,
  ShieldCheck,
  Lock,
  LogIn,
  UserPlus,
  Rocket,
  MessageCircle,
  Laptop,
  Users,
  UserCheck,
  UserX,
  LogOut,
  ArrowRight,
  Fingerprint,
  Crown,
  KeyRound,
  Settings,
} from 'lucide-react';

// ============================================================================
// TYPES
// ============================================================================

type AIProvider = 'gemini' | 'claude';
type MotionStyle =
  | '3D (Cinematic)'
  | '2D (Vector)'
  | 'Lottie (Kinetic 60FPS)'
  | 'Line Art (Stroke & Glow)';
type AspectRatio = '16:9' | '9:16' | '1:1';
type BackgroundMode = 'black' | 'reference';
type VideoDuration = '5s' | '10s' | '15s' | '30s';
type TemplateCategory = 'CANVAS' | 'CSS' | 'SVG' | 'PRESETS';
type FilterTab = 'ALL' | TemplateCategory;

type ElementColorMode = 'solid' | 'gradient';
type SpeedMultiplier = 0.25 | 0.5 | 1 | 1.5 | 2 | 3;
type AudioPreset = 'none' | 'lofi' | 'synthwave' | 'ocean' | 'custom';
type ExportResolution = '4k' | '1080p' | '720p';
type ExportFormat = 'mov' | 'mp4' | 'webm';
type ExportFps = 30 | 60;
type CodecSpeed = 'slow' | 'medium' | 'fast';
type LoopMode = 'harmonic' | 'pingpong' | 'crossfade';

interface ApiKeyEntry {
  id: string;
  key: string;
  status: 'active' | 'exhausted';
  exhaustedDate?: string; // YYYY-MM-DD
}

interface AnimationTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  duration: VideoDuration;
  description: string;
  html: string;
  isBuiltIn?: boolean;
  defaultSeo?: SeoMetadata;
}

interface ReferenceImage {
  name: string;
  dataUrl: string;
  mimeType: string;
  width?: number;
  height?: number;
}

interface StatusBanner {
  type: 'success' | 'info' | 'error';
  message: string;
}

interface SeoMetadata {
  title: string;
  description: string;
  keywords: string;
  synced: boolean;
  source?: 'ai' | 'template';
}

interface RenderJob {
  id: string;
  title: string;
  status: 'queued' | 'rendering' | 'completed' | 'failed';
  createdAt: number;
  // Snapshot of settings at queue time
  htmlSource: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  resolution: ExportResolution;
  width: number;
  height: number;
  format: ExportFormat;
  fps: ExportFps;
  crf: number;
  codecSpeed: CodecSpeed;
  posterTimeSec: number;
  loopMode: LoopMode;
  gpuSafeMode: boolean;
  allIntraMaster: boolean;
  speed: SpeedMultiplier;
  watermark: string;
  chromaBg: string | null;
  elementOverrideCss: string;
  audioPreset: AudioPreset;
  customAudioFile: File | null;
  // Live progress
  currentFrame: number;
  totalFrames: number;
  progressPct: number;
  etaSec: number;
  statusNote: string;
  // Outputs
  videoUrl?: string;
  posterUrl?: string;
  fileSizeBytes?: number;
  loopMatchPct?: number;
  errorMessage?: string;
}

// ============================================================================
// CONSTANTS & MODEL DEFINITIONS (UPDATED FOR 2026 ACTIVE MODELS)
// ============================================================================

const STORAGE_KEYS = {
  KEY_POOL: 'motion_sajid_key_pool_v1',
  SETTINGS: 'motion_sajid_settings_v1',
  PRESETS: 'motion_sajid_presets_v1',
};

const DEPRECATED_GEMINI_MIGRATION: Record<string, string> = {
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
};

const PROVIDER_MODELS: Record<
  AIProvider,
  { id: string; label: string; shortLabel: string }[]
> = {
  gemini: [
    {
      id: 'gemini-3.8-flash',
      label: 'gemini-3.8-flash (Recommended • Best Vector/Code)',
      shortLabel: '3.8 Flash',
    },
    {
      id: 'gemini-3.5-flash-lite',
      label: 'gemini-3.5-flash-lite (Fast & High Quota)',
      shortLabel: '3.5 Flash-Lite',
    },
    {
      id: 'gemini-2.5-flash-lite',
      label: 'gemini-2.5-flash-lite (Legacy Stable)',
      shortLabel: '2.5 Flash-Lite',
    },
    {
      id: 'gemini-4-hydrogen',
      label: 'gemini-4-hydrogen (Next-Gen Coding)',
      shortLabel: '4 Hydrogen',
    },
  ],
  claude: [
    {
      id: 'claude-sonnet-4-20250514',
      label: 'claude-sonnet-4-20250514 (Recommended)',
      shortLabel: 'Sonnet 4',
    },
    {
      id: 'claude-3-7-sonnet-20250219',
      label: 'claude-3-7-sonnet-20250219 (Precision)',
      shortLabel: '3.7 Sonnet',
    },
    {
      id: 'claude-3-5-haiku-20241022',
      label: 'claude-3-5-haiku-20241022 (Fast)',
      shortLabel: 'Haiku',
    },
  ],
};

const MOTION_STYLES: MotionStyle[] = [
  '3D (Cinematic)',
  '2D (Vector)',
  'Lottie (Kinetic 60FPS)',
  'Line Art (Stroke & Glow)',
];

const ASPECT_RATIOS: { value: AspectRatio; label: string; short: string }[] = [
  { value: '16:9', label: '16:9 (Landscape)', short: '16:9' },
  { value: '9:16', label: '9:16 (Vertical)', short: '9:16' },
  { value: '1:1', label: '1:1 (Square)', short: '1:1' },
];

const DURATIONS: { value: VideoDuration; label: string; seconds: number }[] = [
  { value: '5s', label: '5s (Quick)', seconds: 5 },
  { value: '10s', label: '10s (Standard)', seconds: 10 },
  { value: '15s', label: '15s (Story/Ad)', seconds: 15 },
  { value: '30s', label: '30s (Ambient)', seconds: 30 },
];

const IDEA_CHIPS: { label: string; prompt: string }[] = [
  {
    label: 'Hero Cinematic Push',
    prompt:
      'Smooth cinematic dolly push-in with subtle parallax depth layers, volumetric rim highlights, and calm ease-in-out breathing motion.',
  },
  {
    label: 'Cyber Pulse & Energy',
    prompt:
      'High-precision neon energy pulses traveling along vector paths, synchronized glow surges, and rhythmic geometric anchor beats.',
  },
  {
    label: 'Fluid Organic Waves',
    prompt:
      'Harmonic sine-wave morphing ribbons, silk-like floating motion, soft layered gradients, and seamless organic flow.',
  },
  {
    label: 'Luxury Metallic Gleam',
    prompt:
      'Refined champagne-gold and obsidian sheen sweep across crisp vector facets with subtle micro-glint sparkles and deliberate slow elegance.',
  },
  {
    label: 'Zero-G Particle Vortex',
    prompt:
      'Weightless orbital particle constellation spiraling around the central vector motif with mathematical 3D depth and smooth loop closure.',
  },
];

const QUICK_SWATCHES: { label: string; value: string | null; previewBg: string }[] = [
  { label: 'Template Default', value: null, previewBg: 'linear-gradient(135deg, #222 50%, #F9F8F4 50%)' },
  { label: 'Pitch Black', value: '#000000', previewBg: '#000000' },
  { label: 'Deep Slate', value: '#0B1120', previewBg: '#0B1120' },
  { label: 'Warm Obsidian', value: '#1A1412', previewBg: '#1A1412' },
  { label: 'Studio White', value: '#FFFFFF', previewBg: '#FFFFFF' },
  { label: 'Terracotta', value: '#C84B31', previewBg: '#C84B31' },
];

const CHROMA_PRESETS: { label: string; hex: string }[] = [
  { label: 'Classic Green', hex: '#00ff00' },
  { label: 'Classic Blue', hex: '#0000ff' },
  { label: 'Magenta Key', hex: '#ff00ff' },
  { label: 'Cyan Key', hex: '#00ffff' },
  { label: 'Pitch Black', hex: '#000000' },
];

const ELEMENT_SOLID_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Terracotta', hex: '#C84B31' },
  { label: 'Amber Gold', hex: '#F59E0B' },
  { label: 'Emerald', hex: '#10B981' },
  { label: 'Electric Cyan', hex: '#38BDF8' },
  { label: 'Royal Violet', hex: '#A855F7' },
];

const SPEED_OPTIONS: SpeedMultiplier[] = [0.25, 0.5, 1, 1.5, 2, 3];

const AUDIO_PRESETS: { id: AudioPreset; label: string }[] = [
  { id: 'none', label: 'No Audio' },
  { id: 'lofi', label: 'Chill Lofi Beats' },
  { id: 'synthwave', label: 'Neon Synthwave' },
  { id: 'ocean', label: 'Ambient Ocean' },
];

const RESOLUTION_OPTIONS: {
  id: ExportResolution;
  label: string;
  baseLong: number;
  baseShort: number;
}[] = [
  { id: '4k', label: '4K UHD (3840×2160)', baseLong: 3840, baseShort: 2160 },
  { id: '1080p', label: '1080p Full HD (1920×1080)', baseLong: 1920, baseShort: 1080 },
  { id: '720p', label: '720p HD (1280×720)', baseLong: 1280, baseShort: 720 },
];

// ============================================================================
// STRICT AI SYSTEM PROMPTS (CODE/VECTOR ENGINE + MICROSTOCK SEO)
// ============================================================================

function buildSystemPrompt(
  duration: VideoDuration,
  aspectRatio: AspectRatio,
  bgMode: BackgroundMode
): string {
  return `You are Motion Sajid's elite Code & Vector Motion Graphic Engine.
Your ONLY job is to output a single, self-contained, valid HTML5 document that renders a broadcast-grade, mathematically seamless motion graphic animation using real vector paths (<svg> with <path>, <g>, <defs>, linearGradient/radialGradient, anchor transforms) OR procedural HTML5 <canvas> / CSS3 transforms.

STRICT OUTPUT RULES:
1. Return ONLY raw HTML5 starting with <!DOCTYPE html> and ending with </html>.
2. NEVER wrap output in markdown code fences (\`\`\`html or \`\`\`). NEVER include explanations, notes, or text outside the HTML document.
3. Everything must be self-contained inside the single file: inline <style>, inline <svg> or <canvas>, and inline <script>.
4. NEVER reference external image URLs, external fonts, external JS/CSS CDNs, or broken asset paths.
5. Viewport & Layout: The animation MUST fill 100vw x 100vh cleanly with html, body { margin: 0; padding: 0; width: 100vw; height: 100vh; overflow: hidden; } and scale responsively for a ${aspectRatio} composition.
6. Background Mode: ${
    bgMode === 'black'
      ? 'Use a pure deep black (#000000) studio background suitable for compositing and stock footage.'
      : 'Match the palette, atmosphere, and tonal background inspired by the reference visual or prompt.'
  }
7. STRICT MATHEMATICAL SEAMLESS LOOP (ZERO JUMP / ZERO JITTER AT START & END):
   - Let LOOP_MS = ${parseInt(duration, 10) * 1000} (exact ${duration}).
   - For Canvas/JS: Read normalized loop phase p = typeof window.__MS_PHASE__ === 'number' ? window.__MS_PHASE__ : (((now % LOOP_MS) + LOOP_MS) % LOOP_MS) / LOOP_MS in [0, 1) and TAU = Math.PI * 2.
   - EVERY moving element MUST be computed purely analytically from p with integer cycle count K (1, 2, 3, ...):
     * Oscillations/rotations: Math.sin(p * TAU * K + phase0), Math.cos(p * TAU * K + phase0), angle = p * TAU * K.
     * Travelling particles, circuit pulses, binary rain, laser scanlines: pos = ((startPos + p * K * span) % span + span) % span where K is an exact INTEGER!
     * This guarantees state(p = 0) === state(p = 1) bit-for-bit with ZERO jitter anywhere in the video.
   - FORBIDDEN in Canvas/JS: NEVER use incremental state (x += vx, angle += 0.02, t += dt), NEVER use if (!startTime) startTime = now, NEVER call Math.random() inside requestAnimationFrame (pre-generate deterministic arrays once at init), and NEVER use non-integer cycle multipliers.
   - For CSS/SVG @keyframes: Every animation duration MUST evenly divide ${duration} (exact divisor T / K), MUST use animation-delay: 0s (no positive delays), and 0% and 100% keyframes MUST be visually identical.
8. Craftsmanship: Use mathematical easing (cubic-bezier, sine/cosine harmonics), crisp vector geometry, layered depth, subtle glow/lighting, and 60FPS GPU-friendly transforms.`;
}

const SEO_SYSTEM_PROMPT = `You are a Microstock SEO Metadata Expert specializing in Adobe Stock, Shutterstock, and Pond5 motion graphics and seamless loops.
Analyze the provided HTML5/SVG/Canvas animation code and return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "title": "Concise, high-converting stock title strictly under 70 characters",
  "description": "Clear 1-2 sentence commercial stock footage description mentioning seamless loop, vector motion, and use cases.",
  "keywords": "30 to 45 comma-separated relevant microstock keywords, lowercase, no duplicates"
}`;

// ============================================================================
// 4 HIGH-QUALITY BUILT-IN STARTER TEMPLATES (1 CANVAS, 1 CSS, 2 SVG)
// ============================================================================

const BUILT_IN_TEMPLATES: AnimationTemplate[] = [
  {
    id: 'tpl-canvas-orbital',
    name: 'Kinetic Orbital Matrix',
    category: 'CANVAS',
    duration: '10s',
    description: '3D-projected vector constellation with vermilion & gold energy rings in a 10s loop.',
    isBuiltIn: true,
    defaultSeo: {
      title: '3D Kinetic Orbital Rings Vector Matrix Seamless Loop on Black',
      description:
        'Futuristic 3D projected orbital rings and glowing geometric nodes rotating in a mathematically seamless 10-second motion graphic loop for tech intros and broadcasts.',
      keywords:
        '3d orbital rings, kinetic matrix, vector motion graphic, seamless loop, futuristic technology, abstract geometry, glowing particles, constellation, cyber network, dark background, hud interface, broadcast background, digital art, modern intro, geometric prism, vermilion gold, energy ring, science visualization, data flow, looping video, 4k motion, sci-fi backdrop, sleek animation, minimalism, corporate tech, ai concept, innovation, hologram, virtual space, motion design',
      synced: true,
      source: 'template',
    },
    html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Kinetic Orbital Matrix — Motion Sajid</title>
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: #070709;
  }
  canvas {
    display: block;
    width: 100vw;
    height: 100vh;
  }
</style>
</head>
<body>
<canvas id="stage"></canvas>
<script>
(() => {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const DURATION = 10000;
  let W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const rings = [
    { r: 0.22, tiltX: 0.65, tiltY: 0.25, speed: 1, color: '#C84B31', nodes: 18 },
    { r: 0.31, tiltX: -0.52, tiltY: 0.42, speed: -1, color: '#F59E0B', nodes: 24 },
    { r: 0.39, tiltX: 0.34, tiltY: -0.58, speed: 2, color: '#10B981', nodes: 30 },
  ];

  const stars = Array.from({ length: 48 }, (_, i) => ({
    a: (i / 48) * Math.PI * 2,
    dist: 0.14 + ((i * 37) % 100) / 100 * 0.42,
    phase: (i * 1.618) % (Math.PI * 2),
    size: 1.2 + (i % 3) * 0.8,
  }));

  function project(x, y, z, scale) {
    const fov = 700;
    const pz = fov / (fov + z * scale);
    return {
      x: W / 2 + x * scale * pz,
      y: H / 2 + y * scale * pz,
      s: pz,
      z,
    };
  }

  function render(now) {
    const t = ((now % DURATION) + DURATION) % DURATION / DURATION;
    const TAU = Math.PI * 2;
    const minDim = Math.min(W, H);
    const scale = minDim * 0.95;

    ctx.clearRect(0, 0, W, H);

    const aura = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, minDim * 0.55);
    aura.addColorStop(0, 'rgba(200, 75, 49, 0.22)');
    aura.addColorStop(0.45, 'rgba(245, 158, 11, 0.06)');
    aura.addColorStop(1, 'rgba(7, 7, 9, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);

    stars.forEach((st) => {
      const ang = st.a + t * TAU;
      const pulse = 0.5 + 0.5 * Math.sin(t * TAU * 2 + st.phase);
      const sx = W / 2 + Math.cos(ang) * st.dist * minDim;
      const sy = H / 2 + Math.sin(ang) * st.dist * minDim * 0.62;
      ctx.beginPath();
      ctx.arc(sx, sy, st.size * (0.7 + pulse * 0.6), 0, TAU);
      ctx.fillStyle = \`rgba(249, 248, 244, \${0.15 + pulse * 0.45})\`;
      ctx.fill();
    });

    const cameraYaw = Math.sin(t * TAU) * 0.25;
    rings.forEach((ring, ri) => {
      const pts = [];
      const rot = t * TAU * ring.speed;
      for (let i = 0; i < ring.nodes; i++) {
        const theta = (i / ring.nodes) * TAU + rot;
        let x = Math.cos(theta) * ring.r;
        let y = Math.sin(theta) * ring.r;
        let z = 0;

        const tx = ring.tiltX + Math.sin(t * TAU + ri) * 0.14;
        let y1 = y * Math.cos(tx) - z * Math.sin(tx);
        let z1 = y * Math.sin(tx) + z * Math.cos(tx);

        const ty = ring.tiltY + cameraYaw;
        let x2 = x * Math.cos(ty) + z1 * Math.sin(ty);
        let z2 = -x * Math.sin(ty) + z1 * Math.cos(ty);

        pts.push(project(x2, y1, z2, scale));
      }

      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      pts.forEach((p, idx) => {
        const isKey = idx % 3 === 0;
        const radius = (isKey ? 3.8 : 1.9) * p.s;
        ctx.globalAlpha = Math.max(0.2, Math.min(1, 0.75 + p.z * 0.6));
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, TAU);
        ctx.fillStyle = isKey ? '#FFFFFF' : ring.color;
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    });

    const corePulse = 1 + Math.sin(t * TAU * 2) * 0.08;
    const coreR = minDim * 0.075 * corePulse;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(t * TAU);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const px = Math.cos(a) * coreR;
      const py = Math.sin(a) * coreR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#F9F8F4';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(200, 75, 49, 0.28)';
    ctx.fill();
    ctx.restore();

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
})();
</script>
</body>
</html>`,
  },
  {
    id: 'tpl-css-prismatic',
    name: 'Prismatic Liquid Glass',
    category: 'CSS',
    duration: '10s',
    description: 'Pure CSS3 3D perspective kinetic rings, metallic sweep, and glassmorphic core.',
    isBuiltIn: true,
    defaultSeo: {
      title: 'Prismatic Liquid Glass 3D Morphing Rings Luxury Motion Loop',
      description:
        'Sleek glassmorphic geometric core surrounded by rotating 3D metallic rings with subtle light sheen sweeps, ideal for luxury branding and product reveals.',
      keywords:
        'glassmorphism, liquid glass, 3d rings, luxury animation, metallic sheen, morphing shape, seamless loop, abstract background, modern branding, product reveal, minimal motion, dark obsidian, warm gold, glossy reflection, futuristic emblem, kinetic typography backdrop, presentation loop, smooth easing, geometric art, glowing orb, premium design, ui motion, broadcast graphics, studio backdrop, clean aesthetic, digital sculpture, refraction, crystal core, high end, stock motion',
      synced: true,
      source: 'template',
    },
    html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Prismatic Liquid Glass — Motion Sajid</title>
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: radial-gradient(circle at 50% 45%, #1e1715 0%, #09090b 70%);
    display: flex;
    align-items: center;
    justify-content: center;
    perspective: 1100px;
    font-family: system-ui, -apple-system, sans-serif;
  }
  .scene {
    position: relative;
    width: 58vmin;
    height: 58vmin;
    transform-style: preserve-3d;
    animation: sceneFloat 10s ease-in-out infinite;
  }
  .ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.16);
    box-shadow:
      0 0 32px rgba(200, 75, 49, 0.25),
      inset 0 0 24px rgba(255, 255, 255, 0.08);
    transform-style: preserve-3d;
  }
  .ring-1 {
    border-top-color: #C84B31;
    border-right-color: #F59E0B;
    animation: spinA 10s linear infinite;
  }
  .ring-2 {
    inset: 10%;
    border-bottom-color: #10B981;
    border-left-color: #F9F8F4;
    animation: spinB 10s linear infinite;
  }
  .ring-3 {
    inset: 22%;
    border-top-color: #F59E0B;
    border-bottom-color: #C84B31;
    animation: spinC 10s linear infinite;
  }
  .glass-core {
    position: absolute;
    inset: 31%;
    border-radius: 26%;
    background: linear-gradient(135deg, rgba(255,255,255,0.22), rgba(200,75,49,0.28), rgba(16,185,129,0.16));
    border: 1.5px solid rgba(255,255,255,0.38);
    backdrop-filter: blur(12px);
    box-shadow:
      0 20px 50px rgba(0, 0, 0, 0.55),
      inset 0 1px 16px rgba(255, 255, 255, 0.45);
    overflow: hidden;
    animation: coreMorph 10s ease-in-out infinite;
  }
  .glass-core::after {
    content: "";
    position: absolute;
    inset: -60%;
    background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.55) 50%, transparent 65%);
    animation: gleam 5s ease-in-out infinite;
  }
  .dot {
    position: absolute;
    top: -5px;
    left: 50%;
    width: 10px;
    height: 10px;
    margin-left: -5px;
    border-radius: 50%;
    background: #FFFFFF;
    box-shadow: 0 0 14px #C84B31, 0 0 28px #F59E0B;
  }
  @keyframes sceneFloat {
    0%, 100% { transform: rotateX(18deg) rotateY(-12deg) scale(0.96); }
    50% { transform: rotateX(-14deg) rotateY(16deg) scale(1.04); }
  }
  @keyframes spinA {
    0% { transform: rotateX(62deg) rotateY(15deg) rotateZ(0deg); }
    100% { transform: rotateX(62deg) rotateY(15deg) rotateZ(360deg); }
  }
  @keyframes spinB {
    0% { transform: rotateX(-55deg) rotateY(32deg) rotateZ(360deg); }
    100% { transform: rotateX(-55deg) rotateY(32deg) rotateZ(0deg); }
  }
  @keyframes spinC {
    0% { transform: rotateX(35deg) rotateY(-48deg) rotateZ(0deg); }
    100% { transform: rotateX(35deg) rotateY(-48deg) rotateZ(720deg); }
  }
  @keyframes coreMorph {
    0%, 100% { border-radius: 26%; transform: rotateZ(0deg) scale(1); }
    25% { border-radius: 50%; transform: rotateZ(90deg) scale(1.08); }
    50% { border-radius: 22%; transform: rotateZ(180deg) scale(0.95); }
    75% { border-radius: 50%; transform: rotateZ(270deg) scale(1.06); }
  }
  @keyframes gleam {
    0%, 100% { transform: translateX(-85%) rotate(25deg); }
    50% { transform: translateX(85%) rotate(25deg); }
  }
</style>
</head>
<body>
  <div class="scene">
    <div class="ring ring-1"><div class="dot"></div></div>
    <div class="ring ring-2"><div class="dot"></div></div>
    <div class="ring ring-3"></div>
    <div class="glass-core"></div>
  </div>
</body>
</html>`,
  },
  {
    id: 'tpl-svg-cyber-circuit',
    name: 'Cyber Circuit Pulse',
    category: 'SVG',
    duration: '10s',
    description: 'Pure inline SVG vector traces with stroke-dashoffset pulses & glowing anchor nodes.',
    isBuiltIn: true,
    defaultSeo: {
      title: 'Cyber Circuit Energy Pulse Neon Vector Microchip Seamless Loop',
      description:
        'Crisp vector circuit board traces with glowing energy pulses converging on a rotating hexagonal processor core, perfect for AI, cybersecurity, and fintech videos.',
      keywords:
        'circuit board, cyber pulse, microchip animation, neon vector, energy flow, data transfer, processor core, hexagon hud, artificial intelligence, cybersecurity, fintech background, seamless loop, dark tech, glowing lines, digital network, hardware, motherboards, futuristic interface, glowing nodes, svg motion, clean lines, high tech, innovation, computing, server data, electric pulse, vermilion emerald, sci-fi ui, modern technology, stock footage',
      synced: true,
      source: 'template',
    },
    html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Cyber Circuit Pulse — Motion Sajid</title>
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: #050608;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  svg {
    width: 100vw;
    height: 100vh;
    display: block;
  }
  .trace-base {
    fill: none;
    stroke: rgba(255, 255, 255, 0.1);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .trace-pulse {
    fill: none;
    stroke: url(#pulseGrad);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 120 480;
    animation: flow 5s linear infinite;
    filter: url(#glow);
  }
  .trace-pulse.rev {
    stroke: url(#emeraldGrad);
    animation: flowRev 5s linear infinite;
  }
  .core-rot {
    transform-origin: 400px 225px;
    animation: spinCore 10s linear infinite;
  }
  .core-rot-rev {
    transform-origin: 400px 225px;
    animation: spinCoreRev 10s linear infinite;
  }
  .anchor-beat {
    transform-box: fill-box;
    transform-origin: center;
    animation: beat 2.5s ease-in-out infinite;
  }
  @keyframes flow {
    from { stroke-dashoffset: 600; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes flowRev {
    from { stroke-dashoffset: 0; }
    to { stroke-dashoffset: 600; }
  }
  @keyframes spinCore {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  @keyframes spinCoreRev {
    from { transform: rotate(360deg); }
    to { transform: rotate(0deg); }
  }
  @keyframes beat {
    0%, 100% { transform: scale(1); opacity: 0.75; }
    50% { transform: scale(1.45); opacity: 1; }
  }
</style>
</head>
<body>
<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="pulseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#C84B31" />
      <stop offset="50%" stop-color="#F59E0B" />
      <stop offset="100%" stop-color="#FFFFFF" />
    </linearGradient>
    <linearGradient id="emeraldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10B981" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="4" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>

  <g stroke="rgba(255,255,255,0.035)" stroke-width="1">
    <line x1="0" y1="112" x2="800" y2="112" />
    <line x1="0" y1="225" x2="800" y2="225" />
    <line x1="0" y1="338" x2="800" y2="338" />
    <line x1="200" y1="0" x2="200" y2="450" />
    <line x1="400" y1="0" x2="400" y2="450" />
    <line x1="600" y1="0" x2="600" y2="450" />
  </g>

  <g>
    <path class="trace-base" d="M 40 120 L 160 120 L 210 170 L 310 170" />
    <path class="trace-pulse" d="M 40 120 L 160 120 L 210 170 L 310 170" />

    <path class="trace-base" d="M 40 330 L 160 330 L 210 280 L 310 280" />
    <path class="trace-pulse rev" d="M 40 330 L 160 330 L 210 280 L 310 280" />

    <path class="trace-base" d="M 760 120 L 640 120 L 590 170 L 490 170" />
    <path class="trace-pulse rev" d="M 760 120 L 640 120 L 590 170 L 490 170" />

    <path class="trace-base" d="M 760 330 L 640 330 L 590 280 L 490 280" />
    <path class="trace-pulse" d="M 760 330 L 640 330 L 590 280 L 490 280" />

    <path class="trace-base" d="M 40 225 L 285 225" />
    <path class="trace-pulse" d="M 40 225 L 285 225" />

    <path class="trace-base" d="M 760 225 L 515 225" />
    <path class="trace-pulse" d="M 760 225 L 515 225" />
  </g>

  <g class="core-rot">
    <circle cx="400" cy="225" r="98" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.5" stroke-dasharray="14 10" />
    <circle cx="400" cy="225" r="78" fill="none" stroke="url(#pulseGrad)" stroke-width="2.5" stroke-dasharray="90 160" filter="url(#glow)" />
  </g>
  <g class="core-rot-rev">
    <polygon points="400,158 458,191 458,259 400,292 342,259 342,191" fill="rgba(200,75,49,0.12)" stroke="url(#emeraldGrad)" stroke-width="2" filter="url(#glow)" />
    <circle cx="400" cy="158" r="4" fill="#FFFFFF" />
    <circle cx="400" cy="292" r="4" fill="#10B981" />
  </g>

  <g filter="url(#glow)">
    <circle class="anchor-beat" cx="400" cy="225" r="14" fill="#C84B31" />
    <circle cx="400" cy="225" r="5" fill="#FFFFFF" />
    <circle class="anchor-beat" cx="160" cy="120" r="4.5" fill="#F59E0B" />
    <circle class="anchor-beat" cx="640" cy="330" r="4.5" fill="#F59E0B" />
    <circle class="anchor-beat" cx="160" cy="330" r="4.5" fill="#10B981" />
    <circle class="anchor-beat" cx="640" cy="120" r="4.5" fill="#10B981" />
  </g>
</svg>
</body>
</html>`,
  },
  {
    id: 'tpl-svg-solar-crest',
    name: 'Solar Botanical Crest',
    category: 'SVG',
    duration: '10s',
    description: 'Editorial vector emblem with harmonic terracotta & gold petals and compass arcs.',
    isBuiltIn: true,
    defaultSeo: {
      title: 'Solar Botanical Mandala Crest Gold Terracotta Seamless Vector Loop',
      description:
        'Elegant editorial botanical mandala emblem with warm gold and terracotta blooming petals and rotating compass arcs in a smooth 10-second loop.',
      keywords:
        'botanical crest, solar mandala, gold emblem, terracotta art, luxury logo reveal, editorial motion, geometric flower, blooming petals, compass arcs, seamless loop, wellness brand, spa background, boutique intro, warm palette, sacred geometry, vector illustration, ornate badge, yoga meditation, mindfulness, golden star, decorative loop, minimalist luxury, organic symmetry, fashion backdrop, invitation video, clean vector, smooth rotation, aesthetic motion, stock animation, artistic emblem',
      synced: true,
      source: 'template',
    },
    html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Solar Botanical Crest — Motion Sajid</title>
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: #141210;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  svg {
    width: 100vw;
    height: 100vh;
    display: block;
  }
  .outer-wheel {
    transform-origin: 400px 225px;
    animation: rotateCW 10s linear infinite;
  }
  .petal-ring {
    transform-origin: 400px 225px;
    animation: bloom 10s ease-in-out infinite;
  }
  .inner-star {
    transform-origin: 400px 225px;
    animation: rotateCCW 10s linear infinite;
  }
  @keyframes rotateCW {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  @keyframes rotateCCW {
    from { transform: rotate(360deg); }
    to { transform: rotate(0deg); }
  }
  @keyframes bloom {
    0%, 100% { transform: scale(0.92) rotate(0deg); }
    50% { transform: scale(1.06) rotate(45deg); }
  }
</style>
</head>
<body>
<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#C84B31" stop-opacity="0.32" />
      <stop offset="65%" stop-color="#D97706" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#141210" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="petalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FDE68A" />
      <stop offset="45%" stop-color="#C84B31" />
      <stop offset="100%" stop-color="#7C2D12" />
    </linearGradient>
    <linearGradient id="goldLine" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FEF3C7" />
      <stop offset="100%" stop-color="#D97706" />
    </linearGradient>
  </defs>

  <circle cx="400" cy="225" r="210" fill="url(#sunGlow)" />

  <g class="outer-wheel">
    <circle cx="400" cy="225" r="158" fill="none" stroke="rgba(254, 243, 199, 0.2)" stroke-width="1" stroke-dasharray="4 8" />
    <path d="M 400 55 A 170 170 0 0 1 570 225" fill="none" stroke="url(#goldLine)" stroke-width="2" stroke-linecap="round" />
    <path d="M 400 395 A 170 170 0 0 1 230 225" fill="none" stroke="#C84B31" stroke-width="2" stroke-linecap="round" />
    <circle cx="400" cy="55" r="4.5" fill="#FEF3C7" />
    <circle cx="400" cy="395" r="4.5" fill="#C84B31" />
    <circle cx="570" cy="225" r="3.5" fill="#F59E0B" />
    <circle cx="230" cy="225" r="3.5" fill="#F59E0B" />
  </g>

  <g class="petal-ring">
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(45 400 225)" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(90 400 225)" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(135 400 225)" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(180 400 225)" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(225 400 225)" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(270 400 225)" />
    <path d="M400 95 C430 140 430 185 400 225 C370 185 370 140 400 95 Z" fill="url(#petalGrad)" opacity="0.88" transform="rotate(315 400 225)" />
  </g>

  <g class="inner-star">
    <polygon points="400,175 412,213 450,225 412,237 400,275 388,237 350,225 388,213" fill="#FEF3C7" opacity="0.92" />
    <circle cx="400" cy="225" r="14" fill="#141210" stroke="#F59E0B" stroke-width="2.5" />
    <circle cx="400" cy="225" r="5" fill="#C84B31" />
  </g>
</svg>
</body>
</html>`,
  },
];

// ============================================================================
// CURATED RANDOM SAMPLE REFERENCE IMAGES
// ============================================================================

const SAMPLE_REFERENCE_IMAGES: { name: string; svg: string }[] = [
  {
    name: 'cyber-prism-ref.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#09090B"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F59E0B"/><stop offset="50%" stop-color="#C84B31"/><stop offset="100%" stop-color="#10B981"/></linearGradient></defs><rect width="640" height="360" fill="url(#bg)"/><circle cx="320" cy="180" r="120" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2" stroke-dasharray="8 8"/><polygon points="320,62 428,248 212,248" fill="none" stroke="url(#p)" stroke-width="6"/><polygon points="320,108 386,222 254,222" fill="rgba(200,75,49,0.28)" stroke="#F9F8F4" stroke-width="2"/><circle cx="320" cy="180" r="16" fill="#10B981"/></svg>`,
  },
  {
    name: 'luxury-emblem-ref.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEF3C7"/><stop offset="50%" stop-color="#D97706"/><stop offset="100%" stop-color="#78350F"/></linearGradient></defs><rect width="640" height="360" fill="#14110F"/><rect x="210" y="70" width="220" height="220" rx="28" transform="rotate(45 320 180)" fill="none" stroke="url(#g)" stroke-width="4"/><circle cx="320" cy="180" r="88" fill="rgba(217,119,6,0.12)" stroke="#FEF3C7" stroke-width="2"/><path d="M265 215 L295 140 L320 185 L345 140 L375 215" fill="none" stroke="url(#g)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    name: 'organic-waves-ref.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#C84B31"/><stop offset="50%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#10B981"/></linearGradient></defs><rect width="640" height="360" fill="#0F172A"/><path d="M0 210 Q160 110 320 210 T640 210" fill="none" stroke="url(#w)" stroke-width="10"/><path d="M0 175 Q160 75 320 175 T640 175" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="4"/><path d="M0 245 Q160 145 320 245 T640 245" fill="none" stroke="rgba(16,185,129,0.65)" stroke-width="6"/><circle cx="320" cy="175" r="34" fill="#C84B31" opacity="0.85"/></svg>`,
  },
  {
    name: 'isometric-cube-ref.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#18181B"/><polygon points="320,70 430,132 320,194 210,132" fill="#C84B31"/><polygon points="210,132 320,194 320,305 210,242" fill="#7C2D12"/><polygon points="430,132 320,194 320,305 430,242" fill="#F59E0B"/><polyline points="320,70 320,194 210,242" fill="none" stroke="#F9F8F4" stroke-width="2" opacity="0.6"/></svg>`,
  },
];

// ============================================================================
// UTILITIES
// ============================================================================

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function safeLoadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSaveStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage restrictions
  }
}

function stripMarkdownFences(raw: string): string {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:html|json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }
  const docIdx = cleaned.search(/<!DOCTYPE\s+html|<html/i);
  if (docIdx > 0) {
    cleaned = cleaned.slice(docIdx).trim();
  }
  return cleaned;
}

function parseKeysFromText(text: string): string[] {
  const tokens = text
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter((s) => s.length >= 12 && !/^(api[_-]?key|key|token|secret)$/i.test(s));
  return Array.from(new Set(tokens));
}

const ALLOWED_MUXER_URLS = new Set([
  'https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.4/+esm',
  'https://cdn.jsdelivr.net/npm/webm-muxer@5.1.4/+esm',
]);

function sanitizeHexColor(input: string | null | undefined, fallback = '#000000'): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeErrorMessage(raw: string): string {
  // Scrub any accidental API keys, bearer tokens, or internal paths from user-facing errors
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/sk-ant-[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/sk-[0-9A-Za-z]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/key=[0-9A-Za-z\-_]+/gi, 'key=[REDACTED]');
}

async function safeImportMuxer(url: string): Promise<Record<string, unknown>> {
  if (!ALLOWED_MUXER_URLS.has(url)) {
    throw new Error('Blocked untrusted module URL.');
  }
  return (await import(/* @vite-ignore */ url)) as Record<string, unknown>;
}

function maskKey(key: string): string {
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 6)}••••${key.slice(-4)}`;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function svgToDataUrl(svgString: string): string {
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgString)))}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function computeTargetDimensions(
  res: ExportResolution,
  aspect: AspectRatio
): { width: number; height: number } {
  const cfg = RESOLUTION_OPTIONS.find((r) => r.id === res) || RESOLUTION_OPTIONS[1];
  if (aspect === '9:16') return { width: cfg.baseShort, height: cfg.baseLong };
  if (aspect === '1:1') return { width: cfg.baseShort, height: cfg.baseShort };
  return { width: cfg.baseLong, height: cfg.baseShort };
}

function buildElementOverrideCss(
  enabled: boolean,
  mode: ElementColorMode,
  primaryHex: string,
  secondaryHex: string
): string {
  if (!enabled) return '';
  const safePrimary = sanitizeHexColor(primaryHex, '#C84B31');
  const safeSecondary = sanitizeHexColor(secondaryHex, '#F59E0B');
  primaryHex = safePrimary;
  secondaryHex = safeSecondary;
  if (mode === 'solid') {
    return `
    svg path:not([fill="none"]), svg polygon:not([fill="none"]), svg circle:not([fill="none"]), svg rect:not([fill="none"]) {
      fill: ${primaryHex} !important;
    }
    svg path[stroke]:not([stroke="none"]), svg polygon[stroke]:not([stroke="none"]), svg circle[stroke]:not([stroke="none"]), svg line[stroke]:not([stroke="none"]), svg polyline[stroke]:not([stroke="none"]) {
      stroke: ${primaryHex} !important;
    }
    .ring, .glass-core {
      border-color: ${primaryHex} !important;
      box-shadow: 0 0 28px ${primaryHex}66 !important;
    }`;
  }
  return `
    svg {
      filter: drop-shadow(0 0 12px ${secondaryHex}88) !important;
    }
    svg path:not([fill="none"]), svg polygon:not([fill="none"]), svg circle:not([fill="none"]) {
      fill: url(#ms-custom-grad) !important;
    }
    svg path[stroke]:not([stroke="none"]), svg polygon[stroke]:not([stroke="none"]), svg circle[stroke]:not([stroke="none"]) {
      stroke: url(#ms-custom-grad) !important;
    }
    .ring {
      border-top-color: ${primaryHex} !important;
      border-bottom-color: ${secondaryHex} !important;
      border-left-color: ${primaryHex}88 !important;
      border-right-color: ${secondaryHex}88 !important;
    }
    .glass-core {
      background: linear-gradient(135deg, ${primaryHex}88, ${secondaryHex}88) !important;
      border-color: ${primaryHex} !important;
    }`;
}

/**
 * Injects live preview runtime:
 * - Scaled virtual clock for requestAnimationFrame + Web Animations API playbackRate
 * - Live message listener so speed / chroma / element colors update WITHOUT reloading the iframe
 */
/**
 * Backend Mathematical Loop Equalizer
 * Snaps CSS animation durations, SVG SMIL dur attributes, and JS loop constants
 * to exact harmonic divisors (T / k) of targetDurationSec so start (t=0) and end (t=T)
 * align with mathematical precision for 5s, 10s, 15s, 30s, or any custom duration.
 */
function snapToHarmonicDuration(rawSec: number, targetSec: number): number {
  if (!Number.isFinite(rawSec) || rawSec <= 0.05) return rawSec;
  const cycles = Math.max(1, Math.round(targetSec / rawSec));
  return Number((targetSec / cycles).toFixed(4));
}

function equalizeHtmlForSeamlessLoop(html: string, targetDurationSec: number): string {
  if (!html || !targetDurationSec || targetDurationSec <= 0) return html;
  let out = html;

  // 1. Equalize explicit CSS animation-duration: Xs / Xms (supports comma-separated lists)
  out = out.replace(
    /(animation-duration\s*:\s*)([^;{}]+)/gi,
    (_m, prefix: string, val: string) => {
      const fixed = val.replace(/([0-9]*\.?[0-9]+)(ms|s)\b/gi, (_tm, num: string, unit: string) => {
        const sec = unit.toLowerCase() === 'ms' ? parseFloat(num) / 1000 : parseFloat(num);
        return `${snapToHarmonicDuration(sec, targetDurationSec)}s`;
      });
      return `${prefix}${fixed}`;
    }
  );

  // 2. Neutralize positive CSS animation-delay values (convert to 0s or negative phase offset so nothing starts late)
  out = out.replace(
    /(animation-delay\s*:\s*)([^;{}]+)/gi,
    (_m, prefix: string, val: string) => {
      const fixed = val.replace(/(?<![-\w])([0-9]*\.?[0-9]+)(ms|s)\b/gi, (_tm, num: string, unit: string) => {
        const sec = unit.toLowerCase() === 'ms' ? parseFloat(num) / 1000 : parseFloat(num);
        if (sec <= 0) return '0s';
        return `-${(sec % targetDurationSec).toFixed(3)}s`;
      });
      return `${prefix}${fixed}`;
    }
  );

  // 3. Equalize EVERY comma-separated entry inside CSS shorthand `animation: ...;`
  out = out.replace(
    /(\banimation\s*:\s*)([^;{}]+)/gi,
    (_m, prefix: string, body: string) => {
      const parts = body.split(',').map((entry) => {
        let timeIdx = 0;
        return entry.replace(/(-?[0-9]*\.?[0-9]+)(ms|s)\b/gi, (full, num: string, unit: string) => {
          const sec = unit.toLowerCase() === 'ms' ? parseFloat(num) / 1000 : parseFloat(num);
          timeIdx++;
          if (timeIdx === 1) {
            // Duration token -> snap to exact harmonic divisor T / k
            if (Math.abs(sec) < 0.05) return full;
            return `${snapToHarmonicDuration(Math.abs(sec), targetDurationSec)}s`;
          }
          // Second time token is animation-delay -> convert positive delay to negative phase-locked offset
          if (sec > 0) return `-${(sec % targetDurationSec).toFixed(3)}s`;
          return full;
        });
      });
      return `${prefix}${parts.join(',')}`;
    }
  );

  // 4. Equalize SVG SMIL dur="8s" and neutralize positive begin="1.5s" offsets
  out = out.replace(
    /(\bdur\s*=\s*["'])([0-9]*\.?[0-9]+)(ms|s)(["'])/gi,
    (_m, prefix: string, num: string, unit: string, suffix: string) => {
      const sec = unit.toLowerCase() === 'ms' ? parseFloat(num) / 1000 : parseFloat(num);
      const snapped = snapToHarmonicDuration(sec, targetDurationSec);
      return `${prefix}${snapped}s${suffix}`;
    }
  );
  out = out.replace(
    /(\bbegin\s*=\s*["'])([0-9]*\.?[0-9]+)(ms|s)(["'])/gi,
    (_m, prefix: string, num: string, unit: string, suffix: string) => {
      const sec = unit.toLowerCase() === 'ms' ? parseFloat(num) / 1000 : parseFloat(num);
      if (sec <= 0) return `${prefix}0s${suffix}`;
      return `${prefix}-${(sec % targetDurationSec).toFixed(3)}s${suffix}`;
    }
  );

  // 5. Equalize common JS Canvas loop duration constants (both ms like 8000 and sec like 8)
  out = out.replace(
    /(\b(?:LOOP_MS|LOOP_DURATION_MS|LOOP_DURATION|DURATION_MS|DURATION|PERIOD_MS)\s*=\s*)([0-9]{4,6})\b/g,
    (_m, prefix: string, msStr: string) => {
      const sec = parseInt(msStr, 10) / 1000;
      const snappedMs = Math.round(snapToHarmonicDuration(sec, targetDurationSec) * 1000);
      return `${prefix}${snappedMs}`;
    }
  );
  out = out.replace(
    /(\b(?:LOOP_SEC|LOOP_SECONDS|DURATION_SEC|LOOP_TIME)\s*=\s*)([0-9]+(?:\.[0-9]+)?)\b/g,
    (_m, prefix: string, secStr: string) => {
      const sec = parseFloat(secStr);
      const snapped = snapToHarmonicDuration(sec, targetDurationSec);
      return `${prefix}${snapped}`;
    }
  );

  return out;
}

function buildPreviewSrcDoc(
  htmlSource: string,
  initialBg: string | null,
  initialElementCss: string,
  initialElementGrad: { enabled: boolean; primary: string; secondary: string },
  initialSpeed: SpeedMultiplier,
  targetDurationSec: number
): string {
  const runtimeScript = `<script id="motion-sajid-live-runtime">
(function() {
  window.__MS_SPEED__ = ${initialSpeed};
  window.__MS_TARGET_MS__ = ${Math.round(targetDurationSec * 1000)};
  var realPerfNow = performance.now.bind(performance);
  var realRAF = window.requestAnimationFrame.bind(window);
  var lastReal = realPerfNow();
  var virtualNow = 0;

  function tickVirtual() {
    var now = realPerfNow();
    virtualNow += (now - lastReal) * (window.__MS_SPEED__ || 1);
    lastReal = now;
    return virtualNow;
  }

  performance.now = function() { return tickVirtual(); };
  window.requestAnimationFrame = function(cb) {
    return realRAF(function() {
      cb(tickVirtual());
    });
  };

  function applyCssSpeed(speed) {
    try {
      var targetMs = window.__MS_TARGET_MS__ || 10000;
      if (document.getAnimations) {
        document.getAnimations().forEach(function(anim) {
          var timing = anim.effect && anim.effect.getTiming ? anim.effect.getTiming() : null;
          var dur = timing && typeof timing.duration === 'number' && timing.duration > 50 ? timing.duration : 0;
          var harmonicScale = 1;
          if (dur > 0) {
            var cycles = Math.max(1, Math.round(targetMs / dur));
            harmonicScale = (dur * cycles) / targetMs;
          }
          anim.playbackRate = speed * harmonicScale;
        });
      }
    } catch (e) {}
  }

  function ensureSvgGrad(p, s) {
    var svgs = document.querySelectorAll('svg');
    svgs.forEach(function(svg) {
      var defs = svg.querySelector('defs');
      if (!defs) {
        defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        svg.insertBefore(defs, svg.firstChild);
      }
      var existing = svg.querySelector('#ms-custom-grad');
      if (!existing) {
        existing = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        existing.setAttribute('id', 'ms-custom-grad');
        existing.setAttribute('x1', '0%');
        existing.setAttribute('y1', '0%');
        existing.setAttribute('x2', '100%');
        existing.setAttribute('y2', '100%');
        defs.appendChild(existing);
      }
      while (existing.firstChild) existing.removeChild(existing.firstChild);
      var st1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      st1.setAttribute('offset', '0%');
      st1.setAttribute('stop-color', /^#[0-9a-fA-F]{6}$/.test(p) ? p : '#C84B31');
      var st2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      st2.setAttribute('offset', '100%');
      st2.setAttribute('stop-color', /^#[0-9a-fA-F]{6}$/.test(s) ? s : '#F59E0B');
      existing.appendChild(st1);
      existing.appendChild(st2);
    });
  }

  function applyOverrides(payload) {
    var styleEl = document.getElementById('motion-sajid-preview-override');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'motion-sajid-preview-override';
      (document.head || document.documentElement).appendChild(styleEl);
    }
    var safeBg = payload.bg && /^#[0-9a-fA-F]{6}$/.test(payload.bg) ? payload.bg : null;
    var bgCss = safeBg
      ? 'html, body { background: ' + safeBg + ' !important; background-color: ' + safeBg + ' !important; background-image: none !important; }'
      : '';
    styleEl.textContent = bgCss + '\\n' + (payload.elementCss || '');
    if (payload.grad && payload.grad.enabled) {
      ensureSvgGrad(payload.grad.primary, payload.grad.secondary);
    }
    if (typeof payload.speed === 'number') {
      tickVirtual();
      window.__MS_SPEED__ = payload.speed;
      applyCssSpeed(payload.speed);
    }
  }

  function captureSnapshotToParent(reqId, bgColor, watermark) {
    try {
      var w = (window.innerWidth || 1280) * 2;
      var h = (window.innerHeight || 720) * 2;
      var out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      var ctx = out.getContext('2d');
      var bg = (bgColor && /^#[0-9a-fA-F]{6}$/.test(bgColor))
        ? bgColor
        : (window.getComputedStyle(document.body).backgroundColor || '#000000');
      ctx.fillStyle = bg === 'rgba(0, 0, 0, 0)' ? '#000000' : bg;
      ctx.fillRect(0, 0, w, h);

      var finish = function() {
        if (watermark) {
          var fs = Math.max(18, Math.round(h * 0.032));
          ctx.font = '700 ' + fs + 'px Inter, system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.fillText(watermark, w - Math.round(w * 0.03), h - Math.round(h * 0.032));
        }
        window.parent.postMessage({ type: 'MS_CAPTURE_RESULT', reqId: reqId, dataUrl: out.toDataURL('image/png') }, '*');
      };

      var innerCanvas = document.querySelector('canvas');
      var innerSvg = document.querySelector('svg');
      if (innerCanvas && innerCanvas.width > 0 && innerCanvas.height > 0) {
        ctx.drawImage(innerCanvas, 0, 0, w, h);
        finish();
      } else if (innerSvg) {
        var clone = innerSvg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('width', String(w));
        clone.setAttribute('height', String(h));
        var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
        var img = new Image();
        img.onload = function() { ctx.drawImage(img, 0, 0, w, h); finish(); };
        img.onerror = function() { finish(); };
        img.src = url;
      } else {
        finish();
      }
    } catch (e) {
      window.parent.postMessage({ type: 'MS_CAPTURE_RESULT', reqId: reqId, error: 'Snapshot unavailable' }, '*');
    }
  }

  window.addEventListener('message', function(ev) {
    if (!ev.data) return;
    if (ev.data.type === 'MS_LIVE_UPDATE') {
      applyOverrides(ev.data.payload);
    } else if (ev.data.type === 'MS_CAPTURE_FRAME') {
      captureSnapshotToParent(ev.data.reqId, ev.data.bgColor, ev.data.watermark);
    }
  });

  window.addEventListener('DOMContentLoaded', function() {
    applyOverrides({
      bg: ${JSON.stringify(initialBg)},
      elementCss: ${JSON.stringify(initialElementCss)},
      grad: ${JSON.stringify(initialElementGrad)},
      speed: ${initialSpeed}
    });
    setTimeout(function() { applyCssSpeed(window.__MS_SPEED__); }, 60);
  });
})();
</script>`;

  if (/<head[^>]*>/i.test(htmlSource)) {
    return htmlSource.replace(/<head[^>]*>/i, (m) => `${m}\n${runtimeScript}`);
  }
  return `${runtimeScript}\n${htmlSource}`;
}

/**
 * Injects deterministic virtual-clock script into hidden offscreen render iframe
 * Overrides performance.now(), Date.now(), and requestAnimationFrame for exact frame stepping
 */
function buildDeterministicRenderHtml(
  htmlSource: string,
  chromaBg: string | null,
  elementCss: string,
  gradInfo: { enabled: boolean; primary: string; secondary: string },
  targetDurationMs: number,
  virtualDpr: number
): string {
  const virtualClockScript = `<script id="ms-deterministic-clock">
(function() {
  // Match Live Preview framing 1:1 while supersampling <canvas> to true native 1080p/4K via DPR!
  try {
    Object.defineProperty(window, 'devicePixelRatio', {
      get: function() { return ${Number(virtualDpr.toFixed(4))}; },
      configurable: true
    });
  } catch (e) {}
  var LOOP_TARGET_MS = Math.max(1000, ${Math.round(targetDurationMs)});
  // Exact integer multiple of LOOP_TARGET_MS so (vTime % LOOP_TARGET_MS === targetMs % LOOP_TARGET_MS)
  // AND vTime is never 0 (prevents JS falsy startTime check bugs on Frame 0!)
  var BASE_OFFSET = LOOP_TARGET_MS * 10;
  var vTime = BASE_OFFSET;
  var rafQueue = [];
  var nextId = 1;
  var startEpoch = 1700000000000;

  window.__MS_LOOP_MS__ = LOOP_TARGET_MS;
  window.__MS_PHASE__ = 0;

  performance.now = function() { return vTime; };
  Date.now = function() { return startEpoch + (vTime - BASE_OFFSET); };
  window.requestAnimationFrame = function(cb) {
    var id = nextId++;
    rafQueue.push({ id: id, cb: cb });
    return id;
  };
  window.cancelAnimationFrame = function(id) {
    rafQueue = rafQueue.filter(function(item) { return item.id !== id; });
  };

  window.__MS_STEP_FRAME__ = function(targetMs) {
    vTime = BASE_OFFSET + targetMs;
    window.__MS_PHASE__ = (((targetMs % LOOP_TARGET_MS) + LOOP_TARGET_MS) % LOOP_TARGET_MS) / LOOP_TARGET_MS;
    try {
      if (document.getAnimations) {
        document.getAnimations().forEach(function(anim) {
          anim.pause();
          var timing = anim.effect && anim.effect.getTiming ? anim.effect.getTiming() : null;
          var dur = timing && typeof timing.duration === 'number' && timing.duration > 50 ? timing.duration : 0;
          var delay = timing && typeof timing.delay === 'number' ? timing.delay : 0;
          var harmonicScale = 1;
          if (dur > 0 && LOOP_TARGET_MS > 0) {
            var cycles = Math.max(1, Math.round(LOOP_TARGET_MS / dur));
            harmonicScale = (dur * cycles) / LOOP_TARGET_MS;
          }
          // Skip past any positive delay so t=0 is already active and in exact harmonic phase
          var phaseBase = delay > 0 ? delay : 0;
          anim.currentTime = phaseBase + targetMs * harmonicScale;
        });
      }
    } catch (e) {}
    try {
      document.querySelectorAll('svg').forEach(function(svg) {
        if (typeof svg.pauseAnimations === 'function') svg.pauseAnimations();
        if (typeof svg.setCurrentTime === 'function') svg.setCurrentTime(targetMs / 1000);
      });
    } catch (e) {}
    var batch = rafQueue.slice();
    rafQueue = [];
    for (var i = 0; i < batch.length; i++) {
      try { batch[i].cb(vTime); } catch (e) {}
    }
    void document.documentElement.offsetHeight;
  };

  window.addEventListener('DOMContentLoaded', function() {
    var styleEl = document.createElement('style');
    var safeChroma = ${JSON.stringify(chromaBg ? sanitizeHexColor(chromaBg, '#000000') : null)};
    var bgCss = safeChroma
      ? 'html, body { background: ' + safeChroma + ' !important; background-color: ' + safeChroma + ' !important; background-image: none !important; }'
      : '';
    styleEl.textContent = bgCss + '\\n' + ${JSON.stringify(elementCss)};
    (document.head || document.documentElement).appendChild(styleEl);

    if (${JSON.stringify(gradInfo.enabled)}) {
      var safeP = ${JSON.stringify(sanitizeHexColor(gradInfo.primary, '#C84B31'))};
      var safeS = ${JSON.stringify(sanitizeHexColor(gradInfo.secondary, '#F59E0B'))};
      document.querySelectorAll('svg').forEach(function(svg) {
        var defs = svg.querySelector('defs') || document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        if (!defs.parentNode) svg.insertBefore(defs, svg.firstChild);
        var lg = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        lg.setAttribute('id', 'ms-custom-grad');
        lg.setAttribute('x1', '0%');
        lg.setAttribute('y1', '0%');
        lg.setAttribute('x2', '100%');
        lg.setAttribute('y2', '100%');
        var st1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        st1.setAttribute('offset', '0%');
        st1.setAttribute('stop-color', safeP);
        var st2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        st2.setAttribute('offset', '100%');
        st2.setAttribute('stop-color', safeS);
        lg.appendChild(st1);
        lg.appendChild(st2);
        defs.appendChild(lg);
      });
    }
  });
})();
</script>`;

  if (/<head[^>]*>/i.test(htmlSource)) {
    return htmlSource.replace(/<head[^>]*>/i, (m) => `${m}\n${virtualClockScript}`);
  }
  return `${virtualClockScript}\n${htmlSource}`;
}

// ============================================================================
// WEB AUDIO SYNTHESIZER (FOR LIVE PREVIEW + OFFLINE RENDER MUXING)
// ============================================================================

function synthesizeProceduralAudio(
  ctx: BaseAudioContext,
  preset: Exclude<AudioPreset, 'none' | 'custom'>,
  durationSec: number,
  destination: AudioNode
): void {
  const master = ctx.createGain();
  master.gain.value = 0.28;
  master.connect(destination);

  if (preset === 'ocean') {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        const swell = 0.55 + 0.45 * Math.sin((i / sampleRate) * Math.PI * 0.4 + ch * 0.6);
        data[i] = (b0 + b1 + b2) * swell * 0.8;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;
    src.connect(filter);
    filter.connect(master);
    src.start(0);
    return;
  }

  if (preset === 'lofi') {
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ];
    const step = 2.0;
    for (let t = 0; t < durationSec; t += step) {
      const chord = chords[Math.floor(t / step) % chords.length];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, Math.min(durationSec, t + step - 0.05));
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(Math.min(durationSec, t + step));
      });
    }
    return;
  }

  // synthwave
  const bassNotes = [110, 110, 130.81, 146.83, 98, 98, 123.47, 130.81];
  const step = 0.25;
  for (let t = 0; t < durationSec; t += step) {
    const freq = bassNotes[Math.floor(t / step) % bassNotes.length];
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(280, t + step * 0.9);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + step * 0.95);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(Math.min(durationSec, t + step));
  }
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================

interface StudioAppProps {
  userLabel: string;
  onLogout: () => void;
}

function StudioApp({ userLabel, onLogout }: StudioAppProps) {
  // ---- Reference Image State ----
  const [referenceImage, setReferenceImage] = useState<ReferenceImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sampleIndex, setSampleIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const keyFileInputRef = useRef<HTMLInputElement | null>(null);
  const htmlImportInputRef = useRef<HTMLInputElement | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // ---- API Key Pool State (with automatic migration from deprecated gemini-2.5-flash) ----
  const [apiPoolOpen, setApiPoolOpen] = useState(false);
  const [provider, setProvider] = useState<AIProvider>(() => {
    const saved = safeLoadStorage<{ provider?: AIProvider }>(STORAGE_KEYS.SETTINGS, {});
    return saved.provider || 'gemini';
  });
  const [selectedModels, setSelectedModels] = useState<Record<AIProvider, string>>(() => {
    const saved = safeLoadStorage<{ selectedModels?: Record<AIProvider, string> }>(
      STORAGE_KEYS.SETTINGS,
      {}
    );
    const rawGemini = saved.selectedModels?.gemini || 'gemini-3.8-flash';
    const migratedGemini = DEPRECATED_GEMINI_MIGRATION[rawGemini] || rawGemini;
    const validGemini = PROVIDER_MODELS.gemini.some((m) => m.id === migratedGemini)
      ? migratedGemini
      : 'gemini-3.8-flash';
    const rawClaude = saved.selectedModels?.claude || 'claude-sonnet-4-20250514';
    const validClaude = PROVIDER_MODELS.claude.some((m) => m.id === rawClaude)
      ? rawClaude
      : 'claude-sonnet-4-20250514';
    return {
      gemini: validGemini,
      claude: validClaude,
    };
  });
  const [keyPools, setKeyPools] = useState<Record<AIProvider, ApiKeyEntry[]>>(() => {
    const today = getTodayDateString();
    const raw = safeLoadStorage<Record<AIProvider, ApiKeyEntry[]>>(STORAGE_KEYS.KEY_POOL, {
      gemini: [],
      claude: [],
    });
    const refresh = (list: ApiKeyEntry[] = []) =>
      list.map((entry) =>
        entry.status === 'exhausted' && entry.exhaustedDate && entry.exhaustedDate !== today
          ? { ...entry, status: 'active' as const, exhaustedDate: undefined }
          : entry
      );
    return {
      gemini: refresh(raw.gemini),
      claude: refresh(raw.claude),
    };
  });
  const [keyPasteInput, setKeyPasteInput] = useState('');
  const [showKeyPreview, setShowKeyPreview] = useState(false);

  // ---- Generation Controls State ----
  const [genControlsOpen, setGenControlsOpen] = useState(false);
  const [motionStyle, setMotionStyle] = useState<MotionStyle>('3D (Cinematic)');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [bgMode, setBgMode] = useState<BackgroundMode>('black');
  const [duration, setDuration] = useState<VideoDuration>('10s');
  const [directorPrompt, setDirectorPrompt] = useState('');

  // ---- Templates & Active HTML Source State ----
  const [userPresets, setUserPresets] = useState<AnimationTemplate[]>(() =>
    safeLoadStorage<AnimationTemplate[]>(STORAGE_KEYS.PRESETS, [])
  );
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(BUILT_IN_TEMPLATES[0].id);
  const [activeTitle, setActiveTitle] = useState<string>(BUILT_IN_TEMPLATES[0].name);
  const [htmlSource, setHtmlSource] = useState<string>(BUILT_IN_TEMPLATES[0].html);
  const [iframeKey, setIframeKey] = useState<number>(0);

  // ---- Save Preset Inline Dialog ----
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');

  // ---- Preview Toolbar State ----
  const [greenScreen, setGreenScreen] = useState(false);
  const [bgOverride, setBgOverride] = useState<string | null>(null);
  const [copiedSource, setCopiedSource] = useState(false);

  // ---- Right Column Edit / Regenerate State ----
  const [editPanelOpen, setEditPanelOpen] = useState(true);
  const [editPrompt, setEditPrompt] = useState('');
  const [editBgMode, setEditBgMode] = useState<BackgroundMode>('black');
  const [editDuration, setEditDuration] = useState<VideoDuration>('10s');

  // ---- Loading & Status State ----
  const [loadingMode, setLoadingMode] = useState<
    null | 'image-gen' | 'variation' | 'prompt-gen' | 'surgical-edit'
  >(null);
  const [loadingElapsedSec, setLoadingElapsedSec] = useState<number>(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const [statusBanner, setStatusBanner] = useState<StatusBanner>({
    type: 'success',
    message: 'Animation loaded successfully!',
  });

  useEffect(() => {
    if (!loadingMode) {
      setLoadingElapsedSec(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setLoadingElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [loadingMode]);

  // ==========================================================================
  // PHASE 2 STATE — 1. CHROMA & COLOR CUSTOMIZER
  // ==========================================================================
  const [chromaOpen, setChromaOpen] = useState(false);
  const [chromaActive, setChromaActive] = useState(false);
  const [chromaBgHex, setChromaBgHex] = useState('#00ff00');
  const [elementOverrideActive, setElementOverrideActive] = useState(false);
  const [elementMode, setElementMode] = useState<ElementColorMode>('solid');
  const [elementColorHex, setElementColorHex] = useState('#C84B31');
  const [elementSecondaryHex, setElementSecondaryHex] = useState('#F59E0B');

  // ==========================================================================
  // PHASE 2 STATE — 2. ADVANCED CREATOR TOOLS
  // ==========================================================================
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<SpeedMultiplier>(1);
  const [audioPreset, setAudioPreset] = useState<AudioPreset>('none');
  const [customAudioFile, setCustomAudioFile] = useState<File | null>(null);
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [watermarkText, setWatermarkText] = useState('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const customAudioElRef = useRef<HTMLAudioElement | null>(null);

  // ==========================================================================
  // PHASE 2 STATE — 3. MICROSTOCK SEO METADATA EXPERT
  // ==========================================================================
  const [seoOpen, setSeoOpen] = useState(false);
  const [seoAutoEnabled, setSeoAutoEnabled] = useState(false);
  const [seoSyncing, setSeoSyncing] = useState(false);
  const [seoMeta, setSeoMeta] = useState<SeoMetadata>(
    BUILT_IN_TEMPLATES[0].defaultSeo || {
      title: '3D Kinetic Orbital Rings Vector Matrix Seamless Loop on Black',
      description: 'Seamless HTML5 vector motion graphic loop.',
      keywords: 'motion graphic, seamless loop, vector animation, 4k',
      synced: true,
      source: 'template',
    }
  );
  const [copiedSeoField, setCopiedSeoField] = useState<null | 'title' | 'description' | 'keywords'>(
    null
  );

  // ==========================================================================
  // PHASE 2 STATE — 4. EXPORT TO VIDEO & SAFE SEQUENTIAL RENDER QUEUE
  // ==========================================================================
  const [exportOpen, setExportOpen] = useState(true);
  const [exportDurationSec, setExportDurationSec] = useState<number>(12);
  const [exportResolution, setExportResolution] = useState<ExportResolution>('1080p');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('mp4');
  const [exportFps, setExportFps] = useState<ExportFps>(30);
  const [exportCrf, setExportCrf] = useState<number>(17);
  const [exportCodecSpeed, setExportCodecSpeed] = useState<CodecSpeed>('medium');
  const [posterTimeSec, setPosterTimeSec] = useState<number>(1.0);
  const [loopMode, setLoopMode] = useState<LoopMode>('harmonic');
  const [gpuSafeMode, setGpuSafeMode] = useState<boolean>(true);
  const [allIntraMaster, setAllIntraMaster] = useState<boolean>(true);

  const [renderQueue, setRenderQueue] = useState<RenderJob[]>([]);
  const [previewModalJob, setPreviewModalJob] = useState<RenderJob | null>(null);
  const isProcessingQueueRef = useRef(false);
  const cancelJobIdRef = useRef<string | null>(null);

  // ---- Persist to localStorage ----
  useEffect(() => {
    safeSaveStorage(STORAGE_KEYS.KEY_POOL, keyPools);
  }, [keyPools]);

  useEffect(() => {
    safeSaveStorage(STORAGE_KEYS.SETTINGS, { provider, selectedModels });
  }, [provider, selectedModels]);

  useEffect(() => {
    safeSaveStorage(STORAGE_KEYS.PRESETS, userPresets);
  }, [userPresets]);

  // Clamp posterTimeSec when exportDurationSec changes
  useEffect(() => {
    if (posterTimeSec > exportDurationSec) {
      setPosterTimeSec(Math.max(0, Math.min(1, exportDurationSec)));
    }
  }, [exportDurationSec, posterTimeSec]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
      if (customAudioUrl) {
        URL.revokeObjectURL(customAudioUrl);
      }
    };
  }, [customAudioUrl]);

  // ---- Derived Values ----
  const currentKeys = keyPools[provider] || [];
  const activeKeyCount = currentKeys.filter((k) => k.status === 'active').length;
  const exhaustedKeyCount = currentKeys.filter((k) => k.status === 'exhausted').length;
  const totalKeyCount = currentKeys.length;

  const currentModelId = selectedModels[provider];
  const currentModelShort =
    PROVIDER_MODELS[provider].find((m) => m.id === currentModelId)?.shortLabel || currentModelId;

  const allTemplates = useMemo(
    () => [...BUILT_IN_TEMPLATES, ...userPresets],
    [userPresets]
  );

  const filteredTemplates = useMemo(() => {
    if (activeFilter === 'ALL') return allTemplates;
    return allTemplates.filter((t) => t.category === activeFilter);
  }, [allTemplates, activeFilter]);

  // Effective background color across Green Screen, Chroma Customizer, and Quick Swatches
  const resolvedPreviewBg = useMemo(() => {
    if (greenScreen) return '#00ff00';
    if (chromaActive) return chromaBgHex;
    return bgOverride;
  }, [greenScreen, chromaActive, chromaBgHex, bgOverride]);

  const resolvedElementCss = useMemo(
    () =>
      buildElementOverrideCss(
        chromaActive && elementOverrideActive,
        elementMode,
        elementColorHex,
        elementSecondaryHex
      ),
    [chromaActive, elementOverrideActive, elementMode, elementColorHex, elementSecondaryHex]
  );

  const isChromaBadgeActive = greenScreen || chromaActive;

  // Build srcDoc ONLY when htmlSource changes (live chroma/speed updates happen via postMessage without resetting animation!)
  const basePreviewSrcDoc = useMemo(
    () =>
      buildPreviewSrcDoc(
        htmlSource,
        resolvedPreviewBg,
        resolvedElementCss,
        {
          enabled: chromaActive && elementOverrideActive && elementMode === 'gradient',
          primary: elementColorHex,
          secondary: elementSecondaryHex,
        },
        speedMultiplier,
        exportDurationSec
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [htmlSource, iframeKey, exportDurationSec]
  );

  // Live-inject Chroma, Element Color, and Speed into the running preview iframe in real time!
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        {
          type: 'MS_LIVE_UPDATE',
          payload: {
            bg: resolvedPreviewBg,
            elementCss: resolvedElementCss,
            grad: {
              enabled: chromaActive && elementOverrideActive && elementMode === 'gradient',
              primary: elementColorHex,
              secondary: elementSecondaryHex,
            },
            speed: speedMultiplier,
          },
        },
        '*'
      );
    } catch {
      // ignore cross-frame race on first mount
    }
  }, [
    resolvedPreviewBg,
    resolvedElementCss,
    chromaActive,
    elementOverrideActive,
    elementMode,
    elementColorHex,
    elementSecondaryHex,
    speedMultiplier,
  ]);

  const codeSizeKb = useMemo(
    () => (new Blob([htmlSource]).size / 1024).toFixed(1),
    [htmlSource]
  );

  const keywordCount = useMemo(() => {
    return seoMeta.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean).length;
  }, [seoMeta.keywords]);

  const activeRenderCount = useMemo(
    () => renderQueue.filter((j) => j.status === 'rendering').length,
    [renderQueue]
  );

  const completedRenderCount = useMemo(
    () => renderQueue.filter((j) => j.status === 'completed' || j.status === 'failed').length,
    [renderQueue]
  );

  // ==========================================================================
  // AUDIO PREVIEW CONTROLLER (WEB AUDIO API + CUSTOM MP3)
  // ==========================================================================

  const stopAudioPreview = useCallback(() => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (customAudioElRef.current) {
      customAudioElRef.current.pause();
      customAudioElRef.current.currentTime = 0;
    }
    setIsAudioPlaying(false);
  }, []);

  const startAudioPreview = useCallback(
    (preset: AudioPreset) => {
      stopAudioPreview();
      if (preset === 'none') return;

      if (preset === 'custom') {
        if (!customAudioUrl) {
          setStatusBanner({ type: 'info', message: 'Upload an MP3 file first to preview custom audio.' });
          return;
        }
        const el = new Audio(customAudioUrl);
        el.loop = true;
        customAudioElRef.current = el;
        el.play()
          .then(() => setIsAudioPlaying(true))
          .catch(() =>
            setStatusBanner({ type: 'info', message: 'Click Play Audio to start MP3 playback.' })
          );
        return;
      }

      try {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        synthesizeProceduralAudio(ctx, preset, 16, ctx.destination);
        setIsAudioPlaying(true);
      } catch {
        setStatusBanner({ type: 'error', message: 'Web Audio API unavailable in this browser.' });
      }
    },
    [customAudioUrl, stopAudioPreview]
  );

  const handleUploadMp3 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setStatusBanner({ type: 'error', message: 'Audio file exceeds the 25 MB safety limit.' });
      e.target.value = '';
      return;
    }
    if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    const url = URL.createObjectURL(file);
    setCustomAudioFile(file);
    setCustomAudioUrl(url);
    setAudioPreset('custom');
    setStatusBanner({
      type: 'success',
      message: `✓ Loaded custom audio "${file.name}" for preview & video muxing.`,
    });
    e.target.value = '';
  };

  // ==========================================================================
  // IMAGE UPLOAD / PASTE / RANDOM HANDLERS
  // ==========================================================================

  const loadImageFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setStatusBanner({
        type: 'error',
        message: 'Unsupported file format. Please upload PNG, JPG, WebP, or SVG.',
      });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setStatusBanner({
        type: 'error',
        message: 'Image exceeds the 15 MB safety limit. Please choose a smaller file.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new window.Image();
      img.onload = () => {
        setReferenceImage({
          name: file.name,
          dataUrl,
          mimeType: file.type,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
        setGenControlsOpen(true);
        setStatusBanner({
          type: 'info',
          message: `Reference "${file.name}" loaded — Generation Controls expanded.`,
        });
      };
      img.onerror = () => {
        setReferenceImage({
          name: file.name,
          dataUrl,
          mimeType: file.type,
        });
        setGenControlsOpen(true);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }, []);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            loadImageFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadImageFile]);

  const handlePasteImageButton = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.read) {
        setStatusBanner({
          type: 'info',
          message: 'Direct clipboard read is restricted here — press Ctrl+V / Cmd+V to paste an image.',
        });
        return;
      }
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imageType = item.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const file = new File([blob], `pasted-image.${imageType.split('/')[1] || 'png'}`, {
            type: imageType,
          });
          loadImageFile(file);
          return;
        }
      }
      setStatusBanner({
        type: 'info',
        message: 'No image found in clipboard. Copy an image first or use Random Image.',
      });
    } catch {
      setStatusBanner({
        type: 'info',
        message: 'Clipboard access blocked by browser — press Ctrl+V / Cmd+V or drag & drop an image.',
      });
    }
  };

  const handleLoadRandomImage = () => {
    const sample = SAMPLE_REFERENCE_IMAGES[sampleIndex % SAMPLE_REFERENCE_IMAGES.length];
    setSampleIndex((prev) => prev + 1);
    setReferenceImage({
      name: sample.name,
      dataUrl: svgToDataUrl(sample.svg),
      mimeType: 'image/svg+xml',
      width: 640,
      height: 360,
    });
    setGenControlsOpen(true);
    setStatusBanner({
      type: 'info',
      message: `Loaded sample reference "${sample.name}" — ready to generate motion.`,
    });
  };

  // ==========================================================================
  // API KEY POOL HANDLERS
  // ==========================================================================

  const addKeysToPool = (rawText: string) => {
    const parsed = parseKeysFromText(rawText);
    if (parsed.length === 0) {
      setStatusBanner({
        type: 'error',
        message: 'No valid API keys detected. Paste one key per line (minimum 12 characters).',
      });
      return;
    }
    setKeyPools((prev) => {
      const existing = prev[provider] || [];
      const existingSet = new Set(existing.map((e) => e.key));
      const newEntries: ApiKeyEntry[] = parsed
        .filter((k) => !existingSet.has(k))
        .map((k, idx) => ({
          id: `${provider}-${Date.now()}-${idx}`,
          key: k,
          status: 'active',
        }));
      return {
        ...prev,
        [provider]: [...existing, ...newEntries],
      };
    });
    setKeyPasteInput('');
    setStatusBanner({
      type: 'success',
      message: `Added ${parsed.length} ${provider === 'gemini' ? 'Gemini' : 'Claude'} key(s) to pool.`,
    });
  };

  const handleKeyFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      addKeysToPool(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearAllKeys = () => {
    setKeyPools((prev) => ({ ...prev, [provider]: [] }));
    setStatusBanner({
      type: 'info',
      message: `Cleared all ${provider === 'gemini' ? 'Gemini' : 'Claude'} API keys.`,
    });
  };

  const handleWipeAllLocalData = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.KEY_POOL);
      window.localStorage.removeItem(STORAGE_KEYS.SETTINGS);
      window.localStorage.removeItem(STORAGE_KEYS.PRESETS);
    } catch {
      // ignore
    }
    setKeyPools({ gemini: [], claude: [] });
    setUserPresets([]);
    setReferenceImage(null);
    setKeyPasteInput('');
    setStatusBanner({
      type: 'info',
      message: 'All locally stored API keys, presets, and settings have been permanently wiped.',
    });
  };

  const handleResetLimits = () => {
    setKeyPools((prev) => ({
      ...prev,
      [provider]: (prev[provider] || []).map((k) => ({
        ...k,
        status: 'active',
        exhaustedDate: undefined,
      })),
    }));
    setStatusBanner({
      type: 'success',
      message: 'All exhausted key limits have been reset to Active.',
    });
  };

  // ==========================================================================
  // AI ENGINE EXECUTION WITH AUTOMATIC 429 KEY ROTATION (UPDATED GEMINI API)
  // ==========================================================================

  const prepareImageBase64 = async (
    img: ReferenceImage
  ): Promise<{ base64: string; mimeType: string }> => {
    // Always downscale large images (e.g. 5000x2500) to max 1024px JPEG so vision APIs respond fast
    return new Promise((resolve, reject) => {
      const imageEl = new window.Image();
      imageEl.onload = () => {
        const MAX_DIM = 1024;
        let w = imageEl.naturalWidth || 640;
        let h = imageEl.naturalHeight || 360;
        if (w > MAX_DIM || h > MAX_DIM) {
          const scale = MAX_DIM / Math.max(w, h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(imageEl, 0, 0, w, h);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve({
          base64: compressedUrl.split(',')[1] || '',
          mimeType: 'image/jpeg',
        });
      };
      imageEl.onerror = () => {
        // Fallback to raw dataUrl if browser cannot decode into canvas
        resolve({
          base64: img.dataUrl.split(',')[1] || '',
          mimeType: img.mimeType || 'image/png',
        });
      };
      imageEl.src = img.dataUrl;
    });
  };

  const callAIWithRotation = useCallback(
    async (params: {
      systemPrompt: string;
      userPrompt: string;
      image?: ReferenceImage | null;
      expectHtml?: boolean;
    }): Promise<string> => {
      const activeEntries = (keyPools[provider] || []).filter((k) => k.status === 'active');
      if (activeEntries.length === 0) {
        setApiPoolOpen(true);
        throw new Error(
          `No active ${provider === 'gemini' ? 'Gemini' : 'Claude'} API keys available. Add a key in API Key Pool Manager or reset limits.`
        );
      }

      let preparedImg: { base64: string; mimeType: string } | null = null;
      if (params.image) {
        preparedImg = await prepareImageBase64(params.image);
      }

      const today = getTodayDateString();
      let lastError = 'All active API keys failed.';

      // Build automatic fallback model queue when a model experiences temporary 503 high demand
      const modelCandidates = [
        currentModelId,
        ...PROVIDER_MODELS[provider].map((m) => m.id).filter((id) => id !== currentModelId),
      ];

      for (let mIdx = 0; mIdx < modelCandidates.length; mIdx++) {
        const candidateModel = modelCandidates[mIdx];
        let modelOverloaded = false;

        for (let i = 0; i < activeEntries.length; i++) {
          const entry = activeEntries[i];
          try {
            let response: Response;

            const controller = new AbortController();
            activeAbortRef.current = controller;
            let timedOut = false;
            const timeoutHandle = window.setTimeout(() => {
              timedOut = true;
              controller.abort();
            }, 55000);

            try {
              if (provider === 'gemini') {
                const parts: Array<Record<string, unknown>> = [{ text: params.userPrompt }];
                if (preparedImg) {
                  parts.push({
                    inline_data: {
                      mime_type: preparedImg.mimeType,
                      data: preparedImg.base64,
                    },
                  });
                }
                response = await fetch(
                  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
                    candidateModel
                  )}:generateContent`,
                  {
                    method: 'POST',
                    signal: controller.signal,
                    headers: {
                      'Content-Type': 'application/json',
                      'x-goog-api-key': entry.key,
                    },
                    body: JSON.stringify({
                      system_instruction: { parts: [{ text: params.systemPrompt }] },
                      contents: [{ role: 'user', parts }],
                      generationConfig: {
                        maxOutputTokens: 8192,
                      },
                    }),
                  }
                );
              } else {
                const contentBlocks: Array<Record<string, unknown>> = [];
                if (preparedImg) {
                  contentBlocks.push({
                    type: 'image',
                    source: {
                      type: 'base64',
                      media_type: preparedImg.mimeType,
                      data: preparedImg.base64,
                    },
                  });
                }
                contentBlocks.push({ type: 'text', text: params.userPrompt });

                response = await fetch('https://api.anthropic.com/v1/messages', {
                  method: 'POST',
                  signal: controller.signal,
                  headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': entry.key,
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerous-direct-browser-access': 'true',
                  },
                  body: JSON.stringify({
                    model: candidateModel,
                    max_tokens: 8192,
                    system: params.systemPrompt,
                    messages: [{ role: 'user', content: contentBlocks }],
                  }),
                });
              }
            } catch (fetchErr) {
              window.clearTimeout(timeoutHandle);
              if (timedOut && mIdx < modelCandidates.length - 1) {
                const nextModel = modelCandidates[mIdx + 1];
                setStatusBanner({
                  type: 'info',
                  message: `${candidateModel} timed out (55s) — switching to ${nextModel}...`,
                });
                modelOverloaded = true;
                break;
              }
              if (timedOut) {
                throw new Error(`Request to ${candidateModel} timed out after 55s. Try gemini-3.5-flash-lite.`);
              }
              if (fetchErr instanceof DOMException && fetchErr.name === 'AbortError') {
                throw new Error('Generation cancelled.');
              }
              throw fetchErr;
            }
            window.clearTimeout(timeoutHandle);

            if (response.status === 429) {
              setKeyPools((prev) => ({
                ...prev,
                [provider]: (prev[provider] || []).map((k) =>
                  k.id === entry.id ? { ...k, status: 'exhausted', exhaustedDate: today } : k
                ),
              }));
              setStatusBanner({
                type: 'info',
                message: `Key ${maskKey(entry.key)} hit HTTP 429 quota — rotating to next active key...`,
              });
              lastError = `HTTP 429 Quota Exceeded on key ${maskKey(entry.key)}.`;
              continue;
            }

            if (!response.ok) {
              const errBody = await response.text();
              let errMsg = `HTTP ${response.status}`;
              try {
                const parsed = JSON.parse(errBody);
                errMsg = parsed?.error?.message || errMsg;
              } catch {
                // keep status text
              }

              const isTemporaryOverload =
                response.status === 503 ||
                response.status === 502 ||
                response.status === 504 ||
                response.status === 529 ||
                /high demand|overloaded|unavailable|temporar/i.test(errMsg);

              if (isTemporaryOverload && mIdx < modelCandidates.length - 1) {
                const nextModel = modelCandidates[mIdx + 1];
                lastError = `${candidateModel}: ${errMsg}`;
                setStatusBanner({
                  type: 'info',
                  message: `${candidateModel} experiencing high demand — switching to ${nextModel}...`,
                });
                modelOverloaded = true;
                await new Promise((r) => setTimeout(r, 900));
                break;
              }

              throw new Error(sanitizeErrorMessage(errMsg));
            }

            const data = await response.json();
            const rawText =
              provider === 'gemini'
                ? data?.candidates?.[0]?.content?.parts
                    ?.map((p: { text?: string }) => p.text || '')
                    .join('\n') || ''
                : data?.content
                    ?.map((b: { text?: string }) => b.text || '')
                    .join('\n') || '';

            if (params.expectHtml === false) {
              return rawText.trim();
            }

            const html = stripMarkdownFences(rawText);
            if (
              !html ||
              (!html.includes('<html') && !html.includes('<svg') && !html.includes('<canvas'))
            ) {
              throw new Error('Model returned invalid HTML5 output. Please retry.');
            }
            return html;
          } catch (err) {
            lastError = err instanceof Error ? err.message : 'Network error calling AI API.';
            break;
          }
        }

        if (!modelOverloaded) {
          break;
        }
      }

      throw new Error(lastError);
    },
    [keyPools, provider, currentModelId]
  );

  // ==========================================================================
  // PHASE 2: MICROSTOCK SEO SYNC ENGINE
  // ==========================================================================

  const syncSeoMetadata = useCallback(
    async (sourceHtml: string, titleHint: string, silentIfNoKeys = false) => {
      const hasKeys = (keyPools[provider] || []).some((k) => k.status === 'active');
      if (!hasKeys) {
        if (silentIfNoKeys) return;
        // Smart offline heuristic fallback so Sync SEO still works smoothly without an API key
        const isSvg = /<svg/i.test(sourceHtml);
        const isCanvas = /<canvas/i.test(sourceHtml);
        const engineTag = isSvg ? 'vector svg' : isCanvas ? '3d canvas' : 'kinetic css';
        const cleanTitle = `${titleHint} Seamless ${engineTag.toUpperCase()} Motion Graphic Loop`.slice(
          0,
          68
        );
        setSeoMeta({
          title: cleanTitle,
          description: `High-precision ${engineTag} motion graphic animation (${titleHint}) crafted as a mathematically seamless loop for Adobe Stock, Shutterstock, Pond5, and broadcast intros.`,
          keywords: `motion graphic, seamless loop, ${engineTag}, abstract animation, modern background, broadcast design, clean vector, geometric motion, intro backdrop, digital art, futuristic, minimal design, smooth loop, 4k motion, 60fps animation, commercial footage, creative studio, visual effects, kinetic art, dark background, chroma ready, branding asset, presentation loop, tech backdrop, stylish motion, graphic design, looping video, microstock video, adobe stock, shutterstock`,
          synced: true,
          source: 'template',
        });
        setStatusBanner({
          type: 'info',
          message: 'SEO metadata synced locally (add an API key for AI-tailored SEO analysis).',
        });
        return;
      }

      setSeoSyncing(true);
      try {
        const snippet = sourceHtml.slice(0, 6500);
        const raw = await callAIWithRotation({
          systemPrompt: SEO_SYSTEM_PROMPT,
          userPrompt: `Generate Adobe Stock, Shutterstock, and Pond5 SEO metadata for this HTML5 animation titled "${titleHint}":\n\n${snippet}`,
          expectHtml: false,
        });
        const cleaned = raw.replace(/```(?:json)?\s*([\s\S]*?)```/i, '$1').trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error('Invalid JSON returned by SEO model');
        const parsed = JSON.parse(jsonMatch[0]) as {
          title?: string;
          description?: string;
          keywords?: string | string[];
        };
        const kwString = Array.isArray(parsed.keywords)
          ? parsed.keywords.join(', ')
          : parsed.keywords || '';

        setSeoMeta({
          title: (parsed.title || titleHint).slice(0, 70),
          description: parsed.description || '',
          keywords: kwString,
          synced: true,
          source: 'ai',
        });
        if (!silentIfNoKeys) {
          setStatusBanner({ type: 'success', message: '✓ Microstock SEO metadata synced via AI!' });
        }
      } catch (err) {
        if (!silentIfNoKeys) {
          setStatusBanner({
            type: 'error',
            message: err instanceof Error ? `SEO Sync failed: ${err.message}` : 'SEO Sync failed.',
          });
        }
      } finally {
        setSeoSyncing(false);
      }
    },
    [callAIWithRotation, keyPools, provider]
  );

  // ---- Action 1: Generate Motion from Image ----
  const handleGenerateFromImage = async () => {
    if (!referenceImage) {
      setStatusBanner({
        type: 'error',
        message: 'Upload, paste, or load a Random Image first to generate motion from an image.',
      });
      return;
    }
    setLoadingMode('image-gen');
    setStatusBanner({
      type: 'info',
      message: `Analyzing reference image with ${provider === 'gemini' ? 'Gemini' : 'Claude'} (${currentModelShort})...`,
    });
    try {
      const systemPrompt = buildSystemPrompt(duration, aspectRatio, bgMode);
      const userPrompt = `Convert the attached reference image into a rich, code-based HTML5/SVG/Canvas motion graphic animation.
- Motion Style & Dimension: ${motionStyle}
- Canvas Aspect Ratio: ${aspectRatio}
- Background Mode: ${bgMode === 'black' ? 'Pure Black (#000000)' : 'Match Reference Palette'}
- Exact Seamless Loop Duration: ${duration}
- Motion Director Notes: ${directorPrompt.trim() || 'Craft a clean, broadcast-grade kinetic animation faithfully recreating the visual geometry and palette of the reference.'}

Recreate the visual composition using clean vector paths, gradients, and mathematical motion. Return ONLY the complete <!DOCTYPE html> document.`;

      const generatedHtml = await callAIWithRotation({
        systemPrompt,
        userPrompt,
        image: referenceImage,
      });

      const durSec = parseInt(duration, 10) || 10;
      const equalizedHtml = equalizeHtmlForSeamlessLoop(generatedHtml, durSec);
      const newTitle = `AI Motion • ${motionStyle.split(' ')[0]}`;
      setHtmlSource(equalizedHtml);
      setExportDurationSec(durSec);
      setActiveTemplateId('custom-ai');
      setActiveTitle(newTitle);
      setIframeKey((k) => k + 1);
      setStatusBanner({ type: 'success', message: 'Animation loaded successfully!' });
      // Auto-sync Microstock SEO only when SEO Expert is Active
      if (seoAutoEnabled) syncSeoMetadata(generatedHtml, newTitle, true);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Generation failed.',
      });
    } finally {
      setLoadingMode(null);
    }
  };

  // ---- Action 2: Create Variation from Current ----
  const handleCreateVariation = async () => {
    setLoadingMode('variation');
    setStatusBanner({
      type: 'info',
      message: 'Generating a creative vector variation from the current animation...',
    });
    try {
      const systemPrompt = buildSystemPrompt(duration, aspectRatio, bgMode);
      const userPrompt = `Create a distinct, creative motion graphic variation inspired by the current HTML5 animation below.
Keep the high-craft vector aesthetic, but introduce a fresh geometric layout, choreography, or color/lighting rhythm.
- Motion Style: ${motionStyle}
- Aspect Ratio: ${aspectRatio}
- Duration: ${duration}
- Director Direction: ${directorPrompt.trim() || 'Elevate depth, kinetic easing, and visual polish.'}

CURRENT HTML5 SOURCE:
${htmlSource}`;

      const generatedHtml = await callAIWithRotation({
        systemPrompt,
        userPrompt,
      });

      const durSec = parseInt(duration, 10) || 10;
      const equalizedHtml = equalizeHtmlForSeamlessLoop(generatedHtml, durSec);
      const newTitle = `${activeTitle} (Variation)`;
      setHtmlSource(equalizedHtml);
      setExportDurationSec(durSec);
      setActiveTemplateId('custom-variation');
      setActiveTitle(newTitle);
      setIframeKey((k) => k + 1);
      setStatusBanner({ type: 'success', message: 'Variation loaded successfully!' });
      if (seoAutoEnabled) syncSeoMetadata(generatedHtml, newTitle, true);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Variation failed.',
      });
    } finally {
      setLoadingMode(null);
    }
  };

  // ---- Action 3: Generate from Prompt (Right Column) ----
  const handleGenerateFromPrompt = async () => {
    if (!editPrompt.trim()) {
      setStatusBanner({
        type: 'error',
        message: 'Enter a prompt (English, বাংলা, etc.) to generate a new motion graphic.',
      });
      return;
    }
    setLoadingMode('prompt-gen');
    setStatusBanner({
      type: 'info',
      message: 'Synthesizing new vector/code animation from prompt...',
    });
    try {
      const systemPrompt = buildSystemPrompt(editDuration, aspectRatio, editBgMode);
      const userPrompt = `Create a brand-new, self-contained HTML5/SVG/Canvas motion graphic animation from the following multilingual creative brief:
"${editPrompt.trim()}"

- Aspect Ratio: ${aspectRatio}
- Background Mode: ${editBgMode === 'black' ? 'Pure Black (#000000)' : 'Rich Atmospheric Reference Palette'}
- Exact Seamless Loop Duration: ${editDuration}

Return ONLY the complete <!DOCTYPE html> document.`;

      const generatedHtml = await callAIWithRotation({
        systemPrompt,
        userPrompt,
      });

      const durSec = parseInt(editDuration, 10) || 10;
      const equalizedHtml = equalizeHtmlForSeamlessLoop(generatedHtml, durSec);
      setHtmlSource(equalizedHtml);
      setExportDurationSec(durSec);
      setActiveTemplateId('custom-prompt');
      setActiveTitle('Prompt Motion');
      setIframeKey((k) => k + 1);
      setStatusBanner({ type: 'success', message: 'Animation loaded successfully!' });
      if (seoAutoEnabled) syncSeoMetadata(generatedHtml, editPrompt.trim().slice(0, 40), true);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Prompt generation failed.',
      });
    } finally {
      setLoadingMode(null);
    }
  };

  // ---- Action 4: Edit Current Motion (Surgical Edit) ----
  const handleSurgicalEdit = async () => {
    if (!editPrompt.trim()) {
      setStatusBanner({
        type: 'error',
        message: 'Describe what you want to modify in the current animation.',
      });
      return;
    }
    setLoadingMode('surgical-edit');
    setStatusBanner({
      type: 'info',
      message: 'Surgically modifying current HTML5/SVG/Canvas source...',
    });
    try {
      const systemPrompt = buildSystemPrompt(editDuration, aspectRatio, editBgMode);
      const userPrompt = `Surgically edit the existing HTML5 motion graphic code below according to the user's instruction (which may be in English, Bengali, or another language).
Preserve the existing structure and smooth 60FPS loop while applying the requested changes cleanly.

USER EDIT INSTRUCTION:
"${editPrompt.trim()}"

TARGET PARAMETERS:
- Background Mode: ${editBgMode === 'black' ? 'Pure Black (#000000)' : 'Keep/Adapt Reference Palette'}
- Exact Seamless Loop Duration: ${editDuration}

EXISTING HTML5 SOURCE:
${htmlSource}

Return ONLY the updated complete <!DOCTYPE html> document.`;

      const updatedHtml = await callAIWithRotation({
        systemPrompt,
        userPrompt,
      });

      const durSec = parseInt(editDuration, 10) || 10;
      const equalizedHtml = equalizeHtmlForSeamlessLoop(updatedHtml, durSec);
      setHtmlSource(equalizedHtml);
      setExportDurationSec(durSec);
      setIframeKey((k) => k + 1);
      setStatusBanner({ type: 'success', message: 'Surgical edit applied successfully!' });
      if (seoAutoEnabled) syncSeoMetadata(updatedHtml, activeTitle, true);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Surgical edit failed.',
      });
    } finally {
      setLoadingMode(null);
    }
  };

  // ==========================================================================
  // TEMPLATE / IMPORT / PRESET / EXPORT HANDLERS
  // ==========================================================================

  const handleSelectTemplate = (tpl: AnimationTemplate) => {
    setActiveTemplateId(tpl.id);
    setActiveTitle(tpl.name);
    setHtmlSource(tpl.html);
    setDuration(tpl.duration);
    setEditDuration(tpl.duration);
    const durObj = DURATIONS.find((d) => d.value === tpl.duration);
    if (durObj) setExportDurationSec(durObj.seconds);
    if (tpl.defaultSeo) {
      setSeoMeta(tpl.defaultSeo);
    }
    setIframeKey((k) => k + 1);
    setStatusBanner({
      type: 'success',
      message: `✓ Loaded "${tpl.name}" (${tpl.category})`,
    });
  };

  const handleRandomTemplate = () => {
    const candidates = allTemplates.filter((t) => t.id !== activeTemplateId);
    const pool = candidates.length > 0 ? candidates : allTemplates;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) handleSelectTemplate(pick);
  };

  const handleImportHtmlFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setStatusBanner({ type: 'error', message: 'HTML file exceeds the 2 MB safety limit.' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) return;
      const cleanName = file.name.replace(/\.html?$/i, '');
      setHtmlSource(content);
      setActiveTemplateId('imported-html');
      setActiveTitle(cleanName);
      setIframeKey((k) => k + 1);
      setStatusBanner({
        type: 'success',
        message: `✓ Imported "${file.name}" into Live Preview!`,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const name = presetNameInput.trim() || `${activeTitle} Preset`;
    const newPreset: AnimationTemplate = {
      id: `preset-${Date.now()}`,
      name,
      category: 'PRESETS',
      duration,
      description: 'Saved user HTML5 motion preset',
      html: htmlSource,
      isBuiltIn: false,
      defaultSeo: seoMeta,
    };
    setUserPresets((prev) => [newPreset, ...prev]);
    setActiveTemplateId(newPreset.id);
    setActiveTitle(newPreset.name);
    setPresetNameInput('');
    setShowSavePresetForm(false);
    setActiveFilter('PRESETS');
    setStatusBanner({
      type: 'success',
      message: `✓ Saved preset "${name}" to library.`,
    });
  };

  const handleDeletePreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setUserPresets((prev) => prev.filter((p) => p.id !== id));
    setStatusBanner({ type: 'info', message: 'Preset removed.' });
  };

  const handleCopySource = async () => {
    const ok = await copyToClipboard(htmlSource);
    if (ok) {
      setCopiedSource(true);
      setStatusBanner({ type: 'success', message: 'Standalone HTML5 source copied to clipboard!' });
      setTimeout(() => setCopiedSource(false), 2000);
    } else {
      setStatusBanner({ type: 'error', message: 'Could not copy source automatically.' });
    }
  };

  const handleDownloadHtml = () => {
    const slug = activeTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([htmlSource], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `motion-sajid-${slug || 'animation'}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusBanner({
      type: 'success',
      message: `Downloaded motion-sajid-${slug || 'animation'}.html`,
    });
  };

  const handleCopySeoField = async (field: 'title' | 'description' | 'keywords') => {
    const ok = await copyToClipboard(seoMeta[field]);
    if (ok) {
      setCopiedSeoField(field);
      setTimeout(() => setCopiedSeoField(null), 1800);
    }
  };

  // ==========================================================================
  // HELPER: RASTERIZE AN IFRAME FRAME TO TARGET CANVAS (+ WATERMARK)
  // ==========================================================================

  const drawIframeFrameToCanvas = async (
    iframe: HTMLIFrameElement,
    outCanvas: HTMLCanvasElement,
    bgColor: string | null,
    watermark: string
  ): Promise<void> => {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error('Render frame document unavailable');
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');

    const w = outCanvas.width;
    const h = outCanvas.height;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const computedBg =
      bgColor ||
      (doc.body ? window.getComputedStyle(doc.body).backgroundColor : '') ||
      '#000000';
    ctx.fillStyle = computedBg === 'rgba(0, 0, 0, 0)' ? '#000000' : computedBg;
    ctx.fillRect(0, 0, w, h);

    const innerCanvas = doc.querySelector('canvas');
    const innerSvg = doc.querySelector('svg');

    if (innerCanvas && innerCanvas.width > 0 && innerCanvas.height > 0) {
      const srcW = innerCanvas.width;
      const srcH = innerCanvas.height;
      const srcRatio = srcW / srcH;
      const dstRatio = w / h;
      if (Math.abs(srcRatio - dstRatio) < 0.02) {
        ctx.drawImage(innerCanvas, 0, 0, w, h);
      } else if (srcRatio > dstRatio) {
        const cropW = srcH * dstRatio;
        const sx = (srcW - cropW) / 2;
        ctx.drawImage(innerCanvas, sx, 0, cropW, srcH, 0, 0, w, h);
      } else {
        const cropH = srcW / dstRatio;
        const sy = (srcH - cropH) / 2;
        ctx.drawImage(innerCanvas, 0, sy, srcW, cropH, 0, 0, w, h);
      }
    } else if (innerSvg) {
      const clonedSvg = innerSvg.cloneNode(true) as SVGSVGElement;
      clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clonedSvg.setAttribute('width', String(w));
      clonedSvg.setAttribute('height', String(h));
      if (!clonedSvg.getAttribute('preserveAspectRatio')) {
        clonedSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      }

      // Freeze animated inline transforms onto cloned SVG nodes for deterministic frame rasterization
      const origNodes = innerSvg.querySelectorAll('*');
      const cloneNodes = clonedSvg.querySelectorAll('*');
      origNodes.forEach((origEl, idx) => {
        const cloneEl = cloneNodes[idx] as SVGElement | undefined;
        if (!cloneEl) return;
        const cs = window.getComputedStyle(origEl);
        if (cs.transform && cs.transform !== 'none') {
          cloneEl.style.transform = cs.transform;
          cloneEl.style.transformOrigin = cs.transformOrigin;
        }
        if (cs.strokeDashoffset && cs.strokeDashoffset !== '0px') {
          cloneEl.style.strokeDashoffset = cs.strokeDashoffset;
        }
        if (cs.opacity && cs.opacity !== '1') {
          cloneEl.style.opacity = cs.opacity;
        }
      });

      const styleText = Array.from(doc.querySelectorAll('style'))
        .map((s) => s.textContent || '')
        .join('\n');
      if (styleText) {
        const st = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        st.textContent = styleText;
        clonedSvg.insertBefore(st, clonedSvg.firstChild);
      }

      const serialized = new XMLSerializer().serializeToString(clonedSvg);
      const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
      await new Promise<void>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, w, h);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = svgUrl;
      });
    } else {
      // CSS/DOM fallback via SVG foreignObject with computed transforms frozen
      const bodyClone = doc.body.cloneNode(true) as HTMLElement;
      const origEls = doc.body.querySelectorAll('*');
      const cloneEls = bodyClone.querySelectorAll('*');
      origEls.forEach((o, idx) => {
        const c = cloneEls[idx] as HTMLElement | undefined;
        if (!c) return;
        const cs = window.getComputedStyle(o);
        if (cs.transform && cs.transform !== 'none') c.style.transform = cs.transform;
        if (cs.borderRadius) c.style.borderRadius = cs.borderRadius;
        if (cs.opacity) c.style.opacity = cs.opacity;
        c.style.animation = 'none';
      });
      const styles = Array.from(doc.querySelectorAll('style'))
        .map((s) => s.textContent || '')
        .join('\n');
      const foSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
        <foreignObject width="100%" height="100%">
          <div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;overflow:hidden;background:${computedBg};display:flex;align-items:center;justify-content:center;perspective:1100px;">
            <style>${styles}</style>
            ${bodyClone.innerHTML}
          </div>
        </foreignObject>
      </svg>`;
      const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(foSvg)}`;
      await new Promise<void>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, w, h);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = svgUrl;
      });
    }

    // Burn Watermark Overlay Branding into frame
    if (watermark.trim()) {
      const fontSize = Math.max(18, Math.round(h * 0.032));
      ctx.save();
      ctx.font = `700 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = Math.round(fontSize * 0.45);
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillText(watermark.trim(), w - Math.round(w * 0.03), h - Math.round(h * 0.032));
      ctx.restore();
    }
  };

  // ==========================================================================
  // LIVE PREVIEW CAPTURE FRAME (PNG SNAPSHOT)
  // ==========================================================================

  const handleCaptureFrame = async () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const reqId = `cap-${Date.now()}`;
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          window.removeEventListener('message', onMsg);
          reject(new Error('Capture timed out'));
        }, 4000);
        const onMsg = (ev: MessageEvent) => {
          if (ev.data?.type === 'MS_CAPTURE_RESULT' && ev.data?.reqId === reqId) {
            window.clearTimeout(timer);
            window.removeEventListener('message', onMsg);
            if (ev.data.dataUrl) resolve(ev.data.dataUrl);
            else reject(new Error(ev.data.error || 'Capture failed'));
          }
        };
        window.addEventListener('message', onMsg);
        win.postMessage(
          {
            type: 'MS_CAPTURE_FRAME',
            reqId,
            bgColor: resolvedPreviewBg,
            watermark: watermarkText.trim(),
          },
          '*'
        );
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `motion-sajid-frame-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setStatusBanner({ type: 'success', message: '✓ PNG frame snapshot downloaded!' });
    } catch {
      setStatusBanner({ type: 'error', message: 'Could not capture frame from preview.' });
    }
  };

  // ==========================================================================
  // PHASE 2: DETERMINISTIC FRAME-STEPPING + WEBCODECS LOCAL RENDER ENGINE
  // ==========================================================================

  const handleStartRender = () => {
    const safeDuration = Math.max(1, Math.min(120, Number(exportDurationSec) || 5));
    const dims = computeTargetDimensions(exportResolution, aspectRatio);
    const totalFrames = Math.max(1, Math.round(safeDuration * exportFps));
    const jobId = `ai-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const newJob: RenderJob = {
      id: jobId,
      title: activeTitle,
      status: 'queued',
      createdAt: Date.now(),
      htmlSource,
      aspectRatio,
      durationSec: safeDuration,
      resolution: exportResolution,
      width: dims.width,
      height: dims.height,
      format: exportFormat,
      fps: exportFps,
      crf: exportCrf,
      codecSpeed: exportCodecSpeed,
      posterTimeSec: Math.min(posterTimeSec, safeDuration),
      loopMode,
      gpuSafeMode,
      allIntraMaster,
      speed: speedMultiplier,
      watermark: watermarkText,
      chromaBg: resolvedPreviewBg,
      elementOverrideCss: resolvedElementCss,
      audioPreset,
      customAudioFile,
      currentFrame: 0,
      totalFrames,
      progressPct: 0,
      etaSec: Math.ceil(totalFrames / 12),
      statusNote: 'Queued in Safe Sequential Render Queue...',
    };

    setRenderQueue((prev) => [newJob, ...prev]);
    setStatusBanner({
      type: 'info',
      message: `Queued local deterministic render ${jobId} (${dims.width}×${dims.height} • ${exportFormat.toUpperCase()})`,
    });
  };

  const executeDeterministicRenderJob = useCallback(async (job: RenderJob) => {
    const updateJob = (patch: Partial<RenderJob>) => {
      setRenderQueue((prev) => prev.map((j) => (j.id === job.id ? { ...j, ...patch } : j)));
    };

    // Match Live Preview logical CSS viewport so particle sizes, glows & framing are 100% identical!
    const logicalW = job.aspectRatio === '9:16' ? 540 : job.aspectRatio === '1:1' ? 720 : 960;
    const logicalH = job.aspectRatio === '9:16' ? 960 : job.aspectRatio === '1:1' ? 720 : 540;
    const virtualDpr = Math.max(1, job.width / logicalW);

    const hiddenIframe = document.createElement('iframe');
    hiddenIframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    hiddenIframe.style.position = 'fixed';
    hiddenIframe.style.left = '-10000px';
    hiddenIframe.style.top = '0';
    hiddenIframe.style.width = `${logicalW}px`;
    hiddenIframe.style.height = `${logicalH}px`;
    hiddenIframe.style.border = '0';
    hiddenIframe.style.pointerEvents = 'none';
    document.body.appendChild(hiddenIframe);

    try {
      updateJob({
        status: 'rendering',
        statusNote: '[LOCAL RENDER] Initializing WebCodecs & deterministic clock...',
      });

      if (typeof (window as unknown as { VideoEncoder?: unknown }).VideoEncoder === 'undefined') {
        throw new Error(
          'WebCodecs API (VideoEncoder) is not supported in this browser. Please use Chrome, Edge, or Safari 16.4+.'
        );
      }

      // Load allowlisted container muxer dynamically (no eval / new Function — CSP safe)
      const dynamicImport = safeImportMuxer;
      const isWebM = job.format === 'webm';

      let muxer: {
        addVideoChunk: (chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata) => void;
        addAudioChunk?: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void;
        finalize: () => void;
        target: { buffer: ArrayBuffer };
      };

      // Check if we should mux audio
      let renderedAudioBuffer: AudioBuffer | null = null;
      if (job.audioPreset !== 'none') {
        try {
          if (job.audioPreset === 'custom' && job.customAudioFile) {
            const arrBuf = await job.customAudioFile.arrayBuffer();
            const OfflineCtx = window.OfflineAudioContext;
            const tempCtx = new OfflineCtx(2, Math.floor(48000 * job.durationSec), 48000);
            const decoded = await tempCtx.decodeAudioData(arrBuf.slice(0));
            const src = tempCtx.createBufferSource();
            src.buffer = decoded;
            src.loop = true;
            src.connect(tempCtx.destination);
            src.start(0);
            renderedAudioBuffer = await tempCtx.startRendering();
          } else if (job.audioPreset !== 'custom') {
            const OfflineCtx = window.OfflineAudioContext;
            const offlineCtx = new OfflineCtx(2, Math.floor(48000 * job.durationSec), 48000);
            synthesizeProceduralAudio(offlineCtx, job.audioPreset, job.durationSec, offlineCtx.destination);
            renderedAudioBuffer = await offlineCtx.startRendering();
          }
        } catch {
          renderedAudioBuffer = null;
        }
      }

      const canEncodeAudio =
        renderedAudioBuffer !== null &&
        typeof (window as unknown as { AudioEncoder?: unknown }).AudioEncoder !== 'undefined';

      if (isWebM) {
        const mod = await dynamicImport('https://cdn.jsdelivr.net/npm/webm-muxer@5.1.4/+esm');
        const WebmMuxer = mod.Muxer as new (opts: Record<string, unknown>) => typeof muxer;
        const ArrayBufferTarget = mod.ArrayBufferTarget as new () => { buffer: ArrayBuffer };
        muxer = new WebmMuxer({
          target: new ArrayBufferTarget(),
          firstTimestampBehavior: 'offset',
          video: {
            codec: 'V_VP9',
            width: job.width,
            height: job.height,
            frameRate: job.fps,
          },
          ...(canEncodeAudio
            ? {
                audio: {
                  codec: 'A_OPUS',
                  numberOfChannels: 2,
                  sampleRate: 48000,
                },
              }
            : {}),
        });
      } else {
        const mod = await dynamicImport('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.4/+esm');
        const Mp4Muxer = mod.Muxer as new (opts: Record<string, unknown>) => typeof muxer;
        const ArrayBufferTarget = mod.ArrayBufferTarget as new () => { buffer: ArrayBuffer };
        muxer = new Mp4Muxer({
          target: new ArrayBufferTarget(),
          firstTimestampBehavior: 'offset',
          video: {
            codec: 'avc',
            width: job.width,
            height: job.height,
          },
          ...(canEncodeAudio
            ? {
                audio: {
                  codec: 'aac',
                  numberOfChannels: 2,
                  sampleRate: 48000,
                },
              }
            : {}),
          fastStart: 'in-memory',
        });
      }

      // Studio Master High-Profile H.264 bitrate curve (forces full bitrate even on dark/space scenes!)
      // 1080p @ CRF 17 MASTER -> ~36-45 Mbps (~45-56 MB per 10s); 4K -> ~65-80 Mbps; 720p -> ~20-26 Mbps
      const pixels = job.width * job.height;
      const crfFactor = Math.pow(2, (17 - job.crf) / 5.5);
      const baseBitrate =
        pixels >= 3840 * 2160
          ? 65_000_000
          : pixels >= 1920 * 1080
          ? 36_000_000
          : 20_000_000;
      const masterBoost = job.allIntraMaster ? 1.25 : 0.85;
      const maxCap = pixels >= 3840 * 2160 ? 85_000_000 : pixels >= 1920 * 1080 ? 48_000_000 : 28_000_000;
      const minFloor = pixels >= 3840 * 2160 ? 40_000_000 : pixels >= 1920 * 1080 ? 22_000_000 : 12_000_000;
      const targetBitrate = Math.round(
        Math.max(minFloor, Math.min(maxCap, baseBitrate * crfFactor * masterBoost * (job.fps / 30)))
      );

      // 36-frame warm-up calibrated to Frame 0's actual visual content eliminates 0.1s-2.0s startup blur
      const WARMUP_FRAMES = Math.max(36, job.fps);
      const warmupCutoffUs = Math.round((WARMUP_FRAMES / job.fps) * 1_000_000) - 500;
      let savedDecoderMeta: EncodedVideoChunkMetadata | undefined;

      let encoderError: Error | null = null;
      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => {
          if (meta?.decoderConfig) {
            savedDecoderMeta = meta;
          }
          // Discard encoder warm-up chunks so the muxed video begins on a 100% warmed-up, crisp IDR keyframe!
          if (chunk.timestamp < warmupCutoffUs) {
            return;
          }
          muxer.addVideoChunk(chunk, meta?.decoderConfig ? meta : savedDecoderMeta);
          savedDecoderMeta = undefined;
        },
        error: (e) => {
          encoderError = e instanceof Error ? e : new Error(String(e));
        },
      });

      const codecCandidates = isWebM
        ? ['vp09.00.41.08', 'vp8']
        : job.width >= 3840 || job.height >= 3840
        ? ['avc1.640033', 'avc1.640032', 'avc1.4d0033']
        : ['avc1.640032', 'avc1.64002a', 'avc1.640028', 'avc1.4d002a'];

      let chosenConfig: VideoEncoderConfig | null = null;
      let useQuantizerMode = false;

      // For WebM/VP9, quantizer mode gives exact per-frame CRF quality
      if (isWebM) {
        for (const c of codecCandidates) {
          const qCfg: VideoEncoderConfig = {
            codec: c,
            width: job.width,
            height: job.height,
            framerate: job.fps,
            bitrateMode: 'quantizer',
            latencyMode: 'realtime', // Disables B-frame reordering to prevent frame-collapse jitter in MP4/WebM
          };
          try {
            const sup = await VideoEncoder.isConfigSupported(qCfg);
            if (sup.supported) {
              chosenConfig = qCfg;
              useQuantizerMode = true;
              break;
            }
          } catch {
            // try next
          }
        }
      }

      // For H.264 (MP4/MOV), prefer hardware acceleration first (NVENC/QuickSync/AMF), then fallback to default
      if (!chosenConfig) {
        const accelPrefs: HardwareAcceleration[] = ['prefer-hardware', 'no-preference', 'prefer-software'];
        outer: for (const accel of accelPrefs) {
          for (const c of codecCandidates) {
            const vbrCfg: VideoEncoderConfig = {
              codec: c,
              width: job.width,
              height: job.height,
              bitrate: targetBitrate,
              framerate: job.fps,
              bitrateMode: job.allIntraMaster ? 'constant' : 'variable',
              hardwareAcceleration: accel,
              latencyMode: 'realtime', // Disables B-frame reordering to prevent frame-collapse jitter in MP4/WebM
              ...(isWebM ? {} : { avc: { format: 'avc' } }),
            };
            try {
              const sup = await VideoEncoder.isConfigSupported(vbrCfg);
              if (sup.supported) {
                chosenConfig = vbrCfg;
                break outer;
              }
            } catch {
              // try next
            }
          }
        }
      }

      if (!chosenConfig) {
        chosenConfig = {
          codec: codecCandidates[0],
          width: job.width,
          height: job.height,
          bitrate: targetBitrate,
          framerate: job.fps,
          bitrateMode: 'variable',
          ...(isWebM ? {} : { avc: { format: 'avc' } }),
        };
      }

      videoEncoder.configure(chosenConfig);

      // Equalize HTML mathematically for exact target duration before loading render iframe
      const equalizedRenderSource = equalizeHtmlForSeamlessLoop(job.htmlSource, job.durationSec);
      const renderHtml = buildDeterministicRenderHtml(
        equalizedRenderSource,
        job.chromaBg,
        job.elementOverrideCss,
        {
          enabled: job.elementOverrideCss.includes('ms-custom-grad'),
          primary: elementColorHex,
          secondary: elementSecondaryHex,
        },
        job.durationSec * 1000,
        virtualDpr
      );

      await new Promise<void>((resolve) => {
        hiddenIframe.onload = () => setTimeout(resolve, 160);
        hiddenIframe.srcdoc = renderHtml;
      });

      const stepCanvas = document.createElement('canvas');
      stepCanvas.width = job.width;
      stepCanvas.height = job.height;
      const stepCtx = stepCanvas.getContext('2d');
      const seamCanvas = document.createElement('canvas');
      seamCanvas.width = 64;
      seamCanvas.height = 36;
      const seamCtx = seamCanvas.getContext('2d', { willReadFrequently: true });
      let frame0Sample: Uint8ClampedArray | null = null;
      let computedLoopMatchPct: number | undefined;

      const posterFrameIdx = Math.min(
        job.totalFrames - 1,
        Math.max(0, Math.round(job.posterTimeSec * job.fps))
      );
      let capturedPosterUrl: string | undefined;

      const startWall = performance.now();
      const iframeWin = hiddenIframe.contentWindow as unknown as {
        __MS_STEP_FRAME__?: (ms: number) => void;
        dispatchEvent?: (e: Event) => boolean;
      };

      // Force resize event so <canvas> animations adopt exact export width x height (16:9, 9:16, or 1:1)
      try {
        iframeWin?.dispatchEvent?.(new Event('resize'));
      } catch {
        // ignore
      }
      await new Promise((r) => setTimeout(r, 60));

      // Pre-roll B frames (1.2s) ONLY when Crossfade Flow mode is selected
      const blendFrames =
        job.loopMode === 'crossfade' && job.totalFrames >= job.fps * 2
          ? Math.min(Math.round(job.fps * 1.2), Math.floor(job.totalFrames * 0.25))
          : 0;
      const prerollBitmaps: ImageBitmap[] = [];

      if (blendFrames > 0) {
        updateJob({
          statusNote: `[LOCAL RENDER] Capturing ${blendFrames} seamless loop pre-roll frames...`,
        });
        for (let p = 0; p < blendFrames; p++) {
          const preMs = (p / job.fps) * 1000 * job.speed;
          iframeWin?.__MS_STEP_FRAME__?.(preMs);
          await drawIframeFrameToCanvas(hiddenIframe, stepCanvas, job.chromaBg, job.watermark);
          const bmp = await createImageBitmap(stepCanvas);
          prerollBitmaps.push(bmp);
        }
      }

      // FRAME-0-MATCHED ENCODER WARM-UP: Capture Frame 0 once, then prime the VBV rate controller
      // with subtle micro-shifted copies of the ACTUAL Frame 0 so there is NO scene-cut reset at 0.00s!
      const totalLoopMs = job.durationSec * 1000 * job.speed;
      updateJob({
        statusNote: `[LOCAL RENDER] Priming ${chosenConfig.codec} @ ${(targetBitrate / 1_000_000).toFixed(1)} Mbps...`,
      });
      if (stepCtx) {
        iframeWin?.__MS_STEP_FRAME__?.(0);
        await drawIframeFrameToCanvas(hiddenIframe, stepCanvas, job.chromaBg, job.watermark);
        const f0Bitmap = await createImageBitmap(stepCanvas);
        for (let w = 0; w < WARMUP_FRAMES; w++) {
          if (cancelJobIdRef.current === job.id) {
            cancelJobIdRef.current = null;
            f0Bitmap.close();
            prerollBitmaps.forEach((b) => b.close());
            throw new Error('Render cancelled by user.');
          }
          const dx = Math.round(Math.sin(w * 0.6) * 2);
          const dy = Math.round(Math.cos(w * 0.6) * 2);
          stepCtx.fillStyle = job.chromaBg || '#000000';
          stepCtx.fillRect(0, 0, job.width, job.height);
          stepCtx.drawImage(f0Bitmap, dx, dy, job.width, job.height);
          const wFrame = new VideoFrame(stepCanvas, {
            timestamp: Math.floor((w * 1_000_000) / job.fps),
            duration: Math.max(1, Math.floor(((w + 1) * 1_000_000) / job.fps) - Math.floor((w * 1_000_000) / job.fps)),
          });
          videoEncoder.encode(wFrame, { keyFrame: w === 0 });
          wFrame.close();
          while (videoEncoder.encodeQueueSize > 2) {
            await new Promise((r) => setTimeout(r, 10));
          }
        }
        f0Bitmap.close();
      }

      // Deterministic frame-by-frame natural loop (exact 0.000s -> T with ZERO +1s timeline shift!)
      for (let i = 0; i < job.totalFrames; i++) {
        if (encoderError) throw encoderError;
        if (cancelJobIdRef.current === job.id) {
          cancelJobIdRef.current = null;
          prerollBitmaps.forEach((b) => b.close());
          throw new Error('Render cancelled by user.');
        }

        let timeMs: number;
        if (job.loopMode === 'pingpong') {
          // Smooth cosine ping-pong: 0 -> T/2 -> 0 with zero velocity at turnaround & loop seam (100% match!)
          const p = i / job.totalFrames;
          const pingPongPhase = 0.5 - 0.5 * Math.cos(Math.PI * 2 * p);
          timeMs = pingPongPhase * (totalLoopMs * 0.5);
        } else if (blendFrames > 0) {
          timeMs = ((i + blendFrames) / job.fps) * 1000 * job.speed;
        } else {
          timeMs = (i / job.totalFrames) * totalLoopMs;
        }
        iframeWin?.__MS_STEP_FRAME__?.(timeMs);

        await drawIframeFrameToCanvas(hiddenIframe, stepCanvas, job.chromaBg, job.watermark);

        // Optional crossfade ONLY when user explicitly toggles Crossfade Fallback ON
        if (blendFrames > 0 && i >= job.totalFrames - blendFrames && stepCtx) {
          const k = i - (job.totalFrames - blendFrames);
          const alpha = 0.5 - 0.5 * Math.cos((Math.PI * (k + 1)) / (blendFrames + 1));
          stepCtx.save();
          stepCtx.globalAlpha = alpha;
          stepCtx.drawImage(prerollBitmaps[k], 0, 0, job.width, job.height);
          stepCtx.restore();
        }

        if (i === posterFrameIdx) {
          capturedPosterUrl = stepCanvas.toDataURL('image/png');
        }

        // Capture Frame 0 downsample for Loop Seam Verification
        if (i === 0) {
          seamCtx?.drawImage(stepCanvas, 0, 0, 64, 36);
          frame0Sample = seamCtx ? new Uint8ClampedArray(seamCtx.getImageData(0, 0, 64, 36).data) : null;
        }

        // Exact drift-free integer microsecond PTS (delta = nextPts - pts)
        const timestampUs = Math.floor(((i + WARMUP_FRAMES) * 1_000_000) / job.fps);
        const nextTimestampUs = Math.floor(((i + 1 + WARMUP_FRAMES) * 1_000_000) / job.fps);
        const durationUs = Math.max(1, nextTimestampUs - timestampUs);
        const frame = new VideoFrame(stepCanvas, {
          timestamp: timestampUs,
          duration: durationUs,
        });

        // Clean 1.0s GOP (or 0.5s GOP in Master mode) gives every I-frame & P-frame full un-starved bitrate!
        const gopInterval = Math.max(1, Math.round(job.allIntraMaster ? job.fps * 0.5 : job.fps));
        const keyFrame = i === 0 || i % gopInterval === 0;
        const encodeOpts: VideoEncoderEncodeOptions = { keyFrame };
        if (useQuantizerMode && isWebM) {
          (encodeOpts as Record<string, unknown>).vp9 = { quantizer: Math.min(48, Math.max(8, job.crf)) };
        }
        videoEncoder.encode(frame, encodeOpts);
        frame.close();

        // Strict GPU-Safe VRAM queue cap (<= 2 frames in flight) + DWM yield prevents system freezes
        const maxQueue = job.gpuSafeMode ? 2 : 5;
        while (videoEncoder.encodeQueueSize > maxQueue) {
          await new Promise((r) => setTimeout(r, 14));
        }
        if (job.gpuSafeMode) {
          await new Promise((r) => setTimeout(r, 14));
        }

        if (i % 3 === 0 || i === job.totalFrames - 1) {
          const elapsedSec = (performance.now() - startWall) / 1000;
          const fpsRate = (i + 1) / Math.max(0.05, elapsedSec);
          const remainingSec = Math.max(0, Math.ceil((job.totalFrames - (i + 1)) / fpsRate));
          const pct = Math.round(((i + 1) / job.totalFrames) * 100);
          updateJob({
            currentFrame: i + 1,
            progressPct: pct,
            etaSec: remainingSec,
            statusNote: `[LOCAL RENDER] Frame ${i + 1}/${job.totalFrames} (estimated ~${remainingSec}s remaining)...`,
          });
          // Yield to UI thread so progress bar renders smoothly
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      // Measure exact Loop Seam Match % between Frame(0) and Frame(N at t = T)
      if (frame0Sample && seamCtx) {
        try {
          const endMs =
            job.loopMode === 'pingpong'
              ? 0
              : blendFrames > 0
              ? ((job.totalFrames + blendFrames) / job.fps) * 1000 * job.speed
              : totalLoopMs;
          iframeWin?.__MS_STEP_FRAME__?.(endMs);
          await drawIframeFrameToCanvas(hiddenIframe, stepCanvas, job.chromaBg, job.watermark);
          seamCtx.drawImage(stepCanvas, 0, 0, 64, 36);
          const endSample = seamCtx.getImageData(0, 0, 64, 36).data;
          let absDiffSum = 0;
          const totalChannels = 64 * 36 * 3;
          for (let px = 0; px < endSample.length; px += 4) {
            absDiffSum +=
              Math.abs(endSample[px] - frame0Sample[px]) +
              Math.abs(endSample[px + 1] - frame0Sample[px + 1]) +
              Math.abs(endSample[px + 2] - frame0Sample[px + 2]);
          }
          const meanDiff = absDiffSum / (totalChannels * 255);
          computedLoopMatchPct = Number(((1 - meanDiff) * 100).toFixed(1));
        } catch {
          computedLoopMatchPct = undefined;
        }
      }

      prerollBitmaps.forEach((b) => b.close());
      updateJob({
        statusNote: '[LOCAL RENDER] Finalizing bitstream & muxing container...',
      });
      await videoEncoder.flush();
      videoEncoder.close();

      // Mux optional audio track via WebCodecs AudioEncoder
      if (canEncodeAudio && renderedAudioBuffer && muxer.addAudioChunk) {
        try {
          const audioEncoder = new AudioEncoder({
            output: (chunk, meta) => {
              muxer.addAudioChunk?.(chunk, meta);
            },
            error: () => {},
          });
          audioEncoder.configure({
            codec: isWebM ? 'opus' : 'mp4a.40.2',
            numberOfChannels: 2,
            sampleRate: 48000,
            bitrate: 128_000,
          });
          const ch0 = renderedAudioBuffer.getChannelData(0);
          const ch1 =
            renderedAudioBuffer.numberOfChannels > 1
              ? renderedAudioBuffer.getChannelData(1)
              : ch0;
          const chunkSize = 1024;
          for (let offset = 0; offset < ch0.length; offset += chunkSize) {
            const frames = Math.min(chunkSize, ch0.length - offset);
            const planar = new Float32Array(frames * 2);
            planar.set(ch0.subarray(offset, offset + frames), 0);
            planar.set(ch1.subarray(offset, offset + frames), frames);
            const audioData = new AudioData({
              format: 'f32-planar',
              sampleRate: 48000,
              numberOfFrames: frames,
              numberOfChannels: 2,
              timestamp: Math.round((offset / 48000) * 1_000_000),
              data: planar,
            });
            audioEncoder.encode(audioData);
            audioData.close();
          }
          await audioEncoder.flush();
          audioEncoder.close();
        } catch {
          // Proceed with video-only container if browser lacks AAC/Opus AudioEncoder
        }
      }

      muxer.finalize();
      // Use video/mp4 MIME for browser <video> playback of H.264 ISO-BMFF (Download still uses .mov extension for QuickTime)
      const mimeType = job.format === 'webm' ? 'video/webm' : 'video/mp4';
      const outBlob = new Blob([muxer.target.buffer], { type: mimeType });
      const videoUrl = URL.createObjectURL(outBlob);

      updateJob({
        status: 'completed',
        progressPct: 100,
        currentFrame: job.totalFrames,
        etaSec: 0,
        videoUrl,
        posterUrl: capturedPosterUrl,
        fileSizeBytes: outBlob.size,
        loopMatchPct: computedLoopMatchPct,
        statusNote: 'Completed deterministic local render.',
      });
      setStatusBanner({
        type: 'success',
        message: `✓ Render ${job.id} completed (${formatBytes(outBlob.size)})!`,
      });
    } catch (err) {
      updateJob({
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Local render failed.',
        statusNote: 'Render failed.',
      });
    } finally {
      if (hiddenIframe.parentNode) {
        hiddenIframe.parentNode.removeChild(hiddenIframe);
      }
    }
  }, [elementColorHex, elementSecondaryHex]);

  // Sequential Queue Processor (strictly 1 active job at a time)
  useEffect(() => {
    if (isProcessingQueueRef.current) return;
    const nextQueued = [...renderQueue].reverse().find((j) => j.status === 'queued');
    if (!nextQueued) return;

    isProcessingQueueRef.current = true;
    executeDeterministicRenderJob(nextQueued).finally(() => {
      isProcessingQueueRef.current = false;
    });
  }, [renderQueue, executeDeterministicRenderJob]);

  const handleDeleteRenderJob = (job: RenderJob) => {
    if (job.status === 'rendering') {
      cancelJobIdRef.current = job.id;
    }
    if (job.videoUrl) URL.revokeObjectURL(job.videoUrl);
    setRenderQueue((prev) => prev.filter((j) => j.id !== job.id));
    if (previewModalJob?.id === job.id) setPreviewModalJob(null);
  };

  const handleClearCompletedJobs = () => {
    setRenderQueue((prev) => {
      prev.forEach((j) => {
        if ((j.status === 'completed' || j.status === 'failed') && j.videoUrl) {
          URL.revokeObjectURL(j.videoUrl);
        }
      });
      return prev.filter((j) => j.status === 'queued' || j.status === 'rendering');
    });
  };

  const handleDownloadJobVideo = (job: RenderJob) => {
    if (!job.videoUrl) return;
    const a = document.createElement('a');
    a.href = job.videoUrl;
    const ext = job.format === 'mov' ? 'mov' : job.format === 'webm' ? 'webm' : 'mp4';
    a.download = `motion-sajid-${job.id}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadJobThumbnail = (job: RenderJob) => {
    if (!job.posterUrl) return;
    const a = document.createElement('a');
    a.href = job.posterUrl;
    a.download = `motion-sajid-poster-${job.id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ==========================================================================
  // ASPECT RATIO STAGE CLASS
  // ==========================================================================

  const previewFrameClass = useMemo(() => {
    if (aspectRatio === '9:16') {
      return 'aspect-[9/16] h-[440px] sm:h-[500px] max-w-full mx-auto';
    }
    if (aspectRatio === '1:1') {
      return 'aspect-square w-full max-w-[460px] mx-auto';
    }
    return 'aspect-video w-full';
  }, [aspectRatio]);

  const isBusy = loadingMode !== null;

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <div className="min-h-screen bg-[#F9F8F4] text-[#1C1C1C] font-sans antialiased selection:bg-[#C84B31]/20 selection:text-[#1C1C1C]">
      {/* ==================================================================== */}
      {/* TOP HEADER BAR                                                       */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur border-b border-[#E5E5E0]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C84B31] text-white font-black text-xl flex items-center justify-center shadow-sm shrink-0 tracking-tight">
              M
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#1C1C1C] truncate">
                  Motion Sajid
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#10B981]/15 text-[#059669] border border-[#10B981]/30">
                  v1.0
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] font-semibold tracking-[0.12em] uppercase text-[#78756E] truncate">
                INTERACTIVE HTML5 MOTION GRAPHIC &amp; MICROSTOCK SEO STUDIO
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-medium text-[#52504A]">
              <span
                className={`w-2 h-2 rounded-full ${
                  activeKeyCount > 0 ? 'bg-[#10B981]' : 'bg-[#C84B31]'
                }`}
              />
              <span>
                {provider === 'gemini' ? 'Gemini' : 'Claude'} • {currentModelShort}
              </span>
            </div>
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/25 text-[11px] font-semibold text-[#065F46]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              {userLabel}
            </span>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] text-white text-xs font-semibold transition-colors shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export HTML5</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Exit to Landing / Sign Out"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#F9F8F4] hover:bg-red-50 border border-[#E5E5E0] text-xs font-semibold text-[#52504A] hover:text-red-600 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* TWO-COLUMN STUDIO WORKSPACE (~38% LEFT / ~62% RIGHT)                 */}
      {/* ==================================================================== */}
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5">
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* ================================================================ */}
          {/* LEFT COLUMN (~38%)                                               */}
          {/* ================================================================ */}
          <div className="w-full lg:w-[38%] flex flex-col gap-4 min-w-0">
            {/* -------------------------------------------------------------- */}
            {/* 1. VIDEO & IMAGE AI HUB                                        */}
            {/* -------------------------------------------------------------- */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#C84B31]/10 text-[#C84B31] flex items-center justify-center">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold text-[#1C1C1C]">Video &amp; Image AI Hub</h2>
                </div>
                {referenceImage && (
                  <button
                    type="button"
                    onClick={() => setReferenceImage(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78756E] hover:text-[#C84B31] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) loadImageFile(file);
                }}
                className={`relative rounded-xl border-2 border-dashed transition-all cursor-pointer overflow-hidden ${
                  isDragging
                    ? 'border-[#C84B31] bg-[#C84B31]/5'
                    : referenceImage
                    ? 'border-[#E5E5E0] bg-[#141413]'
                    : 'border-[#DCDCD5] bg-[#F9F8F4] hover:border-[#C84B31]/60 hover:bg-[#F5F3EC]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) loadImageFile(file);
                    e.target.value = '';
                  }}
                />

                {referenceImage ? (
                  <div className="relative group">
                    <img
                      src={referenceImage.dataUrl}
                      alt={referenceImage.name}
                      className="w-full h-44 object-contain bg-[#121211]"
                    />
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C1C1C]/85 backdrop-blur text-white text-[11px]">
                      <span className="truncate font-medium">{referenceImage.name}</span>
                      {referenceImage.width && referenceImage.height && (
                        <span className="text-white/70 shrink-0">
                          {referenceImage.width}×{referenceImage.height}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-7 px-4 text-center">
                    <div className="w-10 h-10 mx-auto mb-2.5 rounded-xl bg-white border border-[#E5E5E0] flex items-center justify-center text-[#C84B31] shadow-xs">
                      <Upload className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-[#1C1C1C]">
                      Drop reference image or click to browse
                    </p>
                    <p className="text-[11px] text-[#78756E] mt-1">
                      PNG, JPG, WebP, SVG • Auto-opens Generation Controls
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-3">
                <button
                  type="button"
                  onClick={handlePasteImageButton}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                >
                  <Clipboard className="w-3.5 h-3.5 text-[#C84B31]" />
                  Paste Image
                </button>
                <button
                  type="button"
                  onClick={handleLoadRandomImage}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#C84B31]" />
                  Random Image
                </button>
              </div>
            </section>

            {/* -------------------------------------------------------------- */}
            {/* 2. API KEY POOL MANAGER (COLLAPSIBLE)                          */}
            {/* -------------------------------------------------------------- */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={() => setApiPoolOpen((o) => !o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#1C1C1C] text-white flex items-center justify-center shrink-0">
                    <Key className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs sm:text-[13px] font-bold text-[#1C1C1C] truncate block">
                      {provider === 'gemini' ? 'Gemini' : 'Claude'} API Key Pool ({activeKeyCount}{' '}
                      {activeKeyCount === 1 ? 'Key' : 'Keys'} Loaded) • {currentModelShort}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-[11px] font-semibold text-[#52504A] shrink-0">
                  {apiPoolOpen ? 'Hide' : 'Show'}
                  {apiPoolOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {apiPoolOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-[#F0EFEA] space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5">
                      AI Provider
                    </label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-[#F9F8F4] border border-[#E5E5E0] rounded-xl">
                      <button
                        type="button"
                        onClick={() => setProvider('gemini')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          provider === 'gemini'
                            ? 'bg-[#1C1C1C] text-white shadow-xs'
                            : 'text-[#52504A] hover:text-[#1C1C1C]'
                        }`}
                      >
                        Google Gemini
                      </button>
                      <button
                        type="button"
                        onClick={() => setProvider('claude')}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          provider === 'claude'
                            ? 'bg-[#1C1C1C] text-white shadow-xs'
                            : 'text-[#52504A] hover:text-[#1C1C1C]'
                        }`}
                      >
                        Anthropic Claude
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="model-selector"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5"
                    >
                      Model
                    </label>
                    <select
                      id="model-selector"
                      value={currentModelId}
                      onChange={(e) =>
                        setSelectedModels((prev) => ({
                          ...prev,
                          [provider]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                    >
                      {PROVIDER_MODELS[provider].map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78756E]">
                        Key Pool (1–100+ Keys • Auto-Rotates on 429)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          ref={keyFileInputRef}
                          type="file"
                          accept=".csv,.txt"
                          className="hidden"
                          onChange={handleKeyFileUpload}
                        />
                        <button
                          type="button"
                          onClick={() => keyFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] cursor-pointer"
                        >
                          <FileUp className="w-3 h-3 text-[#C84B31]" />
                          Upload .csv/.txt
                        </button>
                        <button
                          type="button"
                          onClick={handleClearAllKeys}
                          disabled={totalKeyCount === 0}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#F9F8F4] hover:bg-red-50 border border-[#E5E5E0] text-[11px] font-semibold text-[#78756E] hover:text-red-600 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Clear All
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={keyPasteInput}
                      onChange={(e) => setKeyPasteInput(e.target.value)}
                      placeholder={`Paste ${
                        provider === 'gemini' ? 'Gemini (AIza...)' : 'Claude (sk-ant-...)'
                      } API keys here, one per line...`}
                      className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-mono text-[#1C1C1C] placeholder:text-[#9A978F] focus:outline-none focus:border-[#C84B31] resize-y"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => addKeysToPool(keyPasteInput)}
                        disabled={!keyPasteInput.trim()}
                        className="px-3 py-1.5 rounded-lg bg-[#C84B31] hover:bg-[#B23E26] disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Add Keys to Pool
                      </button>
                      {totalKeyCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowKeyPreview((s) => !s)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78756E] hover:text-[#1C1C1C] cursor-pointer"
                        >
                          {showKeyPreview ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          {showKeyPreview ? 'Hide List' : `Inspect (${totalKeyCount})`}
                        </button>
                      )}
                    </div>
                  </div>

                  {showKeyPreview && totalKeyCount > 0 && (
                    <div className="max-h-28 overflow-y-auto rounded-lg border border-[#E5E5E0] bg-[#F9F8F4] divide-y divide-[#EAE8E1]">
                      {currentKeys.map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono"
                        >
                          <span className="text-[#52504A]">
                            #{idx + 1} {maskKey(entry.key)}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold ${
                              entry.status === 'active'
                                ? 'bg-[#10B981]/15 text-[#059669]'
                                : 'bg-[#C84B31]/15 text-[#C84B31]'
                            }`}
                          >
                            {entry.status === 'active' ? 'Active' : 'Exhausted'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F9F8F4] border border-[#E5E5E0]">
                    <div className="flex items-center gap-3 text-[11px]">
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                        <span className="text-[#78756E]">Active:</span>
                        <span className="font-bold text-[#1C1C1C]">{activeKeyCount}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#C84B31]" />
                        <span className="text-[#78756E]">Exhausted Today:</span>
                        <span className="font-bold text-[#1C1C1C]">{exhaustedKeyCount}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[#78756E]">Total:</span>
                        <span className="font-bold text-[#1C1C1C]">{totalKeyCount}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleResetLimits}
                        disabled={exhaustedKeyCount === 0}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-[#C84B31]" />
                        Reset Limits
                      </button>
                      <button
                        type="button"
                        onClick={handleWipeAllLocalData}
                        title="Permanently delete all stored API keys, presets, and settings from this browser"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 border border-[#E5E5E0] text-[11px] font-semibold text-[#78756E] hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Wipe All Data
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* -------------------------------------------------------------- */}
            {/* 3. GENERATION CONTROLS (AUTO-EXPANDS ON IMAGE UPLOAD)          */}
            {/* -------------------------------------------------------------- */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={() => setGenControlsOpen((o) => !o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#C84B31]/10 text-[#C84B31] flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#1C1C1C]">Generation Controls</h2>
                    {!genControlsOpen && (
                      <p className="text-[11px] text-[#78756E]">
                        {referenceImage
                          ? `${motionStyle} • ${aspectRatio} • ${duration}`
                          : 'Auto-expands when a reference image is uploaded'}
                      </p>
                    )}
                  </div>
                </div>
                {genControlsOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#52504A]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#52504A]" />
                )}
              </button>

              {genControlsOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-[#F0EFEA] space-y-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5">
                      Motion Style &amp; Dimension
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {MOTION_STYLES.map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() => setMotionStyle(style)}
                          className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-all text-left cursor-pointer ${
                            motionStyle === style
                              ? 'bg-[#1C1C1C] text-white border-[#1C1C1C] shadow-xs'
                              : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:border-[#C84B31]/50 hover:text-[#1C1C1C]'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5">
                      Canvas Aspect Ratio
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {ASPECT_RATIOS.map((ar) => (
                        <button
                          key={ar.value}
                          type="button"
                          onClick={() => setAspectRatio(ar.value)}
                          className={`px-2 py-2 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                            aspectRatio === ar.value
                              ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                              : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                          }`}
                        >
                          {ar.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5">
                        Background Mode
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        <button
                          type="button"
                          onClick={() => setBgMode('black')}
                          className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                            bgMode === 'black'
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#52504A] hover:text-[#1C1C1C]'
                          }`}
                        >
                          Black Background
                        </button>
                        <button
                          type="button"
                          onClick={() => setBgMode('reference')}
                          className={`py-1.5 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                            bgMode === 'reference'
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#52504A] hover:text-[#1C1C1C]'
                          }`}
                        >
                          Reference
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5">
                        Video Duration
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {DURATIONS.map((d) => (
                          <button
                            key={d.value}
                            type="button"
                            onClick={() => {
                              setDuration(d.value);
                              setExportDurationSec(d.seconds);
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                              duration === d.value
                                ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                                : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="director-prompt"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1.5"
                    >
                      Custom Motion Director Prompt
                    </label>
                    <textarea
                      id="director-prompt"
                      rows={3}
                      value={directorPrompt}
                      onChange={(e) => setDirectorPrompt(e.target.value)}
                      placeholder="Direct camera movement, easing curves, vector pulse rhythm, or energy behavior..."
                      className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs text-[#1C1C1C] placeholder:text-[#9A978F] focus:outline-none focus:border-[#C84B31] resize-y"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {IDEA_CHIPS.map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => setDirectorPrompt(chip.prompt)}
                          className="px-2.5 py-1 rounded-full bg-[#F9F8F4] hover:bg-[#C84B31]/10 border border-[#E5E5E0] hover:border-[#C84B31]/40 text-[11px] font-medium text-[#52504A] hover:text-[#C84B31] transition-colors cursor-pointer"
                        >
                          + {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleGenerateFromImage}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#1C1C1C] hover:bg-[#2F2F2F] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                    >
                      {loadingMode === 'image-gen' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#C84B31]" />
                          Synthesizing Vector Motion...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-[#C84B31]" />
                          Generate Motion from Image
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleCreateVariation}
                      className="w-full py-2 px-4 rounded-xl bg-white hover:bg-[#F9F8F4] disabled:opacity-50 border border-[#E5E5E0] text-[#1C1C1C] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {loadingMode === 'variation' ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C84B31]" />
                          Creating Variation...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 text-[#C84B31]" />
                          Create Variation from Current
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div
                className={`px-4 py-2.5 border-t flex items-center gap-2 text-xs font-medium ${
                  statusBanner.type === 'success'
                    ? 'bg-[#10B981]/10 border-[#10B981]/20 text-[#065F46]'
                    : statusBanner.type === 'error'
                    ? 'bg-[#C84B31]/10 border-[#C84B31]/20 text-[#9A2E19]'
                    : 'bg-[#F9F8F4] border-[#E5E5E0] text-[#52504A]'
                }`}
              >
                {statusBanner.type === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                ) : statusBanner.type === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                ) : (
                  <Cpu className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                )}
                <span className="truncate">{statusBanner.message}</span>
              </div>
            </section>

            {/* -------------------------------------------------------------- */}
            {/* 4. ANIMATION TEMPLATES & HTML EXPORT                           */}
            {/* -------------------------------------------------------------- */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-[#1C1C1C] flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold text-[#1C1C1C]">Animation Templates</h2>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    ref={htmlImportInputRef}
                    type="file"
                    accept=".html,.htm"
                    className="hidden"
                    onChange={handleImportHtmlFile}
                  />
                  <button
                    type="button"
                    onClick={() => htmlImportInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                  >
                    <FileCode2 className="w-3 h-3 text-[#C84B31]" />
                    Import HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPresetNameInput(`${activeTitle} Copy`);
                      setShowSavePresetForm((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                  >
                    <BookmarkPlus className="w-3 h-3 text-[#C84B31]" />
                    Save Preset
                  </button>
                  <button
                    type="button"
                    onClick={handleRandomTemplate}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3 text-[#C84B31]" />
                    Random
                  </button>
                </div>
              </div>

              {showSavePresetForm && (
                <form
                  onSubmit={handleSavePreset}
                  className="mb-3 p-2.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="Preset name..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-white border border-[#E5E5E0] text-xs focus:outline-none focus:border-[#C84B31]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-md bg-[#C84B31] hover:bg-[#B23E26] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSavePresetForm(false)}
                    className="p-1.5 text-[#78756E] hover:text-[#1C1C1C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-3">
                {(['ALL', 'CANVAS', 'CSS', 'SVG', 'PRESETS'] as FilterTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveFilter(tab)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide transition-colors shrink-0 cursor-pointer ${
                      activeFilter === tab
                        ? 'bg-[#1C1C1C] text-white'
                        : 'bg-[#F9F8F4] text-[#6B6B65] hover:text-[#1C1C1C]'
                    }`}
                  >
                    {tab}
                    {tab === 'PRESETS' && userPresets.length > 0 ? ` (${userPresets.length})` : ''}
                  </button>
                ))}
              </div>

              {filteredTemplates.length === 0 ? (
                <div className="py-6 text-center rounded-xl bg-[#F9F8F4] border border-dashed border-[#E5E5E0] text-xs text-[#78756E]">
                  No saved presets yet. Click <strong>Save Preset</strong> above to bookmark the current animation.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredTemplates.map((tpl) => {
                    const isSelected = activeTemplateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectTemplate(tpl)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectTemplate(tpl);
                          }
                        }}
                        className={`group p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#C84B31] bg-[#C84B31]/[0.04] ring-1 ring-[#C84B31]/25'
                            : 'border-[#E5E5E0] bg-[#FAF9F6] hover:border-[#C84B31]/40 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              tpl.category === 'CANVAS'
                                ? 'bg-[#1C1C1C] text-white'
                                : tpl.category === 'CSS'
                                ? 'bg-[#C84B31]/15 text-[#C84B31]'
                                : tpl.category === 'SVG'
                                ? 'bg-[#10B981]/15 text-[#059669]'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {tpl.category}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold text-[#78756E]">
                              {tpl.duration}
                            </span>
                            {!tpl.isBuiltIn && (
                              <button
                                type="button"
                                onClick={(e) => handleDeletePreset(tpl.id, e)}
                                title="Delete preset"
                                className="text-[#9A978F] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs font-bold text-[#1C1C1C] truncate">{tpl.name}</p>
                        <p className="text-[11px] text-[#78756E] line-clamp-2 mt-0.5 leading-snug">
                          {tpl.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3.5 border-t border-[#F0EFEA]">
                <button
                  type="button"
                  onClick={handleCopySource}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                >
                  {copiedSource ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#52504A]" />
                      Copy Source
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .html
                </button>
              </div>
            </section>
          </div>

          {/* ================================================================ */}
          {/* RIGHT COLUMN (~62%)                                              */}
          {/* ================================================================ */}
          <div className="w-full lg:w-[62%] flex flex-col gap-4 min-w-0">
            {/* -------------------------------------------------------------- */}
            {/* 1. LIVE CONTAINER PREVIEW                                      */}
            {/* -------------------------------------------------------------- */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E5E5E0] flex flex-wrap items-center justify-between gap-2.5 bg-[#FFFFFF]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGreenScreen((g) => {
                        const next = !g;
                        if (next) {
                          setChromaBgHex('#00ff00');
                        }
                        return next;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      greenScreen
                        ? 'bg-[#10B981] text-white border-[#10B981] shadow-xs'
                        : 'bg-[#F9F8F4] text-[#1C1C1C] border-[#E5E5E0] hover:border-[#10B981]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full border ${
                        greenScreen ? 'bg-[#00ff00] border-white' : 'bg-[#00ff00] border-black/20'
                      }`}
                    />
                    Green Screen
                  </button>

                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#C84B31]" />
                    Capture Frame
                  </button>

                  <button
                    type="button"
                    onClick={() => setIframeKey((k) => k + 1)}
                    title="Restart animation loop from t=0"
                    className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-[#52504A] hover:text-[#1C1C1C] transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                    {ASPECT_RATIOS.map((ar) => {
                      const Icon =
                        ar.value === '16:9'
                          ? Monitor
                          : ar.value === '9:16'
                          ? Smartphone
                          : Square;
                      return (
                        <button
                          key={ar.value}
                          type="button"
                          onClick={() => setAspectRatio(ar.value)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            aspectRatio === ar.value
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#6B6B65] hover:text-[#1C1C1C]'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          {ar.short}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 pl-1 border-l border-[#E5E5E0]">
                    {QUICK_SWATCHES.map((sw) => {
                      const active = !greenScreen && !chromaActive && bgOverride === sw.value;
                      return (
                        <button
                          key={sw.label}
                          type="button"
                          title={`Background: ${sw.label}`}
                          onClick={() => {
                            setGreenScreen(false);
                            setChromaActive(false);
                            setBgOverride(sw.value);
                          }}
                          style={{ background: sw.previewBg }}
                          className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                            active
                              ? 'ring-2 ring-[#C84B31] ring-offset-1 scale-110 border-[#1C1C1C]/40'
                              : 'border-[#1C1C1C]/20 hover:scale-110'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Preview Stage */}
              <div className="p-4 sm:p-5 bg-[#EFECE6]/70 flex items-center justify-center min-h-[300px]">
                <div
                  className={`relative rounded-xl overflow-hidden shadow-lg border border-black/15 bg-black transition-all duration-300 ${previewFrameClass}`}
                >
                  <iframe
                    key={iframeKey}
                    ref={iframeRef}
                    title="Motion Sajid Live Vector Preview"
                    srcDoc={basePreviewSrcDoc}
                    sandbox="allow-scripts"
                    className="w-full h-full border-0 block"
                  />

                  {/* Live Watermark Overlay Branding */}
                  {watermarkText.trim() && (
                    <div className="pointer-events-none select-none absolute bottom-3 right-3.5 px-2 py-0.5 rounded text-white/75 text-xs sm:text-sm font-bold tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                      {watermarkText.trim()}
                    </div>
                  )}

                  {isBusy && (
                    <div className="absolute inset-0 bg-[#1C1C1C]/80 backdrop-blur-xs flex flex-col items-center justify-center text-white p-4 text-center">
                      <Loader2 className="w-8 h-8 animate-spin text-[#C84B31] mb-2.5" />
                      <p className="text-sm font-bold">
                        {loadingMode === 'surgical-edit'
                          ? 'Surgically Editing...'
                          : 'Compiling Vector & Math Motion...'}
                      </p>
                      <p className="text-xs text-white/75 mt-1 max-w-md">
                        {statusBanner.message} ({loadingElapsedSec}s)
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          activeAbortRef.current?.abort();
                          setLoadingMode(null);
                          setStatusBanner({ type: 'info', message: 'Generation cancelled.' });
                        }}
                        className="mt-3 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-4 py-2 bg-[#FAF9F6] border-t border-[#E5E5E0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78756E]">
                <div className="flex items-center gap-2 min-w-0">
                  <Code2 className="w-3.5 h-3.5 text-[#C84B31] shrink-0" />
                  <span className="font-semibold text-[#1C1C1C] truncate">{activeTitle}</span>
                  <span>•</span>
                  <span>{codeSizeKb} KB standalone HTML5</span>
                  {speedMultiplier !== 1 && (
                    <>
                      <span>•</span>
                      <span className="font-bold text-[#C84B31]">{speedMultiplier}× Speed</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#059669] font-semibold text-[10px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                    LOOP EQUALIZED • {exportDurationSec}s
                  </span>
                  <span className="font-mono font-semibold text-[#52504A]">{aspectRatio}</span>
                </div>
              </div>
            </section>

            {/* -------------------------------------------------------------- */}
            {/* 2. EDIT / REGENERATE WITH PROMPT (COLLAPSIBLE)                 */}
            {/* -------------------------------------------------------------- */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={() => setEditPanelOpen((o) => !o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#C84B31]/10 text-[#C84B31] flex items-center justify-center">
                    <Wand2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#1C1C1C]">
                      Edit / Regenerate with Prompt
                    </h2>
                    <p className="text-[11px] text-[#78756E]">
                      Multilingual vector director (English, বাংলা, etc.) — modify code live without re-uploading
                    </p>
                  </div>
                </div>
                {editPanelOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#78756E]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#78756E]" />
                )}
              </button>

              {editPanelOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-[#F0EFEA] space-y-3.5">
                  <textarea
                    rows={3}
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder="Type a new animation idea or surgical edit (English, বাংলা, etc.) — e.g. 'Add golden orbiting sparks and slow down rotation' or 'ব্যাকগ্রাউন্ড ডিপ নেভি করো এবং গ্লো বাড়াও'..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F8F4] border border-[#E5E5E0] text-xs sm:text-[13px] text-[#1C1C1C] placeholder:text-[#9A978F] focus:outline-none focus:border-[#C84B31] resize-y"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78756E]">
                        Background:
                      </span>
                      <div className="inline-flex p-0.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        <button
                          type="button"
                          onClick={() => setEditBgMode('black')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            editBgMode === 'black'
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#52504A] hover:text-[#1C1C1C]'
                          }`}
                        >
                          Black Background
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditBgMode('reference')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            editBgMode === 'reference'
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#52504A] hover:text-[#1C1C1C]'
                          }`}
                        >
                          Reference
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78756E]">
                        Duration:
                      </span>
                      <div className="inline-flex p-0.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        {(['5s', '10s', '15s', '30s'] as VideoDuration[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setEditDuration(d)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              editDuration === d
                                ? 'bg-[#1C1C1C] text-white'
                                : 'text-[#52504A] hover:text-[#1C1C1C]'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleGenerateFromPrompt}
                      className="py-2.5 px-4 rounded-xl bg-[#1C1C1C] hover:bg-[#2F2F2F] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {loadingMode === 'prompt-gen' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#C84B31]" />
                          Generating from Prompt...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-[#C84B31]" />
                          Generate from Prompt
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleSurgicalEdit}
                      className="py-2.5 px-4 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
                    >
                      {loadingMode === 'surgical-edit' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Surgically Editing...
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          Edit Current Motion
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================== */}
            {/* PHASE 2 MODULE 1: CHROMA & COLOR CUSTOMIZER (COLLAPSIBLE)      */}
            {/* ============================================================== */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={() => setChromaOpen((o) => !o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#10B981]/12 text-[#059669] flex items-center justify-center shrink-0">
                    <Palette className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold tracking-wider uppercase text-[#1C1C1C] truncate">
                    CHROMA &amp; COLOR CUSTOMIZER
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${
                      isChromaBadgeActive
                        ? 'bg-[#10B981]/15 text-[#059669]'
                        : 'bg-[#EFECE4] text-[#78756E]'
                    }`}
                  >
                    {isChromaBadgeActive ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                  {chromaOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#78756E]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78756E]" />
                  )}
                </div>
              </button>

              {chromaOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#F0EFEA] space-y-4">
                  {/* Master Enable / Reset Row */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F0EFEA]">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C1C1C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chromaActive}
                        onChange={(e) => {
                          setChromaActive(e.target.checked);
                          if (e.target.checked) setGreenScreen(false);
                        }}
                        className="rounded accent-[#C84B31] w-4 h-4 cursor-pointer"
                      />
                      Enable Live Chroma &amp; Color Injection
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setChromaActive(false);
                        setElementOverrideActive(false);
                        setGreenScreen(false);
                        setBgOverride(null);
                        setChromaBgHex('#00ff00');
                      }}
                      className="text-[11px] font-semibold text-[#78756E] hover:text-[#C84B31] cursor-pointer"
                    >
                      Reset Overrides
                    </button>
                  </div>

                  {/* 1. Chroma Background Color */}
                  <div className="space-y-2">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                      1. Chroma Background Color
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        <input
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(chromaBgHex) ? chromaBgHex : '#00ff00'}
                          onChange={(e) => {
                            setChromaBgHex(e.target.value);
                            setChromaActive(true);
                            setGreenScreen(false);
                          }}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={chromaBgHex}
                          onChange={(e) => {
                            setChromaBgHex(e.target.value);
                            setChromaActive(true);
                            setGreenScreen(false);
                          }}
                          className="w-20 bg-transparent text-xs font-mono font-bold text-[#1C1C1C] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {CHROMA_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setChromaBgHex(preset.hex);
                              setChromaActive(true);
                              setGreenScreen(false);
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                              chromaActive && chromaBgHex.toLowerCase() === preset.hex.toLowerCase()
                                ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                                : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:border-[#C84B31]/50'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20"
                              style={{ backgroundColor: preset.hex }}
                            />
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 2. Video Element Mode */}
                  <div className="space-y-2.5 pt-2 border-t border-[#F0EFEA]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                        2. Video Element Mode
                      </span>
                      <div className="inline-flex p-0.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        <button
                          type="button"
                          onClick={() => {
                            setElementMode('solid');
                            setChromaActive(true);
                            setElementOverrideActive(true);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            elementMode === 'solid'
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#52504A] hover:text-[#1C1C1C]'
                          }`}
                        >
                          Solid Color
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setElementMode('gradient');
                            setChromaActive(true);
                            setElementOverrideActive(true);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            elementMode === 'gradient'
                              ? 'bg-[#1C1C1C] text-white'
                              : 'text-[#52504A] hover:text-[#1C1C1C]'
                          }`}
                        >
                          Gradient
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Primary Element Color */}
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(elementColorHex) ? elementColorHex : '#C84B31'
                          }
                          onChange={(e) => {
                            setElementColorHex(e.target.value);
                            setChromaActive(true);
                            setElementOverrideActive(true);
                          }}
                          className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={elementColorHex}
                          onChange={(e) => {
                            setElementColorHex(e.target.value);
                            setChromaActive(true);
                            setElementOverrideActive(true);
                          }}
                          className="w-20 bg-transparent text-xs font-mono font-bold text-[#1C1C1C] focus:outline-none"
                        />
                      </div>

                      {/* Secondary Color when Gradient mode is active */}
                      {elementMode === 'gradient' && (
                        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                          <span className="text-[10px] font-bold uppercase text-[#78756E]">To</span>
                          <input
                            type="color"
                            value={
                              /^#[0-9a-fA-F]{6}$/.test(elementSecondaryHex)
                                ? elementSecondaryHex
                                : '#F59E0B'
                            }
                            onChange={(e) => {
                              setElementSecondaryHex(e.target.value);
                              setChromaActive(true);
                              setElementOverrideActive(true);
                            }}
                            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                          />
                          <input
                            type="text"
                            value={elementSecondaryHex}
                            onChange={(e) => {
                              setElementSecondaryHex(e.target.value);
                              setChromaActive(true);
                              setElementOverrideActive(true);
                            }}
                            className="w-20 bg-transparent text-xs font-mono font-bold text-[#1C1C1C] focus:outline-none"
                          />
                        </div>
                      )}

                      {/* 6 Quick Solid Color Swatches */}
                      <div className="flex items-center gap-1.5">
                        {ELEMENT_SOLID_SWATCHES.map((sw) => (
                          <button
                            key={sw.label}
                            type="button"
                            title={sw.label}
                            onClick={() => {
                              setElementColorHex(sw.hex);
                              setChromaActive(true);
                              setElementOverrideActive(true);
                            }}
                            style={{ backgroundColor: sw.hex }}
                            className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                              elementOverrideActive &&
                              elementColorHex.toLowerCase() === sw.hex.toLowerCase()
                                ? 'ring-2 ring-[#C84B31] ring-offset-1 scale-110 border-[#1C1C1C]/40'
                                : 'border-[#1C1C1C]/20 hover:scale-110'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================== */}
            {/* PHASE 2 MODULE 2: ADVANCED CREATOR TOOLS (COLLAPSIBLE)         */}
            {/* ============================================================== */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={() => setCreatorOpen((o) => !o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#1C1C1C] text-white flex items-center justify-center shrink-0">
                    <Sliders className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold tracking-wider uppercase text-[#1C1C1C] truncate">
                    ADVANCED CREATOR TOOLS
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase bg-[#1C1C1C] text-white">
                    SPEED: {speedMultiplier}X
                  </span>
                  {creatorOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#78756E]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78756E]" />
                  )}
                </div>
              </button>

              {creatorOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#F0EFEA] space-y-4">
                  {/* 1. Animation Speed Control */}
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#78756E] mb-2">
                      1. Animation Speed Control (CSS + JS rAF Scaled)
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {SPEED_OPTIONS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setSpeedMultiplier(sp)}
                          className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                            speedMultiplier === sp
                              ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                              : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:border-[#C84B31]/50 hover:text-[#1C1C1C]'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Background Audio */}
                  <div className="pt-2 border-t border-[#F0EFEA] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#78756E] flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-[#C84B31]" />
                        2. Background Audio (Preview &amp; Video Muxing)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          ref={mp3InputRef}
                          type="file"
                          accept="audio/mpeg,audio/mp3,audio/*"
                          className="hidden"
                          onChange={handleUploadMp3}
                        />
                        <button
                          type="button"
                          onClick={() => mp3InputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] cursor-pointer"
                        >
                          <Upload className="w-3 h-3 text-[#C84B31]" />
                          Upload Own MP3
                        </button>
                        {audioPreset !== 'none' && (
                          <button
                            type="button"
                            onClick={() =>
                              isAudioPlaying
                                ? stopAudioPreview()
                                : startAudioPreview(audioPreset)
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              isAudioPlaying
                                ? 'bg-[#10B981] text-white border-[#10B981]'
                                : 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                            }`}
                          >
                            {isAudioPlaying ? (
                              <>
                                <VolumeX className="w-3 h-3" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3" />
                                Preview Audio
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {AUDIO_PRESETS.map((ap) => (
                        <button
                          key={ap.id}
                          type="button"
                          onClick={() => {
                            setAudioPreset(ap.id);
                            if (ap.id === 'none') stopAudioPreview();
                            else startAudioPreview(ap.id);
                          }}
                          className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                            audioPreset === ap.id
                              ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                              : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                          }`}
                        >
                          {ap.label}
                        </button>
                      ))}
                    </div>

                    {customAudioFile && (
                      <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/25 text-[11px] text-[#065F46]">
                        <span className="truncate font-semibold">
                          Custom MP3: {customAudioFile.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            stopAudioPreview();
                            setCustomAudioFile(null);
                            if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
                            setCustomAudioUrl(null);
                            setAudioPreset('none');
                          }}
                          className="text-[#065F46] hover:text-red-600 ml-2 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 3. Watermark Overlay Branding */}
                  <div className="pt-2 border-t border-[#F0EFEA]">
                    <label
                      htmlFor="watermark-input"
                      className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#78756E] mb-1.5"
                    >
                      <Type className="w-3.5 h-3.5 text-[#C84B31]" />
                      3. Watermark Overlay Branding (Burned into Export)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="watermark-input"
                        type="text"
                        value={watermarkText}
                        onChange={(e) => setWatermarkText(e.target.value)}
                        placeholder="e.g. @MotionSajid"
                        className="flex-1 px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] placeholder:text-[#9A978F] focus:outline-none focus:border-[#C84B31]"
                      />
                      {watermarkText && (
                        <button
                          type="button"
                          onClick={() => setWatermarkText('')}
                          className="px-2.5 py-2 rounded-lg bg-[#F9F8F4] hover:bg-[#EFECE4] border border-[#E5E5E0] text-xs text-[#78756E] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================== */}
            {/* PHASE 2 MODULE 3: MICROSTOCK SEO METADATA EXPERT (COLLAPSIBLE) */}
            {/* ============================================================== */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF9F6] transition-colors">
                <button
                  type="button"
                  onClick={() => setSeoOpen((o) => !o)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      seoAutoEnabled
                        ? 'bg-[#10B981]/15 text-[#059669]'
                        : 'bg-[#F9F8F4] text-[#78756E] border border-[#E5E5E0]'
                    }`}
                  >
                    <Tag className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold tracking-wider uppercase text-[#1C1C1C] truncate">
                    MICROSTOCK SEO METADATA EXPERT
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSeoAutoEnabled((v) => !v)}
                    title={
                      seoAutoEnabled
                        ? 'Auto SEO is ACTIVE (click to disable and save API tokens)'
                        : 'Auto SEO is INACTIVE (saves API tokens; click to enable)'
                    }
                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase border transition-colors cursor-pointer ${
                      seoAutoEnabled
                        ? 'bg-[#10B981] text-white border-[#10B981]'
                        : 'bg-[#EFECE4] text-[#78756E] border-[#E5E5E0] hover:border-[#1C1C1C]/40'
                    }`}
                  >
                    {seoSyncing ? 'SYNCING...' : seoAutoEnabled ? 'ACTIVE • SEO SYNCED' : 'INACTIVE'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeoOpen((o) => !o)}
                    className="p-0.5 text-[#78756E] cursor-pointer"
                  >
                    {seoOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {seoOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#F0EFEA] space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                    <div>
                      <p className="text-[11px] font-semibold text-[#1C1C1C]">
                        Auto-Generate SEO on AI Render:{' '}
                        <span className={seoAutoEnabled ? 'text-[#059669]' : 'text-[#78756E]'}>
                          {seoAutoEnabled ? 'ACTIVE' : 'INACTIVE (Saves API Tokens)'}
                        </span>
                      </p>
                      <p className="text-[10px] text-[#78756E]">
                        Optimized for Adobe Stock, Shutterstock &amp; Pond5
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSeoAutoEnabled((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          seoAutoEnabled
                            ? 'bg-[#10B981]/15 text-[#059669] border-[#10B981]/30'
                            : 'bg-white text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                        }`}
                      >
                        {seoAutoEnabled ? 'Set Inactive' : 'Set Active'}
                      </button>
                      <button
                        type="button"
                        disabled={seoSyncing}
                        onClick={() => syncSeoMetadata(htmlSource, activeTitle, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1C1C] hover:bg-[#2F2F2F] disabled:opacity-50 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        {seoSyncing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5 text-[#10B981]" />
                        )}
                        Sync SEO
                      </button>
                    </div>
                  </div>

                  {/* Stock Title */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                        Stock Title ({seoMeta.title.length}/70 chars)
                      </label>
                      <button
                        type="button"
                        onClick={() => handleCopySeoField('title')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C84B31] hover:underline cursor-pointer"
                      >
                        {copiedSeoField === 'title' ? (
                          <>
                            <Check className="w-3 h-3 text-[#10B981]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={70}
                      value={seoMeta.title}
                      onChange={(e) =>
                        setSeoMeta((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                        Description
                      </label>
                      <button
                        type="button"
                        onClick={() => handleCopySeoField('description')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C84B31] hover:underline cursor-pointer"
                      >
                        {copiedSeoField === 'description' ? (
                          <>
                            <Check className="w-3 h-3 text-[#10B981]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={seoMeta.description}
                      onChange={(e) =>
                        setSeoMeta((prev) => ({ ...prev, description: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs text-[#1C1C1C] focus:outline-none focus:border-[#C84B31] resize-y"
                    />
                  </div>

                  {/* Keywords (25-50 tags) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                        Keywords ({keywordCount} tags • target 25–50)
                      </label>
                      <button
                        type="button"
                        onClick={() => handleCopySeoField('keywords')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C84B31] hover:underline cursor-pointer"
                      >
                        {copiedSeoField === 'keywords' ? (
                          <>
                            <Check className="w-3 h-3 text-[#10B981]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> Copy All Tags
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={seoMeta.keywords}
                      onChange={(e) =>
                        setSeoMeta((prev) => ({ ...prev, keywords: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs text-[#1C1C1C] focus:outline-none focus:border-[#C84B31] resize-y"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================== */}
            {/* PHASE 2 MODULE 4: EXPORT TO VIDEO & SEQUENTIAL RENDER QUEUE    */}
            {/* ============================================================== */}
            <section className="bg-white border border-[#E5E5E0] rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
              <button
                type="button"
                onClick={() => setExportOpen((o) => !o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#C84B31] text-white flex items-center justify-center shrink-0">
                    <Film className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold tracking-wider uppercase text-[#1C1C1C] truncate">
                    EXPORT TO VIDEO &amp; RENDER QUEUE
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${
                      activeRenderCount > 0
                        ? 'bg-[#C84B31]/15 text-[#C84B31]'
                        : 'bg-[#F9F8F4] text-[#52504A] border border-[#E5E5E0]'
                    }`}
                  >
                    {activeRenderCount}/1 active
                  </span>
                  {exportOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#78756E]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#78756E]" />
                  )}
                </div>
              </button>

              {exportOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#F0EFEA] space-y-4">
                  {/* Duration (Seconds) + Min 5s for Stock badge */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#78756E] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#C84B31]" />
                        Duration (Seconds)
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                        Min 5s for Stock
                      </span>
                    </div>
                    {/* Recommended Natural Loop Timers (Under 20s — Highly Composite Harmonic Divisors) */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { sec: 6, tag: '6s (Fast Loop)' },
                        { sec: 8, tag: '8s (Smooth)' },
                        { sec: 12, tag: '12s ★ Best Loop' },
                        { sec: 16, tag: '16s (Ambient)' },
                      ].map((opt) => (
                        <button
                          key={opt.sec}
                          type="button"
                          onClick={() => setExportDurationSec(opt.sec)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            exportDurationSec === opt.sec
                              ? 'bg-[#10B981] text-white border-[#10B981]'
                              : 'bg-[#10B981]/8 text-[#065F46] border-[#10B981]/30 hover:bg-[#10B981]/15'
                          }`}
                        >
                          {opt.tag}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[5, 10, 15, 30].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setExportDurationSec(sec)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            exportDurationSec === sec
                              ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                              : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                      <div className="flex items-center gap-1.5 ml-auto px-2.5 py-1 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                        <span className="text-[11px] font-semibold text-[#78756E]">Custom:</span>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={exportDurationSec}
                          onChange={(e) =>
                            setExportDurationSec(Math.max(1, Math.min(120, Number(e.target.value) || 5)))
                          }
                          className="w-14 bg-transparent text-xs font-bold text-[#1C1C1C] focus:outline-none text-right"
                        />
                        <span className="text-[11px] text-[#78756E]">sec</span>
                      </div>
                    </div>
                  </div>

                  {/* Export Aspect Ratio (synced with Live Preview) */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                      Export Aspect Ratio
                    </span>
                    <div className="inline-flex p-0.5 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0]">
                      {ASPECT_RATIOS.map((ar) => {
                        const dims = computeTargetDimensions(exportResolution, ar.value);
                        return (
                          <button
                            key={ar.value}
                            type="button"
                            onClick={() => setAspectRatio(ar.value)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              aspectRatio === ar.value
                                ? 'bg-[#1C1C1C] text-white'
                                : 'text-[#52504A] hover:text-[#1C1C1C]'
                            }`}
                          >
                            {ar.short} ({dims.width}×{dims.height})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Resolution + Codec Speed */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="export-res"
                        className="block text-[11px] font-bold uppercase tracking-wider text-[#78756E] mb-1.5"
                      >
                        Resolution
                      </label>
                      <select
                        id="export-res"
                        value={exportResolution}
                        onChange={(e) => setExportResolution(e.target.value as ExportResolution)}
                        className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                      >
                        {RESOLUTION_OPTIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="export-codec-speed"
                        className="block text-[11px] font-bold uppercase tracking-wider text-[#78756E] mb-1.5"
                      >
                        Codec Speed
                      </label>
                      <select
                        id="export-codec-speed"
                        value={exportCodecSpeed}
                        onChange={(e) => setExportCodecSpeed(e.target.value as CodecSpeed)}
                        className="w-full px-3 py-2 rounded-lg bg-[#F9F8F4] border border-[#E5E5E0] text-xs font-semibold text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                      >
                        <option value="slow">Slow (Better quality)</option>
                        <option value="medium">Medium (Standard)</option>
                        <option value="fast">Fast (Quick render)</option>
                      </select>
                    </div>
                  </div>

                  {/* Format + Framerate */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-[#78756E] mb-1.5">
                        Format
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'mov', label: 'MOV (QuickTime)' },
                            { id: 'mp4', label: 'MP4 (H.264)' },
                            { id: 'webm', label: 'WebM (VP9)' },
                          ] as { id: ExportFormat; label: string }[]
                        ).map((fmt) => (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => setExportFormat(fmt.id)}
                            className={`py-1.5 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold border transition-colors cursor-pointer ${
                              exportFormat === fmt.id
                                ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                                : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                            }`}
                          >
                            {fmt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-[#78756E] mb-1.5">
                        Framerate
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([30, 60] as ExportFps[]).map((fps) => (
                          <button
                            key={fps}
                            type="button"
                            onClick={() => setExportFps(fps)}
                            className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                              exportFps === fps
                                ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                                : 'bg-[#F9F8F4] text-[#52504A] border-[#E5E5E0] hover:text-[#1C1C1C]'
                            }`}
                          >
                            {fps} FPS
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Quality Level (CRF Slider 12-28, default 17) */}
                  <div className="p-3 rounded-xl bg-[#F9F8F4] border border-[#E5E5E0] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1C1C1C] flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#C84B31]" />
                        Quality Level (CRF)
                      </span>
                      <span className="font-mono font-bold text-[#C84B31]">
                        CRF: {exportCrf}{' '}
                        <span className="text-[10px] font-sans text-[#78756E] font-medium">
                          ({exportCrf <= 15 ? 'Master' : exportCrf <= 19 ? 'High' : exportCrf <= 23 ? 'Balanced' : 'Compact'})
                        </span>
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={28}
                      step={1}
                      value={exportCrf}
                      onChange={(e) => setExportCrf(Number(e.target.value))}
                      className="w-full accent-[#C84B31] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#78756E]">
                      <span>12 (Highest Quality)</span>
                      <span>17 (Recommended)</span>
                      <span>28 (Smaller File)</span>
                    </div>
                  </div>

                  {/* Video Thumbnail / Poster Frame Scrubber */}
                  <div className="p-3 rounded-xl bg-[#F9F8F4] border border-[#E5E5E0] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1C1C]">
                        Video Thumbnail / Poster Frame
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#C84B31]">
                          {posterTimeSec.toFixed(2)}s
                        </span>
                        <button
                          type="button"
                          onClick={() => setPosterTimeSec(Math.min(1, exportDurationSec))}
                          className="px-2 py-0.5 rounded-md bg-white hover:bg-[#EFECE4] border border-[#E5E5E0] text-[10px] font-bold text-[#1C1C1C] cursor-pointer"
                        >
                          Reset (1s)
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={exportDurationSec}
                      step={0.05}
                      value={posterTimeSec}
                      onChange={(e) => setPosterTimeSec(Number(e.target.value))}
                      className="w-full accent-[#C84B31] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#78756E]">
                      <span>0.00s</span>
                      <span>Embeds exact frame at {posterTimeSec.toFixed(2)}s as cover</span>
                      <span>{exportDurationSec.toFixed(2)}s</span>
                    </div>
                  </div>

                  {/* Loop Mode 3-Way Selector + GPU-Safe Pacing Toggle */}
                  <div className="p-3 rounded-xl bg-[#F9F8F4] border border-[#E5E5E0] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#78756E]">
                        Loop Ending Mode
                      </span>
                      <div className="inline-flex p-0.5 rounded-lg bg-white border border-[#E5E5E0]">
                        {(
                          [
                            { id: 'harmonic', label: 'Natural Harmonic' },
                            { id: 'pingpong', label: 'Smooth Ping-Pong' },
                            { id: 'crossfade', label: 'Crossfade Flow' },
                          ] as { id: LoopMode; label: string }[]
                        ).map((lm) => (
                          <button
                            key={lm.id}
                            type="button"
                            onClick={() => setLoopMode(lm.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              loopMode === lm.id
                                ? 'bg-[#1C1C1C] text-white'
                                : 'text-[#52504A] hover:text-[#1C1C1C]'
                            }`}
                          >
                            {lm.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-[10px] text-[#78756E]">
                      {loopMode === 'pingpong'
                        ? 'Cosine-eased 0 → T/2 → 0 return: guarantees 100% identical start & end frames naturally with zero ghosting.'
                        : loopMode === 'crossfade'
                        ? '1.2s pre-roll cosine blend: best for one-way falling rain or drifting particles.'
                        : 'Pure 0 → T harmonic math: best for strictly periodic vector/SVG/Canvas animations.'}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E5E0]">
                      <div>
                        <p className="text-xs font-bold text-[#1C1C1C]">
                          GPU-Safe Render Pacing (Prevents System Freeze)
                        </p>
                        <p className="text-[10px] text-[#78756E]">
                          Caps VRAM queue to 2 frames and yields between frames so your PC stays responsive
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGpuSafeMode((v) => !v)}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border transition-colors shrink-0 cursor-pointer ${
                          gpuSafeMode
                            ? 'bg-[#10B981] text-white border-[#10B981]'
                            : 'bg-white text-[#78756E] border-[#E5E5E0]'
                        }`}
                      >
                        {gpuSafeMode ? 'SAFE ON' : 'MAX SPEED'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E5E0]">
                      <div>
                        <p className="text-xs font-bold text-[#1C1C1C]">
                          High-Bitrate Master Quality (0.5s GOP)
                        </p>
                        <p className="text-[10px] text-[#78756E]">
                          Boosts spec-safe H.264 High-Profile bitrate (+25%) with crisp 0.5s keyframes &amp; Frame-0 VBV priming
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAllIntraMaster((v) => !v)}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border transition-colors shrink-0 cursor-pointer ${
                          allIntraMaster
                            ? 'bg-[#C84B31] text-white border-[#C84B31]'
                            : 'bg-white text-[#78756E] border-[#E5E5E0]'
                        }`}
                      >
                        {allIntraMaster ? 'MASTER ON' : 'STANDARD GOP'}
                      </button>
                    </div>
                  </div>

                  {/* Primary Terracotta CTA: Start Render */}
                  <button
                    type="button"
                    onClick={handleStartRender}
                    className="w-full py-3 px-4 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    Start Render ({exportResolution.toUpperCase()} • {exportFormat.toUpperCase()} •{' '}
                    {exportFps} FPS • {exportDurationSec}s)
                  </button>

                  {/* ======================================================== */}
                  {/* SAFE SEQUENTIAL RENDER QUEUE                             */}
                  {/* ======================================================== */}
                  <div className="pt-3 border-t border-[#E5E5E0] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#1C1C1C]">
                          Render Queue
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-[#F9F8F4] border border-[#E5E5E0] text-[10px] font-bold text-[#52504A]">
                          {activeRenderCount}/1 active
                        </span>
                      </div>
                      {completedRenderCount > 0 && (
                        <button
                          type="button"
                          onClick={handleClearCompletedJobs}
                          className="text-[11px] font-semibold text-[#78756E] hover:text-[#C84B31] cursor-pointer"
                        >
                          Clear Completed
                        </button>
                      )}
                    </div>

                    {renderQueue.length === 0 ? (
                      <div className="py-5 px-4 text-center rounded-xl bg-[#F9F8F4] border border-dashed border-[#E5E5E0] text-xs text-[#78756E]">
                        No render jobs yet. Click <strong>Start Render</strong> to step frames deterministically with WebCodecs.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {renderQueue.map((job) => (
                          <div
                            key={job.id}
                            className="p-3.5 rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] space-y-2.5"
                          >
                            {/* Card Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                {job.status === 'rendering' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C84B31]/15 text-[#C84B31] text-[10px] font-bold uppercase">
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    RENDERING...
                                  </span>
                                )}
                                {job.status === 'queued' && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                                    QUEUED
                                  </span>
                                )}
                                {job.status === 'completed' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#10B981]/15 text-[#059669] text-[10px] font-bold uppercase">
                                    ✓ COMPLETED
                                  </span>
                                )}
                                {job.status === 'failed' && (
                                  <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 text-[10px] font-bold uppercase">
                                    FAILED
                                  </span>
                                )}
                                <span className="font-mono text-[11px] font-bold text-[#1C1C1C]">
                                  {job.id}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded bg-white border border-[#E5E5E0] text-[10px] font-bold text-[#52504A]">
                                  {job.width}×{job.height} • {job.format.toUpperCase()} • {job.fps}fps
                                </span>
                                {job.status === 'rendering' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRenderJob(job)}
                                    title="Cancel Render"
                                    className="p-1 rounded text-[#78756E] hover:text-red-600 cursor-pointer"
                                  >
                                    <StopCircle className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* In-Progress Details */}
                            {(job.status === 'rendering' || job.status === 'queued') && (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] text-[#52504A]">
                                  <span className="font-mono truncate">{job.statusNote}</span>
                                  <span className="font-bold text-[#1C1C1C] shrink-0 ml-2">
                                    {job.progressPct}%
                                  </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-[#E5E5E0] overflow-hidden">
                                  <div
                                    className="h-full bg-[#C84B31] transition-all duration-150"
                                    style={{ width: `${job.progressPct}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Failed Error */}
                            {job.status === 'failed' && (
                              <div className="flex items-center justify-between gap-2 text-xs text-red-700">
                                <span>{job.errorMessage}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRenderJob(job)}
                                  className="text-[11px] font-semibold underline cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            )}

                            {/* Completed Card */}
                            {job.status === 'completed' && job.videoUrl && (
                              <div className="space-y-2.5">
                                <div className="rounded-lg overflow-hidden bg-black border border-black/15">
                                  <video
                                    key={job.videoUrl}
                                    src={job.videoUrl}
                                    poster={job.posterUrl}
                                    controls
                                    loop
                                    playsInline
                                    preload="auto"
                                    className="w-full max-h-56 object-contain"
                                  />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5E5E0] text-[11px] font-semibold text-[#52504A]">
                                      {formatBytes(job.fileSizeBytes || 0)} ({job.totalFrames} frames)
                                    </span>
                                    {typeof job.loopMatchPct === 'number' && (
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                          job.loopMatchPct >= 95
                                            ? 'bg-[#10B981]/12 text-[#059669] border-[#10B981]/30'
                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                        }`}
                                      >
                                        Loop Seam: {job.loopMatchPct}%
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setPreviewModalJob(job)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] cursor-pointer"
                                    >
                                      <Play className="w-3 h-3 text-[#C84B31]" />
                                      Preview Video
                                    </button>
                                    {job.posterUrl && (
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadJobThumbnail(job)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFECE4] border border-[#E5E5E0] text-[11px] font-semibold text-[#1C1C1C] cursor-pointer"
                                      >
                                        <FileImage className="w-3 h-3 text-[#C84B31]" />
                                        Custom Thumbnail
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadJobVideo(job)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C84B31] hover:bg-[#B23E26] text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      Download
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRenderJob(job)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-red-50 border border-[#E5E5E0] text-[11px] font-semibold text-[#78756E] hover:text-red-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* ==================================================================== */}
      {/* IN-PAGE VIDEO PREVIEW MODAL                                          */}
      {/* ==================================================================== */}
      {previewModalJob && previewModalJob.videoUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewModalJob(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E5E5E0] max-w-4xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E5E5E0] flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-[#10B981]/15 text-[#059669] text-[10px] font-bold">
                  RENDERED VIDEO
                </span>
                <span className="text-xs font-mono font-bold text-[#1C1C1C] truncate">
                  {previewModalJob.id} • {previewModalJob.width}×{previewModalJob.height}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalJob(null)}
                className="p-1.5 rounded-lg hover:bg-[#F9F8F4] text-[#52504A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center p-2">
              <video
                key={previewModalJob.videoUrl}
                src={previewModalJob.videoUrl}
                poster={previewModalJob.posterUrl}
                controls
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                className="max-h-[72vh] w-full object-contain"
              />
            </div>
            <div className="px-4 py-3 bg-[#FAF9F6] border-t border-[#E5E5E0] flex items-center justify-between gap-2">
              <span className="text-xs text-[#78756E]">
                {formatBytes(previewModalJob.fileSizeBytes || 0)} • {previewModalJob.totalFrames}{' '}
                frames • {previewModalJob.format.toUpperCase()} ({previewModalJob.fps} FPS)
              </span>
              <button
                type="button"
                onClick={() => handleDownloadJobVideo(previewModalJob)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C84B31] hover:bg-[#B23E26] text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Video
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// ============================================================================
// MOTION SAJID v2.0 — HARDWARE MACHINE CODE, AUTH, ACTIVATION & OWNER ADMIN
// ============================================================================

type ApprovalStatus = 'pending' | 'approved' | 'disapproved';

interface RegisteredUserRecord {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  passwordHash?: string;
  licenseKey: string;
  status: ApprovalStatus;
  createdAt: string;
  machineCode?: string;
}

interface DeviceActivationRecord {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  machineCode: string;
  status: ApprovalStatus;
  createdAt: string;
}

interface OwnerConfig {
  ownerName: string;
  ownerWhatsapp: string;
}

interface DemoDbState {
  users: RegisteredUserRecord[];
  devices: DeviceActivationRecord[];
  ownerConfig: OwnerConfig;
}

const V2_STORAGE_KEYS = {
  DEMO_DB: 'motion_sajid_v2_demo_db',
};

const DEFAULT_OWNER_CONFIG: OwnerConfig = {
  ownerName: 'Sajid',
  ownerWhatsapp: '+88016502012472',
};

/**
 * Deterministic Hardware Machine Code Generator (MS-USER-XXXXXXXX)
 * Uses strictly hardware/GPU/OS invariants (never IP, cookies, or localStorage)
 * so the exact same Machine Code is produced across VPNs and Incognito tabs!
 */
async function generateHardwareMachineCode(): Promise<string> {
  const signals: string[] = [];
  try {
    signals.push(`cores:${navigator.hardwareConcurrency || 0}`);
    signals.push(`mem:${(navigator as unknown as { deviceMemory?: number }).deviceMemory || 0}`);
    signals.push(`plat:${navigator.platform || ''}`);
    signals.push(`scr:${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`);
    signals.push(`dpr:${Math.round((window.devicePixelRatio || 1) * 100)}`);
    signals.push(`touch:${navigator.maxTouchPoints || 0}`);
  } catch {
    // ignore
  }

  // WebGL GPU Vendor & Renderer (hardware invariant)
  try {
    const glCanvas = document.createElement('canvas');
    const gl =
      (glCanvas.getContext('webgl') ||
        glCanvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        signals.push(`gpuV:${gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || ''}`);
        signals.push(`gpuR:${gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || ''}`);
      }
      signals.push(`glMaxTex:${gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0}`);
    }
  } catch {
    // ignore
  }

  // Canvas 2D GPU font & geometry rasterization signature
  try {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 48;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0B0F19';
      ctx.fillRect(0, 0, 240, 48);
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = '#C84B31';
      ctx.fillText('MotionSajid-HW-v2', 10, 28);
      ctx.strokeStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(200, 24, 14, 0, Math.PI * 1.5);
      ctx.stroke();
      signals.push(`c2d:${c.toDataURL().slice(-64)}`);
    }
  } catch {
    // ignore
  }

  const raw = signals.join('|');
  try {
    if (window.crypto?.subtle) {
      const data = new TextEncoder().encode(raw);
      const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      return `MS-USER-${hex.slice(0, 8)}`;
    }
  } catch {
    // fallback hash
  }

  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `MS-USER-${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

function generateLicenseKey(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'MS-KEY-';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function loadDemoDb(): DemoDbState {
  return safeLoadStorage<DemoDbState>(V2_STORAGE_KEYS.DEMO_DB, {
    users: [],
    devices: [],
    ownerConfig: DEFAULT_OWNER_CONFIG,
  });
}

function saveDemoDb(db: DemoDbState): void {
  safeSaveStorage(V2_STORAGE_KEYS.DEMO_DB, db);
}

/**
 * Hybrid Backend Client:
 * Calls real `/api/*` backend when deployed (Vercel + Supabase or Local Node/Express server),
 * and transparently falls back to in-browser Demo Backend when previewed standalone in Canvas.
 */
async function backendFetch<T>(
  endpoint: string,
  options: RequestInit,
  demoFallback: () => T
): Promise<{ data: T; mode: 'live' | 'demo' }> {
  try {
    const res = await fetch(endpoint, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { data: demoFallback(), mode: 'demo' };
    }
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error || `HTTP ${res.status}`);
    }
    return { data: json as T, mode: 'live' };
  } catch (err) {
    // If real backend returned an application error (like invalid password / pending approval), rethrow it!
    if (
      err instanceof Error &&
      !/Failed to fetch|NetworkError|Load failed|SyntaxError/i.test(err.message)
    ) {
      throw err;
    }
    return { data: demoFallback(), mode: 'demo' };
  }
}

export default function App() {
  const [view, setView] = useState<'landing' | 'studio' | 'admin'>(() => {
    try {
      if (window.location.hash.toLowerCase().includes('/sajidadmin')) return 'admin';
    } catch {
      // ignore
    }
    return 'landing';
  });

  const [machineCode, setMachineCode] = useState<string>('MS-USER-LOADING');
  const [deviceStatus, setDeviceStatus] = useState<'checking' | 'approved' | 'pending' | 'unregistered'>('checking');
  const [ownerConfig, setOwnerConfig] = useState<OwnerConfig>(() => loadDemoDb().ownerConfig);
  const [backendMode, setBackendMode] = useState<'live' | 'demo'>('demo');

  // Logged-in user session (in-memory only; production persists via HttpOnly cookie)
  const [userSession, setUserSession] = useState<{
    name: string;
    email: string;
    via: 'login' | 'device';
  } | null>(null);

  // Auth / Activation Modal State
  const [activeModal, setActiveModal] = useState<null | 'login' | 'register' | 'activate'>(null);
  const [modalNotice, setModalNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [modalBusy, setModalBusy] = useState(false);

  // Login Form
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register Form
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('');

  // Device Activation Form
  const [actName, setActName] = useState('');
  const [actEmail, setActEmail] = useState('');
  const [actWhatsapp, setActWhatsapp] = useState('');
  const [copiedMachineCode, setCopiedMachineCode] = useState(false);

  // Owner Admin Portal State (in-memory auth flag; production persists via HttpOnly cookie)
  const [adminAuthed, setAdminAuthed] = useState<boolean>(false);
  const [adminUserInput, setAdminUserInput] = useState('');
  const [adminPassInput, setAdminPassInput] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminTab, setAdminTab] = useState<'users' | 'devices' | 'assign'>('users');
  const [adminUsers, setAdminUsers] = useState<RegisteredUserRecord[]>([]);
  const [adminDevices, setAdminDevices] = useState<DeviceActivationRecord[]>([]);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  // Assign New User / Device Form (Admin)
  const [assignName, setAssignName] = useState('');
  const [assignEmail, setAssignEmail] = useState('');
  const [assignPassword, setAssignPassword] = useState('');
  const [assignWhatsapp, setAssignWhatsapp] = useState('');
  const [assignMachineCode, setAssignMachineCode] = useState('');
  const [ownerNameDraft, setOwnerNameDraft] = useState(ownerConfig.ownerName);
  const [ownerWaDraft, setOwnerWaDraft] = useState(ownerConfig.ownerWhatsapp);

  // Listen to hash changes for `#/admin`
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash.toLowerCase().includes('/sajidadmin')) setView('admin');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Compute Hardware Machine Code once on mount and check approval status
  const checkDeviceApproval = useCallback(async (code: string) => {
    if (!code || code === 'MS-USER-LOADING') return 'unregistered' as const;
    try {
      const { data, mode } = await backendFetch<{
        status: 'approved' | 'pending' | 'disapproved' | 'unregistered';
        name?: string;
        ownerConfig?: OwnerConfig;
      }>(
        `/api/device/status?machineCode=${encodeURIComponent(code)}`,
        { method: 'GET' },
        () => {
          const db = loadDemoDb();
          const dev = db.devices.find((d) => d.machineCode === code);
          const usr = db.users.find((u) => u.machineCode === code && u.status === 'approved');
          if (usr) return { status: 'approved', name: usr.name, ownerConfig: db.ownerConfig };
          if (!dev) return { status: 'unregistered', ownerConfig: db.ownerConfig };
          return { status: dev.status, name: dev.name, ownerConfig: db.ownerConfig };
        }
      );
      setBackendMode(mode);
      if (data.ownerConfig) {
        setOwnerConfig(data.ownerConfig);
        setOwnerNameDraft(data.ownerConfig.ownerName);
        setOwnerWaDraft(data.ownerConfig.ownerWhatsapp);
      }
      if (data.status === 'approved') {
        setDeviceStatus('approved');
        return 'approved' as const;
      }
      setDeviceStatus(data.status === 'pending' ? 'pending' : 'unregistered');
      return data.status;
    } catch {
      setDeviceStatus('unregistered');
      return 'unregistered' as const;
    }
  }, []);

  useEffect(() => {
    generateHardwareMachineCode().then((code) => {
      setMachineCode(code);
      checkDeviceApproval(code);
    });
    // Check existing HttpOnly session cookies on live backend
    fetch('/api/auth/me', { method: 'GET' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated && d?.user) {
          setUserSession({ name: d.user.name, email: d.user.email, via: 'login' });
        }
      })
      .catch(() => {});
    fetch('/api/admin/me', { method: 'GET' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated) setAdminAuthed(true);
      })
      .catch(() => {});
  }, [checkDeviceApproval]);

  // Load Admin Data when logged into Owner Admin Panel
  const loadAdminData = useCallback(async () => {
    setAdminBusy(true);
    try {
      const { data, mode } = await backendFetch<{
        users: RegisteredUserRecord[];
        devices: DeviceActivationRecord[];
        ownerConfig?: OwnerConfig;
      }>(
        '/api/admin/overview',
        {
          method: 'GET',
        },
        () => {
          const db = loadDemoDb();
          return { users: db.users, devices: db.devices, ownerConfig: db.ownerConfig };
        }
      );
      setBackendMode(mode);
      setAdminUsers(data.users || []);
      setAdminDevices(data.devices || []);
      if (data.ownerConfig) {
        setOwnerConfig(data.ownerConfig);
        setOwnerNameDraft(data.ownerConfig.ownerName);
        setOwnerWaDraft(data.ownerConfig.ownerWhatsapp);
      }
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to load admin records.');
    } finally {
      setAdminBusy(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'admin' && adminAuthed) {
      loadAdminData();
    }
  }, [view, adminAuthed, loadAdminData]);

  // ==========================================================================
  // LAUNCH APP HANDLER (Auto-opens Studio if logged in OR device approved!)
  // ==========================================================================
  const handleLaunchApp = async () => {
    if (userSession) {
      setView('studio');
      return;
    }
    const latest = await checkDeviceApproval(machineCode);
    if (latest === 'approved') {
      const sess = {
        name: `Device ${machineCode.slice(-6)}`,
        email: '',
        via: 'device' as const,
      };
      setUserSession(sess);
      setView('studio');
      return;
    }
    setModalNotice(
      latest === 'pending'
        ? {
            type: 'info',
            text: `Machine Code ${machineCode} is pending owner approval. Once approved, Launch App opens automatically without login.`,
          }
        : null
    );
    setActiveModal('activate');
  };

  // ==========================================================================
  // MODAL 1: LOGIN SUBMIT
  // ==========================================================================
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim()) {
      setModalNotice({ type: 'error', text: 'Please enter your Email Address or License Key.' });
      return;
    }
    setModalBusy(true);
    setModalNotice(null);
    try {
      const { data } = await backendFetch<{
        token: string;
        user: { name: string; email: string };
      }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            identifier: loginIdentifier.trim(),
            password: loginPassword,
            machineCode,
          }),
        },
        () => {
          const db = loadDemoDb();
          const idLower = loginIdentifier.trim().toLowerCase();
          const found = db.users.find(
            (u) =>
              u.email.toLowerCase() === idLower ||
              u.licenseKey.toLowerCase() === idLower
          );
          if (!found) {
            throw new Error('Account or License Key not found. Please register first.');
          }
          if (found.status === 'pending') {
            throw new Error('Your registration is held in the backend pending owner approval.');
          }
          if (found.status === 'disapproved') {
            throw new Error('Your access has been disapproved/revoked by the administrator.');
          }
          const isKeyLogin = found.licenseKey.toLowerCase() === idLower;
          if (!isKeyLogin && found.passwordHash !== loginPassword) {
            throw new Error('Incorrect password. Please try again.');
          }
          return {
            token: `demo-jwt-${found.id}`,
            user: { name: found.name, email: found.email },
          };
        }
      );

      const sess = {
        name: data.user.name,
        email: data.user.email,
        via: 'login' as const,
      };
      setUserSession(sess);
      setActiveModal(null);
      setView('studio');
    } catch (err) {
      setModalNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Login failed.',
      });
    } finally {
      setModalBusy(false);
    }
  };

  // ==========================================================================
  // MODAL 2: REGISTER SUBMIT (HELD IN BACKEND PENDING OWNER APPROVAL)
  // ==========================================================================
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || !regWhatsapp.trim() || regPassword.length < 6) {
      setModalNotice({
        type: 'error',
        text: 'Please fill Name, Email, WhatsApp Number, and a Password (min 6 characters).',
      });
      return;
    }
    setModalBusy(true);
    setModalNotice(null);
    try {
      await backendFetch<{ ok: boolean; message: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            name: regName.trim(),
            email: regEmail.trim(),
            password: regPassword,
            whatsapp: regWhatsapp.trim(),
            machineCode,
          }),
        },
        () => {
          const db = loadDemoDb();
          if (db.users.some((u) => u.email.toLowerCase() === regEmail.trim().toLowerCase())) {
            throw new Error('This email is already registered.');
          }
          const rec: RegisteredUserRecord = {
            id: `usr-${Date.now()}`,
            name: regName.trim(),
            email: regEmail.trim(),
            whatsapp: regWhatsapp.trim(),
            passwordHash: regPassword,
            licenseKey: generateLicenseKey(),
            status: 'pending',
            createdAt: new Date().toISOString(),
            machineCode,
          };
          db.users.unshift(rec);
          saveDemoDb(db);
          return { ok: true, message: 'Registration held pending approval.' };
        }
      );

      setModalNotice({
        type: 'success',
        text: 'Registration submitted! Your account is now held in the backend until approved by the owner.',
      });
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegWhatsapp('');
    } catch (err) {
      setModalNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Registration failed.',
      });
    } finally {
      setModalBusy(false);
    }
  };

  // ==========================================================================
  // MODAL 3: DEVICE ACTIVATION + WHATSAPP AUTO-FILL + BACKEND SAVE
  // ==========================================================================
  const handleDeviceActivationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actName.trim() || !actEmail.trim() || !actWhatsapp.trim()) {
      setModalNotice({
        type: 'error',
        text: 'Please fill in Your Name, Email Address, and WhatsApp Number.',
      });
      return;
    }
    setModalBusy(true);
    setModalNotice(null);
    try {
      await backendFetch<{ ok: boolean; ownerConfig?: OwnerConfig }>(
        '/api/device/request',
        {
          method: 'POST',
          body: JSON.stringify({
            name: actName.trim(),
            email: actEmail.trim(),
            whatsapp: actWhatsapp.trim(),
            machineCode,
          }),
        },
        () => {
          const db = loadDemoDb();
          const existingIdx = db.devices.findIndex((d) => d.machineCode === machineCode);
          const rec: DeviceActivationRecord = {
            id: `dev-${Date.now()}`,
            name: actName.trim(),
            email: actEmail.trim(),
            whatsapp: actWhatsapp.trim(),
            machineCode,
            status: existingIdx >= 0 ? db.devices[existingIdx].status : 'pending',
            createdAt: new Date().toISOString(),
          };
          if (existingIdx >= 0) db.devices[existingIdx] = rec;
          else db.devices.unshift(rec);
          saveDemoDb(db);
          return { ok: true, ownerConfig: db.ownerConfig };
        }
      );

      setDeviceStatus('pending');

      // Open WhatsApp with auto-filled commercial license request message
      const cleanOwnerPhone = ownerConfig.ownerWhatsapp.replace(/[^0-9]/g, '');
      const waMessage = `Hello ${ownerConfig.ownerName} 👋\n\nI would like to request a Motion Sajid Commercial License Key!\n\n👤 Name: ${actName.trim()}\n📧 Email: ${actEmail.trim()}\n📱 WhatsApp: ${actWhatsapp.trim()}\n💻 Machine Code: ${machineCode}`;
      const waUrl = `https://wa.me/${cleanOwnerPhone}?text=${encodeURIComponent(waMessage)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');

      setModalNotice({
        type: 'success',
        text: 'Request saved to backend & WhatsApp opened! Once the owner approves your Machine Code, click Launch App to enter without login.',
      });
    } catch (err) {
      setModalNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Activation request failed.',
      });
    } finally {
      setModalBusy(false);
    }
  };

  // ==========================================================================
  // OWNER ADMIN ACTIONS
  // ==========================================================================
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setAdminBusy(true);
    try {
      // Production & local server verify credentials strictly server-side via .env & set HttpOnly cookie
      const res = await fetch('/api/admin/login', {
        method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: adminUserInput.trim(), password: adminPassInput }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || 'Invalid owner credentials.');
        setAdminAuthed(true);
        setAdminPassInput('');
        await loadAdminData();
        return;
      }
      throw new Error(`Backend API returned HTTP ${res.status} (non-JSON). Ensure api/index.js is deployed on Vercel/Netlify or run npm run dev locally.`);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Owner login failed.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminUpdateUser = async (id: string, status: ApprovalStatus | 'delete') => {
    if (!adminAuthed) return;
    try {
      await backendFetch(
        `/api/admin/users/${encodeURIComponent(id)}`,
        {
          method: status === 'delete' ? 'DELETE' : 'PATCH',
          body: status === 'delete' ? undefined : JSON.stringify({ status }),
        },
        () => {
          const db = loadDemoDb();
          if (status === 'delete') {
            db.users = db.users.filter((u) => u.id !== id);
          } else {
            db.users = db.users.map((u) => (u.id === id ? { ...u, status } : u));
          }
          saveDemoDb(db);
          return { ok: true };
        }
      );
      setAdminToast(`User ${status === 'delete' ? 'deleted' : `marked ${status}`}.`);
      await loadAdminData();
    } catch (err) {
      setAdminToast(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleAdminUpdateDevice = async (id: string, status: ApprovalStatus | 'delete') => {
    if (!adminAuthed) return;
    try {
      await backendFetch(
        `/api/admin/devices/${encodeURIComponent(id)}`,
        {
          method: status === 'delete' ? 'DELETE' : 'PATCH',
          body: status === 'delete' ? undefined : JSON.stringify({ status }),
        },
        () => {
          const db = loadDemoDb();
          if (status === 'delete') {
            db.devices = db.devices.filter((d) => d.id !== id);
          } else {
            db.devices = db.devices.map((d) => (d.id === id ? { ...d, status } : d));
          }
          saveDemoDb(db);
          return { ok: true };
        }
      );
      setAdminToast(`Device ${status === 'delete' ? 'deleted' : `marked ${status}`}.`);
      await loadAdminData();
      await checkDeviceApproval(machineCode);
    } catch (err) {
      setAdminToast(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleAdminAssignUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthed || !assignName.trim() || !assignEmail.trim() || assignPassword.length < 6) {
      setAdminToast('Enter Name, Email, and Password (min 6 chars) to assign a user.');
      return;
    }
    try {
      await backendFetch(
        '/api/admin/assign',
        {
          method: 'POST',
          body: JSON.stringify({
            name: assignName.trim(),
            email: assignEmail.trim(),
            password: assignPassword,
            whatsapp: assignWhatsapp.trim(),
            machineCode: assignMachineCode.trim() || undefined,
          }),
        },
        () => {
          const db = loadDemoDb();
          const newUser: RegisteredUserRecord = {
            id: `usr-${Date.now()}`,
            name: assignName.trim(),
            email: assignEmail.trim(),
            whatsapp: assignWhatsapp.trim(),
            passwordHash: assignPassword,
            licenseKey: generateLicenseKey(),
            status: 'approved',
            createdAt: new Date().toISOString(),
            machineCode: assignMachineCode.trim() || undefined,
          };
          db.users.unshift(newUser);
          if (assignMachineCode.trim()) {
            db.devices.unshift({
              id: `dev-${Date.now()}`,
              name: assignName.trim(),
              email: assignEmail.trim(),
              whatsapp: assignWhatsapp.trim(),
              machineCode: assignMachineCode.trim(),
              status: 'approved',
              createdAt: new Date().toISOString(),
            });
          }
          saveDemoDb(db);
          return { ok: true };
        }
      );
      setAssignName('');
      setAssignEmail('');
      setAssignPassword('');
      setAssignWhatsapp('');
      setAssignMachineCode('');
      setAdminToast('New user assigned & approved immediately!');
      await loadAdminData();
      await checkDeviceApproval(machineCode);
    } catch (err) {
      setAdminToast(err instanceof Error ? err.message : 'Assign failed.');
    }
  };

  const handleSaveOwnerConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthed) return;
    const updated: OwnerConfig = {
      ownerName: ownerNameDraft.trim() || 'Sajid',
      ownerWhatsapp: ownerWaDraft.trim() || '+88016502012472',
    };
    await backendFetch(
      '/api/admin/config',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(updated),
      },
      () => {
        const db = loadDemoDb();
        db.ownerConfig = updated;
        saveDemoDb(db);
        return { ok: true };
      }
    );
    setOwnerConfig(updated);
    setAdminToast('Owner WhatsApp settings saved!');
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setUserSession(null);
    setView('landing');
  };

  // ==========================================================================
  // VIEW 1: STUDIO APP (UNLOCKED)
  // ==========================================================================
  if (view === 'studio') {
    return (
      <StudioApp
        userLabel={userSession?.name || `Approved Device`}
        onLogout={handleLogout}
      />
    );
  }

  // ==========================================================================
  // VIEW 2: UNIQUE OWNER ADMIN PORTAL (#/admin)
  // ==========================================================================
  if (view === 'admin') {
    const pendingUsers = adminUsers.filter((u) => u.status === 'pending').length;
    const pendingDevices = adminDevices.filter((d) => d.status === 'pending').length;

    return (
      <div className="min-h-screen bg-[#0B0F19] text-white font-sans antialiased">
        <header className="border-b border-white/10 bg-[#0F1629]/90 backdrop-blur sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#C84B31] text-white font-black flex items-center justify-center">
                M
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-bold flex items-center gap-2">
                  Motion Sajid — Owner Control Center
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/30">
                    {backendMode === 'live' ? 'Live DB' : 'Local Preview DB'}
                  </span>
                </h1>
                <p className="text-[11px] text-slate-400">
                  Approve users, authorize hardware Machine Codes &amp; assign licenses
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.location.hash = '';
                  setView('landing');
                }}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
              >
                Back to Site
              </button>
              {adminAuthed && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await fetch('/api/admin/logout', { method: 'POST' });
                    } catch {}
                    setAdminAuthed(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-semibold cursor-pointer"
                >
                  Lock Admin
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          {!adminAuthed ? (
            <div className="max-w-md mx-auto bg-[#111827] border border-white/10 rounded-2xl p-6 shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#C84B31] text-white flex items-center justify-center shadow-lg">
                <Crown className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-center">Owner Admin Login</h2>
              <p className="text-xs text-slate-400 text-center mt-1 mb-5">
                Restricted control panel for Motion Sajid license &amp; device approvals
              </p>

              {adminError && (
                <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200">
                  {adminError}
                </div>
              )}

              <form onSubmit={handleAdminLogin} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Owner Username
                  </label>
                  <input
                    type="text"
                    required
                    value={adminUserInput}
                    onChange={(e) => setAdminUserInput(e.target.value)}
                    placeholder="Enter owner username"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-sm text-white focus:outline-none focus:border-[#C84B31]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Owner Password
                  </label>
                  <input
                    type="password"
                    required
                    value={adminPassInput}
                    onChange={(e) => setAdminPassInput(e.target.value)}
                    placeholder="Enter owner password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-sm text-white focus:outline-none focus:border-[#C84B31]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adminBusy}
                  className="w-full py-2.5 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  {adminBusy ? 'Verifying...' : 'Unlock Owner Control Center'}
                </button>
              </form>

            </div>
          ) : (
            <div className="space-y-5">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-[#111827] border border-white/10">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Pending Users</p>
                  <p className="text-2xl font-black text-amber-400 mt-1">{pendingUsers}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#111827] border border-white/10">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Pending Devices</p>
                  <p className="text-2xl font-black text-[#C84B31] mt-1">{pendingDevices}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#111827] border border-white/10">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Approved Users</p>
                  <p className="text-2xl font-black text-[#10B981] mt-1">
                    {adminUsers.filter((u) => u.status === 'approved').length}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#111827] border border-white/10">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Approved PCs</p>
                  <p className="text-2xl font-black text-sky-400 mt-1">
                    {adminDevices.filter((d) => d.status === 'approved').length}
                  </p>
                </div>
              </div>

              {adminToast && (
                <div className="px-4 py-2.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 text-xs text-[#6EE7B7] flex items-center justify-between">
                  <span>{adminToast}</span>
                  <button
                    type="button"
                    onClick={() => setAdminToast(null)}
                    className="text-white/60 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-[#111827] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setAdminTab('users')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      adminTab === 'users' ? 'bg-[#C84B31] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    Registered Users ({adminUsers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('devices')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      adminTab === 'devices' ? 'bg-[#C84B31] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    Device Activations ({adminDevices.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('assign')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      adminTab === 'assign' ? 'bg-[#C84B31] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Assign New User &amp; Settings
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => loadAdminData()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${adminBusy ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {/* TAB 1: REGISTERED USERS */}
              {adminTab === 'users' && (
                <div className="bg-[#111827] border border-white/10 rounded-2xl overflow-hidden">
                  {adminUsers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No registration requests yet. When users register, their records are held here for your approval.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {adminUsers.map((u) => (
                        <div
                          key={u.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-white">{u.name}</span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  u.status === 'approved'
                                    ? 'bg-[#10B981]/20 text-[#34D399]'
                                    : u.status === 'disapproved'
                                    ? 'bg-red-500/20 text-red-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {u.status}
                              </span>
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/5 text-sky-300 border border-white/10">
                                {u.licenseKey}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">
                              {u.email} • WhatsApp: {u.whatsapp}
                              {u.machineCode ? ` • PC: ${u.machineCode}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAdminUpdateUser(u.id, 'approved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminUpdateUser(u.id, 'disapproved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              Disapprove
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminUpdateUser(u.id, 'delete')}
                              className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: DEVICE ACTIVATIONS (WHATSAPP REQUESTS) */}
              {adminTab === 'devices' && (
                <div className="bg-[#111827] border border-white/10 rounded-2xl overflow-hidden">
                  {adminDevices.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No device activation requests yet. Requests appear here immediately when someone clicks &quot;Register &amp; Request License via WhatsApp&quot;.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {adminDevices.map((d) => (
                        <div
                          key={d.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#C84B31]/20 text-[#FCA5A5] border border-[#C84B31]/30">
                                {d.machineCode}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  d.status === 'approved'
                                    ? 'bg-[#10B981]/20 text-[#34D399]'
                                    : d.status === 'disapproved'
                                    ? 'bg-red-500/20 text-red-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {d.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 font-semibold">{d.name}</p>
                            <p className="text-xs text-slate-400">
                              {d.email} • WhatsApp: {d.whatsapp}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAdminUpdateDevice(d.id, 'approved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Approve Device
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminUpdateDevice(d.id, 'disapproved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              Revoke
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminUpdateDevice(d.id, 'delete')}
                              className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ASSIGN NEW USER & OWNER WHATSAPP CONFIG */}
              {adminTab === 'assign' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <form
                    onSubmit={handleAdminAssignUser}
                    className="p-5 rounded-2xl bg-[#111827] border border-white/10 space-y-3"
                  >
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#10B981]" />
                      Assign &amp; Pre-Approve New User
                    </h3>
                    <input
                      type="text"
                      required
                      value={assignName}
                      onChange={(e) => setAssignName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="email"
                      required
                      value={assignEmail}
                      onChange={(e) => setAssignEmail(e.target.value)}
                      placeholder="Email Address"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="password"
                      required
                      value={assignPassword}
                      onChange={(e) => setAssignPassword(e.target.value)}
                      placeholder="Initial Password (min 6 chars)"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={assignWhatsapp}
                      onChange={(e) => setAssignWhatsapp(e.target.value)}
                      placeholder="WhatsApp Number (+8801...)"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={assignMachineCode}
                      onChange={(e) => setAssignMachineCode(e.target.value)}
                      placeholder={`Optional Machine Code (this PC: ${machineCode})`}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs font-mono text-white"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold cursor-pointer"
                    >
                      Create &amp; Approve User Immediately
                    </button>
                  </form>

                  <form
                    onSubmit={handleSaveOwnerConfig}
                    className="p-5 rounded-2xl bg-[#111827] border border-white/10 space-y-3 h-fit"
                  >
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <Settings className="w-4 h-4 text-[#C84B31]" />
                      Owner WhatsApp Settings (Activation Auto-Fill)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      When a user clicks &quot;Register &amp; Request License via WhatsApp&quot;, their message is addressed to this name and number.
                    </p>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Owner Display Name
                      </label>
                      <input
                        type="text"
                        value={ownerNameDraft}
                        onChange={(e) => setOwnerNameDraft(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Owner WhatsApp Number (with country code)
                      </label>
                      <input
                        type="text"
                        value={ownerWaDraft}
                        onChange={(e) => setOwnerWaDraft(e.target.value)}
                        placeholder="+8801XXXXXXXXX"
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-xs font-mono text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] text-white text-xs font-bold cursor-pointer"
                    >
                      Save WhatsApp Settings
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==========================================================================
  // VIEW 3: BEFORE-LOGIN LANDING PAGE (DISTINCT MIDNIGHT-OBSIDIAN + EMERALD THEME)
  // ==========================================================================
  return (
    <div className="min-h-screen bg-[#090D16] text-white font-sans antialiased selection:bg-[#10B981]/30">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-[#090D16]/85 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C84B31] to-[#EA580C] text-white font-black text-lg flex items-center justify-center shadow-lg shadow-[#C84B31]/25">
              M
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight block leading-none">
                Motion Sajid
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
                Vector HTML5 Studio v2.0
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-white transition-colors">
              How It Works
            </a>
            <a href="#licensing" className="hover:text-white transition-colors">
              License &amp; Access
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setModalNotice(null);
                setActiveModal('login');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-sky-400" />
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setModalNotice(null);
                setActiveModal('register');
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
              Register
            </button>
            <button
              type="button"
              onClick={handleLaunchApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] hover:opacity-95 text-[#06101B] text-xs font-extrabold shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
              Launch App
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(14,165,233,0.12),transparent_50%)]" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-emerald-300 mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Hardware-Locked Commercial License • Deterministic 4K 60FPS WebCodecs Engine
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] max-w-4xl mx-auto">
            Turn Images &amp; Prompts into{' '}
            <span className="bg-gradient-to-r from-emerald-400 via-sky-400 to-[#C84B31] bg-clip-text text-transparent">
              4K Vector HTML5 Motion
            </span>
          </h1>

          <p className="mt-5 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Motion Sajid synthesizes real SVG paths, Canvas 3D projections, and mathematical
            seamless loops—rendered frame-by-frame locally at 1080p &amp; 4K UHD with zero
            watermarks, live Chroma Keying, and Microstock SEO automation.
          </p>

          {/* Primary Action Bar */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleLaunchApp}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#0EA5E9] hover:opacity-95 text-[#06101B] text-sm font-extrabold shadow-xl shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              {deviceStatus === 'approved' ? 'Launch App (Device Approved)' : 'Launch App'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setModalNotice(null);
                setActiveModal('register');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-400" />
              Register for License
            </button>
            <button
              type="button"
              onClick={() => {
                setModalNotice(null);
                setActiveModal('login');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#111827] hover:bg-[#1E293B] border border-white/10 text-slate-200 text-sm font-bold transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-sky-400" />
              Log In
            </button>
          </div>

          {/* Hardware Machine Code Pill */}
          <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#111827]/90 border border-white/10 text-xs">
            <Fingerprint className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-400">Your Device ID:</span>
            <span className="font-mono font-bold text-white">{machineCode}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                deviceStatus === 'approved'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : deviceStatus === 'pending'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {deviceStatus === 'approved'
                ? 'Authorized — No Login Needed'
                : deviceStatus === 'pending'
                ? 'Pending Approval'
                : 'Locked'}
            </span>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="py-16 border-t border-white/10 bg-[#0D1322]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-400">
              Built for Microstock &amp; Motion Designers
            </p>
            <h2 className="text-2xl sm:text-3xl font-black mt-2">
              Everything You Need to Produce &amp; Sell 4K Loops
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Sparkles,
                title: 'Image-to-Vector Motion AI',
                desc: 'Upload any reference graphic and convert it into clean, editable SVG/Canvas/CSS vector motion using Gemini or Claude.',
              },
              {
                icon: Film,
                title: 'Deterministic 4K WebCodecs Render',
                desc: 'Steps every frame with a virtual clock and HiDPI supersampling so exports match your live preview 1:1 in MP4, MOV, or WebM.',
              },
              {
                icon: RefreshCw,
                title: 'Harmonic Loop Equalizer',
                desc: 'Automatically harmonizes CSS, SVG, and JS cycles for seamless 6s, 8s, 12s, and 16s stock loops with Loop Seam % verification.',
              },
              {
                icon: Palette,
                title: 'Live Chroma & Speed Studio',
                desc: 'Swap green/blue/magenta chroma keys, remap vector gradients, scale speed 0.25x–3x, and burn custom watermarks live.',
              },
              {
                icon: Tag,
                title: 'Microstock SEO Metadata Expert',
                desc: 'Generate Adobe Stock, Shutterstock, and Pond5 titles, descriptions, and 25–50 tags on demand with token-saving Active/Inactive control.',
              },
              {
                icon: ShieldCheck,
                title: 'Hardware-Locked Licensing',
                desc: 'Each device receives an immutable hardware Machine Code across VPN and Incognito tabs with instant WhatsApp activation.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-5 rounded-2xl bg-[#111827] border border-white/10 hover:border-emerald-500/40 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-3.5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{feat.title}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3-Step Access Workflow */}
      <section id="workflow" className="py-16 border-t border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-black">How Device Activation Works</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-2">
              Two ways to unlock: direct Email/License Login or 1-click Hardware Device Approval
            </p>
          </div>
          <div id="licensing" className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                title: 'Automatic Machine Code',
                desc: 'Motion Sajid fingerprints your hardware GPU/CPU to issue one permanent Machine Code per PC—unchanged even behind VPN or Incognito.',
              },
              {
                step: '02',
                title: 'Request via WhatsApp or Register',
                desc: 'Submit your details to hold your request in the backend and auto-fill a WhatsApp activation message directly to the owner.',
              },
              {
                step: '03',
                title: 'Instant Passwordless Launch',
                desc: 'Once the owner approves your Machine Code in the Admin Panel, clicking Launch App opens the full studio immediately without login.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-2xl bg-[#111827] border border-white/10"
              >
                <span className="text-xs font-mono font-black text-emerald-400">STEP {item.step}</span>
                <h3 className="text-base font-bold mt-2">{item.title}</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 bg-[#070A12]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Motion Sajid Studio v2.0 • Commercial Software</span>
          <span className="text-slate-600">All Rights Reserved</span>
        </div>
      </footer>

      {/* ==================================================================== */}
      {/* MODAL 1: MOTION SAJID LOGIN                                          */}
      {/* ==================================================================== */}
      {activeModal === 'login' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="relative w-full max-w-md bg-[#F9F8F4] text-[#1C1C1C] rounded-3xl p-7 shadow-2xl border border-[#E5E5E0]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-[#78756E] hover:text-[#1C1C1C] hover:bg-black/5 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#C84B31] text-white font-black text-2xl flex items-center justify-center shadow-md">
              M
            </div>
            <h2 className="text-2xl font-black text-center tracking-tight">Motion Sajid Login</h2>
            <p className="text-xs text-[#6B6B65] text-center mt-1 mb-6">
              Log in with your registered Email &amp; Password or License Key
            </p>

            {modalNotice && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs font-medium border ${
                  modalNotice.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : modalNotice.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {modalNotice.text}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1.5">
                  EMAIL ADDRESS / LICENSE KEY
                </label>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="e.g. john@example.com or MS-KEY-XXXXXXXX"
                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] placeholder:text-[#9A978F] focus:outline-none focus:border-[#C84B31]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B6B65]">
                    PASSWORD
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setModalNotice({
                        type: 'info',
                        text: `Contact ${ownerConfig.ownerName} on WhatsApp (${ownerConfig.ownerWhatsapp}) to reset your password or license key.`,
                      })
                    }
                    className="text-xs font-semibold text-[#C84B31] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] placeholder:text-[#9A978F] focus:outline-none focus:border-[#C84B31]"
                />
              </div>

              <button
                type="submit"
                disabled={modalBusy}
                className="w-full py-3.5 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] disabled:opacity-50 text-white text-sm font-bold shadow-md transition-colors cursor-pointer"
              >
                {modalBusy ? 'Verifying...' : 'Log In & Access App'}
              </button>
            </form>

            <p className="text-xs text-[#6B6B65] text-center mt-5">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setModalNotice(null);
                  setActiveModal('register');
                }}
                className="font-bold text-[#C84B31] hover:underline cursor-pointer"
              >
                Register here
              </button>
            </p>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: REGISTER FOR MOTION SAJID                                   */}
      {/* ==================================================================== */}
      {activeModal === 'register' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="relative w-full max-w-md bg-[#F9F8F4] text-[#1C1C1C] rounded-3xl p-7 shadow-2xl border border-[#E5E5E0]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-[#78756E] hover:text-[#1C1C1C] hover:bg-black/5 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#1C1C1C] text-white font-black text-2xl flex items-center justify-center shadow-md">
              M
            </div>
            <h2 className="text-2xl font-black text-center tracking-tight">
              Register for Motion Sajid
            </h2>
            <p className="text-xs text-[#6B6B65] text-center mt-1 mb-5">
              Request a commercial license key for your devices
            </p>

            {modalNotice && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs font-medium border ${
                  modalNotice.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {modalNotice.text}
              </div>
            )}

            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  FULL NAME
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#1C1C1C]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  EMAIL ADDRESS
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="e.g. john@example.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#1C1C1C]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  PASSWORD
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a password (min 6 characters)"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#1C1C1C]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  WHATSAPP NUMBER
                </label>
                <input
                  type="text"
                  required
                  value={regWhatsapp}
                  onChange={(e) => setRegWhatsapp(e.target.value)}
                  placeholder="e.g. +8801700000000"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#1C1C1C]"
                />
              </div>

              <button
                type="submit"
                disabled={modalBusy}
                className="w-full py-3.5 rounded-xl bg-[#1C1C1C] hover:bg-[#2F2F2F] disabled:opacity-50 text-white text-sm font-bold shadow-md transition-colors cursor-pointer"
              >
                {modalBusy ? 'Submitting...' : 'Submit Registration & Request Key'}
              </button>
            </form>

            <p className="text-xs text-[#6B6B65] text-center mt-4">
              Already approved?{' '}
              <button
                type="button"
                onClick={() => {
                  setModalNotice(null);
                  setActiveModal('login');
                }}
                className="font-bold text-[#C84B31] hover:underline cursor-pointer"
              >
                Log in here
              </button>
            </p>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 3: MOTION SAJID DEVICE ACTIVATION (MACHINE CODE + WHATSAPP)    */}
      {/* ==================================================================== */}
      {activeModal === 'activate' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="relative w-full max-w-md bg-[#F9F8F4] text-[#1C1C1C] rounded-3xl p-7 shadow-2xl border border-[#E5E5E0] max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 p-1.5 rounded-lg text-[#78756E] hover:text-[#1C1C1C] hover:bg-black/5 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 mx-auto mb-3.5 rounded-2xl bg-[#C84B31] text-white font-black text-2xl flex items-center justify-center shadow-md">
              M
            </div>
            <h2 className="text-2xl font-black text-center tracking-tight">
              Motion Sajid Activation
            </h2>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B6B65] text-center mt-1">
              COMMERCIAL LICENSE REQUIRED
            </p>
            <p className="text-xs text-[#6B6B65] text-center mt-3 mb-5 leading-relaxed">
              This software is locked. To generate a commercial license key or authorize this device,
              please register below.
            </p>

            {modalNotice && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs font-medium border ${
                  modalNotice.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : modalNotice.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {modalNotice.text}
              </div>
            )}

            <form onSubmit={handleDeviceActivationSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  YOUR NAME
                </label>
                <input
                  type="text"
                  required
                  value={actName}
                  onChange={(e) => setActName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  EMAIL ADDRESS
                </label>
                <input
                  type="email"
                  required
                  value={actEmail}
                  onChange={(e) => setActEmail(e.target.value)}
                  placeholder="john@example.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1">
                  WHATSAPP NUMBER
                </label>
                <input
                  type="text"
                  required
                  value={actWhatsapp}
                  onChange={(e) => setActWhatsapp(e.target.value)}
                  placeholder="+88017XXXXXXXX"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DCDCD5] text-sm text-[#1C1C1C] focus:outline-none focus:border-[#C84B31]"
                />
              </div>

              {/* Immutable Hardware Machine Code Box */}
              <div className="p-3 rounded-xl bg-[#F2F0E8] border border-[#E5E5E0]">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B6B65] mb-1.5">
                  YOUR MACHINE CODE (HARDWARE-LOCKED)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={machineCode}
                    className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#DCDCD5] text-xs font-mono font-bold text-[#C84B31] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await copyToClipboard(machineCode);
                      setCopiedMachineCode(true);
                      setTimeout(() => setCopiedMachineCode(false), 1800);
                    }}
                    className="px-3 py-2 rounded-lg bg-white hover:bg-[#FAF9F6] border border-[#DCDCD5] text-xs font-bold text-[#1C1C1C] cursor-pointer"
                  >
                    {copiedMachineCode ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={modalBusy}
                className="w-full py-3.5 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] disabled:opacity-50 text-white text-sm font-bold shadow-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                {modalBusy ? 'Saving & Opening WhatsApp...' : 'Register & Request License via WhatsApp'}
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={async () => {
                  const st = await checkDeviceApproval(machineCode);
                  if (st === 'approved') {
                    setActiveModal(null);
                    setUserSession({
                      name: `Device ${machineCode.slice(-6)}`,
                      email: '',
                      via: 'device',
                    });
                    setView('studio');
                  } else {
                    setModalNotice({
                      type: 'info',
                      text: `Device ${machineCode} is currently ${st}. Once approved by owner, click again to enter immediately.`,
                    });
                  }
                }}
                className="font-bold text-[#059669] hover:underline cursor-pointer"
              >
                Already Approved? Check Status
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalNotice(null);
                  setActiveModal('login');
                }}
                className="font-bold text-[#C84B31] hover:underline cursor-pointer"
              >
                Log In Instead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
