import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Languages,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  findExpressionsInText,
  segmentLineWithExpressions,
} from '../lib/highlight';
import {
  base64ToArrayBuffer,
  CozyAmbientMusic,
  exportClipToWebm,
} from '../lib/videoEngine';
import type {
  ExpressionItem,
  RenderedClipPackage,
  StoryboardProject,
} from '../types';

interface FinalPlayerScreenProps {
  project: StoryboardProject;
  clip: RenderedClipPackage;
  allExpressions: ExpressionItem[];
  onBackToStoryboard: () => void;
  onStartNew: () => void;
}

interface QuizQuestion {
  id: string;
  expression: ExpressionItem;
  options: { id: string; koreanMeaning: string; isCorrect: boolean }[];
}

function buildQuizQuestions(
  usedExpressions: ExpressionItem[],
  allExpressions: ExpressionItem[],
  seed: number,
): QuizQuestion[] {
  const pool = usedExpressions.length >= 3 ? usedExpressions : allExpressions;
  // Deterministic rotate + pick 3 unique expressions
  const rotated = [...pool].sort((a, b) => {
    const ha = (a.id.charCodeAt(0) * 31 + seed * 17) % 97;
    const hb = (b.id.charCodeAt(0) * 31 + seed * 17) % 97;
    return ha - hb;
  });
  const picked = rotated.slice(0, 3);

  return picked.map((target, qIdx) => {
    const distractors = allExpressions
      .filter((e) => e.id !== target.id && e.koreanMeaning !== target.koreanMeaning)
      .sort((a, b) => {
        const ha = (a.expression.length * 19 + qIdx * 13 + seed * 7) % 89;
        const hb = (b.expression.length * 19 + qIdx * 13 + seed * 7) % 89;
        return ha - hb;
      })
      .slice(0, 3);

    const options = [
      { id: target.id, koreanMeaning: target.koreanMeaning, isCorrect: true },
      ...distractors.map((d) => ({
        id: d.id,
        koreanMeaning: d.koreanMeaning,
        isCorrect: false,
      })),
    ].sort((a, b) => {
      const ha = (a.id.charCodeAt(a.id.length - 1) * 23 + qIdx * 11 + seed * 5) % 83;
      const hb = (b.id.charCodeAt(b.id.length - 1) * 23 + qIdx * 11 + seed * 5) % 83;
      return ha - hb;
    });

    return {
      id: `q-${seed}-${target.id}`,
      expression: target,
      options,
    };
  });
}

const MOTION_ANIMATION: Record<string, string> = {
  zoomIn: 'kenBurnsIn 9s ease-out forwards',
  panRight: 'kenBurnsPanRight 9s ease-out forwards',
  panLeft: 'kenBurnsPanLeft 9s ease-out forwards',
  pullOut: 'kenBurnsPullOut 9s ease-out forwards',
};

export function FinalPlayerScreen({
  project,
  clip,
  allExpressions,
  onBackToStoryboard,
  onStartNew,
}: FinalPlayerScreenProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showKorean, setShowKorean] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportPercent, setExportPercent] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);

  // Quiz state
  const [quizSeed, setQuizSeed] = useState(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Audio playback refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const decodedBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const triggeredLinesRef = useRef<Set<string>>(new Set());
  const musicRef = useRef<CozyAmbientMusic | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playOffsetRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);

  const usedExpressions = useMemo(() => {
    const fullText = project.beats
      .flatMap((b) => b.lines.map((l) => l.text))
      .join(' ');
    const found = findExpressionsInText(fullText, allExpressions);
    return found.length > 0
      ? found
      : allExpressions.filter((e) => project.selectedExpressionIds.includes(e.id));
  }, [project, allExpressions]);

  const quizQuestions = useMemo(
    () => buildQuizQuestions(usedExpressions, allExpressions, quizSeed),
    [usedExpressions, allExpressions, quizSeed],
  );

  // Ensure AudioContext & decode WAV buffers lazily
  const ensureAudioReady = useCallback(async () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    for (const lineClip of clip.lineClips) {
      if (lineClip.audioBase64 && !decodedBuffersRef.current.has(lineClip.lineId)) {
        try {
          const ab = base64ToArrayBuffer(lineClip.audioBase64);
          const decoded = await ctx.decodeAudioData(ab.slice(0));
          decodedBuffersRef.current.set(lineClip.lineId, decoded);
        } catch {
          // Ignore individual decode failure; fallback speech handles it
        }
      }
    }
    return ctx;
  }, [clip.lineClips]);

  const stopAllAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeSourcesRef.current.clear();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    musicRef.current?.stop();
  }, []);

  const triggerLineAudio = useCallback((lineId: string, text: string) => {
    const ctx = audioCtxRef.current;
    const buffer = decodedBuffersRef.current.get(lineId);
    if (ctx && buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.onended = () => activeSourcesRef.current.delete(src);
      activeSourcesRef.current.add(src);
      src.start();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.88;
      window.speechSynthesis.speak(utter);
    }
  }, []);

  const startPlaybackFrom = useCallback(
    async (offsetSec: number) => {
      stopAllAudio();
      const ctx = await ensureAudioReady();

      const clamped = offsetSec >= clip.totalDurationSec - 0.15 ? 0 : offsetSec;
      playOffsetRef.current = clamped;
      playStartPerfRef.current = performance.now();
      isPlayingRef.current = true;
      setIsPlaying(true);
      setCurrentTime(clamped);

      // Mark already-passed lines as triggered so they don't fire on mid-seek
      triggeredLinesRef.current = new Set(
        clip.lineClips
          .filter((lc) => lc.startSec < clamped - 0.15)
          .map((lc) => lc.lineId),
      );

      if (musicOn) {
        if (!musicRef.current) musicRef.current = new CozyAmbientMusic();
        musicRef.current.start(ctx);
      }

      const tick = () => {
        if (!isPlayingRef.current) return;
        const elapsed = (performance.now() - playStartPerfRef.current) / 1000;
        const nextTime = Math.min(clip.totalDurationSec, playOffsetRef.current + elapsed);
        setCurrentTime(nextTime);

        for (const lc of clip.lineClips) {
          if (
            !triggeredLinesRef.current.has(lc.lineId) &&
            nextTime >= lc.startSec &&
            nextTime < lc.endSec + 0.5
          ) {
            triggeredLinesRef.current.add(lc.lineId);
            triggerLineAudio(lc.lineId, lc.text);
          }
        }

        if (nextTime >= clip.totalDurationSec) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          stopAllAudio();
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [clip, ensureAudioReady, musicOn, stopAllAudio, triggerLineAudio],
  );

  const pausePlayback = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopAllAudio();
  }, [stopAllAudio]);

  // Toggle background music live while playing
  useEffect(() => {
    if (!isPlayingRef.current || !audioCtxRef.current) return;
    if (musicOn) {
      if (!musicRef.current) musicRef.current = new CozyAmbientMusic();
      musicRef.current.start(audioCtxRef.current);
    } else {
      musicRef.current?.stop();
    }
  }, [musicOn]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isPlayingRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopAllAudio();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [stopAllAudio]);

  const isOnCredits = currentTime >= clip.creditStartSec;
  const activeBeatIndex = isOnCredits
    ? project.beats.length - 1
    : Math.max(
        0,
        clip.beatTimings.findIndex(
          (b) => currentTime >= b.startSec && currentTime < b.endSec,
        ),
      );
  const activeBeat = project.beats[activeBeatIndex] ?? project.beats[0];

  const activeLine = !isOnCredits
    ? clip.lineClips.find(
        (lc) => currentTime >= lc.startSec - 0.1 && currentTime <= lc.endSec + 0.25,
      )
    : undefined;

  const activeSubtitleSegments = activeLine
    ? segmentLineWithExpressions(activeLine.text, allExpressions)
    : [];
  const activeLineExpressions = activeLine
    ? findExpressionsInText(activeLine.text, allExpressions)
    : [];

  const handleSeek = (nextSec: number) => {
    if (isPlaying) {
      void startPlaybackFrom(nextSec);
    } else {
      setCurrentTime(nextSec);
    }
  };

  const handleDownloadVideo = async () => {
    if (isExporting) return;
    pausePlayback();
    setExportError(null);
    setIsExporting(true);
    setExportPercent(2);
    try {
      const blob = await exportClipToWebm({
        project,
        clip,
        expressions: allExpressions,
        showKorean,
        includeMusic: musicOn,
        onProgress: setExportPercent,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = project.scene.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      a.href = url;
      a.download = `${safeName || 'my-movie-expression-clip'}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Could not export the video in this browser.',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const answeredCount = Object.keys(answers).length;
  const correctCount = quizQuestions.filter((q) => {
    const pickedId = answers[q.id];
    return q.options.some((opt) => opt.id === pickedId && opt.isCorrect);
  }).length;

  const formatSec = (s: number) => {
    const sec = Math.max(0, Math.floor(s));
    return `0:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-11 space-y-12">
      {/* Title Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-base font-semibold text-[#557251]">
            Ready to Present · {project.scene.style} · {usedExpressions.length}{' '}
            expressions
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#2D241C] mt-1">
            {project.scene.title}
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToStoryboard}
          className="self-start md:self-auto min-h-[48px] px-5 py-2.5 rounded-xl bg-[#FFFDF9] border border-[#D7C6A8] text-lg font-semibold text-[#5F5144] hover:text-[#2D241C] flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Edit Storyboard</span>
        </button>
      </div>

      {/* Main 16:9 Cinema Stage */}
      <section className="space-y-5">
        <div className="relative aspect-video w-full rounded-3xl overflow-hidden bg-[#2D241C] border-2 border-[#D7C6A8] shadow-md select-none">
          {/* Scene Image with Smooth Slow Zoom & Pan (Ken Burns) */}
          {!isOnCredits ? (
            <div className="absolute inset-0 overflow-hidden">
              <img
                key={activeBeat.beatNumber}
                src={activeBeat.imageUrl}
                alt={`Beat ${activeBeat.beatNumber}: ${activeBeat.sceneDescription}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover ken-burns-active"
                style={{
                  animation: MOTION_ANIMATION[activeBeat.motionPreset] ?? MOTION_ANIMATION.zoomIn,
                  animationPlayState: isPlaying ? 'running' : 'paused',
                }}
              />
              {/* Measured gradient scrim for subtitle readability */}
              <div className="absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#1A130D]/85 via-[#1A130D]/40 to-transparent pointer-events-none" />
            </div>
          ) : (
            /* Ending Credit Card */
            <div className="absolute inset-0 bg-[#FAF6EE] flex flex-col items-center justify-center p-8 sm:p-14 text-center">
              <div className="w-full h-full rounded-2xl border-2 border-[#C9D8C4] flex flex-col items-center justify-center p-6 space-y-5">
                <p className="text-xl sm:text-2xl font-semibold text-[#557251]">
                  {project.scene.title}
                </p>
                <p className="font-display text-2xl sm:text-4xl lg:text-[2.6rem] font-bold text-[#2D241C] leading-snug max-w-3xl">
                  Made with Google AI Studio · Script by Kim Juyoung
                </p>
                <p className="text-lg sm:text-xl text-[#6E5D4E]">
                  Learning Everyday English through Movies
                </p>
              </div>
            </div>
          )}

          {/* Subtle Beat Label (top left) */}
          {!isOnCredits && (
            <div className="absolute top-4 left-4 sm:top-6 sm:left-6 px-4 py-1.5 rounded-xl bg-[#2D241C]/65 backdrop-blur-xs text-[#FFFDF9] text-base sm:text-lg font-semibold">
              Beat {activeBeat.beatNumber} · {activeBeat.label} ({activeBeat.timeRange})
            </div>
          )}

          {/* Big Center Play Overlay when Paused at Start/End */}
          {!isPlaying && (currentTime === 0 || currentTime >= clip.totalDurationSec - 0.1) && (
            <button
              type="button"
              onClick={() => void startPlaybackFrom(0)}
              aria-label="Play full 30-second clip"
              className="absolute inset-0 bg-[#2D241C]/25 hover:bg-[#2D241C]/15 transition-colors flex items-center justify-center cursor-pointer"
            >
              <span className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] shadow-xl flex items-center justify-center transition-transform hover:scale-105">
                <Play className="w-12 h-12 fill-current ml-1.5" />
              </span>
            </button>
          )}

          {/* Live App-Overlaid English Subtitles + Optional Korean Meaning */}
          {!isOnCredits && activeLine && (
            <div className="absolute inset-x-4 sm:inset-x-10 bottom-4 sm:bottom-7 flex flex-col items-center text-center pointer-events-none space-y-2">
              <p className="text-[24px] sm:text-[30px] lg:text-[34px] font-bold leading-snug subtitle-outline line-clamp-2 max-w-4xl">
                {project.scene.format === 'dialogue' && (
                  <span className="mr-2 opacity-95">{activeLine.speaker}:</span>
                )}
                {activeSubtitleSegments.map((seg, i) => (
                  <span
                    key={i}
                    className={seg.expression ? 'subtitle-highlight' : undefined}
                  >
                    {seg.text}
                  </span>
                ))}
              </p>

              {showKorean && activeLineExpressions.length > 0 && (
                <p className="px-4 py-1.5 rounded-xl bg-[#2D241C]/75 text-[#FDF2C8] text-lg sm:text-2xl font-semibold leading-snug max-w-4xl">
                  {activeLineExpressions
                    .map(
                      (e) =>
                        `${e.expression.replace(/\s*\([^)]*\)/g, '')} = ${e.koreanMeaning}`,
                    )
                    .join('  ·  ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Scrubber & Beat Jump Controls */}
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5D9C3] p-5 sm:p-6 space-y-5">
          {/* Timeline Bar */}
          <div className="flex items-center gap-4">
            <span className="text-lg font-bold text-[#2D241C] tabular-nums w-12">
              {formatSec(currentTime)}
            </span>
            <input
              type="range"
              aria-label="Clip playback timeline"
              min={0}
              max={clip.totalDurationSec}
              step={0.1}
              value={currentTime}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="flex-1 h-3 accent-[#557251] cursor-pointer"
            />
            <span className="text-lg font-semibold text-[#6E5D4E] tabular-nums w-12 text-right">
              {formatSec(clip.totalDurationSec)}
            </span>
          </div>

          {/* Primary Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  isPlaying
                    ? pausePlayback()
                    : void startPlaybackFrom(currentTime)
                }
                className="min-h-[56px] px-7 py-3 rounded-2xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-xl font-bold flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-6 h-6 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-6 h-6 fill-current" />
                    <span>{currentTime > 0.2 ? 'Resume' : 'Play Full Clip'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void startPlaybackFrom(0)}
                className="min-h-[56px] px-5 py-3 rounded-2xl bg-[#FAF6EE] hover:bg-[#F1E8D7] border border-[#D7C6A8] text-lg font-semibold text-[#2D241C] flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-5 h-5 text-[#8C6B4F]" />
                <span>Replay</span>
              </button>

              {/* Show Korean Toggle */}
              <button
                type="button"
                aria-pressed={showKorean}
                onClick={() => setShowKorean((prev) => !prev)}
                className={`min-h-[56px] px-5 py-3 rounded-2xl border-2 text-lg font-bold flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer ${
                  showKorean
                    ? 'bg-[#FDF2C8] border-[#C9A238] text-[#2D241C]'
                    : 'bg-[#FAF6EE] border-[#D7C6A8] text-[#5F5144] hover:text-[#2D241C]'
                }`}
              >
                <Languages className="w-5 h-5 text-[#557251]" />
                <span>Show Korean: {showKorean ? 'ON' : 'OFF'}</span>
              </button>

              {/* Soft Background Music Toggle */}
              <button
                type="button"
                aria-pressed={musicOn}
                onClick={() => setMusicOn((prev) => !prev)}
                className={`min-h-[56px] px-4 py-3 rounded-2xl border text-lg font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                  musicOn
                    ? 'bg-[#E7F0E4] border-[#557251] text-[#2D241C]'
                    : 'bg-[#FAF6EE] border-[#D7C6A8] text-[#6E5D4E]'
                }`}
              >
                <Music className="w-5 h-5 text-[#557251]" />
                <span>Soft Music</span>
              </button>
            </div>

            {/* Download Video CTA */}
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownloadVideo()}
              className="min-h-[56px] px-6 py-3 rounded-2xl bg-[#FDF2C8] hover:bg-[#F5D469] disabled:opacity-60 border border-[#DEC47C] text-lg font-bold text-[#2D241C] flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="tabular-nums">Saving Video ({exportPercent}%)...</span>
                </>
              ) : (
                <>
                  <Download className="w-5 h-5 text-[#8C6B4F]" />
                  <span>Download Video</span>
                </>
              )}
            </button>
          </div>

          {exportError && (
            <p className="text-base font-semibold text-[#8A5A10]">{exportError}</p>
          )}

          {/* Jump to Any Beat */}
          <div className="pt-3 border-t border-[#EFE6D6] flex flex-wrap gap-2.5">
            {clip.beatTimings.map((bt, idx) => {
              const beat = project.beats[idx];
              const isActive = !isOnCredits && activeBeatIndex === idx;
              return (
                <button
                  key={bt.beatNumber}
                  type="button"
                  onClick={() => handleSeek(bt.startSec)}
                  className={`px-4 py-2 rounded-xl text-base font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#557251] text-[#FFFDF9]'
                      : 'bg-[#FAF6EE] hover:bg-[#F1E8D7] text-[#5F5144]'
                  }`}
                >
                  Beat {bt.beatNumber}: {beat.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleSeek(clip.creditStartSec)}
              className={`px-4 py-2 rounded-xl text-base font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isOnCredits
                  ? 'bg-[#557251] text-[#FFFDF9]'
                  : 'bg-[#FAF6EE] hover:bg-[#F1E8D7] text-[#5F5144]'
              }`}
            >
              Credit Card
            </button>
          </div>
        </div>
      </section>

      {/* Expressions Featured in This Video */}
      <section className="space-y-4">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#2D241C]">
          Expressions Used in This Clip
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {usedExpressions.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-[#FFFDF9] border border-[#E5D9C3] p-5 space-y-1.5"
            >
              <p className="text-sm font-semibold text-[#8C6B4F]">{item.movie}</p>
              <p className="text-xl font-bold text-[#2D241C]">{item.expression}</p>
              <p className="text-lg text-[#557251] font-medium">{item.koreanMeaning}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bonus: 3-Question Expression Quiz */}
      <section className="rounded-3xl bg-[#FFFDF9] border border-[#E5D9C3] p-6 sm:p-9 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#EFE6D6] pb-5">
          <div>
            <p className="text-base font-semibold text-[#557251] flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              <span>Class Audience Check</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#2D241C] mt-1">
              3-Question Expression Quiz
            </h2>
            <p className="text-lg text-[#5F5144] mt-1">
              Pick the Korean meaning for each expression from the clip.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xl font-bold text-[#2D241C] tabular-nums">
              Score: {correctCount} / {quizQuestions.length}
            </span>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setQuizSeed((s) => s + 1);
              }}
              className="min-h-[46px] px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#FDF2C8] border border-[#D7C6A8] text-base font-semibold text-[#2D241C] whitespace-nowrap cursor-pointer"
            >
              New 3 Questions
            </button>
          </div>
        </div>

        <div className="space-y-8">
          {quizQuestions.map((q, qIdx) => {
            const chosenId = answers[q.id];
            const isAnswered = Boolean(chosenId);
            return (
              <div key={q.id} className="space-y-4">
                <div className="space-y-1">
                  <p className="text-base font-semibold text-[#8C6B4F]">
                    Question {qIdx + 1} · {q.expression.movie}
                  </p>
                  <h3 className="text-2xl font-bold text-[#2D241C]">
                    What does &ldquo;{q.expression.expression}&rdquo; mean?
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {q.options.map((opt) => {
                    const isPicked = chosenId === opt.id;
                    let styleClass =
                      'bg-[#FAF6EE] border-[#E5D9C3] hover:border-[#B9A486] text-[#2D241C]';
                    let badgeText = '';

                    if (isAnswered) {
                      if (opt.isCorrect) {
                        styleClass = 'bg-[#E7F0E4] border-[#557251] text-[#2D241C]';
                        badgeText = 'Correct';
                      } else if (isPicked) {
                        styleClass = 'bg-[#FDF2C8] border-[#C99738] text-[#5C4312]';
                        badgeText = 'Not quite';
                      } else {
                        styleClass = 'bg-[#FAF6EE]/60 border-[#EFE6D6] text-[#8E7F70]';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isAnswered}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                        }
                        className={`min-h-[60px] text-left px-5 py-4 rounded-2xl border-2 text-lg font-semibold flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default ${styleClass}`}
                      >
                        <span>{opt.koreanMeaning}</span>
                        {badgeText && (
                          <span className="text-sm font-bold shrink-0">{badgeText}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {answeredCount === quizQuestions.length && (
          <div className="rounded-2xl bg-[#E7F0E4] border border-[#B8CEB3] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <CheckCircle2 className="w-8 h-8 text-[#557251] shrink-0" />
              <div>
                <p className="text-xl font-bold text-[#2D241C]">
                  {correctCount === quizQuestions.length
                    ? "You're over the moon! Perfect 3 / 3!"
                    : `Nice work! You got ${correctCount} out of ${quizQuestions.length}.`}
                </p>
                <p className="text-base text-[#5F5144]">
                  Ready to create another clip with new movie expressions?
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartNew}
              className="min-h-[52px] px-6 py-3 rounded-xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-lg font-bold whitespace-nowrap cursor-pointer"
            >
              Make Another Clip
            </button>
          </div>
        )}
      </section>

      {/* Credit Footer */}
      <footer className="pt-4 border-t border-[#E5D9C3] text-center text-lg text-[#6E5D4E] pb-6">
        Made with Google AI Studio · Script by Kim Juyoung
      </footer>
    </main>
  );
}
