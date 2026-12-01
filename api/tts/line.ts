import {
  type ApiRequest,
  type ApiResponse,
  getAiClient,
  parseJsonBody,
} from '../_lib/gemini';

interface TtsLineBody {
  text: string;
  voiceName?: string;
  stylePrompt?: string;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const { text, voiceName, stylePrompt } = parseJsonBody<TtsLineBody>(req);

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const ai = getAiClient();
    const allowedVoices = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'];
    const chosenVoice = allowedVoices.includes(voiceName ?? '')
      ? (voiceName as string)
      : 'Kore';

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.trim(),
              speechMetadata: {
                style:
                  stylePrompt ||
                  'Warm, gentle, slow, and crystal-clear everyday English pronunciation for Korean university learners',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: chosenVoice },
          },
        },
      },
    });

    const part = response.candidates?.[0]?.content?.parts?.find(
      (p) => p.inlineData?.data,
    );
    const base64Audio = part?.inlineData?.data;

    if (!base64Audio) {
      res.status(502).json({ error: 'No audio returned from Gemini TTS.' });
      return;
    }

    res.status(200).json({
      audioBase64: base64Audio,
      mimeType: part?.inlineData?.mimeType || 'audio/wav',
    });
  } catch (err) {
    console.error('Error in /api/tts/line:', err);
    const message =
      err instanceof Error ? err.message : 'Speech generation failed.';
    res.status(500).json({ error: message });
  }
}
