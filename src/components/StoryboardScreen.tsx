import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Film,
  Loader2,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  countStoryboardWords,
  findExpressionsInText,
  segmentLineWithExpressions,
} from '../lib/highlight';
import type { ExpressionItem, StoryBeat, StoryboardProject } from '../types';

interface StoryboardScreenProps {
  project: StoryboardProject;
  allExpressions: ExpressionItem[];
  regeneratingBeatNumber: number | null;
  errorMessage: string | null;
  onUpdateBeat: (beatNumber: number, updated: StoryBeat) => void;
  onRegenerateBeat: (beat: StoryBeat) => void;
  onBack: () => void;
  onMakeVideo: () => void;
}

export function StoryboardScreen({
  project,
  allExpressions,
  regeneratingBeatNumber,
  errorMessage,
  onUpdateBeat,
  onRegenerateBeat,
  onBack,
  onMakeVideo,
}: StoryboardScreenProps) {
  const [editingBeat, setEditingBeat] = useState<number | null>(null);
  const [draftDescription, setDraftDescription] = useState('');
  const [draftLines, setDraftLines] = useState<{ id: string; speaker: string; text: string }[]>([]);
  const [inspectedExpression, setInspectedExpression] = useState<ExpressionItem | null>(
    null,
  );

  const selectedExpressions = allExpressions.filter((e) =>
    project.selectedExpressionIds.includes(e.id),
  );
  const lookupPool =
    selectedExpressions.length > 0 ? selectedExpressions : allExpressions;

  const totalWords = countStoryboardWords(project.beats);

  const startEdit = (beat: StoryBeat) => {
    setEditingBeat(beat.beatNumber);
    setDraftDescription(beat.sceneDescription);
    setDraftLines(beat.lines.map((l) => ({ ...l })));
  };

  const cancelEdit = () => {
    setEditingBeat(null);
  };

  const saveEdit = (beat: StoryBeat) => {
    const cleanedLines = draftLines
      .map((l) => ({ ...l, speaker: l.speaker.trim() || 'Speaker', text: l.text.trim() }))
      .filter((l) => l.text.length > 0);

    const used = findExpressionsInText(
      cleanedLines.map((l) => l.text).join(' '),
      lookupPool,
    ).map((e) => e.expression);

    onUpdateBeat(beat.beatNumber, {
      ...beat,
      sceneDescription: draftDescription.trim() || beat.sceneDescription,
      lines: cleanedLines.length > 0 ? cleanedLines : beat.lines,
      expressionsUsed: used,
    });
    setEditingBeat(null);
  };

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-base font-semibold text-[#557251]">
            Step 3 of 4 · {project.scene.style} ·{' '}
            {project.scene.format === 'dialogue' ? 'Dialogue' : 'Narration'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#2D241C]">
            {project.scene.title}
          </h1>
          <p className="text-lg text-[#5F5144]">
            Tap any highlighted expression to see its Korean meaning and movie.
            <span className="ml-2 font-semibold text-[#2D241C] tabular-nums">
              · {totalWords} English words · 30 seconds
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!project.isDemo && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[54px] px-5 py-3 rounded-2xl bg-[#FFFDF9] border border-[#D7C6A8] text-lg font-semibold text-[#5F5144] hover:text-[#2D241C] flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Edit Scene</span>
            </button>
          )}

          <button
            type="button"
            onClick={onMakeVideo}
            className="min-h-[58px] px-8 py-3.5 rounded-2xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-xl font-bold flex items-center gap-3 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>Make the Video</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FDF2C8] border border-[#DEC47C] px-6 py-4 text-lg font-medium text-[#5C4312]"
        >
          {errorMessage}
        </div>
      )}

      {/* 4 Beat Storyboard Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
        {project.beats.map((beat) => {
          const isEditing = editingBeat === beat.beatNumber;
          const isRegenerating = regeneratingBeatNumber === beat.beatNumber;
          const matchedInBeat = findExpressionsInText(
            beat.lines.map((l) => l.text).join(' '),
            lookupPool,
          );

          return (
            <article
              key={beat.beatNumber}
              className="rounded-3xl bg-[#FFFDF9] border border-[#E5D9C3] overflow-hidden flex flex-col"
            >
              {/* Scene Visual */}
              <div className="relative aspect-video bg-[#F1E8D7] overflow-hidden border-b border-[#EFE6D6]">
                <img
                  src={beat.imageUrl}
                  alt={`Beat ${beat.beatNumber}: ${beat.sceneDescription}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {isRegenerating && (
                  <div className="absolute inset-0 bg-[#FAF6EE]/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-[#2D241C]">
                    <Loader2 className="w-9 h-9 animate-spin text-[#557251]" />
                    <p className="text-xl font-bold">Regenerating Beat {beat.beatNumber}...</p>
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  {/* Quiet editorial kicker (no pill sandwich) */}
                  <div className="flex items-baseline justify-between gap-4 border-b border-[#EFE6D6] pb-3">
                    <h2 className="text-2xl font-bold text-[#2D241C]">
                      Beat {beat.beatNumber} · {beat.label}
                    </h2>
                    <span className="text-lg font-semibold text-[#8C6B4F] tabular-nums whitespace-nowrap">
                      {beat.timeRange}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-4">
                      <label className="block space-y-1.5">
                        <span className="text-base font-semibold text-[#5F5144]">
                          Scene Description
                        </span>
                        <textarea
                          rows={2}
                          value={draftDescription}
                          onChange={(e) => setDraftDescription(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg text-[#2D241C]"
                        />
                      </label>

                      <div className="space-y-3">
                        <span className="text-base font-semibold text-[#5F5144]">
                          English Lines
                        </span>
                        {draftLines.map((line, idx) => (
                          <div key={line.id} className="flex flex-col sm:flex-row gap-2.5">
                            <input
                              type="text"
                              value={line.speaker}
                              onChange={(e) => {
                                const next = [...draftLines];
                                next[idx] = { ...next[idx], speaker: e.target.value };
                                setDraftLines(next);
                              }}
                              aria-label="Speaker name"
                              className="sm:w-32 px-3 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg font-semibold text-[#2D241C]"
                            />
                            <input
                              type="text"
                              value={line.text}
                              onChange={(e) => {
                                const next = [...draftLines];
                                next[idx] = { ...next[idx], text: e.target.value };
                                setDraftLines(next);
                              }}
                              aria-label="Spoken line"
                              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg text-[#2D241C]"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end gap-3 pt-1">
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="min-h-[46px] px-4 py-2 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-base font-semibold text-[#5F5144] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(beat)}
                          className="min-h-[46px] px-5 py-2 rounded-xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-base font-bold flex items-center gap-2 cursor-pointer"
                        >
                          <Check className="w-5 h-5" />
                          <span>Save Beat</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-lg text-[#5F5144] leading-relaxed">
                        {beat.sceneDescription}
                      </p>

                      {/* Spoken English Lines with clickable bold highlighted expressions */}
                      <div className="space-y-3 pt-1">
                        {beat.lines.map((line) => {
                          const segments = segmentLineWithExpressions(
                            line.text,
                            lookupPool,
                          );
                          return (
                            <p
                              key={line.id}
                              className="text-xl leading-relaxed text-[#2D241C]"
                            >
                              <span className="font-bold text-[#8C6B4F] mr-2">
                                {line.speaker}:
                              </span>
                              <span>
                                &ldquo;
                                {segments.map((seg, idx) =>
                                  seg.expression ? (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() =>
                                        setInspectedExpression(seg.expression)
                                      }
                                      className="inline font-bold text-[#3D5E38] bg-[#F5D469]/65 hover:bg-[#F5D469] px-1.5 py-0.5 rounded-md underline decoration-[#557251]/60 underline-offset-4 transition-colors cursor-pointer"
                                    >
                                      {seg.text}
                                    </button>
                                  ) : (
                                    <span key={idx}>{seg.text}</span>
                                  ),
                                )}
                                &rdquo;
                              </span>
                            </p>
                          );
                        })}
                      </div>

                      {/* Expressions Used in This Beat */}
                      {matchedInBeat.length > 0 && (
                        <div className="pt-2">
                          <p className="text-base text-[#6E5D4E]">
                            Expressions in this beat:{' '}
                            {matchedInBeat.map((expr, i) => (
                              <span key={expr.id}>
                                {i > 0 && ' · '}
                                <button
                                  type="button"
                                  onClick={() => setInspectedExpression(expr)}
                                  className="font-bold text-[#557251] hover:underline cursor-pointer"
                                >
                                  {expr.expression}
                                </button>
                              </span>
                            ))}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Card Actions: Edit & Regenerate this beat */}
                {!isEditing && (
                  <div className="pt-4 border-t border-[#EFE6D6] flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isRegenerating}
                      onClick={() => startEdit(beat)}
                      className="min-h-[48px] px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#FDF2C8] border border-[#D7C6A8] text-base font-semibold text-[#2D241C] flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <Edit3 className="w-4 h-4 text-[#8C6B4F]" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={regeneratingBeatNumber !== null}
                      onClick={() => onRegenerateBeat(beat)}
                      className="min-h-[48px] px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#E7F0E4] border border-[#D7C6A8] text-base font-semibold text-[#2D241C] flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-4 h-4 text-[#557251] ${isRegenerating ? 'animate-spin' : ''}`}
                      />
                      <span>Regenerate this beat</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom Primary Action */}
      <div className="pt-4 flex justify-center">
        <button
          type="button"
          onClick={onMakeVideo}
          className="w-full sm:w-auto min-h-[64px] px-12 py-4 rounded-2xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-2xl font-bold flex items-center justify-center gap-3 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
        >
          <Play className="w-7 h-7 fill-current" />
          <span>Make the Video</span>
        </button>
      </div>

      {/* Expression Meaning Card Modal (on tap) */}
      {inspectedExpression && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="expr-modal-title"
          onClick={() => setInspectedExpression(null)}
          className="fixed inset-0 z-50 bg-[#2D241C]/50 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#FFFDF9] border-2 border-[#D7C6A8] p-7 sm:p-8 shadow-xl space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 text-lg font-semibold text-[#557251]">
                <Film className="w-5 h-5" />
                <span>From {inspectedExpression.movie}</span>
              </div>
              <button
                type="button"
                aria-label="Close expression card"
                onClick={() => setInspectedExpression(null)}
                className="w-10 h-10 rounded-xl bg-[#FAF6EE] hover:bg-[#F1E8D7] flex items-center justify-center text-[#5F5144] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <h3
                id="expr-modal-title"
                className="text-3xl font-bold text-[#2D241C] leading-snug"
              >
                {inspectedExpression.expression}
              </h3>
              <p className="text-2xl font-semibold text-[#557251] bg-[#E7F0E4] rounded-2xl px-5 py-4">
                {inspectedExpression.koreanMeaning}
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setInspectedExpression(null)}
                className="min-h-[50px] px-7 py-2.5 rounded-xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-lg font-bold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
