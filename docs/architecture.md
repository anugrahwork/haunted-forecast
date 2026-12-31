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

1. **Input** — `CitySearch` calls `onSearch` with the user's text. `App` updates the `?city=` URL parameter via `history.pushState` (no reload).
2. **Geocode** — `App` calls `searchCity` from `services/openMeteo.js`, which queries the Open-Meteo Geocoding API and returns the top match as `{ name, country, latitude, longitude }`.
3. **Fetch** — `App` sets status to `loading`, calls `fetchWeather` with the coordinates, and stores the normalized result in state: `{ temperature, feelsLike, humidity, weatherCode, cloudCover, windSpeed }`.
4. **Mapping** — The raw result is passed through `mapWeatherCode` from `services/weatherMapper.js`, which returns `{ title, narrative, condition, effect, ghostCount, intensity }`.
5. **Render** — `ForecastDisplay` renders the title, narrative, and temperature; `WeatherMetrics` renders the numbers; `CanvasBackground` receives `effect`, `ghostCount`, and `intensity` and draws the matching atmosphere. Text and effects read from the same state, so they always agree.
6. **Cache** — On success, `App` saves the result to `localStorage`. On failure, it restores the last good result if one exists and notes that cached data is shown.
7. **URL sync** — On first load, if `?city=` is present, it seeds the search. Otherwise the app defaults to Salem.

Errors short-circuit step 3: `App` renders the error state with a retry button that re-runs the last search.

## File layout

```
src/
├── components/
│   ├── CanvasBackground.jsx  — full-viewport canvas effects engine
│   ├── CitySearch.jsx        — search input and submit
│   ├── ForecastDisplay.jsx   — haunted title, narrative, temperature
│   ├── ShareButton.jsx       — copy-link with confirmation toast
│   └── WeatherMetrics.jsx    — feels like, humidity, wind, cloud cover
├── services/
│   ├── openMeteo.js          — Open-Meteo geocoding + forecast clients
│   └── weatherMapper.js      — WMO code → haunted condition
├── styles/
│   └── index.css             — Tailwind directives + theme extras
├── App.jsx                   — state machine, search flow, layout
└── main.jsx                  — React entry point
```

Keep `services/` pure: no React imports, no DOM. That makes them trivially testable and swappable.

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
