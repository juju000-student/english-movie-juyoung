import { Film, Volume2 } from 'lucide-react';

interface GeneratingScreenProps {
  title: string;
  percent: number;
  message: string;
  previewImage: string;
}

export function GeneratingScreen({
  title,
  percent,
  message,
  previewImage,
}: GeneratingScreenProps) {
  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
      <div className="rounded-3xl bg-[#FFFDF9] border border-[#E5D9C3] p-8 sm:p-12 space-y-8 text-center">
        <div className="w-full max-w-md mx-auto aspect-video rounded-2xl overflow-hidden border border-[#E5D9C3] bg-[#F1E8D7]">
          <img
            src={previewImage}
            alt="Storyboard preview while generating clip"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-3">
          <p className="text-lg font-semibold text-[#557251] flex items-center justify-center gap-2">
            <Film className="w-5 h-5" />
            <span>Making Your 30-Second Clip</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#2D241C]">{title}</h1>
          <p className="text-xl text-[#5F5144] flex items-center justify-center gap-2.5 pt-1">
            <Volume2 className="w-6 h-6 text-[#8C6B4F] shrink-0" />
            <span>{message}</span>
          </p>
        </div>

        {/* Smooth Warm Progress Bar */}
        <div className="space-y-3 max-w-xl mx-auto">
          <div
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-5 rounded-full bg-[#EFE6D6] overflow-hidden border border-[#E5D9C3]"
          >
            <div
              className="h-full bg-[#557251] rounded-full transition-all duration-300"
              style={{ width: `${Math.max(6, Math.min(100, percent))}%` }}
            />
          </div>
          <p className="text-lg font-bold text-[#2D241C] tabular-nums">{percent}%</p>
        </div>

        <p className="text-base text-[#6E5D4E]">
          Preparing slow, clear English voices, animated camera motion, and synced
          subtitles. Once saved, this clip replays instantly!
        </p>
      </div>
    </main>
  );
}
