import { Type } from '@google/genai';
import {
  type ApiRequest,
  type ApiResponse,
  type BeatPayload,
  type IncomingExpression,
  findMissingExpressions,
  generateSceneSvg,
  getAiClient,
  parseJsonBody,
} from '../_lib/gemini';

interface GenerateScriptBody {
  expressions: IncomingExpression[];
  place: string;
  characters: string;
  situation: string;
  style: string;
  format: 'dialogue' | 'narration';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const {
      expressions,
      place,
      characters,
      situation,
      style,
      format,
    } = parseJsonBody<GenerateScriptBody>(req);

    if (!Array.isArray(expressions) || expressions.length < 1) {
      res.status(400).json({ error: 'Please select at least one expression.' });
      return;
    }

    const ai = getAiClient();

    const expressionLines = expressions
      .map(
        (e, i) =>
          `${i + 1}. "${e.expression}" (from ${e.movie}, meaning: ${e.koreanMeaning})`,
      )
      .join('\n');

    const formatRule =
      format === 'narration'
        ? 'Format: Narration (1 single voice, speaker name "Narrator"). Every line must have speaker "Narrator".'
        : 'Format: Dialogue between 2 original characters derived from the user character description. Give each character a simple, clear first name.';

    const buildPrompt = (retryNote = '') => `Write a warm, family-friendly 30-second animated English learning script for Korean university students.

Scene details:
- Place: ${place || 'A cozy university campus setting'}
- Characters: ${characters || 'Two friendly university students'}
- Situation: ${situation || 'Navigating an everyday university moment together'}
- Visual style: ${style || '2D animation'}
- ${formatRule}

Required English expressions (MUST use EVERY SINGLE ONE naturally in the spoken lines, keeping the exact wording as typed! If an expression has "~?", fill in a natural ending after the exact starter phrase. If it has optional words in parentheses, you may use the full phrase or the core phrase without parentheses):
${expressionLines}

Strict rules:
1. Structure into exactly 4 beats:
   - Beat 1: Hook (0–7s)
   - Beat 2: Problem (7–15s)
   - Beat 3: Turn (15–23s)
   - Beat 4: Close (23–30s)
2. Total spoken English words across all 4 beats MUST be strictly between 50 and 70 words.
3. NEVER drop, paraphrase, or alter any required expression. Use ALL ${expressions.length} expressions across the 4 beats.
4. Keep characters 100% original (no celebrities, no real people, no characters from the movies like Inside Out emotions). No brand logos. Family-friendly only.
5. Keep each line short, natural, and clear so subtitles stay 1–2 lines max.
${retryNote}`;

    const scriptSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        speakerNames: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        beats: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              beatNumber: { type: Type.INTEGER },
              sceneDescription: { type: Type.STRING },
              expressionsUsed: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              lines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    speaker: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                  required: ['speaker', 'text'],
                },
              },
            },
            required: ['beatNumber', 'sceneDescription', 'expressionsUsed', 'lines'],
          },
        },
      },
      required: ['title', 'speakerNames', 'beats'],
    };

    let parsed: {
      title: string;
      speakerNames: string[];
      beats: {
        beatNumber: number;
        sceneDescription: string;
        expressionsUsed: string[];
        lines: { speaker: string; text: string }[];
      }[];
    } | null = null;

    let retryNote = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: buildPrompt(retryNote),
        config: {
          responseMimeType: 'application/json',
          responseSchema: scriptSchema,
        },
      });

      const candidate = JSON.parse((response.text ?? '{}').trim());
      if (Array.isArray(candidate.beats) && candidate.beats.length === 4) {
        const missing = findMissingExpressions(candidate.beats, expressions);
        parsed = candidate;
        if (missing.length === 0) break;
        retryNote = `\nIMPORTANT RETRY FIX: Your previous draft missed these exact expressions: ${missing.map((m) => `"${m.expression}"`).join(', ')}. Include EVERY SINGLE ONE verbatim this time while staying within 50–70 total words!`;
      }
    }

    if (!parsed || !Array.isArray(parsed.beats) || parsed.beats.length !== 4) {
      res.status(502).json({
        error: 'Could not generate a complete 4-beat storyboard. Please try again.',
      });
      return;
    }

    const meta: {
      label: 'Hook' | 'Problem' | 'Turn' | 'Close';
      timeRange: '0–7s' | '7–15s' | '15–23s' | '23–30s';
      duration: number;
      motion: 'zoomIn' | 'panRight' | 'panLeft' | 'pullOut';
    }[] = [
      { label: 'Hook', timeRange: '0–7s', duration: 7, motion: 'zoomIn' },
      { label: 'Problem', timeRange: '7–15s', duration: 8, motion: 'panRight' },
      { label: 'Turn', timeRange: '15–23s', duration: 8, motion: 'panLeft' },
      { label: 'Close', timeRange: '23–30s', duration: 7, motion: 'pullOut' },
    ];

    const sceneImages = await Promise.all(
      parsed.beats.map((b, idx) =>
        generateSceneSvg(ai, {
          beatNumber: idx + 1,
          label: meta[idx].label,
          sceneDescription: b.sceneDescription,
          style: style || '2D animation',
          place: place || 'Cozy campus room',
          characters: characters || 'Original university students',
        }),
      ),
    );

    const beats: BeatPayload[] = parsed.beats.map((b, idx) => ({
      beatNumber: (idx + 1) as 1 | 2 | 3 | 4,
      label: meta[idx].label,
      timeRange: meta[idx].timeRange,
      targetDurationSec: meta[idx].duration,
      sceneDescription: b.sceneDescription,
      expressionsUsed: b.expressionsUsed ?? [],
      lines: (b.lines ?? []).map((l, lIdx) => ({
        id: `custom-b${idx + 1}-l${lIdx + 1}-${Date.now()}`,
        speaker: format === 'narration' ? 'Narrator' : l.speaker,
        text: l.text,
      })),
      imageUrl: sceneImages[idx],
      motionPreset: meta[idx].motion,
    }));

    const firstSpeaker =
      parsed.speakerNames?.[0] || beats[0]?.lines[0]?.speaker || 'Speaker 1';
    const speakerNames: [string, string] =
      format === 'narration'
        ? ['Narrator', 'Narrator']
        : [
            firstSpeaker,
            parsed.speakerNames?.[1] ||
              beats
                .flatMap((b) => b.lines)
                .find((l) => l.speaker !== firstSpeaker)?.speaker ||
              'Speaker 2',
          ];

    res.status(200).json({
      title: parsed.title || 'My Movie Expression Clip',
      speakerNames,
      beats,
    });
  } catch (err) {
    console.error('Error in /api/script/generate:', err);
    const message =
      err instanceof Error ? err.message : 'Failed to generate storyboard.';
    res.status(500).json({ error: message });
  }
}
