// src/services/openMeteo.js

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export async function searchCity(query) {
  if (!query || typeof query !== "string" || query.trim() === "") {
    throw new Error("Please enter a city name to search.");
  }

  const url =
    `${GEOCODING_URL}?name=${encodeURIComponent(query.trim())}` +
    `&count=1&language=en&format=json`;

  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(
      `Network error while searching for "${query}". Please check your connection and try again.`
    );
  }

  if (!response.ok) {
    throw new Error(
      `Geocoding service returned an error (HTTP ${response.status}). Please try again later.`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error("Failed to parse the geocoding response.");
  }

  if (!data || !Array.isArray(data.results) || data.results.length === 0) {
    throw new Error(
      `No results found for "${query}". Please check the spelling or try a different city.`
    );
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
    throw new Error("Invalid coordinates provided for the weather forecast.");
  }

  const url =
    `${FORECAST_URL}?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,` +
    `weather_code,cloud_cover,wind_speed_10m` +
    `&wind_speed_unit=ms&timezone=auto`;

  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(
      "Network error while fetching the forecast. Please check your connection and try again."
    );
  }

  if (!response.ok) {
    throw new Error(
      `Weather service returned an error (HTTP ${response.status}). Please try again later.`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error("Failed to parse the weather response.");
  }

  const current = data && data.current;
  if (!current) {
    throw new Error("Weather service returned an unexpected response format.");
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
