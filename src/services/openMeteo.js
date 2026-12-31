// src/services/openMeteo.js

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// Each request gives up after this long, so a hanging connection can never
// leave the app stuck on "Summoning spirits...".
export const REQUEST_TIMEOUT_MS = 10000;

// The kinds of failure the UI explains differently.
export const ErrorType = Object.freeze({
  NOT_FOUND: "not-found", // the geocoder has no match for the query
  NETWORK: "network", // offline, DNS failure, connection dropped
  SERVICE: "service", // HTTP error (429, 500...) or unusable response data
  TIMEOUT: "timeout", // no complete answer within REQUEST_TIMEOUT_MS
});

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

export async function searchCity(query) {
  if (!query || typeof query !== "string" || query.trim() === "") {
    throw new ForecastError(ErrorType.NOT_FOUND, "Empty city query");
  }

  const url =
    `${GEOCODING_URL}?name=${encodeURIComponent(query.trim())}` +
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
  return {
    name: result.name,
    country: result.country,
    latitude: result.latitude,
    longitude: result.longitude,
  };
}

export async function fetchWeather(latitude, longitude) {
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude)
  ) {
    throw new ForecastError(ErrorType.SERVICE, "Invalid coordinates for the forecast");
  }

  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,` +
    `weather_code,cloud_cover,wind_speed_10m` +
    `&wind_speed_unit=ms&timezone=auto`;

  const data = await getJson(url, "Forecast");

  const current = data && data.current;
  if (!current) {
    throw new ForecastError(ErrorType.SERVICE, "Forecast response had no current conditions");
  }

  return {
    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    weatherCode: current.weather_code,
    cloudCover: current.cloud_cover,
    windSpeed: current.wind_speed_10m,
  };
}
