/**
 * Weather host service.
 *
 * Owns the plugin's persisted state (preferences, location selection, last
 * good weather) and the refresh policy:
 *
 *   - Preferences / selection / weather cache are persisted atomically under
 *     `<homeDir>/dsh-tree/` (see store.js).
 *   - Automatic IP location is resolved at most once and then cached until
 *     the user explicitly goes back to automatic location or clears it. A
 *     failed lookup is retried with 1 → 5 → 15 → 30 min backoff.
 *   - Weather is refreshed at most every 15 minutes on page-driven
 *     `getState()` calls, or immediately via `refresh()` / choosing a city.
 *     Failures keep the last good weather (stale) and retry with
 *     1 → 5 → 15 → 30 min backoff; a success resets the backoff.
 *   - Only one location lookup and one weather refresh run at a time; callers
 *     share the in-flight work. Upstream failures never throw out of
 *     `getState`, `refresh`, `chooseCity`, `useAutoLocation` or
 *     `updatePreferences` — they become `stale`/`unavailable` plus an optional
 *     `notice` in the returned state. (`searchCities` does throw a 502 service
 *     error on upstream failure because it has no cached result to return.)
 *   - `showTree` is purely a visual preference: nothing in this service pauses
 *     or alters weather, location or scene resolution based on it.
 *
 * The service never touches the network at construction/import time.
 */

import { WeatherServiceError, isPlainObject } from './errors.js'
import {
  CHINA_SEARCH_TIMEOUT_MS,
  IP_TIMEOUT_MS,
  WEATHER_TIMEOUT_MS,
  cleanText,
  errorMessage,
  fetchChinaWeatherSearch,
  fetchIpLocation,
  fetchOpenMeteoGeocode,
  fetchWeather,
  isValidChinaCode,
  lookupChinaCode,
  matchChinaEntry,
  normalizeCountryCode,
  toFiniteNumber,
  validCoordinates,
} from './providers.js'
import { DEFAULT_PREFERENCES, FONTS, SCENES, TREES, resolveScene } from './scene.js'
import { createStore } from './store.js'
import { computeSunTimes } from './sun.js'
import { isValidTimeZone } from './time.js'

export const STATE_VERSION = 1
export const WEATHER_CACHE_VERSION = 1

/** Weather older than this is refreshed on the next getState(). */
export const WEATHER_REFRESH_MS = 15 * 60_000

/** Retry delays after consecutive failures: 1, 5, 15, 30 minutes, then 30 min. */
export const RETRY_BACKOFF_MS = Object.freeze([1, 5, 15, 30].map((minutes) => minutes * 60_000))

/** @param {number} failures consecutive failure count (>= 1) */
export function retryDelayMs(failures) {
  const n = Number.isFinite(failures) && failures >= 1 ? Math.floor(failures) : 1
  return RETRY_BACKOFF_MS[Math.min(n, RETRY_BACKOFF_MS.length) - 1]
}

/** Stable identity of a weather cache entry: coordinates rounded to ~11 m. */
export function locationKey(location) {
  return `${Number(location.latitude).toFixed(4)},${Number(location.longitude).toFixed(4)}`
}

/**
 * Tolerant preferences reader for persisted files: invalid or missing fields
 * fall back to the defaults one by one.
 * @param {unknown} raw
 */
const UNSAFE_FONT_RE = /[;{}<>\\"'`\u0000-\u001f\u007f]/
const UNSAFE_FONT_GLOBAL_RE = /[;{}<>\\"'`\u0000-\u001f\u007f]/g
const MAX_CUSTOM_FONT_LENGTH = 80

function sanitizeCustomFont(raw) {
  return raw.replace(UNSAFE_FONT_GLOBAL_RE, '').trim().slice(0, MAX_CUSTOM_FONT_LENGTH)
}

export function normalizePreferences(raw) {
  const preferences = { ...DEFAULT_PREFERENCES }
  if (!isPlainObject(raw)) return preferences
  if (typeof raw.follow === 'boolean') preferences.follow = raw.follow
  if (typeof raw.showTree === 'boolean') preferences.showTree = raw.showTree
  if (SCENES.includes(raw.scene)) preferences.scene = raw.scene
  if (TREES.includes(raw.tree)) preferences.tree = raw.tree
  if (FONTS.includes(raw.font)) preferences.font = raw.font
  if (typeof raw.customFont === 'string') preferences.customFont = sanitizeCustomFont(raw.customFont)
  return preferences
}

const PREFERENCE_KEYS = new Set(['follow', 'scene', 'showTree', 'tree', 'font', 'customFont'])

/** Strict preferences patch validation for updatePreferences(). */
export function validatePreferencesPatch(patch) {
  if (!isPlainObject(patch)) {
    throw new WeatherServiceError('请求体必须是 JSON 对象', { status: 400, code: 'invalid_preferences' })
  }
  const clean = {}
  for (const key of Object.keys(patch)) {
    if (!PREFERENCE_KEYS.has(key)) {
      throw new WeatherServiceError(`未知的偏好字段：${key}`, { status: 400, code: 'invalid_preferences' })
    }
    const value = patch[key]
    if (key === 'scene') {
      if (!SCENES.includes(value)) {
        throw new WeatherServiceError(`无效的场景：${String(value)}`, { status: 400, code: 'invalid_preferences' })
      }
      clean.scene = value
    } else if (key === 'tree') {
      if (!TREES.includes(value)) {
        throw new WeatherServiceError(`无效的树种：${String(value)}`, { status: 400, code: 'invalid_preferences' })
      }
      clean.tree = value
    } else if (key === 'font') {
      if (!FONTS.includes(value)) {
        throw new WeatherServiceError(`无效的字体选项：${String(value)}`, { status: 400, code: 'invalid_preferences' })
      }
      clean.font = value
    } else if (key === 'customFont') {
      if (typeof value !== 'string') {
        throw new WeatherServiceError('customFont 必须是字符串', { status: 400, code: 'invalid_preferences' })
      }
      const trimmed = value.trim()
      if (trimmed.length > MAX_CUSTOM_FONT_LENGTH || UNSAFE_FONT_RE.test(trimmed)) {
        throw new WeatherServiceError('自定义字体名包含不支持的字符或过长', { status: 400, code: 'invalid_preferences' })
      }
      clean.customFont = trimmed
    } else {
      if (typeof value !== 'boolean') {
        throw new WeatherServiceError(`${key} 必须是布尔值`, { status: 400, code: 'invalid_preferences' })
      }
      clean[key] = value
    }
  }
  return clean
}

function freshState() {
  return {
    version: STATE_VERSION,
    preferences: { ...DEFAULT_PREFERENCES },
    selection: 'auto',
    autoLocation: null,
    manualLocation: null,
    autoLocationFailures: 0,
    autoLocationNextAttemptAt: null,
  }
}

function freshWeatherCache() {
  return {
    version: WEATHER_CACHE_VERSION,
    locationKey: null,
    weather: null,
    failures: 0,
    lastAttemptAt: null,
    nextAttemptAt: null,
    lastError: null,
  }
}

function nonNegativeInteger(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
}

function finiteOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function sanitizeWeatherRecord(raw) {
  if (!isPlainObject(raw)) return null
  const kind = raw.kind
  if (kind !== 'clear' && kind !== 'rain' && kind !== 'snow') return null
  const fetchedAt = toFiniteNumber(raw.fetchedAt)
  if (fetchedAt === null) return null
  const provider = raw.provider === 'cn' || raw.provider === 'openmeteo' ? raw.provider : null
  if (provider === null) return null
  const label = cleanText(raw.label, 80) ?? (kind === 'rain' ? '雨' : kind === 'snow' ? '雪' : '晴')
  return {
    kind,
    label,
    temperature: toFiniteNumber(raw.temperature),
    observedAt: toFiniteNumber(raw.observedAt),
    fetchedAt,
    provider,
  }
}

function normalizeWeatherCache(raw) {
  const cache = freshWeatherCache()
  if (!isPlainObject(raw)) return cache
  if (typeof raw.version === 'number' && raw.version !== WEATHER_CACHE_VERSION) {
    // Unknown schema version: start clean rather than guessing fields.
    return cache
  }
  cache.locationKey = typeof raw.locationKey === 'string' && raw.locationKey.length <= 80 ? raw.locationKey : null
  cache.weather = sanitizeWeatherRecord(raw.weather)
  if (cache.weather === null) cache.locationKey = null
  cache.failures = nonNegativeInteger(raw.failures)
  cache.lastAttemptAt = finiteOrNull(raw.lastAttemptAt)
  cache.nextAttemptAt = finiteOrNull(raw.nextAttemptAt)
  cache.lastError = cleanText(raw.lastError, 500) ?? null
  if (cache.weather === null && cache.failures === 0) cache.nextAttemptAt = null
  return cache
}

/** Validate a user-supplied City payload for chooseCity(). Returns a manual Location. */
function validateCityInput(input) {
  const fail = (message) => {
    throw new WeatherServiceError(message, { status: 400, code: 'invalid_city' })
  }
  if (!isPlainObject(input)) fail('city 必须是包含名称、经纬度和时区的对象')
  const name = cleanText(input.name, 120)
  if (!name) fail('城市名称无效')
  const latitude = toFiniteNumber(input.latitude)
  const longitude = toFiniteNumber(input.longitude)
  if (!validCoordinates(latitude, longitude)) fail('城市坐标无效')
  const timezone = cleanText(input.timezone, 80)
  if (!timezone || !isValidTimeZone(timezone)) fail('城市时区无效')

  const location = { source: 'manual', name }
  const region = cleanText(input.region, 120)
  const country = cleanText(input.country, 120)
  const countryCode = normalizeCountryCode(input.countryCode)
  if (region) location.region = region
  if (country) location.country = country
  if (countryCode) location.countryCode = countryCode
  location.latitude = latitude
  location.longitude = longitude
  location.timezone = timezone
  if (typeof input.cnCode === 'string' && isValidChinaCode(input.cnCode.trim())) location.cnCode = input.cnCode.trim()
  return location
}

/** Tolerant persisted-location reader; returns null when the record is unusable. */
function sanitizeStoredLocation(raw, source) {
  if (!isPlainObject(raw)) return null
  try {
    const location = validateCityInput(raw)
    location.source = source
    return location
  } catch {
    return null
  }
}

function normalizeLoadedState(raw) {
  const state = freshState()
  if (!isPlainObject(raw)) return state
  if (typeof raw.version === 'number' && raw.version !== STATE_VERSION) {
    // Unknown schema version: keep safe defaults rather than guessing.
    return state
  }
  state.preferences = normalizePreferences(raw.preferences)
  if (raw.selection === 'manual' || raw.selection === 'auto') state.selection = raw.selection
  state.autoLocation = sanitizeStoredLocation(raw.autoLocation, 'auto')
  state.manualLocation = sanitizeStoredLocation(raw.manualLocation, 'manual')
  if (state.selection === 'manual' && state.manualLocation === null) state.selection = 'auto'
  state.autoLocationFailures = nonNegativeInteger(raw.autoLocationFailures)
  state.autoLocationNextAttemptAt = finiteOrNull(raw.autoLocationNextAttemptAt)
  return state
}

/** Strip internal fields (cnCode) before a Location leaves the service. */
function publicLocation(location) {
  if (!location) return null
  const { cnCode: _cnCode, ...visible } = location
  return {
    source: visible.source,
    name: visible.name,
    ...(visible.region ? { region: visible.region } : {}),
    ...(visible.country ? { country: visible.country } : {}),
    ...(visible.countryCode ? { countryCode: visible.countryCode } : {}),
    latitude: visible.latitude,
    longitude: visible.longitude,
    timezone: visible.timezone,
  }
}

/**
 * Create the weather service.
 *
 * @param {{
 *   homeDir: string,
 *   fetchImpl?: typeof fetch,
 *   now?: () => number,
 *   logger?: {warn?: Function, error?: Function, log?: Function},
 * }} options
 */
export function createWeatherService({ homeDir, fetchImpl = globalThis.fetch, now = () => Date.now(), logger = console } = {}) {
  if (typeof homeDir !== 'string' || homeDir.trim() === '') {
    throw new TypeError('createWeatherService requires a non-empty homeDir')
  }
  if (typeof now !== 'function') throw new TypeError('createWeatherService: now must be a function')

  const store = createStore({ homeDir, logger })

  /** @type {ReturnType<typeof freshState>} */
  let state = freshState()
  /** @type {ReturnType<typeof freshWeatherCache>} */
  let cache = freshWeatherCache()
  let loadPromise = null

  // Generation counters let late responses from a previous location/mode be
  // discarded instead of overwriting newer state.
  let locationGeneration = 0
  let weatherGeneration = 0
  /** @type {{generation: number, promise: Promise<boolean>}|null} */
  let locationInFlight = null
  /** @type {{generation: number, locationKey: string, promise: Promise<boolean>}|null} */
  let weatherInFlight = null

  // Persistence writes are serialized, and each queued write snapshots the
  // in-memory object when it runs, so an older request can never land last.
  let stateWriteChain = Promise.resolve()
  let weatherWriteChain = Promise.resolve()

  function logWarn(message) {
    try {
      if (logger && typeof logger.warn === 'function') logger.warn(message)
    } catch {
      // logging must never break the service
    }
  }

  function persistState() {
    const run = () => Promise.resolve(store.writeState(state)).catch(() => false)
    stateWriteChain = stateWriteChain.then(run, run)
    return stateWriteChain
  }

  function persistWeather() {
    const run = () => Promise.resolve(store.writeWeather(cache)).catch(() => false)
    weatherWriteChain = weatherWriteChain.then(run, run)
    return weatherWriteChain
  }

  function currentLocation() {
    return state.selection === 'manual' ? state.manualLocation : state.autoLocation
  }

  async function ensureLoaded() {
    if (!loadPromise) {
      loadPromise = (async () => {
        const [storedState, storedWeather] = await Promise.all([store.readState(), store.readWeather()])
        state = normalizeLoadedState(storedState.value)
        cache = normalizeWeatherCache(storedWeather.value)
        // A cache is only meaningful for the location that fetched it.
        const location = currentLocation()
        if (!location || cache.locationKey !== locationKey(location)) cache = freshWeatherCache()
        else if (cache.weather === null && cache.failures === 0) cache = freshWeatherCache()
      })().catch((error) => {
        loadPromise = null
        throw error
      })
    }
    await loadPromise
  }

  // ---------------------------------------------------------------------------
  // Automatic IP location
  // ---------------------------------------------------------------------------

  async function runAutoLocationAttempt() {
    const generation = locationGeneration
    let location = null
    let failure = null
    try {
      location = await fetchIpLocation(fetchImpl, { timeoutMs: IP_TIMEOUT_MS })
    } catch (error) {
      failure = error
    }
    if (location && normalizeCountryCode(location.countryCode) === 'CN') {
      // Best-effort enrichment so mainland locations can use China Weather.
      try {
        const code = await lookupChinaCode(fetchImpl, location, { timeoutMs: CHINA_SEARCH_TIMEOUT_MS })
        if (code) location = { ...location, cnCode: code }
      } catch {
        // keep the location without a China Weather code
      }
    }
    // Discard stale attempts (selection/mode changed while we were waiting).
    if (generation !== locationGeneration || state.selection !== 'auto' || state.autoLocation !== null) return false
    const nowMs = now()
    if (location) {
      location.source = 'auto'
      state.autoLocation = location
      state.autoLocationFailures = 0
      state.autoLocationNextAttemptAt = null
      await persistState()
      return true
    }
    state.autoLocationFailures = Math.min(state.autoLocationFailures + 1, 1000)
    const delay = retryDelayMs(state.autoLocationFailures)
    state.autoLocationNextAttemptAt = nowMs + delay
    logWarn(`[dsh-tree] automatic IP location failed: ${errorMessage(failure)}`)
    await persistState()
    return false
  }

  function ensureAutoLocation({ force = false } = {}) {
    if (state.selection !== 'auto' || state.autoLocation !== null) return Promise.resolve(false)
    const generation = locationGeneration
    if (locationInFlight) {
      if (locationInFlight.generation === generation) return locationInFlight.promise
      // An attempt for an older generation is still finishing; wait it out,
      // then honor the current request against the new generation.
      return locationInFlight.promise.then(() => ensureAutoLocation({ force }))
    }
    const nowMs = now()
    if (!force && state.autoLocationNextAttemptAt !== null && nowMs < state.autoLocationNextAttemptAt) {
      return Promise.resolve(false)
    }
    const entry = { generation, promise: null }
    entry.promise = runAutoLocationAttempt()
      .catch((error) => {
        logWarn(`[dsh-tree] automatic IP location crashed: ${errorMessage(error)}`)
        return false
      })
      .finally(() => {
        if (locationInFlight === entry) locationInFlight = null
      })
    locationInFlight = entry
    return entry.promise
  }

  // ---------------------------------------------------------------------------
  // Weather cache
  // ---------------------------------------------------------------------------

  function isWeatherDue(location, nowMs) {
    const key = locationKey(location)
    const hasWeather = cache.weather !== null && cache.locationKey === key
    if (cache.failures > 0) {
      // Back off after a failure, regardless of whether cached weather exists.
      if (cache.nextAttemptAt !== null && nowMs < cache.nextAttemptAt) return false
      return true
    }
    if (!hasWeather) return true
    return nowMs >= cache.weather.fetchedAt + WEATHER_REFRESH_MS
  }

  async function runWeatherRefresh(location, generation) {
    const key = locationKey(location)
    const startedAt = now()
    let result
    try {
      result = await fetchWeather(fetchImpl, location, { nowMs: startedAt, timeoutMs: WEATHER_TIMEOUT_MS })
    } catch (error) {
      if (generation !== weatherGeneration) return false
      const nowMs = now()
      cache.failures = Math.min(cache.failures + 1, 1000)
      cache.lastAttemptAt = nowMs
      cache.nextAttemptAt = nowMs + retryDelayMs(cache.failures)
      cache.lastError = errorMessage(error).slice(0, 500)
      if (cache.weather !== null && cache.locationKey !== key) {
        cache.weather = null
        cache.locationKey = null
      }
      // Remember which location the failed attempt belonged to. Without this a
      // first-ever failure would persist a cache with no location key at all.
      cache.locationKey = key
      logWarn(`[dsh-tree] weather refresh failed (${cache.failures}): ${cache.lastError}`)
      await persistWeather()
      return false
    }
    // The user switched location while we were fetching: drop this result.
    if (generation !== weatherGeneration) return false
    const latest = currentLocation()
    if (!latest || locationKey(latest) !== key) return false

    const fetchedAt = now()
    cache.locationKey = key
    cache.weather = {
      kind: result.kind,
      label: result.label,
      temperature: typeof result.temperature === 'number' && Number.isFinite(result.temperature) ? result.temperature : null,
      observedAt: typeof result.observedAt === 'number' && Number.isFinite(result.observedAt) ? result.observedAt : null,
      fetchedAt,
      provider: result.provider,
    }
    cache.failures = 0
    cache.lastAttemptAt = fetchedAt
    cache.nextAttemptAt = null
    cache.lastError = null
    await persistWeather()
    return true
  }

  function ensureWeather({ force = false } = {}) {
    const location = currentLocation()
    if (!location) return Promise.resolve(false)
    const generation = weatherGeneration
    const key = locationKey(location)
    if (weatherInFlight) {
      const entry = weatherInFlight
      if (entry.generation === generation && entry.locationKey === key) {
        // Joining an in-flight refresh for this exact location either satisfies
        // a normal due check or an explicit refresh (it is fetching right now).
        return entry.promise
      }
      // A refresh for a previous location is still running; wait, then decide
      // against the current state.
      return entry.promise.then(() => ensureWeather({ force }))
    }
    const nowMs = now()
    if (!force && !isWeatherDue(location, nowMs)) return Promise.resolve(false)
    const entry = { generation, locationKey: key, promise: null }
    entry.promise = runWeatherRefresh(location, generation)
      .catch((error) => {
        logWarn(`[dsh-tree] weather refresh crashed: ${errorMessage(error)}`)
        return false
      })
      .finally(() => {
        if (weatherInFlight === entry) weatherInFlight = null
      })
    weatherInFlight = entry
    return entry.promise
  }

  // ---------------------------------------------------------------------------
  // State view
  // ---------------------------------------------------------------------------

  function computeNextRefreshAt(nowMs, location, weatherRecord) {
    let at
    if (!location) {
      at = state.selection === 'auto' && state.autoLocationNextAttemptAt !== null ? state.autoLocationNextAttemptAt : nowMs
    } else if (weatherRecord && cache.failures === 0) {
      at = weatherRecord.fetchedAt + WEATHER_REFRESH_MS
    } else if (cache.failures > 0) {
      at = cache.nextAttemptAt ?? nowMs + retryDelayMs(cache.failures)
    } else {
      // A location is known but no weather has been stored yet; a refresh is
      // wanted immediately (e.g. preference-only updates never hit the network).
      at = nowMs
    }
    return Math.max(nowMs, at)
  }

  function deriveNotice(weatherRecord, stale, location) {
    if (stale) return '天气更新失败，正在显示上次缓存的数据'
    if (!location) {
      if (state.selection === 'auto' && state.autoLocationFailures > 0) return '自动定位失败，稍后会自动重试'
      return null
    }
    if (!weatherRecord && cache.failures > 0) return '天气暂时无法获取，稍后会自动重试'
    return null
  }

  function buildView(nowMs) {
    const location = currentLocation()
    const preferences = { ...state.preferences }
    const record = location && cache.weather && cache.locationKey === locationKey(location) ? cache.weather : null
    const stale = record !== null && cache.failures > 0
    const weather = record
      ? {
          kind: record.kind,
          label: record.label,
          temperature: record.temperature,
          observedAt: record.observedAt,
          fetchedAt: record.fetchedAt,
          provider: record.provider,
          stale,
        }
      : null
    const sun = location ? computeSunTimes(location, nowMs) : null
    const resolvedScene = resolveScene({
      preferences,
      weather,
      sun,
      now: nowMs,
      timezone: location?.timezone ?? null,
    })
    /** @type {Record<string, unknown>} */
    const view = {
      preferences,
      location: publicLocation(location),
      weather,
      sun,
      resolvedScene,
      now: nowMs,
      nextRefreshAt: computeNextRefreshAt(nowMs, location, record),
    }
    view.refreshedAt = weather ? weather.fetchedAt : null
    view.dataStatus = weather === null ? 'unavailable' : stale ? 'stale' : 'live'
    const notice = deriveNotice(record, stale, location)
    if (notice) view.notice = notice
    return view
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Load persisted state, resolve automatic location once if needed, refresh
   * weather when due or missing, and return the JSON-serializable state.
   */
  async function getState() {
    await ensureLoaded()
    await ensureAutoLocation()
    await ensureWeather()
    return buildView(now())
  }

  /**
   * Validate and persist a partial preferences patch `{follow?, scene?, showTree?}`.
   * Never touches the network.
   */
  async function updatePreferences(patch) {
    const clean = validatePreferencesPatch(patch)
    await ensureLoaded()
    state.preferences = { ...state.preferences, ...clean }
    await persistState()
    return buildView(now())
  }

  /**
   * Search Open-Meteo geocoding for city candidates, attaching China Weather
   * codes (best effort) for mainland Chinese results.
   *
   * @param {string} query
   * @returns {Promise<{results: Array<Record<string, unknown>>}>}
   */
  async function searchCities(query) {
    if (typeof query !== 'string') {
      throw new WeatherServiceError('搜索关键词必须是字符串', { status: 400, code: 'invalid_query' })
    }
    const text = query.trim()
    if (text === '') return { results: [] }
    if (text.length > 80) {
      throw new WeatherServiceError('搜索关键词过长', { status: 400, code: 'invalid_query' })
    }
    let cities
    try {
      cities = await fetchOpenMeteoGeocode(fetchImpl, text, { count: 8 })
    } catch (error) {
      logWarn(`[dsh-tree] city search failed: ${errorMessage(error)}`)
      throw new WeatherServiceError('城市搜索服务暂时不可用，请稍后重试', {
        status: 502,
        code: 'search_unavailable',
        cause: error,
      })
    }
    // Attach China Weather city codes to the top mainland candidates. The code
    // is an optional extra on the wire; state.location strips it.
    const targets = cities.filter((city) => city.countryCode === 'CN' && !city.cnCode).slice(0, 5)
    if (targets.length > 0) {
      try {
        const entries = await fetchChinaWeatherSearch(fetchImpl, text)
        cities = cities.map((city) => {
          if (city.countryCode !== 'CN' || city.cnCode || !targets.includes(city)) return city
          const entry = matchChinaEntry(entries, city)
          return entry ? { ...city, cnCode: entry.code } : city
        })
      } catch {
        // China Weather code enrichment is optional; keep plain candidates.
      }
    }
    return { results: cities }
  }

  /**
   * Choose a manual city, clear the automatic IP location cache, invalidate
   * weather and refresh immediately. Returns the new state; never throws for
   * upstream weather failure.
   */
  async function chooseCity(input) {
    const base = validateCityInput(input)
    await ensureLoaded()
    let location = base
    if (location.countryCode === 'CN' && !location.cnCode) {
      const code = await lookupChinaCode(fetchImpl, location, { timeoutMs: CHINA_SEARCH_TIMEOUT_MS })
      if (code) location = { ...location, cnCode: code }
    }
    weatherGeneration += 1
    locationGeneration += 1
    state.selection = 'manual'
    state.manualLocation = location
    state.autoLocation = null
    state.autoLocationFailures = 0
    state.autoLocationNextAttemptAt = null
    cache = freshWeatherCache()
    await Promise.all([persistState(), persistWeather()])
    await ensureWeather({ force: true })
    return buildView(now())
  }

  /**
   * Forget the manual choice and automatic IP cache, detect the location
   * again, and refresh weather. Returns the new state; IP/weather failures
   * are reported through notice/dataStatus rather than thrown.
   */
  async function useAutoLocation() {
    await ensureLoaded()
    weatherGeneration += 1
    locationGeneration += 1
    state.selection = 'auto'
    state.manualLocation = null
    state.autoLocation = null
    state.autoLocationFailures = 0
    state.autoLocationNextAttemptAt = null
    cache = freshWeatherCache()
    await Promise.all([persistState(), persistWeather()])
    await ensureAutoLocation({ force: true })
    await ensureWeather({ force: true })
    return buildView(now())
  }

  /**
   * Force a weather refresh now (and retry automatic location if it has not
   * succeeded yet). Never throws for upstream failures.
   */
  async function refresh() {
    await ensureLoaded()
    await ensureAutoLocation({ force: true })
    await ensureWeather({ force: true })
    return buildView(now())
  }

  return {
    getState,
    updatePreferences,
    searchCities,
    chooseCity,
    useAutoLocation,
    refresh,
  }
}
