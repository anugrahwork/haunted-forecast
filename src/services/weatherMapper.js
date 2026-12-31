// src/services/weatherMapper.js

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function computeGhostCount(cloudCover) {
  const cc = typeof cloudCover === "number" && !Number.isNaN(cloudCover) ? cloudCover : 0;
  return clamp(Math.round((cc / 100) * 12), 0, 12);
}

function computeIntensity(humidity, windSpeed) {
  const h = typeof humidity === "number" && !Number.isNaN(humidity) ? humidity : 0;
  const w = typeof windSpeed === "number" && !Number.isNaN(windSpeed) ? windSpeed : 0;
  // Humidity (0-100) contributes up to 0.7; wind speed (assumed 0-20 m/s) up to 0.3
  const humidityFactor = clamp(h / 100, 0, 1) * 0.7;
  const windFactor = clamp(w / 20, 0, 1) * 0.3;
  return clamp(humidityFactor + windFactor, 0, 1);
}

export function mapWeatherCode(code, cloudCover, humidity, windSpeed) {
  const ghostCount = computeGhostCount(cloudCover);
  const intensity = computeIntensity(humidity, windSpeed);

  const base = { ghostCount, intensity };

  switch (code) {
    case 0:
      return {
        ...base,
        title: "Full-Moon Haunting",
        narrative:
          "The sky is dangerously clear. Unseen eyes watch from the velvet void.",
        condition: "Clear Sky",
        effect: "stars",
      };

    case 1:
    case 2:
    case 3:
      return {
        ...base,
        title: "Phantom Shadows",
        narrative:
          "Wisps of restless spirits drift across the dimming sky, blotting out hope.",
        condition: "Partly Cloudy",
        effect: "ghosts",
      };

    case 45:
    case 48:
      return {
        ...base,
        title: "Dead Man's Mist",
        narrative:
          "A thick, icy fog rises from forgotten graves. You can barely see your own limbs.",
        condition: "Fog",
        effect: "fog",
      };

    case 51:
    case 53:
    case 55:
      return {
        ...base,
        title: "Spectral Tears",
        narrative:
          "A persistent, weeping drizzle falls. The water tastes faintly of salt and sorrow.",
        condition: "Drizzle",
        effect: "drizzle",
      };

    case 61:
    case 63:
    case 65:
      return {
        ...base,
        title: "Cursed Downpour",
        narrative:
          "Heavy, blood-dark rain lashes against the earth. The soil screams as it drenches.",
        condition: "Rain",
        effect: "rain",
      };

    case 71:
    case 73:
    case 75:
    case 77:
      return {
        ...base,
        title: "Frozen Graveyard",
        narrative:
          "Blinding ash-snow seals the land in eternal silence. Glacial wraiths dance.",
        condition: "Snow",
        effect: "snow",
      };

    case 80:
    case 81:
    case 82:
      return {
        ...base,
        title: "Deluge of the Damned",
        narrative:
          "Plunged into violent downpours. Torrents wash away the barrier between realms.",
        condition: "Rain Showers",
        effect: "rain",
      };

    case 95:
    case 96:
    case 99:
      return {
        ...base,
        title: "Witch's Wrath Storm",
        narrative:
          "Lightning tears open the heavens! High witches channel cosmic fury above.",
        condition: "Thunderstorm",
        effect: "storm",
      };

    default:
      return {
        ...base,
        title: "Hellish Haze",
        narrative:
          "An unholy warmth radiates from beneath the earth. The air shimmers with sulfur.",
        condition: "Unmapped",
        effect: "haze",
      };
  }
}
