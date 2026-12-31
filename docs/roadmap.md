# Haunted Forecast — Roadmap

The build order, in plain language. Each phase should leave the app in a runnable state.

## 1. Scaffold

- Vite + React + plain JavaScript project.
- Tailwind installed and wired up.
- Dark base theme and a single page that says "Haunted Forecast".
- Repo initialized, README stubbed, MIT license added.

## 2. API client

- `services/openMeteo.js`: `searchCity` returns the top geocoding match with lat/lon; `fetchWeather` returns normalized current conditions.
- Confirm both work against the live Open-Meteo endpoints with no key.
- Small console-driven test before touching UI.

## 3. Mapping engine

- `services/weatherMapper.js`: the WMO code → haunted condition table, including the fallback.
- Ghost count derived from cloud cover (0–12), intensity derived from humidity and wind.
- Hand-check a few sample responses (clear, fog, rain, storm) against the table.

## 4. Canvas effects

- `CanvasBackground`: one requestAnimationFrame loop, props for effect, ghost count, and intensity.
- Stars and moon glow, floating ghosts, drifting fog, drizzle, rain, snow, lightning flashes, haze tint.
- Keep the canvas behind the content so text stays readable. Cap particle counts for a stable frame rate.

## 5. UI

- `CitySearch` with an empty-query warning.
- `ForecastDisplay` with haunted title, narrative, place, and temperature.
- `WeatherMetrics` with feels like, humidity, wind, and cloud cover.
- Layout that works at a modest desktop width first.

## 6. Loading, error, share

- Loading state that feels intentional ("Summoning spirits...").
- Error state with a retry button ("The void rejected your request.").
- `?city=` URL parameter on load and on change.
- `ShareButton` that copies the link and confirms visually.
- Last good forecast cached in localStorage and shown if a fetch fails.

## 7. Mobile pass

- Test down to 320px.
- Stack layout, shrink effects, keep text legible.
- Check tap targets and that the copy-link button is reachable.

## 8. Deploy to GitHub Pages

- Set Vite `base` to `/haunted-forecast/`.
- Build and confirm the static output works.
- Deploy via GitHub Actions (or the `gh-pages` branch).
- Verify the live URL, the `?city=` param, and the copy-link button on the deployed site.
- Add the live URL to the README.

After that: tune effect ranges, tighten copy, and keep the WMO mapping honest as Open-Meteo evolves.
