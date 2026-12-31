// src/services/format.js

export const MISSING = "—";

// Rounds (or fixes) a number for display; anything non-finite becomes "—".
export function formatNumber(value, digits = 0) {
  if (!Number.isFinite(value)) return MISSING;
  return digits > 0 ? value.toFixed(digits) : String(Math.round(value));
}

// Appends a unit only when there is a real number to show.
export function formatWithUnit(value, unit, digits = 0) {
  const text = formatNumber(value, digits);
  return text === MISSING ? MISSING : `${text}${unit}`;
}
