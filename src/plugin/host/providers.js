/**
 * Upstream providers for the weather host plugin.
 *
 * Everything in this module is pure except the `fetch*` functions, and every
 * `fetch*` function takes the host's `fetch` implementation explicitly so the
 * whole provider layer can be exercised offline with canned responses.
 *
 * Providers (all keyless):
 *   - IP geolocation:   ipwho.is, api.ip.sb, ipinfo.io (first valid answer wins)
 *   - City search:      Open-Meteo geocoding + China Weather (toy1.weather.com.cn)
 *   - Current weather:  China Weather (d1.weather.com.cn) + Open-Meteo forecast
 *
 * Returned weather objects are partials: `{kind, label, temperature,
 * observedAt, provider}`. The service stamps `fetchedAt` when it stores them.
 */

import { getLocalDateParts, isValidTimeZone, zonedDateTimeToEpoch } from './time.js'
import { isPlainObject } from './errors.js'

export const IP_TIMEOUT_MS = 4000
export const GEOCODE_TIMEOUT_MS = 8000
export const CHINA_SEARCH_TIMEOUT_MS = 4000
export const WEATHER_TIMEOUT_MS = 8000

const GENERIC_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 dsh-weather-canopy'

/**
 * China Weather serves its public pages to browser-like clients and checks the
 * Referer. The browser cannot set Referer from a page, so the host fetches it.
 */
export const CHINA_WEATHER_HEADERS = Object.freeze({
  Referer: 'http://www.weather.com.cn/',
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: '*/*',
})

export const IP_PROVIDERS = Object.freeze([
  Object.freeze({ id: 'ipwho.is', url: 'https://ipwho.is/' }),
  Object.freeze({ id: 'api.ip.sb', url: 'https://api.ip.sb/geoip' }),
  Object.freeze({ id: 'ipinfo.io', url: 'https://ipinfo.io/json' }),
])

export const OPEN_METEO_GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search'
export const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
export const CHINA_WEATHER_SEARCH_URL = 'https://toy1.weather.com.cn/search'
export const CHINA_WEATHER_CURRENT_BASE = 'https://d1.weather.com.cn/sk_2d/'

// ---------------------------------------------------------------------------
// Small value helpers
// ---------------------------------------------------------------------------

/** @param {unknown} error */
export function errorMessage(error) {
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return String(error)
}

/** @param {unknown} value @returns {string|undefined} */
export function cleanText(value, maxLength = 120) {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (text === '' || text.length > maxLength) return undefined
  return text
}

/** Coerce a finite number or numeric string; anything else becomes null. */
export function toFiniteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** @param {unknown} value */
function textOf(value) {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return undefined
}

/** @param {unknown} value @returns {string|undefined} */
export function normalizeCountryCode(value) {
  const text = cleanText(value, 16)
  return text && /^[A-Za-z]{2}$/.test(text) ? text.toUpperCase() : undefined
}

export function validCoordinates(latitude, longitude) {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  )
}

export function isValidChinaCode(code) {
  return typeof code === 'string' && /^\d{6,12}$/.test(code.trim())
}

function normalizeTimeout(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

// ---------------------------------------------------------------------------
// HTTP helper
// ---------------------------------------------------------------------------

async function fetchText(fetchImpl, url, { headers = {}, timeoutMs = WEATHER_TIMEOUT_MS, signal } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch implementation is unavailable')
  let host = 'upstream'
  try {
    host = new URL(url).host
  } catch {
    // keep the generic label
  }
  const timeoutSignal = AbortSignal.timeout(Math.max(1, Math.floor(normalizeTimeout(timeoutMs, WEATHER_TIMEOUT_MS))))
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal

  let response
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { 'User-Agent': GENERIC_USER_AGENT, Accept: 'application/json, text/plain, */*', ...headers },
      redirect: 'follow',
      signal: requestSignal,
    })
  } catch (error) {
    throw new Error(`${host} request failed: ${errorMessage(error)}`, { cause: error })
  }
  if (!response || typeof response !== 'object') throw new Error(`${host} returned an empty response`)
  const ok =
    typeof response.ok === 'boolean'
      ? response.ok
      : typeof response.status === 'number'
        ? response.status >= 200 && response.status < 300
        : true
  if (!ok) throw new Error(`${host} responded with HTTP ${String(response.status)}`)

  let text
  try {
    text = await response.text()
  } catch (error) {
    throw new Error(`${host} response could not be read: ${errorMessage(error)}`, { cause: error })
  }
  if (typeof text !== 'string') throw new Error(`${host} returned a non-text body`)
  return text
}

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Error('upstream response is not valid JSON', { cause: error })
  }
}

// ---------------------------------------------------------------------------
// IP geolocation
// ---------------------------------------------------------------------------

function buildLocation({ source = 'auto', name, region, country, countryCode, latitude, longitude, timezone }) {
  const cleanName = cleanText(name, 120)
  const cleanTimezone = cleanText(timezone, 80)
  const lat = toFiniteNumber(latitude)
  const lon = toFiniteNumber(longitude)
  if (!cleanName || !cleanTimezone || !isValidTimeZone(cleanTimezone) || !validCoordinates(lat, lon)) return null
  const result = { source, name: cleanName }
  const cleanRegion = cleanText(region, 120)
  const cleanCountry = cleanText(country, 120)
  const cc = normalizeCountryCode(countryCode)
  if (cleanRegion) result.region = cleanRegion
  if (cleanCountry) result.country = cleanCountry
  if (cc) result.countryCode = cc
  result.latitude = lat
  result.longitude = lon
  result.timezone = cleanTimezone
  return result
}

/** ipwho.is: `{success, city, region, country, country_code, latitude, longitude, timezone:{id}}` */
export function parseIpWhois(data) {
  if (!isPlainObject(data) || data.success === false) return null
  const timezone = isPlainObject(data.timezone) ? data.timezone.id : data.timezone
  return buildLocation({
    name: cleanText(data.city) ?? cleanText(data.region) ?? cleanText(data.country),
    region: data.region,
    country: data.country,
    countryCode: data.country_code,
    latitude: data.latitude,
    longitude: data.longitude,
    timezone,
  })
}

/** api.ip.sb/geoip: `{city, region, country, country_code, latitude, longitude, timezone}` */
export function parseIpSb(data) {
  if (!isPlainObject(data)) return null
  return buildLocation({
    name: cleanText(data.city) ?? cleanText(data.region) ?? cleanText(data.country),
    region: data.region,
    country: data.country,
    countryCode: data.country_code,
    latitude: data.latitude,
    longitude: data.longitude,
    timezone: data.timezone,
  })
}

/** ipinfo.io/json: `country` is a two-letter code, coordinates are in `loc: "lat,lon"`. */
export function parseIpinfo(data) {
  if (!isPlainObject(data)) return null
  let latitude = data.latitude
  let longitude = data.longitude
  if (typeof data.loc === 'string' && data.loc.includes(',')) {
    const [lat, lon] = data.loc.split(',')
    latitude = lat
    longitude = lon
  }
  return buildLocation({
    name: cleanText(data.city) ?? cleanText(data.region),
    region: data.region,
    countryCode: data.country,
    latitude,
    longitude,
    timezone: data.timezone,
  })
}

const IP_PARSERS = new Map([
  ['ipwho.is', parseIpWhois],
  ['api.ip.sb', parseIpSb],
  ['ipinfo.io', parseIpinfo],
])

/**
 * Ask each IP geolocation provider in order until one returns a usable fix.
 * Throws an Error with `code: 'IP_LOCATION_FAILED'` when all providers fail.
 */
export async function fetchIpLocation(fetchImpl, { timeoutMs = IP_TIMEOUT_MS, signal } = {}) {
  const failures = []
  for (const provider of IP_PROVIDERS) {
    if (signal?.aborted) break
    try {
      const text = await fetchText(fetchImpl, provider.url, { timeoutMs, signal, headers: { Accept: 'application/json' } })
      const location = IP_PARSERS.get(provider.id)(parseJson(text))
      if (location) return location
      failures.push(`${provider.id}: unusable payload`)
    } catch (error) {
      failures.push(`${provider.id}: ${errorMessage(error)}`)
    }
  }
  const error = new Error(`IP geolocation failed (${failures.join('; ') || 'no provider attempted'})`)
  error.code = 'IP_LOCATION_FAILED'
  error.failures = failures
  throw error
}

// ---------------------------------------------------------------------------
// Open-Meteo geocoding (manual city search)
// ---------------------------------------------------------------------------

/** Map an Open-Meteo geocoding response into candidate cities. */
export function mapOpenMeteoGeocode(data) {
  if (!isPlainObject(data) || !Array.isArray(data.results)) return []
  const cities = []
  const seen = new Set()
  for (const item of data.results) {
    if (!isPlainObject(item)) continue
    const name = cleanText(item.name, 120)
    const lat = toFiniteNumber(item.latitude)
    const lon = toFiniteNumber(item.longitude)
    const timezone = cleanText(item.timezone, 80)
    if (!name || !timezone || !isValidTimeZone(timezone) || !validCoordinates(lat, lon)) continue
    const rawId = item.id !== undefined && item.id !== null ? String(item.id).trim() : ''
    const id = `om:${rawId || `${lat.toFixed(4)},${lon.toFixed(4)}`}`
    if (seen.has(id)) continue
    seen.add(id)
    const city = { id, name }
    const region = cleanText(item.admin1, 120)
    const country = cleanText(item.country, 120)
    const countryCode = normalizeCountryCode(item.country_code)
    if (region) city.region = region
    if (country) city.country = country
    if (countryCode) city.countryCode = countryCode
    city.latitude = lat
    city.longitude = lon
    city.timezone = timezone
    cities.push(city)
  }
  return cities
}

export async function fetchOpenMeteoGeocode(fetchImpl, query, { count = 8, timeoutMs = GEOCODE_TIMEOUT_MS, signal } = {}) {
  const url = new URL(OPEN_METEO_GEOCODE_URL)
  url.searchParams.set('name', query)
  url.searchParams.set('count', String(count))
  url.searchParams.set('language', 'zh')
  url.searchParams.set('format', 'json')
  const text = await fetchText(fetchImpl, url.toString(), { timeoutMs, signal, headers: { Accept: 'application/json' } })
  return mapOpenMeteoGeocode(parseJson(text))
}

// ---------------------------------------------------------------------------
// China Weather: search + current conditions
// ---------------------------------------------------------------------------

/**
 * Parse the toy1.weather.com.cn search body, which arrives as a JS-like string
 * such as `([{"ref":"101020100~shanghai~上海~Shanghai~上海~Shanghai~21~200000~SH~上海"}])`.
 * Returns `[{code, pinyin, name, nameEn, province}]`.
 */
export function parseChinaSearch(text) {
  if (typeof text !== 'string') return []
  let body = text.trim()
  if (body === '') return []
  // Strip a leading/trailing JS grouping parenthesis, then locate the array.
  const start = body.indexOf('[')
  const end = body.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  body = body.slice(start, end + 1)
  let parsed
  try {
    parsed = JSON.parse(body)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const entries = []
  for (const item of parsed) {
    if (!isPlainObject(item) || typeof item.ref !== 'string') continue
    const fields = item.ref.split('~')
    const code = cleanText(fields[0], 24)
    if (!code || !isValidChinaCode(code)) continue
    entries.push({
      code,
      pinyin: cleanText(fields[1], 80) ?? '',
      name: cleanText(fields[2], 120) ?? '',
      nameEn: cleanText(fields[3], 120) ?? '',
      province: cleanText(fields[9], 120) ?? '',
    })
  }
  return entries
}

function normalizePlaceName(value) {
  if (typeof value !== 'string') return ''
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s'’`·.\-_/()（）]+/gu, '')
}

/** Comparison form that ignores case, spacing and a trailing administrative suffix. */
function comparableName(value) {
  return normalizePlaceName(value).replace(/(特别行政区|自治区|自治州|自治县|市|省|区|县)$/u, '')
}

/**
 * Find the China Weather city code matching a candidate city.
 * Exact name / English name / pinyin matches only; when a name is shared by
 * several entries (e.g. 朝阳 in Beijing and Liaoning) the province matching
 * the candidate's region wins, otherwise the first entry is used.
 */
export function matchChinaEntry(entries, city) {
  if (!Array.isArray(entries) || !isPlainObject(city)) return null
  const wanted = comparableName(city.name)
  if (!wanted) return null
  const matches = entries.filter((entry) => {
    if (!isPlainObject(entry)) return false
    return [entry.name, entry.nameEn, entry.pinyin].some((alias) => comparableName(alias) === wanted)
  })
  if (matches.length === 0) return null
  if (matches.length === 1) return matches[0]
  const region = comparableName(city.region)
  if (region) {
    const preferred = matches.find((entry) => comparableName(entry.province) === region)
    if (preferred) return preferred
  }
  return matches[0]
}

export async function fetchChinaWeatherSearch(fetchImpl, query, { timeoutMs = CHINA_SEARCH_TIMEOUT_MS, signal } = {}) {
  const url = new URL(CHINA_WEATHER_SEARCH_URL)
  url.searchParams.set('cityname', query)
  const text = await fetchText(fetchImpl, url.toString(), { headers: CHINA_WEATHER_HEADERS, timeoutMs, signal })
  return parseChinaSearch(text)
}

/**
 * Best-effort China Weather code lookup. Returns null instead of throwing so
 * callers can keep a location even when this optional enrichment fails.
 */
export async function lookupChinaCode(fetchImpl, city, options = {}) {
  const candidate = typeof city === 'string' ? { name: city } : city
  if (!isPlainObject(candidate) || !cleanText(candidate.name, 120)) return null
  try {
    const entries = await fetchChinaWeatherSearch(fetchImpl, candidate.name, options)
    return matchChinaEntry(entries, candidate)?.code ?? null
  } catch {
    return null
  }
}

const CN_SNOW_CODES = new Set([13, 14, 15, 16, 17, 26, 27, 28])
const CN_RAIN_CODES = new Set([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 21, 22, 23, 24, 25])

function chinaWeatherCodeNumber(code) {
  if (typeof code === 'number' && Number.isInteger(code)) return code
  if (typeof code !== 'string') return null
  const match = code.trim().match(/^[a-zA-Z]*?(\d{1,3})$/)
  return match ? Number(match[1]) : null
}

/**
 * Map China Weather's text to `clear | rain | snow`.
 * Text rules (in order): contains 雪 → snow; contains 雨 or 雷 → rain; else clear.
 * Only when no weather text is present do we consult the icon code digits.
 */
export function mapChinaWeatherKind(text, code) {
  const word = typeof text === 'string' ? text : ''
  if (word.trim() !== '') {
    if (word.includes('雪')) return 'snow'
    if (word.includes('雨') || word.includes('雷')) return 'rain'
    return 'clear'
  }
  const numeric = chinaWeatherCodeNumber(code)
  if (numeric !== null) {
    if (CN_SNOW_CODES.has(numeric)) return 'snow'
    if (CN_RAIN_CODES.has(numeric)) return 'rain'
  }
  return 'clear'
}

function chinaObservedAt(time, nowMs, timezone) {
  if (typeof time !== 'string') return null
  const match = time.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  const second = match[3] ? Number(match[3]) : 0
  if (hour > 23 || minute > 59 || second > 59) return null
  try {
    const build = (referenceMs) => {
      const date = getLocalDateParts(referenceMs, timezone)
      return zonedDateTimeToEpoch({ ...date, hour, minute, second }, timezone)
    }
    let stamp = build(nowMs)
    // Just after local midnight the station still reports 23:xx from yesterday.
    if (stamp > nowMs + 5 * 60_000) stamp = build(nowMs - 24 * 3600_000)
    return Number.isFinite(stamp) ? stamp : null
  } catch {
    return null
  }
}

/**
 * Parse `var dataSK = {...}` from d1.weather.com.cn/sk_2d/<code>.html.
 * The payload has no year and no seconds: `time` is HH:MM in China local time,
 * which we anchor to the current local date (rolling back a day just after
 * midnight if needed).
 */
export function parseChinaCurrent(text, { nowMs = Date.now(), timezone = 'Asia/Shanghai' } = {}) {
  if (typeof text !== 'string') throw new Error('China Weather returned an empty response')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('China Weather returned an unexpected payload')
  let data
  try {
    data = JSON.parse(text.slice(start, end + 1))
  } catch (error) {
    throw new Error('China Weather returned invalid JSON', { cause: error })
  }
  if (!isPlainObject(data)) throw new Error('China Weather returned an unexpected payload')

  const weatherText = textOf(data.weather)
  const weatherCode = textOf(data.weathercode)
  const kind = mapChinaWeatherKind(weatherText ?? '', weatherCode)
  const label = cleanText(weatherText, 40) ?? cleanText(textOf(data.weathere), 60) ?? '天气'
  const temperature = toFiniteNumber(data.temp)
  const tz = isValidTimeZone(timezone) ? timezone : 'Asia/Shanghai'
  const observedAt = chinaObservedAt(data.time, nowMs, tz)
  return { kind, label, temperature, observedAt, provider: 'cn' }
}

export async function fetchChinaWeather(fetchImpl, location, { timeoutMs = WEATHER_TIMEOUT_MS, signal, nowMs = Date.now() } = {}) {
  const code = typeof location?.cnCode === 'string' ? location.cnCode.trim() : ''
  if (!isValidChinaCode(code)) throw new Error('location has no usable China Weather city code')
  const text = await fetchText(fetchImpl, `${CHINA_WEATHER_CURRENT_BASE}${code}.html`, {
    headers: CHINA_WEATHER_HEADERS,
    timeoutMs,
    signal,
  })
  const timezone = cleanText(location?.timezone, 80)
  return parseChinaCurrent(text, { nowMs, timezone: timezone && isValidTimeZone(timezone) ? timezone : 'Asia/Shanghai' })
}

// ---------------------------------------------------------------------------
// Open-Meteo forecast
// ---------------------------------------------------------------------------

const WMO_SNOW = new Set([71, 73, 75, 77, 85, 86])
const WMO_RAIN = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])

const WMO_LABELS = new Map([
  [0, '晴'],
  [1, '晴间多云'],
  [2, '多云'],
  [3, '阴'],
  [45, '雾'],
  [48, '雾凇'],
  [51, '小毛毛雨'],
  [53, '毛毛雨'],
  [55, '密毛毛雨'],
  [56, '冻毛毛雨'],
  [57, '强冻毛毛雨'],
  [61, '小雨'],
  [63, '中雨'],
  [65, '大雨'],
  [66, '冻雨'],
  [67, '强冻雨'],
  [71, '小雪'],
  [73, '中雪'],
  [75, '大雪'],
  [77, '米雪'],
  [80, '小阵雨'],
  [81, '中阵雨'],
  [82, '强阵雨'],
  [85, '小阵雪'],
  [86, '强阵雪'],
  [95, '雷阵雨'],
  [96, '雷阵雨伴冰雹'],
  [99, '强雷阵雨伴冰雹'],
])

/** WMO weather code → `clear | rain | snow` (snow 71–77,85,86; rain 51–67,80–82,95–99). */
export function mapWmoCode(code) {
  const n = toFiniteNumber(code)
  if (n === null) return 'clear'
  const c = Math.trunc(n)
  if (WMO_SNOW.has(c)) return 'snow'
  if (WMO_RAIN.has(c)) return 'rain'
  return 'clear'
}

export function labelForWmoCode(code) {
  const n = toFiniteNumber(code)
  if (n === null) return '未知'
  return WMO_LABELS.get(Math.trunc(n)) ?? '未知'
}

function openMeteoObservedAt(time, data) {
  if (typeof time !== 'string') return null
  const match = time.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/)
  if (!match) return null
  const parts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: match[6] ? Number(match[6]) : 0,
  }
  if (parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > 31) return null
  if (parts.hour > 23 || parts.minute > 59 || parts.second > 59) return null
  const offsetSeconds = toFiniteNumber(data.utc_offset_seconds)
  if (offsetSeconds !== null) {
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
    const stamp = asUtc - offsetSeconds * 1000
    return Number.isFinite(stamp) ? stamp : null
  }
  const timezone = cleanText(data.timezone, 80)
  if (!timezone || !isValidTimeZone(timezone)) return null
  try {
    return zonedDateTimeToEpoch(parts, timezone)
  } catch {
    return null
  }
}

/**
 * Parse the Open-Meteo forecast `current` block. `time` is local wall time at
 * the coordinates; convert it with `utc_offset_seconds` (or, when absent, the
 * returned IANA `timezone`).
 */
export function parseOpenMeteoCurrent(data) {
  if (!isPlainObject(data) || !isPlainObject(data.current)) throw new Error('Open-Meteo returned an unexpected payload')
  const current = data.current
  const code = toFiniteNumber(current.weather_code)
  if (code === null) throw new Error('Open-Meteo response is missing weather_code')
  return {
    kind: mapWmoCode(code),
    label: labelForWmoCode(code),
    temperature: toFiniteNumber(current.temperature_2m),
    observedAt: openMeteoObservedAt(current.time, data),
    provider: 'openmeteo',
  }
}

export async function fetchOpenMeteoWeather(fetchImpl, location, { timeoutMs = WEATHER_TIMEOUT_MS, signal } = {}) {
  const latitude = toFiniteNumber(location?.latitude)
  const longitude = toFiniteNumber(location?.longitude)
  if (!validCoordinates(latitude, longitude)) throw new Error('location has no valid coordinates')
  const url = new URL(OPEN_METEO_FORECAST_URL)
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set('current', 'weather_code,temperature_2m,is_day')
  url.searchParams.set('timezone', 'auto')
  const text = await fetchText(fetchImpl, url.toString(), { timeoutMs, signal })
  return parseOpenMeteoCurrent(parseJson(text))
}

// ---------------------------------------------------------------------------
// Provider selection
// ---------------------------------------------------------------------------

/**
 * Mainland China locations with a China Weather code prefer that provider.
 * Every other location — including a Chinese city whose code lookup failed —
 * uses Open-Meteo directly.
 */
export function usesChinaProvider(location) {
  return normalizeCountryCode(location?.countryCode) === 'CN' && isValidChinaCode(location?.cnCode)
}

/**
 * Fetch current weather for a location.
 * @returns {Promise<{kind:'clear'|'rain'|'snow', label:string, temperature:number|null, observedAt:number|null, provider:'cn'|'openmeteo'}>}
 */
export async function fetchWeather(fetchImpl, location, options = {}) {
  if (!isPlainObject(location)) throw new Error('weather fetch requires a location')
  if (usesChinaProvider(location)) {
    try {
      return await fetchChinaWeather(fetchImpl, location, options)
    } catch (chinaError) {
      try {
        return await fetchOpenMeteoWeather(fetchImpl, location, options)
      } catch (openError) {
        throw new Error(
          `weather providers failed (China Weather: ${errorMessage(chinaError)}; Open-Meteo: ${errorMessage(openError)})`,
          { cause: openError },
        )
      }
    }
  }
  return fetchOpenMeteoWeather(fetchImpl, location, options)
}
