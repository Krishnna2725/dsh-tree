/**
 * Pure scene resolution: which weather/lighting scene the canopy should show.
 *
 * Kept free of I/O, clocks and environment state so every boundary is
 * unit-testable. Callers pass the current instant and a timezone explicitly.
 */

import { getLocalMinutesOfDay, isValidTimeZone } from './time.js'

export const SCENES = Object.freeze(['clear', 'rain', 'snow', 'dusk', 'night'])
export const TREES = Object.freeze(['maple', 'bamboo'])
export const FONTS = Object.freeze(['default', 'serif', 'kai', 'custom'])
export const WEATHER_KINDS = Object.freeze(['clear', 'rain', 'snow'])

export const DEFAULT_PREFERENCES = Object.freeze({
  follow: true,
  scene: 'clear',
  showTree: true,
  tree: 'maple',
  font: 'serif',
  customFont: '',
})

const MINUTE = 60_000

/** Golden-hour window around sunset: [sunset − 35 min, sunset + 35 min). */
export const SUNSET_WINDOW = Object.freeze({ beforeMs: 35 * MINUTE, afterMs: 35 * MINUTE })
/** Warm-light window around sunrise: [sunrise − 25 min, sunrise + 40 min). */
export const SUNRISE_WINDOW = Object.freeze({ beforeMs: 25 * MINUTE, afterMs: 40 * MINUTE })

/** Local-clock fallback (minutes since midnight) used only without sun data. */
export const CLOCK_FALLBACK = Object.freeze([
  Object.freeze({ from: 5 * 60, to: 8 * 60, scene: 'dusk' }),
  Object.freeze({ from: 8 * 60, to: 17 * 60, scene: 'clear' }),
  Object.freeze({ from: 17 * 60, to: 20 * 60, scene: 'dusk' }),
])

/**
 * Resolve the scene shown by the canopy.
 *
 * Rules, in order:
 * 1. `preferences.follow === false`: return exactly `preferences.scene`
 *    (manual override; weather and light are ignored).
 * 2. Weather `rain` / `snow` wins over everything else.
 * 3. With sun times for the location's local day:
 *    - inside [sunset − 35m, sunset + 35m) → 'dusk'
 *    - inside [sunrise − 25m, sunrise + 40m) → 'dusk'
 *    - inside [sunrise, sunset) → 'clear'
 *    - otherwise → 'night'
 *    Half-open intervals: a window's start belongs to it, its end does not.
 *    If both warm windows overlap (very short days) 'dusk' still wins.
 * 4. Without usable sun times: local clock in the location timezone:
 *    [05:00, 08:00) → 'dusk'; [08:00, 17:00) → 'clear';
 *    [17:00, 20:00) → 'dusk'; otherwise 'night'. Without a valid timezone the
 *    host's local clock is used.
 *
 * @param {{
 *   preferences?: {follow?: boolean, scene?: string},
 *   weather?: {kind?: string}|null,
 *   sun?: {sunrise?: number, sunset?: number}|null,
 *   now: number,
 *   timezone?: string|null,
 * }} input
 * @returns {'clear'|'rain'|'snow'|'dusk'|'night'}
 */
export function resolveScene({ preferences, weather, sun, now, timezone }) {
  if (preferences && preferences.follow === false) {
    const scene = preferences.scene
    return SCENES.includes(scene) ? scene : 'clear'
  }

  if (weather && weather.kind === 'rain') return 'rain'
  if (weather && weather.kind === 'snow') return 'snow'

  if (
    sun &&
    Number.isFinite(sun.sunrise) &&
    Number.isFinite(sun.sunset) &&
    sun.sunset > sun.sunrise
  ) {
    const sunsetStart = sun.sunset - SUNSET_WINDOW.beforeMs
    const sunsetEnd = sun.sunset + SUNSET_WINDOW.afterMs
    const sunriseStart = sun.sunrise - SUNRISE_WINDOW.beforeMs
    const sunriseEnd = sun.sunrise + SUNRISE_WINDOW.afterMs
    if (
      (now >= sunsetStart && now < sunsetEnd) ||
      (now >= sunriseStart && now < sunriseEnd)
    ) {
      return 'dusk'
    }
    if (now >= sun.sunrise && now < sun.sunset) return 'clear'
    return 'night'
  }

  let minutes
  const zone = typeof timezone === 'string' && isValidTimeZone(timezone) ? timezone : null
  try {
    minutes = getLocalMinutesOfDay(now, zone)
  } catch {
    minutes = getLocalMinutesOfDay(now, null)
  }
  for (const band of CLOCK_FALLBACK) {
    if (minutes >= band.from && minutes < band.to) return band.scene
  }
  return 'night'
}
