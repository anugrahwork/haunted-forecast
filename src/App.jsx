// src/App.jsx
import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Ghost, Skull } from 'lucide-react';
import CanvasBackground from './components/CanvasBackground';
import CitySearch from './components/CitySearch';
import ForecastDisplay from './components/ForecastDisplay';
import WeatherMetrics from './components/WeatherMetrics';
import ShareButton from './components/ShareButton';
import {
  searchCity,
  fetchWeather,
  ErrorType,
  ForecastError,
  WEATHER_FIELDS,
  isValidPlace,
  isValidWeather,
  cleanQuery,
  placeLabel,
} from './services/openMeteo';
import { mapWeatherCode } from './services/weatherMapper';

// The witch-trials Salem. Plain "Salem" resolves to Salem, Tamil Nadu, India.
// Stored as the place the geocoder returns for "Salem, Massachusetts, United
// States" (GeoNames 4950065), so a first visit without ?city= needs only the
// forecast request. Typed searches still go through the geocoder.
const DEFAULT_PLACE = Object.freeze({
  name: 'Salem',
  admin1: 'Massachusetts',
  country: 'United States',
  latitude: 42.51977,
  longitude: -70.89552,
});

// ?city= from the address bar, cleaned and capped like typed input.
function readUrlCity() {
  try {
    return cleanQuery(new URLSearchParams(window.location.search).get('city') ?? '');
  } catch {
    return '';
  }
}

// Writes the resolved place into ?city=. 'push' adds a history entry (a new
// search by the user); 'replace' rewrites the current one (first load, Back,
// Forward), so history never gains duplicate entries.
function writeUrlCity(label, mode) {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('city') === label) return;
    url.searchParams.set('city', label);
    if (mode === 'push') window.history.pushState({}, '', url.toString());
    else window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // history unavailable (sandboxed frame); the app still works
  }
}

// The last good forecast, kept on this device so the app can still show
// something when the network or the weather service fails.
const CACHE_KEY = 'haunted-forecast:last-success';
const CACHE_VERSION = 2;
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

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
      isValidPlace(city) &&
      isValidWeather(weather);
    if (valid) {
      return {
        city: {
          name: city.name,
          admin1: typeof city.admin1 === 'string' ? city.admin1 : '',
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

function formatAge(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'less than a minute ago';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'} ago`;
}

// Focus ring shared by the app's buttons and links.
const FOCUS_RING =
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-spectral focus-visible:ring-offset-2 focus-visible:ring-offset-void';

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
  const [inputValue, setInputValue] = useState(() => readUrlCity());

  // Every search gets a number; only the newest one may update the screen,
  // so a slow earlier search can never overwrite a newer result.
  const requestIdRef = useRef(0);
  const lastRequestRef = useRef(null);
  const inputRef = useRef(null);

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

  // `knownPlace` skips the geocoder (used only for the default city).
  const runSearch = useCallback(async (rawQuery, historyMode, knownPlace = null) => {
    const query = cleanQuery(rawQuery);
    if (!query) return;
    const requestId = ++requestIdRef.current;
    const isCurrent = () => requestId === requestIdRef.current;
    lastRequestRef.current = { query, historyMode, knownPlace };

    setStatus('loading');
    setErrorType(null);
    setCachedAt(null);
    setLastQuery(query);
    setInputValue(query);

    try {
      const geo = knownPlace ?? (await searchCity(query));
      if (!isCurrent()) return;
      const raw = await fetchWeather(geo.latitude, geo.longitude);
      if (!isCurrent()) return;

      const label = placeLabel(geo);
      setCity(geo);
      setWeather(raw);
      setStatus('success');
      setInputValue(label);
      saveForecast(geo, raw);
      // Only a successful search changes the URL.
      writeUrlCity(label, historyMode);
    } catch (err) {
      if (!isCurrent()) return;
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

  // On load, and on every Back/Forward, show the city named in ?city=
  // (Salem, Massachusetts when there is none).
  useEffect(() => {
    const showUrlCity = () => {
      const urlCity = readUrlCity();
      if (urlCity) runSearch(urlCity, 'replace');
      else runSearch(placeLabel(DEFAULT_PLACE), 'replace', DEFAULT_PLACE);
    };
    showUrlCity();
    window.addEventListener('popstate', showUrlCity);
    return () => window.removeEventListener('popstate', showUrlCity);
  }, [runSearch]);

  const handleSearch = (query) => runSearch(query, 'push');

  const handleRetry = () => {
    const last = lastRequestRef.current;
    if (!last) return;
    // The Retry button disappears while loading; keep keyboard focus in a
    // stable place instead of losing it to the page.
    inputRef.current?.focus();
    runSearch(last.query, last.historyMode, last.knownPlace);
  };

  const isLoading = status === 'loading';

  // One polite message for screen readers. Errors are announced by the
  // role="alert" block instead, so they are not repeated here.
  let announcement = '';
  if (status === 'loading') {
    announcement = `Summoning spirits for ${lastQuery}...`;
  } else if (status === 'success' && city && mapped) {
    const temp = Number.isFinite(weather?.temperature)
      ? `${Math.round(weather.temperature)} degrees Celsius`
      : 'temperature unavailable';
    announcement = `Forecast for ${placeLabel(city)}: ${mapped.title}, ${temp}.`;
  } else if (status === 'cached' && city) {
    announcement = `Could not summon ${lastQuery}. Showing cached forecast for ${placeLabel(city)} from ${formatAge(now - cachedAt)}.`;
  }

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

        {/* Status for screen readers. Kept outside <main> so aria-busy
            there cannot hold back the announcements. */}
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {announcement}
        </div>

        {/* Main column */}
        <main className="flex-1 w-full max-w-2xl mx-auto px-4 pb-12" aria-busy={isLoading}>
          <CitySearch
            value={inputValue}
            onChange={setInputValue}
            onSearch={handleSearch}
            loading={isLoading}
            inputRef={inputRef}
          />

          {status === 'cached' && city && (
            <div className="mt-6 rounded-lg border border-spectral/30 bg-crypt/80 px-4 py-3 text-center text-sm wrap-break-word">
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
                className={`mt-3 px-4 py-1.5 rounded-md border border-ember/60 text-ember bg-ember/10 hover:bg-ember/15 transition-colors font-medium tracking-wide ${FOCUS_RING}`}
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
            <div className="mt-12 text-center wrap-break-word">
              <div role="alert">
                <div className="mb-4 flex justify-center text-ember" aria-hidden="true">
                  <Skull size={48} />
                </div>
                <p className="text-ember text-lg font-semibold">
                  The void rejected your request.
                </p>
                <p className="text-tomb mt-2">
                  {ERROR_MESSAGES[errorType] ?? ERROR_MESSAGES[ErrorType.SERVICE]}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRetry}
                className={`mt-6 px-6 py-2 rounded-md border border-ember/60 text-ember bg-ember/10 hover:bg-ember/15 transition-colors font-medium tracking-wide ${FOCUS_RING}`}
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
                <ShareButton place={placeLabel(city)} />
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="py-6 text-center text-xs text-tomb px-4">
          Weather data conjured via{' '}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-block py-1 rounded-xs text-spectral/80 hover:text-spectral underline decoration-dotted ${FOCUS_RING}`}
          >
            Open-Meteo
          </a>
          . Free, no API key required.
        </footer>
      </div>
    </div>
  );
}
