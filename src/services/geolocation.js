// src/services/geolocation.js
//
// The visitor's position, asked for only when they tap "Use my location".
// It is rounded to 2 decimal places (about 1 km) before anything uses it, and
// the rounded coordinates only ever go to Open-Meteo's forecast API, the same
// way a searched city's coordinates do. No reverse geocoding, no IP lookup.

import { isLatitude, isLongitude } from './openMeteo';

export const LOCATION_NAME = 'Your location';

// How long the browser may take to find the position once it is allowed to.
export const LOCATION_TIMEOUT_MS = 10000;

// Give up if the browser never answers at all, for example when a permission
// prompt is left open or closed without a choice.
export const LOCATION_ANSWER_LIMIT_MS = 30000;

// A position the browser found in the last 10 minutes is good enough for weather.
const LOCATION_MAX_AGE_MS = 10 * 60 * 1000;

export const LocationErrorType = Object.freeze({
  DENIED: 'location-denied', // the visitor or the browser refused
  UNAVAILABLE: 'location-unavailable', // no position could be found
  TIMEOUT: 'location-timeout', // no position in time
  UNSUPPORTED: 'location-unsupported', // this browser has no geolocation
});

export class LocationError extends Error {
  constructor(type, message) {
    super(message);
    this.name = 'LocationError';
    this.type = type;
  }
}

// 2 decimal places; `|| 0` turns -0 into 0.
export function roundCoordinate(value) {
  return Math.round(value * 100) / 100 || 0;
}

// A "Your location" place with rounded coordinates.
export function locationPlace(latitude, longitude) {
  return {
    kind: 'location',
    name: LOCATION_NAME,
    latitude: roundCoordinate(latitude),
    longitude: roundCoordinate(longitude),
  };
}

export function isLocationPlace(place) {
  return place?.kind === 'location';
}

// Resolves to a location place, or rejects with a LocationError.
export function findLocation({
  geolocation = globalThis.navigator?.geolocation,
  timeout = LOCATION_TIMEOUT_MS,
  answerLimit = LOCATION_ANSWER_LIMIT_MS,
} = {}) {
  return new Promise((resolve, reject) => {
    if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
      reject(new LocationError(LocationErrorType.UNSUPPORTED, 'Geolocation is not available'));
      return;
    }

    let settled = false;
    let timer = 0;
    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };
    timer = setTimeout(
      () => settle(reject, new LocationError(LocationErrorType.TIMEOUT, 'The browser never answered')),
      answerLimit
    );

    const onSuccess = (position) => {
      const latitude = position?.coords?.latitude;
      const longitude = position?.coords?.longitude;
      if (!isLatitude(latitude) || !isLongitude(longitude)) {
        settle(reject, new LocationError(LocationErrorType.UNAVAILABLE, 'Position had no usable coordinates'));
        return;
      }
      settle(resolve, locationPlace(latitude, longitude));
    };

    // GeolocationPositionError codes: 1 permission denied, 2 unavailable, 3 timeout.
    const onError = (error) => {
      const type =
        error?.code === 1
          ? LocationErrorType.DENIED
          : error?.code === 3
            ? LocationErrorType.TIMEOUT
            : LocationErrorType.UNAVAILABLE;
      settle(reject, new LocationError(type, `Geolocation error ${error?.code}`));
    };

    try {
      geolocation.getCurrentPosition(onSuccess, onError, {
        enableHighAccuracy: false,
        timeout,
        maximumAge: LOCATION_MAX_AGE_MS,
      });
    } catch {
      settle(reject, new LocationError(LocationErrorType.UNAVAILABLE, 'getCurrentPosition threw'));
    }
  });
}
