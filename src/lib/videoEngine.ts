import type {
  BeatTiming,
  ExpressionItem,
  LineAudioClip,
  RenderedClipPackage,
  StoryboardProject,
} from '../types';
import { computeProjectCacheKey, getCachedClip, saveCachedClip } from './cache';
import { findExpressionsInText, segmentLineWithExpressions } from './highlight';

const VOICE_PALETTE = ['Kore', 'Zephyr', 'Puck'] as const;

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function estimateSpeechDurationSec(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1.8, Math.min(6.5, words * 0.48 + 0.6));
}

function parseWavDurationSec(base64: string): number | null {
  try {
    const buf = base64ToArrayBuffer(base64);
    if (buf.byteLength < 44) return null;
    const view = new DataView(buf);
    const riff = String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3),
    );
    if (riff !== 'RIFF') return null;
    const byteRate = view.getUint32(28, true);
    if (!byteRate) return null;
    // Find 'data' chunk robustly
    let offset = 12;
    while (offset + 8 <= buf.byteLength) {
      const chunkId = String.fromCharCode(
        view.getUint8(offset),
        view.getUint8(offset + 1),
        view.getUint8(offset + 2),
        view.getUint8(offset + 3),
      );
      const chunkSize = view.getUint32(offset + 4, true);
      if (chunkId === 'data') {
        return Math.max(0.8, chunkSize / byteRate);
      }
      offset += 8 + chunkSize;
    }
    return Math.max(0.8, (buf.byteLength - 44) / byteRate);
  } catch {
    return null;
  }
}

export interface BuildProgressUpdate {
  percent: number;
  message: string;
}

export async function buildClipPackage(
  project: StoryboardProject,
  onProgress: (update: BuildProgressUpdate) => void,
  options?: { forceRegenerate?: boolean },
): Promise<RenderedClipPackage> {
  const projectKey = computeProjectCacheKey(project);

  if (!options?.forceRegenerate) {
    const cached = await getCachedClip(projectKey);
    if (cached) {
      onProgress({ percent: 100, message: 'Loaded instantly from your saved demo!' });
      return cached;
    }
  }

  onProgress({ percent: 10, message: 'Preparing gentle voices for each character...' });

  const allLines = project.beats.flatMap((beat) =>
    beat.lines.map((line) => ({ beatNumber: beat.beatNumber, line })),
  );

  // Assign a consistent voice per speaker
  const speakerVoiceMap = new Map<string, string>();
  if (project.scene.format === 'narration') {
    speakerVoiceMap.set('Narrator', 'Puck');
  } else {
    let idx = 0;
    for (const { line } of allLines) {
      const key = line.speaker.trim();
      if (!speakerVoiceMap.has(key)) {
        speakerVoiceMap.set(key, VOICE_PALETTE[idx % VOICE_PALETTE.length]);
        idx++;
      }
    }
  }

  const lineAudioResults = new Map<
    string,
    { audioBase64: string | null; mimeType: string; durationSec: number }
  >();

  let usedFallbackVoice = false;

  for (let i = 0; i < allLines.length; i++) {
    const { line } = allLines[i];
    const voiceName = speakerVoiceMap.get(line.speaker.trim()) ?? 'Kore';
    const pct = Math.round(15 + (i / Math.max(1, allLines.length)) * 70);
    onProgress({
      percent: pct,
      message: `Recording ${line.speaker}'s voice (${i + 1} of ${allLines.length})...`,
    });

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 16000);
      const res = await fetch('/api/tts/line', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: line.text,
          voiceName,
          stylePrompt:
            voiceName === 'Zephyr'
              ? 'Warm, cheerful, friendly, slow and clear everyday English voice for university students'
              : voiceName === 'Puck'
                ? 'Calm, cozy, slow and clear storybook narrator voice for English learners'
                : 'Warm, gentle, natural, slow and clear everyday English voice for university students',
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);

      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        throw new Error('Missing audioBase64');
      }
      const durationSec =
        parseWavDurationSec(data.audioBase64) ?? estimateSpeechDurationSec(line.text);
      lineAudioResults.set(line.id, {
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        durationSec,
      });
    } catch {
      usedFallbackVoice = true;
      lineAudioResults.set(line.id, {
        audioBase64: null,
        mimeType: 'audio/wav',
        durationSec: estimateSpeechDurationSec(line.text),
      });
    }
  }

  onProgress({
    percent: 92,
    message: 'Animating 4 scenes and syncing subtitles word for word...',
  });

  // Build non-overlapping timeline aligned to the 4 beats
  const beatTimings: BeatTiming[] = [];
  const lineClips: LineAudioClip[] = [];

  let cursor = 0;
  for (const beat of project.beats) {
    const beatStart = cursor;
    const leadIn = 0.55;
    const gapBetweenLines = 0.45;
    const tailPad = 0.65;

    let lineCursor = beatStart + leadIn;
    for (let idx = 0; idx < beat.lines.length; idx++) {
      const line = beat.lines[idx];
      const info = lineAudioResults.get(line.id) ?? {
        audioBase64: null,
        mimeType: 'audio/wav',
        durationSec: estimateSpeechDurationSec(line.text),
      };
      const startSec = lineCursor;
      const endSec = startSec + info.durationSec;

      lineClips.push({
        lineId: line.id,
        beatNumber: beat.beatNumber,
        speaker: line.speaker,
        text: line.text,
        audioBase64: info.audioBase64,
        mimeType: info.mimeType,
        durationSec: info.durationSec,
        startSec,
        endSec,
      });

      lineCursor = endSec + (idx < beat.lines.length - 1 ? gapBetweenLines : 0);
    }

    const neededDuration = lineCursor - beatStart + tailPad;
    const beatDuration = Math.max(beat.targetDurationSec, neededDuration);
    const beatEnd = beatStart + beatDuration;

    beatTimings.push({
      beatNumber: beat.beatNumber,
      startSec: beatStart,
      endSec: beatEnd,
      durationSec: beatDuration,
    });

    cursor = beatEnd;
  }

  const creditStartSec = cursor;
  const creditEndSec = cursor + 3.6;

  const pkg: RenderedClipPackage = {
    projectKey,
    createdAt: Date.now(),
    totalDurationSec: creditEndSec,
    creditStartSec,
    creditEndSec,
    beatTimings,
    lineClips,
    usedFallbackVoice,
  };

  await saveCachedClip(pkg);
  onProgress({ percent: 100, message: 'Your animated clip is ready!' });
  return pkg;
}

/**
 * Original copyright-free soft warm Rhodes-like ambient chords at very low volume.
 */
export class CozyAmbientMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private chordIndex = 0;

  private readonly chords = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 329.63], // G6
  ];

  start(ctx: AudioContext, destination?: AudioNode) {
    this.stop();
    this.ctx = ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.028;
    gain.connect(destination ?? ctx.destination);
    this.masterGain = gain;

    const triggerChord = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = this.chords[this.chordIndex % this.chords.length];
      this.chordIndex++;

      for (const freq of notes) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;

        osc.type = 'sine';
        osc.frequency.value = freq;

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.18, now + 0.6);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 3.9);
      }
    };

    triggerChord();
    this.timerId = window.setInterval(triggerChord, 3600);
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.masterGain = null;
    }
    this.ctx = null;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !current) {
      current = test;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Renders the full 30-second animated clip + voice + subtitles + ending credit card to a downloadable .webm file.
 */
export async function exportClipToWebm(params: {
  project: StoryboardProject;
  clip: RenderedClipPackage;
  expressions: ExpressionItem[];
  showKorean: boolean;
  includeMusic: boolean;
  onProgress: (percent: number) => void;
}): Promise<Blob> {
  const { project, clip, expressions, showKorean, includeMusic, onProgress } = params;

  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  // Load beat images
  const images = await Promise.all(
    project.beats.map((b) => loadImage(b.imageUrl).catch(() => null)),
  );

  // Prepare Web Audio destination for mixing TTS + optional music
  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();

  // Decode all available WAV buffers up front
  const decodedBuffers = new Map<string, AudioBuffer>();
  for (const lineClip of clip.lineClips) {
    if (lineClip.audioBase64) {
      try {
        const ab = base64ToArrayBuffer(lineClip.audioBase64);
        const decoded = await audioCtx.decodeAudioData(ab.slice(0));
        decodedBuffers.set(lineClip.lineId, decoded);
      } catch {
        // Skip broken clip gracefully
      }
    }
  }

  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: chosenMime,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const recordingDone = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: chosenMime }));
    recorder.onerror = (ev) => reject(ev);
  });

  // Schedule all TTS audio clips relative to recording start
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  const baseAudioTime = audioCtx.currentTime + 0.1;
  for (const lineClip of clip.lineClips) {
    const buffer = decodedBuffers.get(lineClip.lineId);
    if (buffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(dest);
      src.start(baseAudioTime + lineClip.startSec);
    }
  }

  const music = new CozyAmbientMusic();
  if (includeMusic) {
    music.start(audioCtx, dest);
  }

  recorder.start(250);
  const startPerf = performance.now();
  const totalMs = clip.totalDurationSec * 1000;

  await new Promise<void>((resolve) => {
    const drawFrame = () => {
      const elapsedMs = performance.now() - startPerf;
      const t = Math.min(clip.totalDurationSec, elapsedMs / 1000);
      onProgress(Math.min(99, Math.round((elapsedMs / totalMs) * 100)));

      // Clear canvas
      ctx.fillStyle = '#FAF6EE';
      ctx.fillRect(0, 0, width, height);

      if (t >= clip.creditStartSec) {
        // Warm cozy ending credit card
        const fade = Math.min(1, (t - clip.creditStartSec) / 0.7);
        ctx.fillStyle = '#FAF6EE';
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.globalAlpha = fade;
        // Soft sage decorative frame
        ctx.strokeStyle = '#C9D8C4';
        ctx.lineWidth = 4;
        ctx.strokeRect(72, 64, width - 144, height - 128);

        ctx.fillStyle = '#557251';
        ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(project.scene.title, width / 2, height / 2 - 48);

        ctx.fillStyle = '#2D241C';
        ctx.font = '700 40px Georgia, serif';
        ctx.fillText(
          'Made with Google AI Studio · Script by Kim Juyoung',
          width / 2,
          height / 2 + 18,
        );

        ctx.fillStyle = '#6E5D4E';
        ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          'Learning Everyday English through Movies',
          width / 2,
          height / 2 + 78,
        );
        ctx.restore();
      } else {
        // Find active beat
        const beatIdx = Math.max(
          0,
          clip.beatTimings.findIndex((b) => t >= b.startSec && t < b.endSec),
        );
        const timing = clip.beatTimings[beatIdx] ?? clip.beatTimings[0];
        const beat = project.beats[beatIdx] ?? project.beats[0];
        const img = images[beatIdx];
        const localProgress = Math.max(
          0,
          Math.min(1, (t - timing.startSec) / Math.max(0.1, timing.durationSec)),
        );

        // Compute Ken Burns transform
        let scale = 1.0 + localProgress * 0.1;
        let offsetX = 0;
        let offsetY = 0;
        if (beat.motionPreset === 'zoomIn') {
          scale = 1.0 + localProgress * 0.1;
          offsetX = -localProgress * 18;
          offsetY = -localProgress * 10;
        } else if (beat.motionPreset === 'panRight') {
          scale = 1.08;
          offsetX = -28 + localProgress * 56;
          offsetY = -localProgress * 10;
        } else if (beat.motionPreset === 'panLeft') {
          scale = 1.08 + localProgress * 0.04;
          offsetX = 28 - localProgress * 52;
          offsetY = -8 + localProgress * 14;
        } else {
          scale = 1.12 - localProgress * 0.1;
          offsetY = -12 + localProgress * 16;
        }

        if (img) {
          ctx.save();
          ctx.translate(width / 2 + offsetX, height / 2 + offsetY);
          ctx.scale(scale, scale);
          const drawW = width;
          const drawH = height;
          ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }

        // Gentle bottom gradient scrim for legible subtitles
        const scrim = ctx.createLinearGradient(0, height * 0.62, 0, height);
        scrim.addColorStop(0, 'rgba(28, 21, 15, 0)');
        scrim.addColorStop(0.55, 'rgba(28, 21, 15, 0.45)');
        scrim.addColorStop(1, 'rgba(28, 21, 15, 0.82)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, height * 0.62, width, height * 0.38);

        // Active spoken line
        const activeLine = clip.lineClips.find(
          (lc) => t >= lc.startSec - 0.12 && t <= lc.endSec + 0.2,
        );

        if (activeLine) {
          const fullSub =
            project.scene.format === 'dialogue'
              ? `${activeLine.speaker}: ${activeLine.text}`
              : activeLine.text;

          ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const lines = wrapTextLines(ctx, fullSub, width - 140, 2);

          const matchedExprs = findExpressionsInText(activeLine.text, expressions);
          const hasKoreanRow = showKorean && matchedExprs.length > 0;
          const baseY = hasKoreanRow ? height - 134 : height - 92;

          lines.forEach((lineText, idx) => {
            const y = baseY + idx * 48;
            // Draw soft dark outline + white bold text (or highlighted segments)
            const segs = segmentLineWithExpressions(lineText, expressions);
            const totalW = ctx.measureText(lineText).width;
            let cursorX = width / 2 - totalW / 2;

            ctx.textAlign = 'left';
            for (const seg of segs) {
              ctx.lineWidth = 7;
              ctx.lineJoin = 'round';
              ctx.strokeStyle = 'rgba(24, 18, 12, 0.92)';
              ctx.strokeText(seg.text, cursorX, y);
              ctx.fillStyle = seg.expression ? '#FFE484' : '#FFFFFF';
              ctx.fillText(seg.text, cursorX, y);
              cursorX += ctx.measureText(seg.text).width;
            }
          });

          if (hasKoreanRow) {
            const koText = matchedExprs
              .map((e) => `${e.expression.replace(/\s*\([^)]*\)/g, '')} = ${e.koreanMeaning}`)
              .join('  ·  ');
            ctx.textAlign = 'center';
            ctx.font = '600 24px "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
            const koY = height - 42;
            ctx.lineWidth = 5;
            ctx.strokeStyle = 'rgba(24, 18, 12, 0.9)';
            ctx.strokeText(koText, width / 2, koY);
            ctx.fillStyle = '#FDF2C8';
            ctx.fillText(koText, width / 2, koY);
          }
        }
      }

      if (elapsedMs < totalMs) {
        requestAnimationFrame(drawFrame);
      } else {
        resolve();
      }
    };

    requestAnimationFrame(drawFrame);
  });

  music.stop();
  recorder.stop();
  const blob = await recordingDone;
  await audioCtx.close();
  onProgress(100);
  return blob;
}
