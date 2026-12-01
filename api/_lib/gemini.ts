import { GoogleGenAI } from '@google/genai';

export interface ApiRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string | string[]) => unknown;
}

export interface IncomingExpression {
  id: string;
  expression: string;
  koreanMeaning: string;
  movie: string;
}

export interface BeatPayload {
  beatNumber: 1 | 2 | 3 | 4;
  label: 'Hook' | 'Problem' | 'Turn' | 'Close';
  timeRange: '0–7s' | '7–15s' | '15–23s' | '23–30s';
  targetDurationSec: number;
  sceneDescription: string;
  lines: { id: string; speaker: string; text: string }[];
  expressionsUsed: string[];
  imageUrl: string;
  motionPreset: 'zoomIn' | 'panRight' | 'panLeft' | 'pullOut';
}

export function parseJsonBody<T>(req: ApiRequest): T {
  if (typeof req.body === 'string') {
    return JSON.parse(req.body || '{}') as T;
  }
  return (req.body ?? {}) as T;
}

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in your environment variables.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function sanitizeSvg(rawSvg: string): string | null {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0];
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '');

  if (!/viewBox=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 960 540"');
  }
  if (!/xmlns=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

export function buildFallbackSceneSvg(
  beatNumber: number,
  label: string,
  sceneDescription: string,
  style: string,
  place: string,
): string {
  const palettes = [
    { bg1: '#FDF3D6', bg2: '#E7F0E4', accent: '#557251', warm: '#E9B949', wood: '#A37B56' },
    { bg1: '#F8EAD0', bg2: '#EFE2C8', accent: '#7B6347', warm: '#F2C95D', wood: '#8C6B4F' },
    { bg1: '#EDF2E7', bg2: '#FAF1DC', accent: '#557251', warm: '#E0B24C', wood: '#997352' },
    { bg1: '#FCECC2', bg2: '#E8F0E2', accent: '#4C6B48', warm: '#F4C95D', wood: '#8C6B4F' },
  ];
  const p = palettes[(beatNumber - 1) % palettes.length];
  const safePlace = place.replace(/[<>&"]/g, '').slice(0, 48);
  const safeDesc = sceneDescription.replace(/[<>&"]/g, '').slice(0, 90);
  const strokeW = style === 'comic' ? 3.5 : style === 'watercolor' ? 1.5 : 2.4;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">
    <defs>
      <linearGradient id="sky${beatNumber}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
      <radialGradient id="sun${beatNumber}" cx="78%" cy="22%" r="40%">
        <stop offset="0%" stop-color="#FFF9DC" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="${p.warm}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="960" height="540" fill="url(#sky${beatNumber})"/>
    <rect width="960" height="540" fill="url(#sun${beatNumber})"/>
    <rect x="0" y="370" width="960" height="170" fill="#DFC9A8"/>
    <line x1="0" y1="370" x2="960" y2="370" stroke="${p.wood}" stroke-width="${strokeW}"/>
    <rect x="610" y="70" width="240" height="210" rx="12" fill="#FFFDF6" stroke="${p.wood}" stroke-width="${strokeW + 2}"/>
    <rect x="626" y="86" width="98" height="178" rx="4" fill="#F8E9B8"/>
    <rect x="736" y="86" width="98" height="178" rx="4" fill="#E4EEDB"/>
    <circle cx="785" cy="185" r="46" fill="#8EAD82" opacity="0.65"/>
    <circle cx="745" cy="205" r="36" fill="#6F9067" opacity="0.55"/>
    <path d="M700 280 L740 280 L733 320 L707 320 Z" fill="#B97B56" stroke="#5A3F2B" stroke-width="${strokeW}"/>
    <ellipse cx="708" cy="262" rx="18" ry="10" transform="rotate(-25 708 262)" fill="${p.accent}"/>
    <ellipse cx="732" cy="260" rx="18" ry="10" transform="rotate(24 732 260)" fill="#76956F"/>
    <ellipse cx="720" cy="246" rx="12" ry="20" fill="${p.accent}"/>
    <g transform="translate(260, 170)">
      <ellipse cx="70" cy="225" rx="56" ry="12" fill="#8C6B4F" opacity="0.22"/>
      <rect x="28" y="108" width="84" height="106" rx="34" fill="#F5D469" stroke="#4D3B2B" stroke-width="${strokeW}"/>
      <circle cx="70" cy="64" r="40" fill="#FCE3C8" stroke="#4D3B2B" stroke-width="${strokeW}"/>
      <path d="M30 58 C34 22, 108 20, 110 58 C95 44, 46 44, 30 58 Z" fill="#2E2620"/>
      <circle cx="56" cy="66" r="4" fill="#2D241C"/>
      <circle cx="84" cy="66" r="4" fill="#2D241C"/>
      <path d="M58 82 Q70 ${beatNumber === 2 ? 75 : 92} 82 82" fill="none" stroke="#4D3B2B" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g transform="translate(430, 178)">
      <ellipse cx="70" cy="217" rx="56" ry="12" fill="#8C6B4F" opacity="0.22"/>
      <rect x="28" y="102" width="84" height="104" rx="34" fill="#6E8E68" stroke="#4D3B2B" stroke-width="${strokeW}"/>
      <circle cx="70" cy="58" r="44" fill="#7D5438"/>
      <circle cx="70" cy="62" r="38" fill="#F8D8B8" stroke="#4D3B2B" stroke-width="${strokeW}"/>
      <path d="M32 54 C38 22, 102 22, 108 54 C94 40, 48 40, 32 54 Z" fill="#7D5438"/>
      <circle cx="56" cy="64" r="4" fill="#2D241C"/>
      <circle cx="84" cy="64" r="4" fill="#2D241C"/>
      <path d="M57 78 Q70 91 83 78" fill="none" stroke="#4D3B2B" stroke-width="3" stroke-linecap="round"/>
    </g>
    <rect x="44" y="34" width="210" height="36" rx="10" fill="#FFFDF9" fill-opacity="0.86"/>
    <text x="62" y="58" font-family="sans-serif" font-size="16" font-weight="700" fill="#4D3B2B">Beat ${beatNumber} · ${label} · ${style}</text>
    <text x="48" y="510" font-family="sans-serif" font-size="15" fill="#5F5144" opacity="0.85">${safePlace} — ${safeDesc}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function generateSceneSvg(
  ai: GoogleGenAI,
  params: {
    beatNumber: number;
    label: string;
    sceneDescription: string;
    style: string;
    place: string;
    characters: string;
  },
): Promise<string> {
  try {
    const styleDirective: Record<string, string> = {
      '2D animation':
        'Soft warm 2D hand-painted anime/storybook illustration, clean warm brown outlines, layered pastel cream/butter-yellow/sage-green/light-brown shading.',
      clay:
        'Cozy handcrafted stop-motion clay animation look using soft rounded shapes, subtle radial gradients for 3D clay volume, warm studio lighting.',
      watercolor:
        'Soft luminous watercolor storybook painting with translucent layered shapes, organic washes, gentle paper cream tones and delicate ink lines.',
      comic:
        'Clean friendly graphic novel comic panel with crisp warm ink outlines, expressive character poses, subtle halftone dots or warm shaded panels.',
    };

    const prompt = `Create a rich, charming, family-friendly 16:9 SVG illustration (viewBox="0 0 960 540") for an animated English learning short film.
Visual Style: ${params.style} — ${styleDirective[params.style] ?? styleDirective['2D animation']}
Color Palette: warm cream (#FAF6EE), soft butter yellow (#F5D469), sage green (#5F7D5B), light caramel brown (#9C7654), warm espresso outlines (#3D2E22). Avoid harsh neon red or blue.
Setting: ${params.place}
Characters (original illustrated people only, NO movie characters or real celebrities): ${params.characters}
Scene Action (Beat ${params.beatNumber} - ${params.label}): ${params.sceneDescription}

Rules:
- Return ONLY a valid, complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">...</svg> with no markdown fences and no extra text.
- Do NOT put any dialogue text or subtitles inside the SVG.
- Include detailed background environment, warm lighting gradients, expressive stylized characters with distinct hair and outfits, and props matching the scene description.
- Keep it clean, self-contained, and strictly under 7000 characters.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
    });

    const sanitized = sanitizeSvg(response.text ?? '');
    if (sanitized && sanitized.length > 300) {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized)}`;
    }
  } catch (err) {
    console.warn('Scene SVG generation fallback triggered:', err);
  }

  return buildFallbackSceneSvg(
    params.beatNumber,
    params.label,
    params.sceneDescription,
    params.style,
    params.place,
  );
}

export function extractCoreMatchPhrase(expression: string): string {
  return expression
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/~+\??/g, '')
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findMissingExpressions(
  beats: { lines: { text: string }[] }[],
  expressions: IncomingExpression[],
): IncomingExpression[] {
  const fullText = beats
    .flatMap((b) => b.lines.map((l) => l.text))
    .join(' ')
    .toLowerCase();

  return expressions.filter((item) => {
    const exact = item.expression.trim().toLowerCase();
    const core = extractCoreMatchPhrase(item.expression).toLowerCase();
    return !fullText.includes(exact) && !fullText.includes(core);
  });
}
