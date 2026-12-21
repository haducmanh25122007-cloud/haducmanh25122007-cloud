import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const config = JSON.parse(readFileSync(join(__dirname, 'config.json'), 'utf8'));
const dataPath = join(__dirname, 'data', 'github.json');
const cardsDir = join(__dirname, 'cards');
mkdirSync(cardsDir, { recursive: true });

const gh = existsSync(dataPath)
  ? JSON.parse(readFileSync(dataPath, 'utf8'))
  : {
      username: config.username,
      stats: { commits: 0, prs: 0, issues: 0, stars: 0, repos: 4, followers: 0 },
      languages: [],
      calendar: { totalContributions: 0, currentStreak: { count: 0 }, longestStreak: { count: 0 }, weeks: [] }
    };

const THEMES = {
  dark: {
    bg: '#0d1117',
    card: '#161b22',
    cardAlt: '#1e1619',
    border: '#4a2028',
    text: '#f0f6fc',
    muted: '#a39ba0',
    cellEmpty: '#251b1f',
    accent: '#ff2e4c',
    accentSoft: '#dc2626',
    accentBright: '#ff7b89',
    shades: ['#161b22', '#4c0519', '#7f1d1d', '#b91c1c', '#ef4444', '#ff2e4c', '#ff7b89'],
    langPalette: ['#ff2e4c', '#dc2626', '#fb7185', '#991b1b', '#fda4af', '#a39ba0']
  },
  light: {
    bg: '#ffffff',
    card: '#fff9fa',
    cardAlt: '#ffffff',
    border: '#f0cfd4',
    text: '#1f2328',
    muted: '#656d76',
    cellEmpty: '#f5e6e8',
    accent: '#dc2626',
    accentSoft: '#b91c1c',
    accentBright: '#ef4444',
    shades: ['#f5e6e8', '#fecaca', '#fca5a5', '#f87171', '#ef4444', '#dc2626', '#991b1b'],
    langPalette: ['#dc2626', '#ef4444', '#991b1b', '#f43f5e', '#f87171', '#656d76']
  }
};

const FALLBACK_ICONS = {
  cplusplus: 'M22.394 6c-.167-.29-.398-.543-.652-.69L12.926.22c-.509-.294-1.34-.294-1.848 0L2.26 5.31c-.508.293-.923 1.013-.923 1.6v10.18c0 .294.104.62.271.91.167.29.398.543.652.69l8.816 5.09c.508.293 1.34.293 1.848 0l8.816-5.09c.254-.147.485-.4.652-.69.167-.29.27-.616.27-.91V6.91c.003-.294-.1-.62-.268-.91zM12 19.11c-3.92 0-7.109-3.19-7.109-7.11 0-3.92 3.19-7.11 7.11-7.11 2.533 0 4.88 1.355 6.148 3.553l-3.076 1.779c-.634-1.097-1.81-1.779-3.072-1.779-1.958 0-3.555 1.596-3.555 3.557 0 1.958 1.597 3.555 3.555 3.555 1.263 0 2.438-.681 3.072-1.778l3.076 1.779C16.88 17.755 14.533 19.11 12 19.11z',
  c: 'M12 2a10 10 0 1 0 8.66 15l-3.46-2a6 6 0 1 1 0-6l3.46-2A10 10 0 0 0 12 2z',
  csharp: 'M12 2a10 10 0 1 0 8.66 15l-3.46-2a6 6 0 1 1 0-6l3.46-2A10 10 0 0 0 12 2zm3 6v2h-2v2h2v2h2v-2h2v-2h-2V8h-2zm4 0v2h-1v2h1v2h1v-2h1v-2h-1V8h-1z',
  rust: 'M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm0 3a6 6 0 1 1-6 6 6 6 0 0 1 6-6zm-2 3v6h2v-2h1.5l1.5 2H17l-1.7-2.3A2 2 0 0 0 14 9h-4zm2 1.5h1.5a.8.8 0 0 1 0 1.6H12v-1.6z',
  python: 'M11.9 2C7.8 2 8.1 3.8 8.1 3.8v1.9h4v.6H6.5S4 6 4 10s2.2 3.9 2.2 3.9h1.3v-1.9s-.1-2.2 2.2-2.2h3.8s2.1 0 2.1-2V4.1S16 2 11.9 2zM9.8 3.2a.7.7 0 1 1 0 1.4.7.7 0 0 1 0-1.4zm2.3 18.8c4.1 0 3.8-1.8 3.8-1.8v-1.9h-4v-.6h5.6s2.5.3 2.5-3.7-2.2-3.9-2.2-3.9h-1.3V12s.1 2.2-2.2 2.2h-3.8s-2.1 0-2.1 2v3.7s-.4 2.1 3.7 2.1zm2.1-1.2a.7.7 0 1 1 0-1.4.7.7 0 0 1 0 1.4z',
  lua: 'M12 4a8 8 0 1 0 8 8 8 8 0 0 0-8-8zm2.5 4.5a1.5 1.5 0 1 1-1.5 1.5 1.5 1.5 0 0 1 1.5-1.5zM19 3a2 2 0 1 0 2 2 2 2 0 0 0-2-2z',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  telegram: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'
};

function resolveIcon(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  const found = simpleIcons[key];
  if (found?.path) return found.path;
  return FALLBACK_ICONS[slug.toLowerCase()] || 'M4 4h16v16H4V4zm3 3v10h10V7H7z';
}

const FONT_DIR = join(rootDir, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');
let fontBuffer = null;
if (existsSync(FONT_DIR)) {
  const files = readdirSync(FONT_DIR);
  const preferred =
    files.find(f => f === 'jetbrains-mono-latin-400-normal.woff2') ||
    files.find(f => f.includes('400-normal') && f.endsWith('.woff2')) ||
    files.find(f => f.endsWith('.woff2'));
  if (preferred) fontBuffer = readFileSync(join(FONT_DIR, preferred));
}

async function fontCss(chars) {
  if (!fontBuffer) return '';
  try {
    const uniq = Array.from(new Set((chars + ' 0123456789').split(''))).join('');
    const sub = await subsetFont(fontBuffer, uniq, { targetFormat: 'woff2' });
    return `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${sub.toString('base64')}') format('woff2'); }`;
  } catch (err) {
    console.warn('subset-font fallback:', err.message);
    return '';
  }
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapText(text, maxChars) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + (cur ? ' ' : '') + w).length <= maxChars) {
      cur = cur ? cur + ' ' + w : w;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000']
};

async function loadAvatarGrid() {
  const avatarPath = join(__dirname, 'avatar.jpg');
  try {
    const raw = await sharp(avatarPath)
      .resize(40, 40, { fit: 'cover', position: 'attention' })
      .grayscale()
      .raw()
      .toBuffer();
    const grid = [];
    for (let y = 0; y < 40; y++) {
      const row = [];
      for (let x = 0; x < 40; x++) {
        const lum = raw[y * 40 + x];
        if (lum > 215) {
          row.push(0);
        } else {
          const shade = Math.min(6, Math.max(1, Math.round(((215 - lum) / 215) * 6)));
          row.push(shade);
        }
      }
      grid.push(row);
    }
    return grid;
  } catch (err) {
    console.warn('avatar sharp fallback:', err.message);
    return Array.from({ length: 40 }, (_, y) =>
      Array.from({ length: 40 }, (_, x) => ((x + y) % 7 === 0 ? 4 : 0))
    );
  }
}

function wrapSvg(w, h, theme, fontRule, extraCss, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">
  <style>
    ${fontRule}
    * { box-sizing: border-box; }
    text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    @keyframes popSquare {
      0% { opacity: 0; transform: scale(0.3); }
      6% { opacity: 1; transform: scale(1.08); }
      9% { opacity: 1; transform: scale(1); }
      88% { opacity: 1; transform: scale(1); }
      95% { opacity: 0; transform: scale(0.3); }
      100% { opacity: 0; transform: scale(0.3); }
    }
    @keyframes fadeSlide {
      0% { opacity: 0; transform: translateY(7px); }
      6% { opacity: 1; transform: translateY(0); }
      88% { opacity: 1; transform: translateY(0); }
      95% { opacity: 0; transform: translateY(-4px); }
      100% { opacity: 0; transform: translateY(7px); }
    }
    @keyframes flipIn {
      0% { opacity: 0; transform: scaleX(0.15); }
      6% { opacity: 1; transform: scaleX(1); }
      88% { opacity: 1; transform: scaleX(1); }
      95% { opacity: 0; transform: scaleX(0.15); }
      100% { opacity: 0; transform: scaleX(0.15); }
    }
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-18px); }
      6% { opacity: 1; transform: translateY(0); }
      88% { opacity: 1; transform: translateY(0); }
      95% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 0; transform: translateY(-18px); }
    }
    @keyframes shimmerCell {
      0%, 100% { opacity: 0.58; }
      50% { opacity: 1; }
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 0.55; transform: scale(0.88); }
      50% { opacity: 1; transform: scale(1.16); }
    }
    @keyframes pulseGlow {
      0%, 100% { opacity: 0.78; transform: scale(0.95); filter: brightness(1); }
      50% { opacity: 1; transform: scale(1.08); filter: brightness(1.35); }
    }
    @keyframes barPulse {
      0%, 100% { opacity: 0.76; filter: brightness(0.95); }
      50% { opacity: 1; filter: brightness(1.38); }
    }
    @keyframes blinkCursor {
      0%, 48% { opacity: 1; }
      52%, 100% { opacity: 0.12; }
    }
    @keyframes nameSweep {
      0%, 18% { filter: brightness(1); transform: scale(1); }
      32% { filter: brightness(1.6) drop-shadow(0 0 6px ${theme.accent}); transform: scale(1.08); }
      48%, 100% { filter: brightness(1); transform: scale(1); }
    }
    @keyframes scanSweep {
      0% { transform: translateX(-280px); opacity: 0; }
      10% { opacity: 0.9; }
      90% { opacity: 0.9; }
      100% { transform: translateX(${w + 120}px); opacity: 0; }
    }
    @keyframes borderBreath {
      0%, 100% { stroke-opacity: 0.65; }
      50% { stroke-opacity: 1; }
    }
    .sq { transform-box: fill-box; transform-origin: center; animation: popSquare 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    .sq-live { transform-box: fill-box; transform-origin: center; animation: popSquare 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both, shimmerCell 3.2s ease-in-out infinite; }
    .line { animation: fadeSlide 10s ease infinite both; }
    .flip { transform-box: fill-box; transform-origin: center; animation: flipIn 10s ease infinite both; }
    .drop { animation: dropBlock 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    .drop-live { animation: dropBlock 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both, barPulse 2.6s ease-in-out infinite; }
    .pulse-dot { transform-box: fill-box; transform-origin: center; animation: pulseDot 2s ease-in-out infinite; }
    .cursor-blink { animation: blinkCursor 1s ease-in-out infinite; }
    .twinkle { animation: shimmerCell 4.2s ease-in-out infinite; }
    .card-frame { animation: borderBreath 4s ease-in-out infinite; }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, .sq, .sq-live, .line, .flip, .drop, .drop-live, .pulse-dot, .cursor-blink, .twinkle, .card-frame {
        animation: none !important; opacity: 1 !important; transform: none !important; filter: none !important;
      }
    }
  </style>
  <rect class="card-frame" x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${theme.card}" stroke="${theme.border}"/>
  ${body}
</svg>`;
}

async function renderHeader(theme, avatarGrid) {
  const w = 1280, h = 420;
  const subText = config.location ? `${config.role} · ${config.location}` : config.role;
  const handleText = `@${config.username}`;
  const fontRule = await fontCss(subText + handleText + 'PROFILE // animated square-grid profile');

  let avatarRects = '';
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const shadeIdx = avatarGrid[r][c];
      const fill = shadeIdx === 0 ? theme.cellEmpty : theme.shades[shadeIdx];
      const x = 44 + c * 8.5;
      const y = 40 + r * 8.5;
      if (shadeIdx === 0) {
        if ((r * 7 + c * 13) % 9 === 0) {
          const td = (((r + c) * 90) % 2400).toFixed(0);
          avatarRects += `<rect class="twinkle" style="animation-delay:${td}ms" x="${x}" y="${y}" width="7" height="7" rx="1.5" fill="${theme.shades[1]}" opacity="0.45"/>`;
        } else {
          avatarRects += `<rect x="${x}" y="${y}" width="7" height="7" rx="1.5" fill="${fill}" opacity="0.42"/>`;
        }
      } else {
        const delay = (((r + c) * 18) % 1200).toFixed(0);
        const pulseDelay = (((r * 19 + c * 29) % 2800)).toFixed(0);
        avatarRects += `<rect class="sq-live" style="animation-delay:${delay}ms,${pulseDelay}ms" x="${x}" y="${y}" width="7" height="7" rx="1.5" fill="${fill}"/>`;
      }
    }
  }

  const letters = config.name.toUpperCase().slice(0, 8).split('');
  const cols = letters.length * 6 - 1 + 4;
  const rows = 11;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(false));
  let curCol = 2;
  for (const ch of letters) {
    const bmp = PIXEL_FONT[ch] || PIXEL_FONT[' '];
    const cw = bmp[0].length;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < cw; c++) {
        if (bmp[r][c] === '1') grid[r + 2][curCol + c] = true;
      }
    }
    curCol += cw + 1;
  }

  let nameRects = '';
  const startX = 432, startY = 82, step = 17, sqSize = 13;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * step;
      const y = startY + r * step;
      const isLit = grid[r][c];
      const seed = (r * 31 + c * 17) % 5;
      if (isLit) {
        const popDelay = 180 + c * 24 + r * 10;
        const sweepDelay = c * 42 + r * 18;
        nameRects += `<rect class="sq name-lit" style="animation-delay:${popDelay}ms,${sweepDelay}ms" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${theme.accent}"/>`;
      } else {
        const bgShade = seed === 0 ? theme.shades[1] : theme.cellEmpty;
        if (seed === 0) {
          const td = ((c * 110 + r * 70) % 2400).toFixed(0);
          nameRects += `<rect class="twinkle" style="animation-delay:${td}ms" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${bgShade}" opacity="0.6"/>`;
        } else {
          nameRects += `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${bgShade}" opacity="0.5"/>`;
        }
      }
    }
  }

  const extraCss = `
    .name-lit { transform-box: fill-box; transform-origin: center; animation: popSquare 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both, nameSweep 3.8s ease-in-out infinite; }
    .scan-bar { animation: scanSweep 5.5s linear infinite; }
  `;

  const body = `
    <defs>
      <linearGradient id="redScan" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0"/>
        <stop offset="50%" stop-color="${theme.accent}" stop-opacity="0.11"/>
        <stop offset="100%" stop-color="${theme.accent}" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="headerClip">
        <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="12"/>
      </clipPath>
    </defs>
    <g clip-path="url(#headerClip)">
      <rect class="scan-bar" x="0" y="0" width="240" height="${h}" fill="url(#redScan)"/>
    </g>
    <rect x="36" y="0.5" width="160" height="3" rx="1.5" fill="${theme.accent}" class="pulse-dot"/>
    <g>${avatarRects}</g>
    <text x="432" y="54" fill="${theme.muted}" font-size="13" letter-spacing="1.5">PROFILE // ${esc(handleText)}</text>
    <g>${nameRects}</g>
    <text class="line" style="animation-delay:550ms" x="432" y="314" fill="${theme.text}" font-size="21" font-weight="400">${esc(subText)}</text>
    <rect class="pulse-dot" x="432" y="338" width="12" height="12" rx="2" fill="${theme.accent}"/>
    <text class="line" style="animation-delay:720ms" x="454" y="349" fill="${theme.muted}" font-size="14">${esc(handleText)} · animated square-grid profile</text>
  `;
  return wrapSvg(w, h, theme, fontRule, extraCss, body);
}

async function renderAbout(theme) {
  const items = config.about || [];
  const w = 1280;
  const rowH = 54;
  const h = 92 + items.length * rowH;
  const allText = '$ git log --graph --oneline (HEAD -> main)' + items.map(i => i.message + i.date).join('');
  const fontRule = await fontCss(allText + 'abcdef0123456789');

  let rowsSvg = '';
  const lineTop = 94;
  const lineBottom = lineTop + Math.max(0, items.length - 1) * rowH;
  const branchLen = Math.max(10, lineBottom - lineTop);
  if (items.length > 1) {
    rowsSvg += `<line class="branch-draw" x1="58" y1="${lineTop}" x2="58" y2="${lineBottom}" stroke="${theme.accentSoft}" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  }

  items.forEach((item, idx) => {
    const y = lineTop + idx * rowH;
    const hash = createHash('sha1').update(item.message + item.date).digest('hex').slice(0, 7);
    const delay = 140 + idx * 160;
    const isHead = idx === 0;
    rowsSvg += `
      <g class="line" style="animation-delay:${delay}ms">
        <rect ${isHead ? 'class="pulse-dot"' : ''} x="51" y="${y - 7}" width="14" height="14" rx="3" fill="${isHead ? theme.accent : theme.card}" stroke="${theme.accent}" stroke-width="2"/>
        <text x="84" y="${y + 5}" fill="${theme.accent}" font-size="15">${hash}</text>
        ${isHead ? `<rect x="160" y="${y - 13}" width="136" height="24" rx="4" fill="${theme.shades[1]}" stroke="${theme.accentSoft}"/><text x="171" y="${y + 4}" fill="${theme.accentBright}" font-size="13">(HEAD -&gt; main)</text>` : ''}
        <text x="${isHead ? 312 : 164}" y="${y + 5}" fill="${theme.text}" font-size="15">${esc(item.message)}</text>
        <text x="1236" y="${y + 5}" text-anchor="end" fill="${theme.muted}" font-size="14">${esc(item.date)}</text>
      </g>
    `;
  });

  const extraCss = `
    @keyframes branchFlow {
      0% { stroke-dashoffset: ${branchLen}; opacity: 0.3; }
      18% { stroke-dashoffset: 0; opacity: 1; }
      88% { stroke-dashoffset: 0; opacity: 1; }
      100% { stroke-dashoffset: -${branchLen}; opacity: 0.3; }
    }
    .branch-draw { animation: branchFlow 10s ease-in-out infinite; }
  `;

  const body = `
    <rect class="pulse-dot" x="34" y="28" width="12" height="12" rx="2" fill="${theme.accent}"/>
    <text x="56" y="39" fill="${theme.muted}" font-size="14">$ git log --graph --oneline</text>
    <rect class="cursor-blink" x="292" y="27" width="8" height="15" rx="1.5" fill="${theme.accent}"/>
    ${rowsSvg}
  `;
  return wrapSvg(w, h, theme, fontRule, extraCss, body);
}

async function renderStack(theme) {
  const stack = config.stack || [];
  const cols = 8;
  const rows = Math.max(1, Math.ceil(stack.length / cols));
  const tileW = 142, tileH = 112, gap = 12;
  const w = 1280;
  const h = 86 + rows * (tileH + gap);
  const allText = 'stack // tools & languages' + stack.map(s => s.name).join('');
  const fontRule = await fontCss(allText);

  let tiles = '';
  stack.forEach((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = 34 + c * (tileW + gap);
    const y = 64 + r * (tileH + gap);
    const delay = 120 + idx * 110;
    const glowDelay = idx * 320;
    const iconPath = resolveIcon(item.slug);
    tiles += `
      <g class="flip" style="animation-delay:${delay}ms">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="8" fill="${theme.cardAlt}" stroke="${theme.border}"/>
        <rect class="pulse-dot" style="animation-delay:${glowDelay}ms" x="${x + 10}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${theme.accent}"/>
        <rect class="twinkle" style="animation-delay:${glowDelay}ms" x="${x + 20}" y="${y + tileH - 3}" width="${tileW - 40}" height="2.5" rx="1.25" fill="${theme.accentSoft}"/>
        <g transform="translate(${x + 53}, ${y + 22}) scale(1.5)">
          <path d="${iconPath}" fill="${theme.text}"/>
        </g>
        <text x="${x + tileW / 2}" y="${y + 90}" text-anchor="middle" fill="${theme.text}" font-size="14">${esc(item.name)}</text>
      </g>
    `;
  });

  const body = `
    <rect class="pulse-dot" x="34" y="28" width="12" height="12" rx="2" fill="${theme.accent}"/>
    <text x="56" y="39" fill="${theme.muted}" font-size="14">stack // tools &amp; languages</text>
    ${tiles}
  `;
  return wrapSvg(w, h, theme, fontRule, '', body);
}

async function renderStats(theme) {
  const w = 630, h = 290;
  const s = gh.stats || {};
  const metrics = [
    { label: 'Commits', val: s.commits || 0 },
    { label: 'PRs', val: s.prs || 0 },
    { label: 'Issues', val: s.issues || 0 },
    { label: 'Stars', val: s.stars || 0 },
    { label: 'Repos', val: s.repos || 0 }
  ];
  const fontRule = await fontCss('stats // github activity' + metrics.map(m => m.label + m.val).join(''));
  const maxLog = Math.max(...metrics.map(m => Math.log10(m.val + 1)), Math.log10(50));

  let towers = '';
  const colW = 108, startX = 45, baseY = 232;
  metrics.forEach((m, idx) => {
    const cx = startX + idx * colW + colW / 2;
    const blocks = m.val === 0 ? 1 : Math.min(10, Math.max(2, Math.round((Math.log10(m.val + 1) / maxLog) * 10)));
    const bw = 42, bh = 12, bgap = 4;
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (bh + bgap);
      const shadeIdx = m.val === 0 ? 0 : Math.min(6, 1 + Math.floor((b / 10) * 6));
      const fill = shadeIdx === 0 ? theme.cellEmpty : theme.shades[shadeIdx];
      const delay = 120 + idx * 120 + b * 40;
      const waveDelay = idx * 220 + b * 110;
      if (m.val === 0) {
        towers += `<rect class="drop" style="animation-delay:${delay}ms" x="${cx - bw / 2}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="${fill}"/>`;
      } else {
        towers += `<rect class="drop-live" style="animation-delay:${delay}ms,${waveDelay}ms" x="${cx - bw / 2}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="${fill}"/>`;
      }
    }
    const topY = baseY - blocks * (bh + bgap) - 10;
    const labelDelay = 180 + idx * 120 + blocks * 40;
    towers += `
      <text class="line" style="animation-delay:${labelDelay}ms" x="${cx}" y="${topY}" text-anchor="middle" fill="${theme.text}" font-size="16">${m.val}</text>
      <text x="${cx}" y="256" text-anchor="middle" fill="${theme.muted}" font-size="13">${m.label}</text>
    `;
  });

  const body = `
    <rect class="pulse-dot" x="28" y="26" width="12" height="12" rx="2" fill="${theme.accent}"/>
    <text x="50" y="37" fill="${theme.muted}" font-size="14">stats // github activity</text>
    ${towers}
  `;
  return wrapSvg(w, h, theme, fontRule, '', body);
}

async function renderLanguages(theme) {
  const w = 630, h = 290;
  let langs = (gh.languages || []).slice(0, 5);
  if (langs.length === 0) {
    langs = [
      { name: 'JavaScript', percent: 40 },
      { name: 'Python', percent: 30 },
      { name: 'HTML', percent: 20 },
      { name: 'Lua', percent: 10 }
    ];
  }
  const sumTop = langs.reduce((s, l) => s + l.percent, 0);
  if (sumTop < 99.5 && gh.languages?.length > 5) {
    langs.push({ name: 'Other', percent: Number((100 - sumTop).toFixed(2)) });
  }
  langs = langs.map((l, idx) => ({
    ...l,
    themeColor: theme.langPalette[idx % theme.langPalette.length]
  }));

  const totalPct = langs.reduce((s, l) => s + l.percent, 0) || 1;
  const rawCounts = langs.map(l => (l.percent / totalPct) * 100);
  const counts = rawCounts.map(Math.floor);
  let rem = 100 - counts.reduce((a, b) => a + b, 0);
  const order = rawCounts.map((v, i) => ({ i, frac: v - counts[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem; k++) counts[order[k % order.length].i]++;

  const cells = [];
  langs.forEach((l, idx) => {
    for (let c = 0; c < counts[idx]; c++) cells.push(l.themeColor || theme.accent);
  });

  const allText = 'languages // 100 squares' + langs.map(l => l.name + '%').join('');
  const fontRule = await fontCss(allText);

  let gridSvg = '';
  const gx = 32, gy = 64, size = 16, gap = 3;
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx + c * (size + gap);
    const y = gy + r * (size + gap);
    const delay = 80 + i * 11;
    const waveDelay = (r + c) * 140;
    gridSvg += `<rect class="sq-live" style="animation-delay:${delay}ms,${waveDelay}ms" x="${x}" y="${y}" width="${size}" height="${size}" rx="3" fill="${cells[i] || theme.cellEmpty}"/>`;
  }

  let legendSvg = '';
  langs.forEach((l, idx) => {
    const ly = 82 + idx * 32;
    const delay = 180 + idx * 100;
    legendSvg += `
      <g class="line" style="animation-delay:${delay}ms">
        <rect x="260" y="${ly - 11}" width="12" height="12" rx="2.5" fill="${l.themeColor || theme.accent}"/>
        <text x="282" y="${ly}" fill="${theme.text}" font-size="14">${esc(l.name)}</text>
        <text x="596" y="${ly}" text-anchor="end" fill="${theme.muted}" font-size="14">${counts[idx]}%</text>
      </g>
    `;
  });

  const body = `
    <rect class="pulse-dot" x="28" y="26" width="12" height="12" rx="2" fill="${theme.accent}"/>
    <text x="50" y="37" fill="${theme.muted}" font-size="14">languages // 100 squares</text>
    ${gridSvg}
    ${legendSvg}
  `;
  return wrapSvg(w, h, theme, fontRule, '', body);
}

async function renderStreak(theme) {
  const w = 1280, h = 250;
  const cal = gh.calendar || {};
  const weeks = (cal.weeks || []).slice(-52);
  const longest = cal.longestStreak || { count: 0, start: '', end: '' };
  const current = cal.currentStreak || { count: 0, start: '', end: '' };
  const total = cal.totalContributions || 0;

  const allText = `streak // contribution yearTotal ContributionsCurrent StreakLongest Streakdays past 12 months ready to build->${total}${current.count}${longest.count}${current.start || ''}${current.end || ''}${longest.start || ''}${longest.end || ''}`;
  const fontRule = await fontCss(allText);

  const levelMap = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 4, FOURTH_QUARTILE: 6 };
  let gridSvg = '';
  const gx = 36, gy = 72, size = 12, gap = 3;
  let streakStep = 0;

  for (let wi = 0; wi < 52; wi++) {
    const days = weeks[wi]?.contributionDays || [];
    for (let di = 0; di < 7; di++) {
      const day = days[di];
      const x = gx + wi * (size + gap);
      const y = gy + di * (size + gap);
      const inLongest = Boolean(day && longest.start && longest.end && day.date >= longest.start && day.date <= longest.end && day.contributionCount > 0);
      const shadeIdx = day ? (levelMap[day.contributionLevel] ?? 0) : 0;
      const fill = inLongest ? theme.accent : (shadeIdx === 0 ? theme.cellEmpty : theme.shades[shadeIdx]);
      if (inLongest) {
        const delay = 220 + streakStep * 45;
        const glowDelay = streakStep * 180;
        streakStep++;
        gridSvg += `<rect class="streak-sq" style="animation-delay:${delay}ms,${glowDelay}ms" x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${fill}"/>`;
      } else if (shadeIdx > 0) {
        const td = ((wi * 45 + di * 90) % 2400).toFixed(0);
        gridSvg += `<rect class="twinkle" style="animation-delay:${td}ms" x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${fill}"/>`;
      } else {
        gridSvg += `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${fill}" opacity="0.52"/>`;
      }
    }
  }

  const extraCss = `
    .streak-sq { transform-box: fill-box; transform-origin: center; animation: popSquare 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both, pulseGlow 2.4s ease-in-out infinite; }
  `;

  const statsX = 856;
  const blocks = [
    { title: 'Total Contributions', val: `${total}`, sub: 'past 12 months' },
    { title: 'Current Streak', val: `${current.count} days`, sub: current.start ? `${current.start} -> ${current.end}` : 'ready to build' },
    { title: 'Longest Streak', val: `${longest.count} days`, sub: longest.start ? `${longest.start} -> ${longest.end}` : 'past 12 months' }
  ];
  let cardsSvg = '';
  blocks.forEach((b, idx) => {
    const cy = 62 + idx * 58;
    cardsSvg += `
      <g class="line" style="animation-delay:${200 + idx * 120}ms">
        <rect x="${statsX}" y="${cy}" width="390" height="48" rx="7" fill="${theme.cardAlt}" stroke="${theme.border}"/>
        <rect class="pulse-dot" style="animation-delay:${idx * 300}ms" x="${statsX + 14}" y="${cy + 18}" width="10" height="10" rx="2" fill="${idx === 2 ? theme.accent : theme.accentSoft}"/>
        <text x="${statsX + 34}" y="${cy + 23}" fill="${theme.text}" font-size="13">${b.title}</text>
        <text x="${statsX + 34}" y="${cy + 39}" fill="${theme.muted}" font-size="11">${esc(b.sub)}</text>
        <text x="${statsX + 374}" y="${cy + 29}" text-anchor="end" fill="${theme.accent}" font-size="16">${esc(b.val)}</text>
      </g>
    `;
  });

  const body = `
    <rect class="pulse-dot" x="34" y="28" width="12" height="12" rx="2" fill="${theme.accent}"/>
    <text x="56" y="39" fill="${theme.muted}" font-size="14">streak // contribution year</text>
    ${gridSvg}
    ${cardsSvg}
  `;
  return wrapSvg(w, h, theme, fontRule, extraCss, body);
}

async function renderProject(theme, proj, idx) {
  const w = 630, h = 210;
  const lines = wrapText(proj.description, 56);
  const tags = (proj.tags || []).slice(0, 3);
  const allText = proj.name + lines.join('') + proj.language + tags.join('') + 'Code';
  const fontRule = await fontCss(allText);

  let tagsSvg = '';
  let tx = 28;
  tags.forEach((tag, ti) => {
    const tw = Math.max(54, tag.length * 8.2 + 20);
    tagsSvg += `
      <g class="sq" style="animation-delay:${240 + ti * 70}ms">
        <rect x="${tx}" y="154" width="${tw}" height="26" rx="5" fill="${theme.cardAlt}" stroke="${theme.border}"/>
        <text x="${tx + tw / 2}" y="171" text-anchor="middle" fill="${theme.muted}" font-size="12">${esc(tag)}</text>
      </g>
    `;
    tx += tw + 10;
  });

  const body = `
    <rect class="twinkle" style="animation-delay:${idx * 300}ms" x="28" y="0.5" width="90" height="2.5" rx="1.25" fill="${theme.accent}"/>
    <rect class="pulse-dot" style="animation-delay:${idx * 250}ms" x="28" y="28" width="14" height="14" rx="3" fill="${theme.accent}"/>
    <text class="line" style="animation-delay:120ms" x="52" y="40" fill="${theme.text}" font-size="18">${esc(proj.name)}</text>
    <text class="line" style="animation-delay:180ms" x="28" y="84" fill="${theme.muted}" font-size="14">${esc(lines[0] || '')}</text>
    ${lines[1] ? `<text class="line" style="animation-delay:210ms" x="28" y="106" fill="${theme.muted}" font-size="14">${esc(lines[1])}</text>` : ''}
    ${tagsSvg}
    <rect class="pulse-dot" style="animation-delay:${idx * 250 + 150}ms" x="590" y="160" width="10" height="10" rx="2" fill="${theme.accentSoft}"/>
    <text x="580" y="170" text-anchor="end" fill="${theme.text}" font-size="13">${esc(proj.language || 'Code')}</text>
  `;
  return wrapSvg(w, h, theme, fontRule, '', body);
}

async function renderLink(theme, link, idx) {
  const w = 305, h = 92;
  const fontRule = await fontCss(link.name + link.label);
  const iconPath = resolveIcon(link.slug);
  const body = `
    <rect class="sq-live" style="animation-delay:${100 + idx * 90}ms,${idx * 400}ms" x="18" y="22" width="48" height="48" rx="8" fill="${theme.cardAlt}" stroke="${theme.border}"/>
    <g transform="translate(30, 34) scale(1)">
      <path d="${iconPath}" fill="${theme.accent}"/>
    </g>
    <text class="line" style="animation-delay:${160 + idx * 90}ms" x="80" y="41" fill="${theme.text}" font-size="16">${esc(link.name)}</text>
    <text class="line" style="animation-delay:${200 + idx * 90}ms" x="80" y="62" fill="${theme.muted}" font-size="12">${esc(link.label)}</text>
    <rect class="pulse-dot" style="animation-delay:${idx * 350}ms" x="281" y="16" width="8" height="8" rx="2" fill="${theme.accent}"/>
  `;
  return wrapSvg(w, h, theme, fontRule, '', body);
}

async function renderFooter(theme) {
  const w = 1280, h = 112;
  const fontRule = await fontCss('$ git push origin main Everything up-to-date');
  let bar = '';
  const totalSquares = 32;
  for (let i = 0; i < totalSquares; i++) {
    const x = 34 + i * 18;
    const delay = 120 + i * 32;
    const waveDelay = i * 65;
    const shade = theme.shades[Math.min(6, 2 + Math.floor((i / totalSquares) * 5))];
    bar += `<rect class="bar-sq" style="animation-delay:${delay}ms,${waveDelay}ms" x="${x}" y="66" width="13" height="13" rx="2.5" fill="${shade}"/>`;
  }
  const extraCss = `
    .bar-sq { transform-box: fill-box; transform-origin: center; animation: popSquare 10s cubic-bezier(0.22, 1, 0.36, 1) infinite both, barPulse 2.4s ease-in-out infinite; }
  `;
  const body = `
    <text x="34" y="42" fill="${theme.muted}" font-size="15">$ git push origin main</text>
    <rect class="cursor-blink" x="242" y="29" width="8" height="15" rx="1.5" fill="${theme.accent}"/>
    ${bar}
    <text class="line" style="animation-delay:1140ms" x="1246" y="78" text-anchor="end" fill="${theme.accent}" font-size="14">Everything up-to-date</text>
  `;
  return wrapSvg(w, h, theme, fontRule, extraCss, body);
}

const avatarGrid = await loadAvatarGrid();

for (const [mode, theme] of Object.entries(THEMES)) {
  writeFileSync(join(cardsDir, `header-${mode}.svg`), await renderHeader(theme, avatarGrid), 'utf8');
  writeFileSync(join(cardsDir, `about-${mode}.svg`), await renderAbout(theme), 'utf8');
  writeFileSync(join(cardsDir, `stack-${mode}.svg`), await renderStack(theme), 'utf8');
  writeFileSync(join(cardsDir, `stats-${mode}.svg`), await renderStats(theme), 'utf8');
  writeFileSync(join(cardsDir, `languages-${mode}.svg`), await renderLanguages(theme), 'utf8');
  writeFileSync(join(cardsDir, `streak-${mode}.svg`), await renderStreak(theme), 'utf8');
  for (let i = 0; i < (config.projects || []).length; i++) {
    writeFileSync(join(cardsDir, `project-${i}-${mode}.svg`), await renderProject(theme, config.projects[i], i), 'utf8');
  }
  for (let i = 0; i < (config.links || []).length; i++) {
    writeFileSync(join(cardsDir, `link-${i}-${mode}.svg`), await renderLink(theme, config.links[i], i), 'utf8');
  }
  writeFileSync(join(cardsDir, `footer-${mode}.svg`), await renderFooter(theme), 'utf8');
}

function picture(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}">
</picture>`;
}

const projectPairs = [];
const projects = config.projects || [];
for (let i = 0; i < projects.length; i += 2) {
  const pair = [projects[i], projects[i + 1]]
    .filter(Boolean)
    .map((p, offset) => `<a href="${esc(p.url)}">
${picture(`project-${i + offset}`, `Project: ${p.name}`, '49%')}
</a>`)
    .join('\n');
  projectPairs.push(`<p align="center">
${pair}
</p>`);
}

const linkBadges = (config.links || [])
  .map((l, i) => `<a href="${esc(l.url)}">
${picture(`link-${i}`, `${l.name}: ${l.label}`, '23%')}
</a>`)
  .join('\n');

const readme = `<p align="center">
${picture('header', `${config.name} — ${config.role}`, '100%')}
</p>

<p align="center">
${picture('about', 'About me git log', '100%')}
</p>

<p align="center">
${picture('stack', 'Tech stack', '100%')}
</p>

<p align="center">
${picture('stats', 'GitHub stats', '49%')}
${picture('languages', 'Top languages', '49%')}
</p>

<p align="center">
${picture('streak', 'Contribution streak', '100%')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
${linkBadges}
</p>

<p align="center">
${picture('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;

writeFileSync(join(rootDir, 'README.md'), readme, 'utf8');
console.log('Rendered all SVG cards and updated README.md');
