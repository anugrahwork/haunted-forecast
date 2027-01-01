// src/components/ForecastDisplay.jsx
import { formatNumber } from '../services/format';
import { placeLabel } from '../services/openMeteo';

export default function ForecastDisplay({ haunted, place, weather }) {
  if (!haunted || !place || !weather) return null;

  return (
    <div className="w-full max-w-3xl mx-auto rounded-2xl bg-[#161224] border border-white/10 p-6 sm:p-8 shadow-2xl shadow-black/40">
      <div className="space-y-6">
        <div className="space-y-2">
          <h2 className="font-display text-3xl sm:text-4xl text-[#E0E0E0] wrap-break-word">
            {haunted.title}
          </h2>
          <p className="text-[#A0A0B0] leading-relaxed">{haunted.narrative}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#7B2CBF]/20 text-[#00FFCC] border border-[#7B2CBF]/40">
            {haunted.condition}
          </span>
          <span className="min-w-0 wrap-break-word text-sm text-[#A0A0B0]">
            {placeLabel(place)}
          </span>
        </div>

        <div className="flex items-end gap-2 pt-2">
          <span className="text-6xl sm:text-7xl font-bold text-[#E0E0E0] leading-none">
            {formatNumber(weather.temperature)}
          </span>
          {Number.isFinite(weather.temperature) && (
            <span className="text-2xl text-[#00FFCC] font-semibold pb-2">°C</span>
          )}
        </div>
      </div>
    </div>
  );
}
