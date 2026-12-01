export type VisualStyle = '2D animation' | 'clay' | 'watercolor' | 'comic';
export type ScriptFormat = 'dialogue' | 'narration';

export type ScreenId =
  | 'home'
  | 'expressions'
  | 'scene'
  | 'storyboard'
  | 'generating'
  | 'final';

export interface ExpressionItem {
  id: string;
  expression: string;
  koreanMeaning: string;
  movie: string;
  /** Exact substrings used for highlighting and verification (longest first). */
  matchForms?: string[];
  isCustom?: boolean;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  text: string;
}

export interface StoryBeat {
  beatNumber: 1 | 2 | 3 | 4;
  label: 'Hook' | 'Problem' | 'Turn' | 'Close';
  timeRange: '0–7s' | '7–15s' | '15–23s' | '23–30s';
  targetDurationSec: number;
  sceneDescription: string;
  lines: DialogueLine[];
  expressionsUsed: string[];
  /** Static image URL (/src/assets/images/...) or data:image/svg+xml URL */
  imageUrl: string;
  motionPreset: 'zoomIn' | 'panRight' | 'panLeft' | 'pullOut';
}

export interface SceneConfig {
  title: string;
  place: string;
  characters: string;
  situation: string;
  style: VisualStyle;
  format: ScriptFormat;
  speakerNames: [string, string];
}

export interface StoryboardProject {
  id: string;
  isDemo: boolean;
  scene: SceneConfig;
  selectedExpressionIds: string[];
  beats: StoryBeat[];
}

export interface LineAudioClip {
  lineId: string;
  beatNumber: number;
  speaker: string;
  text: string;
  /** Base64 WAV from Gemini TTS; null if browser speech fallback is used */
  audioBase64: string | null;
  mimeType: string;
  durationSec: number;
  startSec: number;
  endSec: number;
}

export interface BeatTiming {
  beatNumber: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface RenderedClipPackage {
  projectKey: string;
  createdAt: number;
  totalDurationSec: number;
  creditStartSec: number;
  creditEndSec: number;
  beatTimings: BeatTiming[];
  lineClips: LineAudioClip[];
  usedFallbackVoice: boolean;
}
