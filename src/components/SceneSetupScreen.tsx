import { ArrowLeft, Loader2, Sparkles } from 'lucide-react';
import { SCENE_PRESETS } from '../data/expressions';
import type { ExpressionItem, SceneConfig, ScriptFormat, VisualStyle } from '../types';

interface SceneSetupScreenProps {
  scene: SceneConfig;
  selectedExpressions: ExpressionItem[];
  isGenerating: boolean;
  errorMessage: string | null;
  onChangeScene: (next: SceneConfig) => void;
  onBack: () => void;
  onGenerateStoryboard: () => void;
}

const STYLE_OPTIONS: { value: VisualStyle; label: string; detail: string }[] = [
  { value: '2D animation', label: '2D animation', detail: 'Warm storybook anime lines' },
  { value: 'clay', label: 'Clay', detail: 'Cozy stop-motion textures' },
  { value: 'watercolor', label: 'Watercolor', detail: 'Soft pastel ink & washes' },
  { value: 'comic', label: 'Comic', detail: 'Crisp graphic novel panels' },
];

const FORMAT_OPTIONS: { value: ScriptFormat; label: string; detail: string }[] = [
  { value: 'dialogue', label: 'Dialogue (2 characters)', detail: 'Two voices talking back and forth' },
  { value: 'narration', label: 'Narration (1 voice)', detail: 'One gentle storyteller voice' },
];

export function SceneSetupScreen({
  scene,
  selectedExpressions,
  isGenerating,
  errorMessage,
  onChangeScene,
  onBack,
  onGenerateStoryboard,
}: SceneSetupScreenProps) {
  const canSubmit =
    scene.place.trim().length > 0 &&
    scene.characters.trim().length > 0 &&
    scene.situation.trim().length > 0 &&
    !isGenerating;

  return (
    <main className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-base font-semibold text-[#557251]">Step 2 of 4</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#2D241C] mt-1">
            Set the Scene
          </h1>
          <p className="text-xl text-[#5F5144] mt-2">
            Describe where your clip takes place, who is in it, and pick your visual style.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="self-start sm:self-auto min-h-[48px] px-4 py-2 text-lg font-semibold text-[#5F5144] hover:text-[#2D241C] flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back to Expressions</span>
        </button>
      </div>

      {/* Quick Idea Starters */}
      <div className="space-y-2.5">
        <p className="text-base font-semibold text-[#6E5D4E]">
          Need an idea? Fill with a campus starter:
        </p>
        <div className="flex flex-wrap gap-3">
          {SCENE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                onChangeScene({
                  ...scene,
                  title: preset.label,
                  place: preset.place,
                  characters: preset.characters,
                  situation: preset.situation,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-[#FFFDF9] hover:bg-[#FDF2C8] border border-[#D7C6A8] text-base font-semibold text-[#2D241C] transition-colors whitespace-nowrap cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Form Card */}
      <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5D9C3] p-6 sm:p-9 space-y-7">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <label className="block space-y-2">
            <span className="text-xl font-bold text-[#2D241C]">Place</span>
            <input
              type="text"
              value={scene.place}
              onChange={(e) => onChangeScene({ ...scene, place: e.target.value })}
              placeholder="e.g., A sunny university dorm room"
              className="w-full min-h-[56px] px-4 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-xl text-[#2D241C] placeholder:text-[#8E7F70]"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-xl font-bold text-[#2D241C]">Characters</span>
            <input
              type="text"
              value={scene.characters}
              onChange={(e) => onChangeScene({ ...scene, characters: e.target.value })}
              placeholder="e.g., Mina (yellow cardigan) and Leo (green jacket)"
              className="w-full min-h-[56px] px-4 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-xl text-[#2D241C] placeholder:text-[#8E7F70]"
            />
          </label>
        </div>

        <label className="block space-y-2">
          <span className="text-xl font-bold text-[#2D241C]">Situation</span>
          <textarea
            rows={3}
            value={scene.situation}
            onChange={(e) => onChangeScene({ ...scene, situation: e.target.value })}
            placeholder="Describe what happens in 1–2 friendly sentences (original characters only, no movie characters or logos)."
            className="w-full px-4 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-xl text-[#2D241C] placeholder:text-[#8E7F70] leading-relaxed"
          />
        </label>

        {/* Visual Style Menu */}
        <div className="space-y-3">
          <p className="text-xl font-bold text-[#2D241C]">Visual Style</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {STYLE_OPTIONS.map((opt) => {
              const active = scene.style === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeScene({ ...scene, style: opt.value })}
                  className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#E7F0E4] border-[#557251]'
                      : 'bg-[#FAF6EE] border-[#E5D9C3] hover:border-[#B9A486]'
                  }`}
                >
                  <p className="text-xl font-bold text-[#2D241C]">{opt.label}</p>
                  <p className="text-base text-[#5F5144] mt-1">{opt.detail}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Format Menu */}
        <div className="space-y-3">
          <p className="text-xl font-bold text-[#2D241C]">Voice Format</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FORMAT_OPTIONS.map((opt) => {
              const active = scene.format === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeScene({ ...scene, format: opt.value })}
                  className={`text-left p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#E7F0E4] border-[#557251]'
                      : 'bg-[#FAF6EE] border-[#E5D9C3] hover:border-[#B9A486]'
                  }`}
                >
                  <p className="text-xl font-bold text-[#2D241C]">{opt.label}</p>
                  <p className="text-base text-[#5F5144] mt-1">{opt.detail}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary of chosen expressions */}
        <div className="pt-4 border-t border-[#EFE6D6]">
          <p className="text-base font-semibold text-[#6E5D4E]">
            Expressions that will be included word-for-word ({selectedExpressions.length}):
          </p>
          <p className="text-lg text-[#2D241C] mt-1.5 leading-relaxed">
            {selectedExpressions.map((e) => e.expression).join(' · ')}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDF2C8] border border-[#DEC47C] px-5 py-4 text-lg font-medium text-[#5C4312]"
          >
            {errorMessage}
          </div>
        )}
      </div>

      {/* Single Main CTA */}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={!canSubmit}
          onClick={onGenerateStoryboard}
          className="w-full sm:w-auto min-h-[64px] px-10 py-4 rounded-2xl bg-[#557251] hover:bg-[#425B3E] disabled:bg-[#C7CEBF] disabled:text-[#667063] text-[#FFFDF9] text-xl font-bold flex items-center justify-center gap-3 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin" />
              <span>Writing 4-Beat Script &amp; Art...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-6 h-6" />
              <span>Create 4-Beat Storyboard</span>
            </>
          )}
        </button>
      </div>
    </main>
  );
}
