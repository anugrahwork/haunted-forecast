// src/App.jsx
import { useEffect, useState, useCallback } from 'react';
import { Ghost, Skull } from 'lucide-react';
import CanvasBackground from './components/CanvasBackground';
import CitySearch from './components/CitySearch';
import ForecastDisplay from './components/ForecastDisplay';
import WeatherMetrics from './components/WeatherMetrics';
import ShareButton from './components/ShareButton';
import { searchCity, fetchWeather, ErrorType, ForecastError } from './services/openMeteo';
import { mapWeatherCode } from './services/weatherMapper';

const CACHE_KEY = 'haunted-forecast:last-success';

// What the user sees for each kind of failure. Raw error text is never shown.
const ERROR_MESSAGES = {
  [ErrorType.NOT_FOUND]: 'City not found in this realm.',
  [ErrorType.NETWORK]:
    'The connection to the beyond was severed. Check your internet connection and try again.',
  [ErrorType.SERVICE]:
    'The weather spirits are not answering right now. Try again in a moment.',
  [ErrorType.TIMEOUT]: 'The spirits took too long to answer. Retry the summoning.',
};

function errorTypeOf(err) {
  return err instanceof ForecastError ? err.type : ErrorType.SERVICE;
}

export default function App() {
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [city, setCity] = useState(null);
  const [weather, setWeather] = useState(null);
  const [mapped, setMapped] = useState(null);
  const [lastQuery, setLastQuery] = useState('');
  const [cached, setCached] = useState(false);
  const [errorType, setErrorType] = useState(null);

  const runSearch = useCallback(async (query) => {
    if (!query || !query.trim()) return;
    setStatus('loading');
    setCached(false);
    setErrorType(null);
    setLastQuery(query);

    try {
      const geo = await searchCity(query);

      const raw = await fetchWeather(geo.latitude, geo.longitude);
      const mappedData = mapWeatherCode(
        raw.weatherCode,
        raw.cloudCover,
        raw.humidity,
        raw.windSpeed
      );

      const payload = {
        city: geo,
        weather: raw,
        mapped: mappedData,
      };

      setCity(geo);
      setWeather(raw);
      setMapped(mappedData);
      setStatus('success');

      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      } catch (e) {
        // storage may be unavailable; ignore
      }
    } catch (err) {
      setErrorType(errorTypeOf(err));
      // try to restore last successful result
      let restored = false;
      try {
        const rawCache = localStorage.getItem(CACHE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (parsed && parsed.city && parsed.weather && parsed.mapped) {
            setCity(parsed.city);
            setWeather(parsed.weather);
            setMapped(parsed.mapped);
            setCached(true);
            restored = true;
          }
        }
      } catch (e) {
        restored = false;
      }

      setStatus(restored ? 'success' : 'error');
    }
  }, []);

  // On mount: read ?city= from URL, else default to Salem
  useEffect(() => {
    let initial = 'Salem';
    try {
      const params = new URLSearchParams(window.location.search);
      const urlCity = params.get('city');
      if (urlCity && urlCity.trim()) initial = urlCity.trim();
    } catch (e) {
      // ignore
    }
    runSearch(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (query) => {
    if (!query || !query.trim()) return;
    const trimmed = query.trim();

    // Update URL param without page reload
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('city', trimmed);
      window.history.pushState({}, '', url.toString());
    } catch (e) {
      // ignore
    }

    runSearch(trimmed);
  };

  const handleRetry = () => {
    if (lastQuery) runSearch(lastQuery);
  };

  const isLoading = status === 'loading';

  return (
    <div className="relative min-h-screen bg-void text-bone font-body overflow-x-hidden">
      <CanvasBackground
        effect={mapped?.effect ?? 'stars'}
        ghostCount={mapped?.ghostCount ?? 0}
        intensity={mapped?.intensity ?? 0}
      />

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Header */}
        <header className="pt-12 pb-6 text-center px-4">
          <h1 className="font-display text-5xl sm:text-6xl md:text-7xl text-ember drop-shadow-[0_0_20px_rgba(255,30,39,0.5)] tracking-wide">
            Haunted Forecast
          </h1>
          <p className="mt-3 text-tomb text-sm sm:text-base italic">
            Whispers from the beyond, one city at a time.
          </p>
        </header>

        {/* Main column */}
        <main className="flex-1 w-full max-w-2xl mx-auto px-4 pb-12">
          <CitySearch
            onSearch={handleSearch}
            loading={isLoading}
            initialValue={lastQuery}
          />

          {cached && status === 'success' && (
            <div className="mt-4 text-xs text-spectral/80 text-center italic">
              The spirits are quiet — showing cached data from beyond.
            </div>
          )}

          {isLoading && (
            <div className="mt-12 flex flex-col items-center justify-center text-center">
              <div className="text-spectral animate-float" aria-hidden="true">
                <Ghost size={64} />
              </div>
              <p className="mt-6 text-spectral text-lg tracking-wider animate-pulse">
                Summoning spirits...
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="mt-12 text-center">
              <div className="mb-4 flex justify-center text-ember" aria-hidden="true">
                <Skull size={48} />
              </div>
              <p className="text-ember text-lg font-semibold">
                The void rejected your request.
              </p>
              <p className="text-tomb mt-2">
                {ERROR_MESSAGES[errorType] ?? ERROR_MESSAGES[ErrorType.SERVICE]}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-6 px-6 py-2 rounded-md border border-ember/60 text-ember bg-ember/10 hover:bg-ember/20 transition-colors font-medium tracking-wide"
              >
                Retry the summoning
              </button>
            </div>
          )}

          {status === 'success' && mapped && weather && city && (
            <div className="mt-8 space-y-6">
              <ForecastDisplay haunted={mapped} place={city} weather={weather} />
              <WeatherMetrics weather={weather} />
              <div className="flex justify-center pt-2">
                <ShareButton city={city.name} />
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="py-6 text-center text-xs text-tomb/70 px-4">
          Weather data conjured via{' '}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-spectral/80 hover:text-spectral underline decoration-dotted"
          >
            Open-Meteo
          </a>
          . Free, no API key required.
        </footer>
      </div>
    </div>
  );
}
