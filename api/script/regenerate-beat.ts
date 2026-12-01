import { Type } from '@google/genai';
import {
  type ApiRequest,
  type ApiResponse,
  type BeatPayload,
  type IncomingExpression,
  generateSceneSvg,
  getAiClient,
  parseJsonBody,
} from '../_lib/gemini';

interface RegenerateBeatBody {
  beat: BeatPayload;
  scene: {
    title: string;
    place: string;
    characters: string;
    situation: string;
    style: string;
    format: 'dialogue' | 'narration';
    speakerNames: [string, string];
  };
  requiredExpressions: IncomingExpression[];
  keepImage?: boolean;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const {
      beat,
      scene,
      requiredExpressions = [],
      keepImage,
    } = parseJsonBody<RegenerateBeatBody>(req);

    if (!beat || !scene) {
      res.status(400).json({ error: 'Beat and scene details are required.' });
      return;
    }

    const ai = getAiClient();

    const exprList = requiredExpressions
      .map((e) => `- "${e.expression}" (meaning: ${e.koreanMeaning})`)
      .join('\n');

    const prompt = `Rewrite ONLY Beat ${beat.beatNumber} (${beat.label}, ${beat.timeRange}) for the 30-second animated English clip "${scene.title}".
Setting: ${scene.place}
Characters: ${scene.characters}
Speakers allowed: ${scene.format === 'narration' ? 'Narrator' : scene.speakerNames.join(', ')}
Current beat description: ${beat.sceneDescription}
Situation: ${scene.situation}

Required expressions to include VERBATIM in this beat's spoken lines (do NOT drop or change them):
${exprList || '(Keep natural everyday English matching the scene)'}

Rules:
- Keep spoken lines concise (12–18 words total for this beat) so the full 4-beat clip stays 50–70 words.
- Give a fresh, engaging visual scene description and natural, clear English dialogue.
- Original characters only, family-friendly, no logos or movie characters.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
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
          required: ['sceneDescription', 'expressionsUsed', 'lines'],
        },
      },
    });

    const updated = JSON.parse((response.text ?? '{}').trim()) as {
      sceneDescription: string;
      expressionsUsed: string[];
      lines: { speaker: string; text: string }[];
    };

    const imageUrl = keepImage
      ? beat.imageUrl
      : await generateSceneSvg(ai, {
          beatNumber: beat.beatNumber,
          label: beat.label,
          sceneDescription: updated.sceneDescription,
          style: scene.style,
          place: scene.place,
          characters: scene.characters,
        });

    res.status(200).json({
      beat: {
        ...beat,
        sceneDescription: updated.sceneDescription || beat.sceneDescription,
        expressionsUsed: updated.expressionsUsed ?? beat.expressionsUsed,
        lines: (updated.lines ?? []).map((l, idx) => ({
          id: `regen-b${beat.beatNumber}-l${idx + 1}-${Date.now()}`,
          speaker: scene.format === 'narration' ? 'Narrator' : l.speaker,
          text: l.text,
        })),
        imageUrl,
      },
    });
  } catch (err) {
    console.error('Error in /api/script/regenerate-beat:', err);
    const message =
      err instanceof Error ? err.message : 'Failed to regenerate beat.';
    res.status(500).json({ error: message });
  }
}
