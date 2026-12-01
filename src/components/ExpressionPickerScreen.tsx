import { useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Plus, X } from 'lucide-react';
import type { ExpressionItem } from '../types';

interface ExpressionPickerScreenProps {
  allExpressions: ExpressionItem[];
  selectedIds: string[];
  onToggleExpression: (id: string) => void;
  onAddCustomExpression: (item: Omit<ExpressionItem, 'id' | 'isCustom'>) => void;
  onRemoveCustomExpression: (id: string) => void;
  onNext: () => void;
}

export function ExpressionPickerScreen({
  allExpressions,
  selectedIds,
  onToggleExpression,
  onAddCustomExpression,
  onRemoveCustomExpression,
  onNext,
}: ExpressionPickerScreenProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newExpression, setNewExpression] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newMovie, setNewMovie] = useState('');
  const [formError, setFormError] = useState('');

  const selectedItems = allExpressions.filter((e) => selectedIds.includes(e.id));
  const selectedCount = selectedItems.length;
  const distinctMovies = new Set(selectedItems.map((e) => e.movie.trim().toLowerCase()));
  const movieCount = distinctMovies.size;

  const hasEnoughExpressions = selectedCount >= 5;
  const hasMultipleMovies = movieCount >= 2;
  const isReady = hasEnoughExpressions && hasMultipleMovies;

  // Group expressions by movie, preserving order
  const movieGroups = new Map<string, ExpressionItem[]>();
  for (const item of allExpressions) {
    const existing = movieGroups.get(item.movie) ?? [];
    existing.push(item);
    movieGroups.set(item.movie, existing);
  }

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpression.trim() || !newMeaning.trim() || !newMovie.trim()) {
      setFormError('Please fill in the expression, Korean meaning, and movie name.');
      return;
    }
    onAddCustomExpression({
      expression: newExpression.trim(),
      koreanMeaning: newMeaning.trim(),
      movie: newMovie.trim(),
    });
    setNewExpression('');
    setNewMeaning('');
    setNewMovie('');
    setFormError('');
    setShowAddForm(false);
  };

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8">
      {/* Header & Counter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div>
          <p className="text-base font-semibold text-[#557251]">Step 1 of 4</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#2D241C] mt-1">
            Pick Your Movie Expressions
          </h1>
          <p className="text-xl text-[#5F5144] mt-2">
            Tap at least 5 expressions from 2 or more movies to build your clip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="px-5 py-3 rounded-2xl bg-[#FFFDF9] border border-[#D7C6A8] text-xl font-bold text-[#2D241C] tabular-nums">
            {selectedCount} / 5 selected
            <span className="font-normal text-[#6E5D4E]">
              {' '}
              · {movieCount} {movieCount === 1 ? 'movie' : 'movies'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[52px] px-5 py-3 rounded-2xl bg-[#FDF2C8] hover:bg-[#F5D469] text-[#2D241C] border border-[#DEC47C] text-lg font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            {showAddForm ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            <span>{showAddForm ? 'Close Form' : 'Add Custom Expression'}</span>
          </button>
        </div>
      </div>

      {/* Warning banner when < 5 expressions or only 1 movie */}
      {!isReady && (
        <div
          role="status"
          className="rounded-2xl bg-[#FDF2C8] border border-[#DEC47C] px-6 py-4 flex items-start gap-4 text-[#5C4312]"
        >
          <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5 text-[#8A5A10]" />
          <div className="text-lg font-medium space-y-1">
            {!hasEnoughExpressions && (
              <p>
                Choose at least <strong>{5 - selectedCount} more</strong>{' '}
                {5 - selectedCount === 1 ? 'expression' : 'expressions'} (minimum 5
                required).
              </p>
            )}
            {selectedCount > 0 && !hasMultipleMovies && (
              <p>
                Only 1 movie is selected right now — pick at least one expression from a{' '}
                <strong>second movie</strong> for variety.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Custom Expression Inline Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl bg-[#FFFDF9] border border-[#D7C6A8] p-6 sm:p-7 space-y-5"
        >
          <h2 className="text-2xl font-bold text-[#2D241C]">
            Add Your Own Expression
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <label className="block space-y-2">
              <span className="text-lg font-semibold text-[#2D241C]">
                English Expression
              </span>
              <input
                type="text"
                value={newExpression}
                onChange={(e) => setNewExpression(e.target.value)}
                placeholder="e.g., break the ice"
                className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg text-[#2D241C] placeholder:text-[#8E7F70]"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-lg font-semibold text-[#2D241C]">
                Korean Meaning
              </span>
              <input
                type="text"
                value={newMeaning}
                onChange={(e) => setNewMeaning(e.target.value)}
                placeholder="e.g., 어색한 분위기를 깨다"
                className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg text-[#2D241C] placeholder:text-[#8E7F70]"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-lg font-semibold text-[#2D241C]">
                Movie Title
              </span>
              <input
                type="text"
                value={newMovie}
                onChange={(e) => setNewMovie(e.target.value)}
                placeholder="e.g., The Intern"
                className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg text-[#2D241C] placeholder:text-[#8E7F70]"
              />
            </label>
          </div>

          {formError && (
            <p className="text-lg font-semibold text-[#8A5A10]">{formError}</p>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[52px] px-6 py-3 rounded-xl bg-[#FAF6EE] border border-[#D7C6A8] text-lg font-semibold text-[#5F5144] hover:text-[#2D241C] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[52px] px-7 py-3 rounded-xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-lg font-bold cursor-pointer"
            >
              Save &amp; Select
            </button>
          </div>
        </form>
      )}

      {/* Movie Expression Groups */}
      <div className="space-y-9">
        {Array.from(movieGroups.entries()).map(([movie, items]) => {
          const pickedInMovie = items.filter((i) => selectedIds.includes(i.id)).length;
          return (
            <section key={movie} className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E5D9C3] pb-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#2D241C]">
                  {movie}
                </h2>
                <span className="text-lg text-[#6E5D4E] tabular-nums">
                  {pickedInMovie} of {items.length} chosen
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  return (
                    <div key={item.id} className="relative flex">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onToggleExpression(item.id)}
                        className={`w-full text-left rounded-2xl p-5 border-2 transition-all flex items-start justify-between gap-4 cursor-pointer ${
                          isSelected
                            ? 'bg-[#E7F0E4] border-[#557251] shadow-sm'
                            : 'bg-[#FFFDF9] border-[#E5D9C3] hover:border-[#B9A486] hover:bg-[#FDF9F0]'
                        }`}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <p className="text-xl font-bold text-[#2D241C] leading-snug">
                            {item.expression}
                          </p>
                          <p className="text-lg text-[#5F5144] leading-snug">
                            {item.koreanMeaning}
                          </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center border-2 mt-0.5 transition-colors ${
                            isSelected
                              ? 'bg-[#557251] border-[#557251] text-[#FFFDF9]'
                              : 'bg-[#FAF6EE] border-[#CBB99B] text-transparent'
                          }`}
                        >
                          <Check className="w-5 h-5 stroke-[3]" />
                        </span>
                      </button>

                      {item.isCustom && (
                        <button
                          type="button"
                          aria-label={`Remove ${item.expression}`}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onRemoveCustomExpression(item.id);
                          }}
                          className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[#FAF6EE] border border-[#D7C6A8] text-[#6E5D4E] hover:text-[#2D241C] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Single Primary Bottom Action */}
      <div className="pt-6 border-t border-[#E5D9C3] flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-lg text-[#5F5144]">
          {isReady
            ? `Great mix! ${selectedCount} expressions from ${movieCount} movies ready.`
            : 'Pick at least 5 expressions across 2 or more movies to continue.'}
        </p>

        <button
          type="button"
          disabled={!isReady}
          onClick={onNext}
          className="w-full sm:w-auto min-h-[60px] px-9 py-4 rounded-2xl bg-[#557251] hover:bg-[#425B3E] disabled:bg-[#C7CEBF] disabled:text-[#667063] text-[#FFFDF9] text-xl font-bold flex items-center justify-center gap-3 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <span>Next: Set the Scene</span>
          <ArrowRight className="w-6 h-6" />
        </button>
      </div>
    </main>
  );
}
