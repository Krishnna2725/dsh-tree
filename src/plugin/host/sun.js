/**
 * Dependency-free sunrise / sunset calculation.
 *
 * The solar equations are a small port of the relevant parts of SunCalc
 * (https://github.com/mourner/suncalc, BSD-2-Clause, © Vladimir Agafonkin),
 * which in turn follows the NOAA solar-position formulas. Only the sunrise
 * and sunset instants are needed here, so the moon and position helpers are
 * omitted.
 *
 * All returned times are UTC epoch milliseconds. `computeSunTimes` resolves
 * the *local calendar day* in the location's IANA timezone first, then asks
 * for the solar events nearest to local noon, so UTC date boundaries and DST
 * shifts do not change which day's events are returned.
 */

import {
  getLocalDateParts,
  getTimeZoneOffsetMs,
  isValidTimeZone,
} from './time.js'

const rad = Math.PI / 180
const dayMs = 1000 * 60 * 60 * 24
const J1970 = 2440588
const J2000 = 2451545
const e = rad * 23.4397 // obliquity of the Earth

/** @param {Date|number} date */
function toDays(date) {
  return date.valueOf() / dayMs - 0.5 + J1970 - J2000
}

/** @param {number} j */
function fromJulian(j) {
  return new Date((j + 0.5 - J1970) * dayMs)
}

/** @param {number} l @param {number} b */
function rightAscension(l, b) {
  return Math.atan2(
    Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e),
    Math.cos(l),
  )
}

/** @param {number} l @param {number} b */
function declination(l, b) {
  return Math.asin(
    Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l),
  )
}

/** @param {number} d days since J2000.0 */
function solarMeanAnomaly(d) {
  return rad * (357.5291 + 0.98560028 * d)
}

/** @param {number} M solar mean anomaly (radians) */
function eclipticLongitude(M) {
  const C =
    rad *
    (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const P = rad * 102.9372 // perihelion of the Earth
  return M + C + P + Math.PI
}

/** @param {number} d @param {number} lw */
function julianCycle(d, lw) {
  return Math.round(d - 0.0009 - lw / (2 * Math.PI))
}

/** @param {number} Ht @param {number} lw @param {number} n */
function approxTransit(Ht, lw, n) {
  return 0.0009 + (Ht + lw) / (2 * Math.PI) + n
}

/** @param {number} ds @param {number} M @param {number} L */
function solarTransitJ(ds, M, L) {
  return J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L)
}

/** @param {number} h @param {number} phi @param {number} d */
function hourAngle(h, phi, d) {
  return Math.acos(
    (Math.sin(h) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d)),
  )
}

/** @param {number} h @param {number} lw @param {number} phi @param {number} dec @param {number} n @param {number} M @param {number} L */
function getSetJ(h, lw, phi, dec, n, M, L) {
  const w = hourAngle(h, phi, dec)
  const a = approxTransit(w, lw, n)
  return solarTransitJ(a, M, L)
}

/**
 * Sunrise/sunset nearest to the solar cycle that contains `date`.
 * This mirrors SunCalc's `getTimes().sunrise/sunset` without its minute
 * rounding. Returns Invalid Date values at latitudes where the sun does not
 * cross the horizon on that cycle (polar day / polar night).
 *
 * @param {Date} date
 * @param {number} latitude degrees, north positive
 * @param {number} longitude degrees, east positive
 * @returns {{sunrise: Date, sunset: Date, solarNoon: Date}}
 */
export function getSolarTimes(date, latitude, longitude) {
  const lw = rad * -longitude
  const phi = rad * latitude
  const d = toDays(date)
  const n = julianCycle(d, lw)
  const ds = approxTransit(0, lw, n)
  const M = solarMeanAnomaly(ds)
  const L = eclipticLongitude(M)
  const dec = declination(L, 0)
  const Jnoon = solarTransitJ(ds, M, L)

  // -0.833° accounts for atmospheric refraction and the solar disc radius.
  const h = -0.833 * rad
  const Jset = getSetJ(h, lw, phi, dec, n, M, L)
  const Jrise = Jnoon - (Jset - Jnoon)

  return {
    sunrise: fromJulian(Jrise),
    sunset: fromJulian(Jset),
    solarNoon: fromJulian(Jnoon),
  }
}

/**
 * Sunrise and sunset for the location's current local calendar day.
 *
 * @param {{latitude: number, longitude: number, timezone: string}} location
 * @param {number} nowMs epoch milliseconds
 * @returns {{sunrise: number, sunset: number}|null} null for invalid input,
 *   an unknown timezone, or polar day / night (no crossing on that day).
 */
export function computeSunTimes(location, nowMs) {
  if (!location || typeof location !== 'object') return null
  const { latitude, longitude, timezone } = location
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null
  }
  if (!isValidTimeZone(timezone)) return null
  if (!Number.isFinite(nowMs)) return null

  const { year, month, day } = getLocalDateParts(nowMs, timezone)
  // Local noon as a UTC instant: subtract the zone's offset. Re-evaluate the
  // offset once at the candidate so a DST change on this date is followed.
  const wallNoonAsUtc = Date.UTC(year, month - 1, day, 12)
  let offset = getTimeZoneOffsetMs(timezone, wallNoonAsUtc)
  offset = getTimeZoneOffsetMs(timezone, wallNoonAsUtc - offset)
  const localNoonMs = wallNoonAsUtc - offset

  const times = getSolarTimes(new Date(localNoonMs), latitude, longitude)
  const sunrise = times.sunrise.getTime()
  const sunset = times.sunset.getTime()
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset)) return null
  if (sunset <= sunrise) return null
  // Guard against nonsense results for degenerate coordinates.
  if (Math.abs(sunrise - nowMs) > 2 * dayMs || Math.abs(sunset - nowMs) > 2 * dayMs) {
    return null
  }
  return { sunrise, sunset }
}
