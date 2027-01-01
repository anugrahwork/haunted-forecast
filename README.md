# Haunted Forecast

**Spooky weather forecasts that turn live meteorological data into atmospheric dread, one city at a time.**

Live demo: https://anugrahwork.github.io/haunted-forecast/

## Features

- Search any city worldwide via geocoding
- "Use my location" button: the forecast for where you are, asked for only when you tap it
- Live weather data from Open-Meteo public APIs
- Haunted retelling of 8+ weather conditions with effects scaled by real data
- Ghost count (0–12) driven by cloud cover
- Eerie fog effects driven by humidity
- Lightning flashes scaled by wind speed
- Fully responsive dark UI from 320px up
- Shareable links via `?city=` URL parameter with a copy-link button
- Zero API keys required — just clone, install, and run
- Installable — add it to your home screen from the browser, no store needed

## Install (Add to Home Screen)

Open the live demo in your phone or desktop browser, then use the browser's
"Add to Home Screen" / "Install app" option. It opens like an app, with its
own icon, and still works offline for the app shell (weather itself is
always fetched live).

No account, no analytics, no trackers, no backend, no API key. Everything
except the weather, including the fonts, is served from this site.

- **What is sent, and where.** The city you search for goes to Open-Meteo to
  look up the weather. Your location is asked for only when you tap
  **Use my location**, never on page load. It is rounded to 2 decimal places
  (about 1 km) and sent only to Open-Meteo's forecast service, the same way a
  searched city's coordinates are. There is no reverse geocoding and no IP
  lookup, and coordinates never appear in the page address or a share link.
- **What is saved on this device.** The last forecast, kept for up to 24 hours
  so the app can show something while offline. And the place to open on next
  time: the last city you searched for, or your rounded location if you used
  the button more recently. Searching for a city replaces a remembered
  location; clearing this site's data in your browser removes both.

## Tech Stack

- **Vite** — build tool and dev server
- **React** — UI framework
- **Plain JavaScript** — no TypeScript, keep it simple
- **Tailwind CSS 4** — utility-first styling, configured in `src/styles/index.css`
- **Open-Meteo** — weather and geocoding data (no API key)
- **Static site** — deployable anywhere that serves files

## Getting Started

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal. To build for production:

```bash
npm run build
npm run preview
```

`npm run preview` serves the built output locally so you can sanity-check before deploying.

## Project Structure

```
haunted-forecast/
├── docs/
│   ├── architecture.md
│   ├── product.md
│   └── roadmap.md
├── .github/
│   ├── dependabot.yml
│   └── workflows/
│       └── deploy.yml
├── public/
│   ├── favicon.svg
│   ├── fonts/
│   │   ├── Creepster-OFL.txt
│   │   └── Inter-OFL.txt
│   ├── icons/
│   │   ├── icon-192.png
│   │   └── icon-512.png
│   ├── manifest.webmanifest
│   └── sw.js
├── src/
│   ├── components/
│   │   ├── CanvasBackground.jsx
│   │   ├── CitySearch.jsx
│   │   ├── ForecastDisplay.jsx
│   │   ├── LocationButton.jsx
│   │   ├── ShareButton.jsx
│   │   └── WeatherMetrics.jsx
│   ├── services/
│   │   ├── format.js
│   │   ├── geolocation.js
│   │   ├── openMeteo.js
│   │   └── weatherMapper.js
│   ├── styles/
│   │   ├── fonts.css
│   │   └── index.css
│   ├── App.jsx
│   └── main.jsx
├── .gitignore
├── .nvmrc
├── LICENSE
├── README.md
├── index.html
├── package.json
└── vite.config.js
```

## Data Source

Weather and geocoding data come from [Open-Meteo](https://open-meteo.com/), a free and open public API.

- **No API key required.** Ever.
- No account, no rate-limit signup, no hidden billing.
- Please be kind to the service and cache responses where reasonable.

Open-Meteo provides current conditions and city geocoding. We use its WMO weather codes to drive the haunted retelling.

## License

MIT License — see [LICENSE](LICENSE) for the full text.

The Creepster and Inter fonts are bundled from npm (`@fontsource`) and are
licensed under the SIL Open Font License 1.1; their license texts are in
[`public/fonts/`](public/fonts/).
