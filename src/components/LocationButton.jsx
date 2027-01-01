// src/components/LocationButton.jsx
import { LocateFixed } from 'lucide-react';
import { LocationErrorType } from '../services/geolocation';

// What the visitor sees when their position can't be used. The forecast
// already on screen stays there; raw error text is never shown.
const MESSAGES = {
  [LocationErrorType.DENIED]:
    'The spirits were not allowed to see where you are. To use your location, allow it in your browser’s site settings, or search for a city.',
  [LocationErrorType.UNAVAILABLE]:
    'The spirits could not find where you are. Try again, or search for a city.',
  [LocationErrorType.TIMEOUT]:
    'The spirits took too long to find you. Try again, or search for a city.',
  [LocationErrorType.UNSUPPORTED]:
    'This browser cannot share your location. Search for a city instead.',
};

// Asks for the visitor's position only when tapped. While busy it is marked
// aria-disabled instead of disabled, so keyboard focus stays on it, and
// repeat taps are ignored.
export default function LocationButton({ onLocate, locating, busy, error }) {
  const handleClick = () => {
    if (!busy) onLocate();
  };

  return (
    <div className="w-full max-w-xl mx-auto mt-3 flex flex-col items-center text-center">
      <button
        type="button"
        onClick={handleClick}
        aria-disabled={busy ? 'true' : undefined}
        aria-describedby={error ? 'location-error' : undefined}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-spectral/40 bg-spectral/10 text-spectral text-sm font-medium tracking-wide hover:bg-spectral/15 transition-colors aria-disabled:opacity-50 aria-disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-spectral focus-visible:ring-offset-2 focus-visible:ring-offset-void"
      >
        <LocateFixed size={16} aria-hidden="true" />
        <span>{locating ? 'Locating...' : 'Use my location'}</span>
      </button>
      {error && (
        <p id="location-error" role="alert" className="mt-2 text-sm text-[#FF1E27]">
          {MESSAGES[error] ?? MESSAGES[LocationErrorType.UNAVAILABLE]}
        </p>
      )}
    </div>
  );
}
