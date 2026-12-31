# Haunted Forecast

**Spooky weather forecasts that turn live meteorological data into atmospheric dread, one city at a time.**

Live demo: https://anugrahwork.github.io/haunted-forecast/

## Features

- Search any city worldwide via geocoding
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

No account, no analytics, no trackers. The only saved data is your last
searched city and forecast on this device, kept for up to 24 hours so the app
can show something while offline. The city you search for is sent to
Open-Meteo to look up the weather; everything else, including the fonts, is
served from this site.

## Tech Stack

- **Vite** — build tool and dev server
- **React** — UI framework
- **Plain JavaScript** — no TypeScript, keep it simple
- **Tailwind CSS** — utility-first styling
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
│   │   ├── ShareButton.jsx
│   │   └── WeatherMetrics.jsx
│   ├── services/
│   │   ├── format.js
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
├── postcss.config.js
├── tailwind.config.js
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
