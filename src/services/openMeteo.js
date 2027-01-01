// src/services/openMeteo.js

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// Each request gives up after this long, so a hanging connection can never
// leave the app stuck on "Summoning spirits...".
export const REQUEST_TIMEOUT_MS = 10000;

// Longest city query accepted from the search box or the ?city= URL parameter.
export const MAX_QUERY_LENGTH = 100;

// Collapses whitespace, trims, and caps a city query.
export function cleanQuery(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH).trim();
}

// "Salem, Massachusetts, United States". Open-Meteo resolves this back to the
// same place, while "Salem" or "Salem, United States" can land elsewhere.
// Used for the URL, the share link and the search box.
export function placeLabel(place) {
  if (!place || !place.name) return "";
  // "Your location (1.35, 103.82)": coordinates are already rounded to 2 places.
  if (place.kind === "location") {
    if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) return place.name;
    return `${place.name} (${place.latitude.toFixed(2)}, ${place.longitude.toFixed(2)})`;
  }
  const region =
    place.admin1 && place.admin1.toLowerCase() !== place.name.toLowerCase() ? place.admin1 : "";
  const full = [place.name, region, place.country].filter(Boolean).join(", ");
  if (full.length <= MAX_QUERY_LENGTH) return full;
  return cleanQuery([place.name, place.country].filter(Boolean).join(", "));
}

// The kinds of failure the UI explains differently.
export const ErrorType = Object.freeze({
  NOT_FOUND: "not-found", // the geocoder has no match for the query
  NETWORK: "network", // offline, DNS failure, connection dropped
  SERVICE: "service", // HTTP error (429, 500...) or unusable response data
  TIMEOUT: "timeout", // no complete answer within REQUEST_TIMEOUT_MS
});

// Weather fields the app needs; every one must be a finite number.
export const WEATHER_FIELDS = Object.freeze([
  "temperature",
  "feelsLike",
  "humidity",
  "weatherCode",
  "cloudCover",
  "windSpeed",
]);

export function isLatitude(value) {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

export function isLongitude(value) {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

// A usable place: non-empty name and finite, in-range coordinates.
export function isValidPlace(place) {
  return (
    !!place &&
    typeof place.name === "string" &&
    place.name.trim() !== "" &&
    isLatitude(place.latitude) &&
    isLongitude(place.longitude)
  );
}

export function isValidWeather(weather) {
  return !!weather && WEATHER_FIELDS.every((field) => Number.isFinite(weather[field]));
}

export class ForecastError extends Error {
  constructor(type, message) {
    super(message);
    this.name = "ForecastError";
    this.type = type;
  }
}

// Fetches JSON with a timeout that covers both the connection and the body.
// Every failure becomes a ForecastError with a type; messages are for
// developers only and are never shown to users.
async function getJson(url, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ForecastError(ErrorType.TIMEOUT, `${label} request timed out`);
      }
      throw new ForecastError(ErrorType.NETWORK, `${label} request failed to reach the network`);
    }

    if (!response.ok) {
      throw new ForecastError(
        ErrorType.SERVICE,
        `${label} service returned HTTP ${response.status}`
      );
    }

    try {
      return await response.json();
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ForecastError(ErrorType.TIMEOUT, `${label} response timed out`);
      }
      if (error instanceof SyntaxError) {
        throw new ForecastError(ErrorType.SERVICE, `${label} response was not valid JSON`);
      }
      throw new ForecastError(ErrorType.NETWORK, `${label} response was interrupted`);
    }
  } finally {
    clearTimeout(timer);
  }
}

const optionalText = (value) => (typeof value === "string" ? value.trim() : "");

export async function searchCity(query) {
  const name = cleanQuery(query);
  if (!name) {
    throw new ForecastError(ErrorType.NOT_FOUND, "Empty city query");
  }

  const url =
    `${GEOCODING_URL}?name=${encodeURIComponent(name)}` +
    `&count=1&language=en&format=json`;

  const data = await getJson(url, "Geocoding");

  if (!data || typeof data !== "object") {
    throw new ForecastError(ErrorType.SERVICE, "Geocoding response was not an object");
  }

  // Open-Meteo leaves out "results" entirely when nothing matches.
  if (data.results === undefined || (Array.isArray(data.results) && data.results.length === 0)) {
    throw new ForecastError(ErrorType.NOT_FOUND, "No geocoding results");
  }

  if (!Array.isArray(data.results)) {
    throw new ForecastError(ErrorType.SERVICE, "Geocoding results were not a list");
  }

  const result = data.results[0];
  const place = {
    name: optionalText(result?.name),
    admin1: optionalText(result?.admin1),
    country: optionalText(result?.country),
    latitude: result?.latitude,
    longitude: result?.longitude,
  };
  if (!isValidPlace(place)) {
    throw new ForecastError(ErrorType.SERVICE, "Geocoding result had no name or invalid coordinates");
  }
  return place;
}

export async function fetchWeather(latitude, longitude) {
  if (!isLatitude(latitude) || !isLongitude(longitude)) {
    throw new ForecastError(ErrorType.SERVICE, "Invalid coordinates for the forecast");
  }

  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,` +
    `weather_code,cloud_cover,wind_speed_10m` +
    `&wind_speed_unit=ms&timezone=auto`;

  const data = await getJson(url, "Forecast");

  const current = data && typeof data === "object" ? data.current : null;
  if (!current || typeof current !== "object") {
    throw new ForecastError(ErrorType.SERVICE, "Forecast response had no current conditions");
  }

  const weather = {
    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    weatherCode: current.weather_code,
    cloudCover: current.cloud_cover,
    windSpeed: current.wind_speed_10m,
  };
  // A 200 with null or missing fields would otherwise render NaN or a
  // silently wrong 0%.
  if (!isValidWeather(weather)) {
    const bad = WEATHER_FIELDS.filter((field) => !Number.isFinite(weather[field]));
    throw new ForecastError(ErrorType.SERVICE, `Forecast fields missing or not numbers: ${bad.join(", ")}`);
  }
  return weather;
}
