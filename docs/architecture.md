# Haunted Forecast — Architecture

A static Vite + React app in plain JavaScript, styled with Tailwind. Data comes from Open-Meteo. There is no backend and no build-time secrets.

## Component tree

```
App
├── CanvasBackground        (fixed canvas behind everything)
├── CitySearch              (input + submit, empty-query warning)
├── ForecastDisplay         (haunted title, narrative, place, temperature)
├── WeatherMetrics          (feels like, humidity, wind, cloud cover)
└── ShareButton             (copy-link with confirmation toast)
```

`App` owns the active city, the weather fetch, and the loading / success / error state. Child components are presentational.

## Data flow

1. **Input** — `CitySearch` calls `onSearch` with the user's text (at most 100 characters). Each search gets a sequence number, and only the newest one may update the screen.
2. **Geocode** — `App` calls `searchCity` from `services/openMeteo.js`, which queries the Open-Meteo Geocoding API and returns the top match as `{ name, admin1, country, latitude, longitude }`. A result without a name or with out-of-range coordinates is a service error.
3. **Fetch** — `App` sets status to `loading`, calls `fetchWeather` with the coordinates, and stores the normalized result in state: `{ temperature, feelsLike, humidity, weatherCode, cloudCover, windSpeed }`. Every field must be a finite number. Both requests give up after 10 seconds.
4. **Mapping** — The raw result is passed through `mapWeatherCode` from `services/weatherMapper.js`, which returns `{ title, narrative, condition, effect, ghostCount, intensity }`.
5. **Render** — `ForecastDisplay` renders the title, narrative, and temperature; `WeatherMetrics` renders the numbers; `CanvasBackground` receives `effect`, `ghostCount`, and `intensity` and draws the matching atmosphere. Text and effects read from the same state, so they always agree.
6. **Cache** — On success, `App` saves `{ version, savedAt, city, weather }` to `localStorage`. Entries that are corrupt, from another version, or older than 24 hours are deleted when read.
7. **URL sync** — After a successful search, `App` writes the resolved place ("Name, Region, Country") into `?city=`: `pushState` for a new search, `replaceState` on first load and on Back/Forward. The search box shows the same text. A "Your location" forecast uses the plain app address instead (no `?city=`, no coordinates) and keeps its rounded coordinates in `history.state`, which stays in the browser; the search box is left empty.
8. **What opens** — On first load and on every `popstate`, in this order: a `?city=` value (geocoded), a "Your location" history entry, the remembered place, then Salem, Massachusetts, United States from a built-in place. Only the first needs the geocoder; none of them asks for the location.
9. **Use my location** — Only the button calls `findLocation` in `services/geolocation.js`, which wraps `navigator.geolocation.getCurrentPosition` (low accuracy, 10 s timeout, positions up to 10 minutes old accepted) and gives up after 30 s if the browser never answers. It returns a place `{ kind: 'location', name: 'Your location', latitude, longitude }` rounded to 2 decimals, or rejects with a typed error: `location-denied`, `location-unavailable`, `location-timeout` or `location-unsupported`. The rounded place then goes through the same forecast fetch as a search.
10. **Remembered place** — A typed search or a location success saves `{ version, savedAt, place }` under `haunted-forecast:place` in `localStorage`, with no expiry; the next choice replaces it. Share links, the Salem default and Back/Forward don't change it. Corrupt entries are deleted when read.

Location errors never change the screen: the current forecast stays, and `LocationButton` shows the matching message under the button with `role="alert"`.

Errors carry a type from the service layer: `not-found`, `network`, `service` or `timeout`. `App` shows the matching message with a retry button that re-runs the failed search. For `network`, `service` and `timeout` it shows the cached forecast instead, if there is a valid one, with a banner naming the failed query, the cached city and its age. A `not-found` result never falls back to the cache.

## File layout

```
src/
├── components/
│   ├── CanvasBackground.jsx  — full-viewport canvas effects engine
│   ├── CitySearch.jsx        — search input and submit
│   ├── ForecastDisplay.jsx   — haunted title, narrative, temperature
│   ├── LocationButton.jsx    — "Use my location" button and its messages
│   ├── ShareButton.jsx       — copy-link with confirmation toast
│   └── WeatherMetrics.jsx    — feels like, humidity, wind, cloud cover
├── services/
│   ├── format.js             — number formatting ("—" for missing values)
│   ├── geolocation.js        — rounded position on request, typed errors
│   ├── openMeteo.js          — Open-Meteo clients, typed errors, validation
│   └── weatherMapper.js      — WMO code → haunted condition
├── styles/
│   ├── fonts.css             — self-hosted Creepster and Inter (Latin subsets)
│   └── index.css             — Tailwind import, theme (@theme) and base styles
├── App.jsx                   — state machine, search flow, layout
└── main.jsx                  — React entry point
```

Keep `services/` pure: no React imports, no DOM. That makes them trivially testable and swappable.

## Content-Security-Policy

`index.html` carries a CSP meta tag: scripts, styles, fonts and images load only from the site itself, and `connect-src` allows only the two Open-Meteo hosts. Calling any other host needs a matching `connect-src` entry, and any inline `<script>` or `<style>` is blocked. The dev server removes the tag (Vite injects CSS through inline `<style>` tags while developing); production builds keep it.

## WMO code → haunted condition

| WMO codes | Standard condition | Haunted title | Effect |
|---|---|---|---|
| 0 | Clear Sky | Full-Moon Haunting | stars |
| 1 | Mainly Clear | Phantom Shadows | ghosts |
| 2 | Partly Cloudy | Phantom Shadows | ghosts |
| 3 | Overcast | Phantom Shadows | ghosts |
| 45, 48 | Fog | Dead Man's Mist | fog |
| 51, 53, 55 | Drizzle | Spectral Tears | drizzle |
| 56, 57 | Freezing Drizzle | Frostbitten Tears | drizzle |
| 61, 63, 65 | Rain | Cursed Downpour | rain |
| 66, 67 | Freezing Rain | Black Ice Requiem | rain |
| 71, 73, 75, 77 | Snow | Frozen Graveyard | snow |
| 80, 81, 82 | Rain Showers | Deluge of the Damned | rain |
| 85, 86 | Snow Showers | Frozen Graveyard | snow |
| 95, 96, 99 | Thunderstorm | Witch's Wrath Storm | storm |
| anything else | Unmapped | Hellish Haze | haze |

Codes come from Open-Meteo's `weather_code` field, which uses WMO interpretation codes. The mapper coerces the code with `Number()` first, so `"3"` and `3` map the same way. The mapping lives in one place: `services/weatherMapper.js`.

Effect derivation, briefly:

- `ghostCount = round(cloudCover / 100 * 12)`, clamped to 0–12
- `intensity` blends humidity (up to 0.7) and wind speed (up to 0.3), clamped to 0–1

These live in `weatherMapper.js` and are easy to tune.
