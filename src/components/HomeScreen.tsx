import { Film, Play, Sparkles } from 'lucide-react';
import { HOME_HERO_IMAGE, PRELOADED_EXPRESSIONS, PRELOADED_MOVIES } from '../data/expressions';

interface HomeScreenProps {
  onTryDemo: () => void;
  onMakeMyOwn: () => void;
  isDemoCached: boolean;
}

export function HomeScreen({
  onTryDemo,
  onMakeMyOwn,
  isDemoCached,
}: HomeScreenProps) {
  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-14">
      {/* Split 2-column classroom-friendly hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
          <p className="text-lg font-semibold text-[#557251]">
            Learning Everyday English through Movies
          </p>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.12] tracking-tight text-[#2D241C]">
            My Movie Expression Clip
          </h1>

          <p className="text-xl sm:text-2xl leading-relaxed text-[#5F5144]">
            Turn movie English expressions into a 30-second animated clip with
            gentle English voice and clear subtitles.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <button
              type="button"
              onClick={onTryDemo}
              className="flex-1 min-h-[64px] px-7 py-4 rounded-2xl bg-[#557251] hover:bg-[#425B3E] active:scale-[0.99] text-[#FFFDF9] text-xl font-bold shadow-sm transition-all flex items-center justify-center gap-3 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-6 h-6 fill-current shrink-0" />
              <span>Try the Demo</span>
            </button>

            <button
              type="button"
              onClick={onMakeMyOwn}
              className="flex-1 min-h-[64px] px-7 py-4 rounded-2xl bg-[#FFFDF9] hover:bg-[#FDF2C8] active:scale-[0.99] text-[#2D241C] border-2 border-[#D7C6A8] text-xl font-bold transition-all flex items-center justify-center gap-3 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-6 h-6 text-[#8C6B4F] shrink-0" />
              <span>Make My Own</span>
            </button>
          </div>

          <p className="text-base text-[#6E5D4E]">
            Demo sample: &ldquo;Juyoung&apos;s First Night in the Dorm&rdquo; · 9 expressions
            from 3 movies
            {isDemoCached ? ' · Instant replay ready' : ''}
          </p>
        </div>

        {/* Cozy hand-painted 2D animation illustration */}
        <div className="lg:col-span-6 flex">
          <div className="w-full rounded-3xl overflow-hidden border border-[#E5D9C3] bg-[#F1E8D7] shadow-sm relative min-h-[280px]">
            <img
              src={HOME_HERO_IMAGE}
              alt="Cozy sunlit dorm study desk with a wooden film clapperboard, notebook, tea mug, and potted plant"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2D241C]/80 via-[#2D241C]/35 to-transparent p-6 pt-14">
              <p className="text-[#FFFDF9] text-xl font-bold">
                Juyoung&apos;s First Night in the Dorm
              </p>
              <p className="text-[#FDF2C8] text-base mt-1">
                Soft 2D animation · 4 beats · 30 seconds · English voice &amp; Korean toggle
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Course Movie Expression Bank Overview */}
      <section className="pt-4 border-t border-[#E5D9C3] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#2D241C]">
              Preloaded Course Expression Bank
            </h2>
            <p className="text-lg text-[#5F5144] mt-1">
              15 everyday expressions from 3 movies — plus add your own anytime.
            </p>
          </div>
          <p className="text-base font-semibold text-[#8C6B4F] flex items-center gap-2 shrink-0">
            <Film className="w-5 h-5" />
            <span>3 Movies · 15 Expressions</span>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PRELOADED_MOVIES.map((movie) => {
            const items = PRELOADED_EXPRESSIONS.filter((e) => e.movie === movie);
            return (
              <div
                key={movie}
                className="rounded-2xl bg-[#FFFDF9] border border-[#E5D9C3] p-6 space-y-4"
              >
                <div className="flex items-baseline justify-between border-b border-[#EFE6D6] pb-3">
                  <h3 className="text-2xl font-bold text-[#2D241C]">{movie}</h3>
                  <span className="text-base text-[#8C6B4F] tabular-nums">
                    {items.length} phrases
                  </span>
                </div>
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li key={item.id} className="leading-snug">
                      <p className="text-lg font-semibold text-[#2D241C]">
                        {item.expression}
                      </p>
                      <p className="text-base text-[#6E5D4E]">{item.koreanMeaning}</p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
