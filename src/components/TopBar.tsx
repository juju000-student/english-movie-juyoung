import type { ScreenId } from '../types';

interface TopBarProps {
  currentScreen: ScreenId;
  canOpenStoryboard: boolean;
  canOpenFinal: boolean;
  onNavigate: (screen: ScreenId) => void;
  onStartDemo: () => void;
}

export function TopBar({
  currentScreen,
  canOpenStoryboard,
  canOpenFinal,
  onNavigate,
  onStartDemo,
}: TopBarProps) {
  const navItems: { id: ScreenId; label: string; enabled: boolean }[] = [
    { id: 'home', label: 'Home', enabled: true },
    { id: 'expressions', label: 'Expressions', enabled: true },
    { id: 'scene', label: 'Scene', enabled: true },
    { id: 'storyboard', label: 'Storyboard', enabled: canOpenStoryboard },
    { id: 'final', label: 'Watch', enabled: canOpenFinal },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur-sm border-b border-[#E5D9C3]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2D241C] hover:text-[#557251] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          My Movie Expression Clip
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Workflow steps"
          className="hidden md:flex items-center gap-7 text-base font-semibold"
        >
          {navItems.map((item) => {
            const active =
              currentScreen === item.id ||
              (currentScreen === 'generating' && item.id === 'final');
            return (
              <button
                key={item.id}
                type="button"
                disabled={!item.enabled}
                onClick={() => onNavigate(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? 'text-[#557251] underline decoration-2 underline-offset-8'
                    : 'text-[#5F5144] hover:text-[#2D241C]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          {currentScreen === 'final' ? (
            <button
              type="button"
              onClick={() => onNavigate('expressions')}
              className="px-5 py-2.5 rounded-xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-base font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Make New Clip
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartDemo}
              className="px-5 py-2.5 rounded-xl bg-[#557251] hover:bg-[#425B3E] text-[#FFFDF9] text-base font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try the Demo
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
