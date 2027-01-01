// src/App.jsx
import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Ghost, Skull } from 'lucide-react';
import CanvasBackground from './components/CanvasBackground';
import CitySearch from './components/CitySearch';
import ForecastDisplay from './components/ForecastDisplay';
import WeatherMetrics from './components/WeatherMetrics';
import ShareButton from './components/ShareButton';
import LocationButton from './components/LocationButton';
import {
  searchCity,
  fetchWeather,
  ErrorType,
  ForecastError,
  WEATHER_FIELDS,
  isValidPlace,
  isValidWeather,
  isLatitude,
  isLongitude,
  cleanQuery,
  placeLabel,
} from './services/openMeteo';
import {
  findLocation,
  isLocationPlace,
  locationPlace,
  LocationError,
  LocationErrorType,
} from './services/geolocation';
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

// A clean copy of a stored place, or null if it isn't usable. "Your location"
// places keep only their rounded coordinates.
function normalizePlace(place) {
  if (isLocationPlace(place)) {
    return isLatitude(place.latitude) && isLongitude(place.longitude)
      ? locationPlace(place.latitude, place.longitude)
      : null;
  }
  if (!isValidPlace(place)) return null;
  return {
    name: place.name,
    admin1: typeof place.admin1 === 'string' ? place.admin1 : '',
    country: typeof place.country === 'string' ? place.country : '',
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

// ?city= from the address bar, cleaned and capped like typed input.
function readUrlCity() {
  try {
    return cleanQuery(new URLSearchParams(window.location.search).get('city') ?? '');
  } catch {
    return '';
  }
}

// A "Your location" entry in this tab's history. Its rounded coordinates live
// in history.state, which stays in the browser; they are never in the URL.
function readHistoryPlace() {
  try {
    const place = normalizePlace(window.history.state?.place);
    return isLocationPlace(place) ? place : null;
  } catch {
    return null;
  }
}

// Shows the resolved place in the address bar. A city goes into ?city=; a
// "Your location" forecast uses the plain app address, so no coordinates end
// up in a link anyone can copy. 'push' adds a history entry (a new search or
// location by the user); 'replace' rewrites the current one (first load,
// Back, Forward), so history never gains duplicate entries.
function writeUrlForPlace(place, label, mode) {
  try {
    const url = new URL(window.location.href);
    if (isLocationPlace(place)) {
      const alreadyHere = !url.searchParams.has('city') && readHistoryPlace();
      url.searchParams.delete('city');
      const state = { place };
      if (mode === 'push' && !alreadyHere) window.history.pushState(state, '', url.toString());
      else window.history.replaceState(state, '', url.toString());
      return;
    }
    if (url.searchParams.get('city') === label) return;
    url.searchParams.set('city', label);
    if (mode === 'push') window.history.pushState(null, '', url.toString());
    else window.history.replaceState(null, '', url.toString());
  } catch {
    // history unavailable (sandboxed frame); the app still works
  }
}

// The place to open on next time: the last city the visitor searched for, or
// their rounded location if they used the button more recently. It stays on
// this device and has no expiry; the next choice replaces it. Share links,
// the Salem default and Back/Forward never change it.
const PLACE_KEY = 'haunted-forecast:place';
const PLACE_VERSION = 1;

function savePlace(place) {
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify({ version: PLACE_VERSION, savedAt: Date.now(), place }));
  } catch {
    // storage unavailable or full; the app works without it
  }
}

// Returns the remembered place or null. Corrupt or unknown entries are deleted.
function loadPlace() {
  let raw;
  try {
    raw = localStorage.getItem(PLACE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const entry = JSON.parse(raw);
    const place = entry?.version === PLACE_VERSION ? normalizePlace(entry.place) : null;
    if (place) return place;
  } catch {
    // corrupt JSON; deleted below
  }
  try {
    localStorage.removeItem(PLACE_KEY);
  } catch {
    // storage unavailable; nothing to delete
  }
  return null;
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
    const city = normalizePlace(entry?.city);
    const weather = entry?.weather;
    const age = now - entry?.savedAt;
    const valid =
      entry?.version === CACHE_VERSION &&
      Number.isFinite(entry.savedAt) &&
      age >= 0 &&
      age <= CACHE_MAX_AGE_MS &&
      city !== null &&
      isValidWeather(weather);
    if (valid) {
      return {
        city,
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
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  // Every search gets a number; only the newest one may update the screen,
  // so a slow earlier search can never overwrite a newer result.
  const requestIdRef = useRef(0);
  const lastRequestRef = useRef(null);
  const inputRef = useRef(null);
  const locatingRef = useRef(false);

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

  // `knownPlace` skips the geocoder (Salem, a remembered place or "Your
  // location"). `remember` makes a success the place to open on next time.
  const runSearch = useCallback(async (rawQuery, { historyMode = 'replace', knownPlace = null, remember = false } = {}) => {
    const query = cleanQuery(rawQuery);
    if (!query) return;
    const requestId = ++requestIdRef.current;
    const isCurrent = () => requestId === requestIdRef.current;
    lastRequestRef.current = { query, historyMode, knownPlace, remember };

    // A new request replaces any pending "Use my location".
    locatingRef.current = false;
    setLocating(false);
    setLocationError(null);
    setStatus('loading');
    setErrorType(null);
    setCachedAt(null);
    setLastQuery(query);
    // The search box shows cities only; it stays empty for "Your location".
    setInputValue(isLocationPlace(knownPlace) ? '' : query);

    try {
      const geo = knownPlace ?? (await searchCity(query));
      if (!isCurrent()) return;
      const raw = await fetchWeather(geo.latitude, geo.longitude);
      if (!isCurrent()) return;

      const label = placeLabel(geo);
      setCity(geo);
      setWeather(raw);
      setStatus('success');
      setInputValue(isLocationPlace(geo) ? '' : label);
      saveForecast(geo, raw);
      if (remember) savePlace(geo);
      // Only a successful search changes the URL.
      writeUrlForPlace(geo, label, historyMode);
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

  // On load, and on every Back/Forward, decide what to show, in this order:
  // a ?city= link, a "Your location" history entry, the remembered place,
  // then Salem, Massachusetts. None of these ever asks for the location.
  useEffect(() => {
    const showFromAddress = () => {
      const urlCity = readUrlCity();
      if (urlCity) {
        runSearch(urlCity);
        return;
      }
      const place = readHistoryPlace() ?? loadPlace() ?? DEFAULT_PLACE;
      runSearch(placeLabel(place), { knownPlace: place });
    };
    showFromAddress();
    window.addEventListener('popstate', showFromAddress);
    return () => window.removeEventListener('popstate', showFromAddress);
  }, [runSearch]);

  const handleSearch = (query) => runSearch(query, { historyMode: 'push', remember: true });

  // The only place the browser is asked for the visitor's position.
  const handleLocate = useCallback(async () => {
    if (locatingRef.current) return;
    locatingRef.current = true;
    const requestId = ++requestIdRef.current;
    const isCurrent = () => requestId === requestIdRef.current;
    setLocationError(null);
    setLocating(true);
    try {
      const place = await findLocation();
      if (!isCurrent()) return;
      runSearch(placeLabel(place), { historyMode: 'push', knownPlace: place, remember: true });
    } catch (err) {
      if (!isCurrent()) return;
      // The forecast already on screen stays; only a message is added.
      locatingRef.current = false;
      setLocating(false);
      setLocationError(err instanceof LocationError ? err.type : LocationErrorType.UNAVAILABLE);
    }
  }, [runSearch]);

  const handleRetry = () => {
    const last = lastRequestRef.current;
    if (!last) return;
    // The Retry button disappears while loading; keep keyboard focus in a
    // stable place instead of losing it to the page.
    inputRef.current?.focus();
    runSearch(last.query, { historyMode: last.historyMode, knownPlace: last.knownPlace, remember: last.remember });
  };

  const isLoading = status === 'loading';

  // One polite message for screen readers. Errors are announced by the
  // role="alert" block instead, so they are not repeated here.
  let announcement = '';
  if (locating) {
    announcement = 'Finding your location...';
  } else if (locationError) {
    announcement = '';
  } else if (status === 'loading') {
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

          <LocationButton
            onLocate={handleLocate}
            locating={locating}
            busy={locating || isLoading}
            error={locationError}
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
              {/* A link can't carry "Your location" without coordinates, so
                  there is nothing to share for it. */}
              {!isLocationPlace(city) && (
                <div className="flex justify-center pt-2">
                  <ShareButton place={placeLabel(city)} />
                </div>
              )}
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
