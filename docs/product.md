# Haunted Forecast — Product

Haunted Forecast is a spooky weather web app. You type in a city, it pulls live weather from Open-Meteo, and it retells the conditions as something eerie. It's a static site: no backend, no keys, no accounts.

This document describes what the product does in plain language. It's a north star, not a contract.

## City search

Users type a city name into a search field. The app sends that text to Open-Meteo's geocoding endpoint and uses the top matching result (name, country, coordinates) to fetch the weather.

Some expectations:

- The search field should be reachable and obvious on first load.
- An empty search does nothing except show a short warning asking for a valid city name.
- If nothing matches, say so clearly and let the user try again.
- While a search is running, the input is disabled so requests don't pile up.

## Live weather fetch

Once a city is picked, the app fetches current weather for that location from Open-Meteo. The UI has three states:

- **Loading** — show something atmospheric but calm ("Summoning spirits..."). The user should know a fetch is in progress.
- **Error** — if the network fails or the city can't be found, show a clear message ("The void rejected your request. City not found in this realm.") with a retry option. No raw stack traces.
- **Success** — render the haunted retelling and the effects.

If a fetch fails but a previous forecast was loaded successfully, the app shows the last good data from its local cache and says so, instead of going blank.

We only need current conditions for v1. Forecasts can come later.

## Haunted retelling

The heart of the app is the mapping from real weather to a haunted condition. We cover at least eight WMO weather codes:

- Clear
- Partly cloudy
- Fog
- Drizzle
- Rain
- Snow
- Rain showers
- Thunderstorm

Anything else falls back to a generic "haze" state so we never show a blank screen.

Each haunted condition gets a short, evocative title and a one- or two-line description. The goal is atmosphere, not accuracy cosplay.

## Effects scaled by real data

Effects aren't random. They're driven by the actual numbers we get back, so a foggy, humid day feels different from a dry one.

- **Ghosts** — count from 0 to 12, scaled by cloud cover percentage. Clear skies, few ghosts. Overcast, a crowded haunting.
- **Fog** — opacity and drift scaled by relative humidity. Damp air, thick fog.
- **Lightning** — flash frequency and intensity scaled by wind speed. Blustery days crackle more.
- **Rain and snow** — drop speed and density scaled by the conditions.

These ranges are tunable; treat the numbers above as defaults, not law.

## Responsive dark UI

Everything renders on a dark theme by default. No light mode toggle in v1.

Layout must work from **320px up**. On small screens the search bar and condition card stack; effects stay subtle enough not to obliterate readability. On larger screens the layout breathes.

Text must always be legible against the effects. If a canvas effect would cover text, put it behind, dim it, or both.

## Shareable links

The current city is reflected in the URL as `?city=` so the page can be reloaded, bookmarked, or sent to a friend.

- On load, if `?city=` is present, the app resolves it and fetches weather immediately.
- A **copy-link** button near the forecast copies the current URL to the clipboard and gives brief visual confirmation.
- Changing the city updates the URL without a full reload.

## Zero API keys

Nothing in this app requires an API key, a signup, or a paid plan.

- All data comes from Open-Meteo's public endpoints.
- The deploy is a static bundle.
- Anyone can clone the repo and have a working app after `npm install && npm run dev`.

If a feature would require a key, it doesn't ship in v1.
