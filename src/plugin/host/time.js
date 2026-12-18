/**
 * Small timezone helpers built only on `Intl.DateTimeFormat`.
 *
 * The host runs on Node 22 (the installed DSH runtime), which ships full ICU
 * data. Everything here works with IANA time-zone ids such as Asia/Shanghai
 * and never relies on the machine's own timezone unless the caller passes
 * no timezone at all.
 */

const formatterCache = new Map()

/** @param {string} timeZone @param {Intl.DateTimeFormatOptions} options */
function cachedFormatter(timeZone, options) {
  const key = `${timeZone}|${JSON.stringify(options)}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, ...options })
    formatterCache.set(key, formatter)
  }
  return formatter
}

/**
 * Whether `timeZone` is an IANA time-zone id this runtime understands.
 * @param {unknown} timeZone
 * @returns {boolean}
 */
export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || timeZone.trim() === '') return false
  try {
    // Constructing the formatter is the validation: Intl throws RangeError.
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0)
    return true
  } catch {
    return false
  }
}

/**
 * Year/month/day of the instant as seen on the wall clock in `timeZone`.
 * With no timezone the host's local calendar is used.
 * @param {number} nowMs
 * @param {string|undefined|null} timeZone
 * @returns {{year: number, month: number, day: number}}
 */
export function getLocalDateParts(nowMs, timeZone) {
  if (timeZone) {
    const parts = cachedFormatter(timeZone, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(nowMs))
    /** @type {Record<string, string>} */
    const values = {}
    for (const part of parts) values[part.type] = part.value
    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
    }
  }
  const date = new Date(nowMs)
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
}

/**
 * Minutes elapsed since local midnight (0..1439) in `timeZone`.
 * With no timezone the host's local clock is used.
 * @param {number} nowMs
 * @param {string|undefined|null} timeZone
 * @returns {number}
 */
export function getLocalMinutesOfDay(nowMs, timeZone) {
  if (timeZone) {
    const parts = cachedFormatter(timeZone, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(nowMs))
    /** @type {Record<string, string>} */
    const values = {}
    for (const part of parts) values[part.type] = part.value
    return Number(values.hour) * 60 + Number(values.minute)
  }
  const date = new Date(nowMs)
  return date.getHours() * 60 + date.getMinutes()
}

/**
 * Offset of `timeZone` at an instant, in milliseconds, such that
 * `localWallTimeAsUtc - instant === offset`.
 * @param {string} timeZone
 * @param {number} instantMs
 * @returns {number}
 */
export function getTimeZoneOffsetMs(timeZone, instantMs) {
  const parts = cachedFormatter(timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instantMs))
  /** @type {Record<string, string>} */
  const values = {}
  for (const part of parts) values[part.type] = part.value
  const wallAsUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  )
  return wallAsUtc - Math.floor(instantMs / 1000) * 1000
}

/**
 * Convert a wall-clock date/time in `timeZone` into an epoch timestamp.
 *
 * Offsets are sampled on both sides of the wall time and each candidate epoch
 * is verified by converting it back. That makes DST handling explicit:
 *   - Normal times: every candidate agrees on one epoch.
 *   - Ambiguous times (fall-back overlap): the earlier occurrence wins.
 *   - Nonexistent times (spring-forward gap): the instant after the gap wins
 *     (e.g. London 01:30 on the spring-forward day becomes 02:30 BST).
 *
 * @param {{year: number, month: number, day: number, hour?: number, minute?: number, second?: number}} parts
 * @param {string} timeZone
 * @returns {number}
 */
export function zonedDateTimeToEpoch(parts, timeZone) {
  const { year, month, day, hour = 0, minute = 0, second = 0 } = parts
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second)
  if (!Number.isFinite(wallAsUtc)) return Number.NaN
  /** @type {Set<number>} */
  const candidates = new Set()
  // Sample the zone's offset well before and after the wall time, on both
  // sides of any transition. Two transitions never fall within 12 hours.
  for (const deltaHours of [-12, -6, 6, 12]) {
    const offset = getTimeZoneOffsetMs(timeZone, wallAsUtc + deltaHours * 3_600_000)
    if (Number.isFinite(offset)) candidates.add(wallAsUtc - offset)
  }
  const valid = []
  for (const candidate of candidates) {
    // The candidate is real only when the zone's offset at that instant maps
    // it back to exactly the requested wall-clock fields.
    if (getTimeZoneOffsetMs(timeZone, candidate) === wallAsUtc - candidate) valid.push(candidate)
  }
  if (valid.length > 0) return Math.min(...valid)
  // Nonexistent wall time (spring-forward gap): all candidates lie outside
  // the gap; the largest epoch is the first instant whose wall clock has
  // already jumped past the requested time.
  if (candidates.size > 0) return Math.max(...candidates)
  return wallAsUtc - getTimeZoneOffsetMs(timeZone, wallAsUtc)
}
