// src/App.jsx
import { useEffect, useState, useCallback, useMemo } from 'react';
import { Ghost, Skull } from 'lucide-react';
import CanvasBackground from './components/CanvasBackground';
import CitySearch from './components/CitySearch';
import ForecastDisplay from './components/ForecastDisplay';
import WeatherMetrics from './components/WeatherMetrics';
import ShareButton from './components/ShareButton';
import { searchCity, fetchWeather, ErrorType, ForecastError } from './services/openMeteo';
import { mapWeatherCode } from './services/weatherMapper';

// The last good forecast, kept on this device so the app can still show
// something when the network or the weather service fails.
const CACHE_KEY = 'haunted-forecast:last-success';
const CACHE_VERSION = 2;
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const WEATHER_FIELDS = ['temperature', 'feelsLike', 'humidity', 'weatherCode', 'cloudCover', 'windSpeed'];

function forgetForecast() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // storage unavailable; nothing to delete
  }
}

function saveForecast(city, weather) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ version: CACHE_VERSION, savedAt: Date.now(), city, weather })
    );
  } catch {
    // storage unavailable or full; the app works without it
  }
}

// Returns { city, weather, savedAt } or null. Entries that are corrupt, from
// an older version, or older than 24 hours are deleted.
function loadForecast(now = Date.now()) {
  let raw;
  try {
    raw = localStorage.getItem(CACHE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const entry = JSON.parse(raw);
    const city = entry?.city;
    const weather = entry?.weather;
    const age = now - entry?.savedAt;
    const valid =
      entry?.version === CACHE_VERSION &&
      Number.isFinite(entry.savedAt) &&
      age >= 0 &&
      age <= CACHE_MAX_AGE_MS &&
      typeof city?.name === 'string' &&
      city.name.trim() !== '' &&
      Number.isFinite(city.latitude) &&
      Number.isFinite(city.longitude) &&
      WEATHER_FIELDS.every((field) => Number.isFinite(weather?.[field]));
    if (valid) {
      return {
        city: {
          name: city.name,
          country: typeof city.country === 'string' ? city.country : '',
          latitude: city.latitude,
          longitude: city.longitude,
        },
        weather: Object.fromEntries(WEATHER_FIELDS.map((field) => [field, weather[field]])),
        savedAt: entry.savedAt,
      };
    }
  } catch {
    // corrupt JSON; deleted below
  }
  forgetForecast();
  return null;
}

function placeLabel(place) {
  if (!place) return '';
  return place.country ? `${place.name}, ${place.country}` : place.name;
}

function formatAge(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'less than a minute ago';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'} ago`;
}

// Short reasons used in the cached-data banner.
const FALLBACK_REASONS = {
  [ErrorType.NETWORK]: 'the connection to the beyond was severed',
  [ErrorType.SERVICE]: 'the weather spirits are not answering',
  [ErrorType.TIMEOUT]: 'the spirits took too long to answer',
};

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
  const [status, setStatus] = useState('idle'); // idle | loading | success | cached | error
  const [city, setCity] = useState(null);
  const [weather, setWeather] = useState(null);
  const [lastQuery, setLastQuery] = useState('');
  const [errorType, setErrorType] = useState(null);
  const [cachedAt, setCachedAt] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  // Text and effects come from the same weather data, so they always agree.
  const mapped = useMemo(
    () =>
      weather
        ? mapWeatherCode(weather.weatherCode, weather.cloudCover, weather.humidity, weather.windSpeed)
        : null,
    [weather]
  );

  // Keep the "cached N minutes ago" text current while cached data is shown.
  useEffect(() => {
    if (status !== 'cached') return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, [status]);

  const runSearch = useCallback(async (query) => {
    if (!query || !query.trim()) return;
    setStatus('loading');
    setErrorType(null);
    setCachedAt(null);
    setLastQuery(query);

    try {
      const geo = await searchCity(query);
      const raw = await fetchWeather(geo.latitude, geo.longitude);

      setCity(geo);
      setWeather(raw);
      setStatus('success');
      saveForecast(geo, raw);
    } catch (err) {
      const type = errorTypeOf(err);
      setErrorType(type);

      // A city that does not exist is a real answer: never hide it behind
      // cached data. Only fall back when the network or service failed.
      const fallback = type === ErrorType.NOT_FOUND ? null : loadForecast();
      if (fallback) {
        setCity(fallback.city);
        setWeather(fallback.weather);
        setCachedAt(fallback.savedAt);
        setStatus('cached');
      } else {
        setStatus('error');
      }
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

          {status === 'cached' && city && (
            <div className="mt-6 rounded-lg border border-spectral/30 bg-crypt/80 px-4 py-3 text-center text-sm break-words">
              <p className="text-spectral italic">
                The spirits are quiet — showing cached data from beyond.
              </p>
              <p className="mt-1 text-bone">
                Could not summon “{lastQuery}”: {FALLBACK_REASONS[errorType] ?? FALLBACK_REASONS[ErrorType.SERVICE]}.
                {' '}Showing {placeLabel(city)} from {formatAge(now - cachedAt)}.
              </p>
              <button
                type="button"
                onClick={handleRetry}
                aria-label={`Retry the summoning for ${lastQuery}`}
                className="mt-3 px-4 py-1.5 rounded-md border border-ember/60 text-ember bg-ember/10 hover:bg-ember/15 transition-colors font-medium tracking-wide"
              >
                Retry the summoning
              </button>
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

          {(status === 'success' || status === 'cached') && mapped && weather && city && (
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
