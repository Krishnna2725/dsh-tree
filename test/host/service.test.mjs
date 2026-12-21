import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import {
  RETRY_BACKOFF_MS,
  STATE_VERSION,
  WEATHER_CACHE_VERSION,
  WEATHER_REFRESH_MS,
  createWeatherService,
  locationKey,
  normalizePreferences,
  retryDelayMs,
  validatePreferencesPatch,
} from '../../src/plugin/host/service.js'
import { DEFAULT_PREFERENCES, SCENES, resolveScene } from '../../src/plugin/host/scene.js'
import { computeSunTimes } from '../../src/plugin/host/sun.js'
import { getLocalDateParts } from '../../src/plugin/host/time.js'
import {
  DAY,
  GEO_BEIJING,
  GEO_LONDON,
  GEO_NEW_YORK,
  GEO_SHANGHAI,
  HOUR,
  IPINFO_HK,
  IPSB_HK,
  IPWHO_HK,
  MINUTE,
  NOW0,
  SECOND,
  createClock,
  createUpstream,
  deferred,
  waitFor,
} from './fakes.mjs'

// Search results are canonical City rows (camelCase, id prefixed with `om:`).
// GEO_* fixtures keep the raw Open-Meteo shape so provider mapping is tested
// against the real wire format; convert them at the service boundary.
const asCity = (geo) => ({
  id: `om:${geo.id}`,
  name: geo.name,
  region: geo.admin1,
  country: geo.country,
  countryCode: geo.country_code,
  latitude: geo.latitude,
  longitude: geo.longitude,
  timezone: geo.timezone,
})

const createdHomes = []

async function makeHome() {
  const dir = await mkdtemp(path.join(tmpdir(), 'dsh-weather-host-'))
  createdHomes.push(dir)
  return dir
}

after(async () => {
  await Promise.all(createdHomes.map((dir) => rm(dir, { recursive: true, force: true })))
})

async function boot(overrides = {}, { homeDir, start = NOW0, fetchWrap } = {}) {
  const home = homeDir ?? (await makeHome())
  const upstream = createUpstream(overrides)
  const clock = createClock(start)
  const logs = []
  const logger = { warn: (m) => logs.push(String(m)), error: (m) => logs.push(String(m)), log() {} }
  const baseFetch = upstream.fetchImpl
  const fetchImpl = fetchWrap ? (url, init) => fetchWrap(url, init, baseFetch) : baseFetch
  const service = createWeatherService({ homeDir: home, fetchImpl, now: clock.now, logger })
  return {
    home,
    upstream,
    clock,
    logs,
    service,
    fetchImpl,
    dataDir: path.join(home, 'dsh-tree'),
    statePath: path.join(home, 'dsh-tree', 'state.json'),
    weatherPath: path.join(home, 'dsh-tree', 'weather-cache.json'),
  }
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}

const silentLogs = () => {
  const logs = []
  return { logs, warn: (m) => logs.push(String(m)), error: (m) => logs.push(String(m)), log() {} }
}

const HK_LOCATION = {
  source: 'auto',
  name: 'Hong Kong',
  region: 'Hong Kong',
  country: 'Hong Kong',
  countryCode: 'HK',
  latitude: 22.2783173,
  longitude: 114.1746856,
  timezone: 'Asia/Hong_Kong',
}

const OBSERVED_AT = Date.UTC(2026, 11, 18, 1, 30) // 09:30 Asia/Shanghai from the fake Open-Meteo payload

const isWeatherError = (error, status, code) => {
  assert.equal(error.name, 'WeatherServiceError')
  assert.equal(error.status, status)
  assert.equal(error.code, code)
  return true
}

// ---------------------------------------------------------------------------
// Pure policy helpers
// ---------------------------------------------------------------------------

test('retry delays and refresh window are the documented constants', () => {
  assert.equal(WEATHER_REFRESH_MS, 15 * MINUTE)
  assert.deepEqual([...RETRY_BACKOFF_MS], [1 * MINUTE, 5 * MINUTE, 15 * MINUTE, 30 * MINUTE])
  assert.equal(retryDelayMs(1), 1 * MINUTE)
  assert.equal(retryDelayMs(2), 5 * MINUTE)
  assert.equal(retryDelayMs(3), 15 * MINUTE)
  assert.equal(retryDelayMs(4), 30 * MINUTE)
  assert.equal(retryDelayMs(5), 30 * MINUTE)
  assert.equal(retryDelayMs(99), 30 * MINUTE)
  // Defensive for out-of-contract values.
  assert.equal(retryDelayMs(0), 1 * MINUTE)
  assert.equal(retryDelayMs(-3), 1 * MINUTE)
  assert.equal(retryDelayMs(Number.NaN), 1 * MINUTE)
  assert.equal(retryDelayMs(1.9), 1 * MINUTE)
  assert.equal(locationKey({ latitude: 22.2783173, longitude: 114.1746856 }), '22.2783,114.1747')
  assert.equal(locationKey({ latitude: -33.8688, longitude: 151.2093 }), '-33.8688,151.2093')
})

test('normalizePreferences tolerates garbage field-by-field and returns a fresh object', () => {
  const defaults = { ...DEFAULT_PREFERENCES }
  assert.deepEqual(normalizePreferences(null), defaults)
  assert.deepEqual(normalizePreferences('junk'), defaults)
  assert.deepEqual(normalizePreferences({ follow: false, scene: 'rain', showTree: false, tree: 'bamboo', font: 'kai', customFont: '  LXGW WenKai; bad  ', extra: 1 }), { follow: false, scene: 'rain', showTree: false, tree: 'bamboo', font: 'kai', customFont: 'LXGW WenKai bad' })
  assert.deepEqual(normalizePreferences({ follow: 'no', scene: 'storm', showTree: 0, tree: 'pine', font: 'comic', customFont: 42 }), defaults)
  assert.deepEqual(normalizePreferences({ follow: false, scene: 'snow' }), { follow: false, scene: 'snow', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  const one = normalizePreferences(null)
  const two = normalizePreferences(null)
  assert.notEqual(one, two)
  assert.notEqual(one, DEFAULT_PREFERENCES)
  one.follow = false
  assert.equal(DEFAULT_PREFERENCES.follow, true)
})

test('validatePreferencesPatch accepts only known, correctly typed fields and copies the patch', () => {
  assert.deepEqual(validatePreferencesPatch({}), {})
  assert.deepEqual(validatePreferencesPatch({ follow: false, showTree: true, tree: 'bamboo', font: 'custom', customFont: '  Songti SC  ' }), { follow: false, showTree: true, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })
  for (const scene of SCENES) assert.deepEqual(validatePreferencesPatch({ scene }), { scene })
  const patch = { follow: false, scene: 'dusk', showTree: false, tree: 'maple', font: 'serif', customFont: '' }
  const clean = validatePreferencesPatch(patch)
  assert.deepEqual(clean, patch)
  assert.notEqual(clean, patch)
  clean.follow = true
  assert.equal(patch.follow, false)

  const bad = [
    null,
    undefined,
    [],
    'follow',
    42,
    { follow: 'false' },
    { follow: 0 },
    { showTree: 'yes' },
    { showTree: null },
    { tree: 'pine' },
    { tree: null },
    { tree: 'bamboo ' },
    { font: 'comic' },
    { font: null },
    { customFont: 123 },
    { customFont: 'Songti; color:red' },
    { customFont: 'Bad"Font' },
    { customFont: 'a'.repeat(81) },
    { scene: 'storm' },
    { scene: 'night ' },
    { scene: null },
    { unknown: true },
    { follow: false, extra: 1 },
    { follow: false, scene: 'invalid' }, // whole patch rejected
  ]
  for (const input of bad) {
    assert.throws(() => validatePreferencesPatch(input), (error) => isWeatherError(error, 400, 'invalid_preferences'), JSON.stringify(input))
  }
})

// ---------------------------------------------------------------------------
// Bootstrap + state contract
// ---------------------------------------------------------------------------

test('getState bootstraps defaults, auto-detects IP once, fetches weather, and matches the state contract', async () => {
  const h = await boot()
  const state = await h.service.getState()

  assert.deepEqual(Object.keys(state).sort(), [
    'dataStatus',
    'location',
    'nextRefreshAt',
    'now',
    'preferences',
    'refreshedAt',
    'resolvedScene',
    'sun',
    'weather',
  ])
  assert.deepEqual(state.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.deepEqual(state.location, HK_LOCATION)
  assert.equal('cnCode' in state.location, false)
  assert.equal('id' in state.location, false)
  assert.deepEqual(state.weather, {
    kind: 'clear',
    label: '晴',
    temperature: 12.3,
    observedAt: OBSERVED_AT,
    fetchedAt: NOW0,
    provider: 'openmeteo',
    stale: false,
  })
  assert.deepEqual(Object.keys(state.weather).sort(), ['fetchedAt', 'kind', 'label', 'observedAt', 'provider', 'stale', 'temperature'])
  assert.deepEqual(state.sun, computeSunTimes(state.location, NOW0))
  assert.equal(Object.keys(state.sun).sort().join(','), 'sunrise,sunset')
  assert.deepEqual(getLocalDateParts(state.sun.sunrise, 'Asia/Hong_Kong'), { year: 2026, month: 12, day: 18 })
  assert.deepEqual(getLocalDateParts(state.sun.sunset, 'Asia/Hong_Kong'), { year: 2026, month: 12, day: 18 })
  assert.ok(state.sun.sunrise < state.sun.sunset)
  assert.equal(state.resolvedScene, 'clear') // 09:30 HKT is daylight and weather is clear
  assert.equal(state.now, NOW0)
  assert.equal(state.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS)
  assert.equal(state.refreshedAt, NOW0)
  assert.equal(state.dataStatus, 'live')
  assert.equal('notice' in state, false)
  // JSON round-trip is lossless: the contract is plain data.
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state)

  // Only the IP lookup and the weather forecast were requested; HK is not sent to China Weather.
  assert.equal(h.upstream.countHost('ipwho.is'), 1)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)
  assert.equal(h.upstream.countHost('toy1.weather.com.cn'), 0)
  assert.equal(h.upstream.countHost('d1.weather.com.cn'), 0)
  assert.equal(h.upstream.countHost('api.ip.sb'), 0)
  assert.equal(h.upstream.countHost('ipinfo.io'), 0)
  const ipCall = h.upstream.callsTo('ipwho.is')[0]
  assert.equal(ipCall.url, 'https://ipwho.is/')
  assert.equal(ipCall.init.method, 'GET')
  assert.equal(ipCall.init.redirect, 'follow')
  assert.ok(ipCall.init.signal instanceof AbortSignal)
  const forecastCall = h.upstream.callsTo('api.open-meteo.com')[0]
  const forecastUrl = new URL(forecastCall.url)
  assert.equal(forecastUrl.origin + forecastUrl.pathname, 'https://api.open-meteo.com/v1/forecast')
  assert.equal(forecastUrl.searchParams.get('latitude'), '22.2783173')
  assert.equal(forecastUrl.searchParams.get('longitude'), '114.1746856')
  assert.equal(forecastUrl.searchParams.get('current'), 'weather_code,temperature_2m,is_day')
  assert.equal(forecastUrl.searchParams.get('timezone'), 'auto')

  // Persistence files are written atomically and contain the internal records.
  const stateFile = await readJson(h.statePath)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(stateFile.version, STATE_VERSION)
  assert.equal(stateFile.selection, 'auto')
  assert.equal(stateFile.autoLocation.name, 'Hong Kong')
  assert.equal(stateFile.manualLocation, null)
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)
  assert.deepEqual(stateFile.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.equal(cacheFile.version, WEATHER_CACHE_VERSION)
  assert.equal(cacheFile.locationKey, '22.2783,114.1747')
  assert.equal(cacheFile.weather.fetchedAt, NOW0)
  assert.equal(cacheFile.weather.provider, 'openmeteo')
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.lastAttemptAt, NOW0)
  assert.equal(cacheFile.nextAttemptAt, null)
  assert.equal(cacheFile.lastError, null)
  const entries = await readdir(h.dataDir)
  assert.deepEqual(entries.sort(), ['state.json', 'weather-cache.json'])
  assert.equal(entries.some((name) => name.endsWith('.tmp')), false)
  assert.equal(h.logs.length, 0)
})

// ---------------------------------------------------------------------------
// Persistence / preferences
// ---------------------------------------------------------------------------

test('restart reuses persisted location and weather without network, then only weather refreshes after 15 minutes', async () => {
  const home = await makeHome()
  const first = await boot({}, { homeDir: home })
  const initial = await first.service.getState()
  assert.equal(initial.dataStatus, 'live')

  const second = await boot({}, { homeDir: home })
  const restored = await second.service.getState()
  assert.deepEqual(restored, initial)
  assert.equal(second.upstream.calls.length, 0, 'restart within the window must not re-detect IP or refetch weather')
  assert.equal(second.logs.length, 0)

  second.clock.set(NOW0 + WEATHER_REFRESH_MS - 1)
  const justBefore = await second.service.getState()
  assert.equal(second.upstream.calls.length, 0)
  assert.equal(justBefore.weather.fetchedAt, NOW0)
  assert.equal(justBefore.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS)

  second.upstream.config.wmoCode = 61
  second.upstream.config.openMeteoTemperature = 9.4
  second.clock.set(NOW0 + WEATHER_REFRESH_MS)
  const refreshed = await second.service.getState()
  assert.deepEqual(second.upstream.calls.map((c) => c.host), ['api.open-meteo.com'], 'only weather is refetched; IP lookup is not repeated')
  assert.equal(refreshed.location.name, 'Hong Kong')
  assert.equal(refreshed.weather.kind, 'rain')
  assert.equal(refreshed.weather.label, '小雨')
  assert.equal(refreshed.weather.temperature, 9.4)
  assert.equal(refreshed.weather.fetchedAt, NOW0 + WEATHER_REFRESH_MS)
  assert.equal(refreshed.weather.stale, false)
  assert.equal(refreshed.nextRefreshAt, NOW0 + 2 * WEATHER_REFRESH_MS)
  assert.equal(refreshed.refreshedAt, NOW0 + WEATHER_REFRESH_MS)
  assert.equal(refreshed.dataStatus, 'live')
  assert.equal(refreshed.resolvedScene, 'rain')
  assert.equal('notice' in refreshed, false)
  const cacheFile = await readJson(second.weatherPath)
  assert.equal(cacheFile.weather.fetchedAt, NOW0 + WEATHER_REFRESH_MS)
  assert.equal(cacheFile.weather.kind, 'rain')
  assert.equal(cacheFile.locationKey, '22.2783,114.1747')
})

test('preferences persist across restarts, and hidden tree (showTree:false) never pauses weather or scene derivation', async () => {
  const home = await makeHome()
  const h = await boot({}, { homeDir: home })
  const first = await h.service.getState()
  assert.equal(first.dataStatus, 'live')

  h.clock.advance(1 * MINUTE)
  const hidden = await h.service.updatePreferences({ showTree: false })
  assert.deepEqual(hidden.preferences, { follow: true, scene: 'clear', showTree: false, tree: 'maple', font: 'serif', customFont: '' })
  assert.equal(h.upstream.calls.length, 2, 'preference updates do not touch the network')
  assert.equal(hidden.weather.fetchedAt, NOW0, 'weather cache is intact')
  assert.equal(hidden.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS, 'refresh schedule is unchanged')
  assert.equal(hidden.now, NOW0 + 1 * MINUTE)
  assert.equal(hidden.resolvedScene, 'clear')
  assert.equal(hidden.dataStatus, 'live')
  let stateFile = await readJson(h.statePath)
  assert.deepEqual(stateFile.preferences, { follow: true, scene: 'clear', showTree: false, tree: 'maple', font: 'serif', customFont: '' })

  // Even with the tree hidden, the weather refresh due at +15 min still runs.
  h.upstream.config.wmoCode = 71
  h.clock.set(NOW0 + WEATHER_REFRESH_MS)
  const refreshed = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  assert.equal(refreshed.preferences.showTree, false)
  assert.equal(refreshed.weather.kind, 'snow')
  assert.equal(refreshed.weather.fetchedAt, NOW0 + WEATHER_REFRESH_MS)
  assert.equal(refreshed.resolvedScene, 'snow')
  assert.equal(refreshed.dataStatus, 'live')

  // Manual follow mode: resolvedScene is exactly preferences.scene, independent of weather/sun.
  const manual = await h.service.updatePreferences({ follow: false, scene: 'dusk', tree: 'bamboo', font: 'kai', customFont: 'KaiTi' })
  assert.deepEqual(manual.preferences, { follow: false, scene: 'dusk', showTree: false, tree: 'bamboo', font: 'kai', customFont: 'KaiTi' })
  assert.equal(manual.resolvedScene, 'dusk')
  assert.equal(manual.weather.kind, 'snow')
  assert.ok(manual.sun !== null)
  const otherScene = await h.service.updatePreferences({ scene: 'night' })
  assert.equal(otherScene.resolvedScene, 'night')
  // Changing the manual scene while follow is on must not affect automatic resolution.
  const followAgain = await h.service.updatePreferences({ follow: true })
  assert.equal(followAgain.preferences.scene, 'night')
  assert.equal(followAgain.resolvedScene, 'snow')
  assert.equal(h.upstream.calls.length, 3, 'only the due refresh made a network call')

  // Restart: preferences restored; nothing due before the next window.
  const restarted = await boot({}, { homeDir: home })
  const afterRestart = await restarted.service.getState()
  assert.deepEqual(afterRestart.preferences, { follow: true, scene: 'night', showTree: false, tree: 'bamboo', font: 'kai', customFont: 'KaiTi' })
  assert.equal(restarted.upstream.calls.length, 0)
  assert.equal(afterRestart.weather.kind, 'snow')
  assert.equal(afterRestart.resolvedScene, 'snow')
  assert.equal(afterRestart.dataStatus, 'live')
  stateFile = await readJson(h.statePath)
  assert.deepEqual(stateFile.preferences, { follow: true, scene: 'night', showTree: false, tree: 'bamboo', font: 'kai', customFont: 'KaiTi' })
})

test('updatePreferences validates strictly, never half-applies a bad patch, and is network-free', async () => {
  const h = await boot()
  await assert.rejects(() => h.service.updatePreferences(null), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  await assert.rejects(() => h.service.updatePreferences([]), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  await assert.rejects(() => h.service.updatePreferences('follow=false'), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  await assert.rejects(() => h.service.updatePreferences({ follow: false, scene: 'storm' }), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  await assert.rejects(() => h.service.updatePreferences({ follow: 'no' }), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  await assert.rejects(() => h.service.updatePreferences({ showTree: 1 }), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  await assert.rejects(() => h.service.updatePreferences({ unknown: true }), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  assert.equal(h.upstream.calls.length, 0)
  assert.deepEqual(await readdir(h.home), [], 'rejected updates must not even load/write data files')

  // A fresh home: updating preferences first returns an offline-safe state without going online.
  const blank = await h.service.updatePreferences({})
  assert.deepEqual(blank.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.equal(blank.location, null)
  assert.equal(blank.weather, null)
  assert.equal(blank.sun, null)
  assert.equal(blank.now, NOW0)
  assert.equal(blank.nextRefreshAt, NOW0)
  assert.equal(blank.refreshedAt, null)
  assert.equal(blank.dataStatus, 'unavailable')
  assert.equal('notice' in blank, false)
  assert.equal(blank.resolvedScene, resolveScene({ preferences: blank.preferences, weather: null, sun: null, now: NOW0, timezone: null }))
  assert.ok(SCENES.includes(blank.resolvedScene))
  assert.equal(h.upstream.calls.length, 0, 'preference updates never detect location or fetch weather')
  assert.deepEqual(await readdir(h.home), ['dsh-tree'])
  assert.deepEqual(await readdir(h.dataDir), ['state.json'])

  // A rejected mixed patch leaves the previously persisted preferences untouched.
  h.clock.advance(30 * SECOND)
  const accepted = await h.service.updatePreferences({ follow: false, showTree: false })
  assert.deepEqual(accepted.preferences, { follow: false, scene: 'clear', showTree: false, tree: 'maple', font: 'serif', customFont: '' })
  assert.equal(accepted.resolvedScene, 'clear')
  await assert.rejects(() => h.service.updatePreferences({ scene: 'rain', follow: 'yes' }), (error) => isWeatherError(error, 400, 'invalid_preferences'))
  const stateFile = await readJson(h.statePath)
  assert.deepEqual(stateFile.preferences, { follow: false, scene: 'clear', showTree: false, tree: 'maple', font: 'serif', customFont: '' })
  // Manual scene changes apply immediately when follow is off, still without any network.
  const manualScene = await h.service.updatePreferences({ scene: 'dusk' })
  assert.equal(manualScene.resolvedScene, 'dusk')
  assert.deepEqual(manualScene.preferences, { follow: false, scene: 'dusk', showTree: false, tree: 'maple', font: 'serif', customFont: '' })
  // Switch follow back on with no location: resolution falls back to the host local clock.
  const followed = await h.service.updatePreferences({ follow: true })
  assert.equal(followed.resolvedScene, resolveScene({ preferences: followed.preferences, weather: null, sun: null, now: followed.now, timezone: null }))
  assert.equal(followed.location, null)
  assert.equal(h.upstream.calls.length, 0)
})

// ---------------------------------------------------------------------------
// City search
// ---------------------------------------------------------------------------

test('searchCities returns Open-Meteo candidates and enriches mainland cities with China Weather codes', async () => {
  const h = await boot()
  const { results } = await h.service.searchCities('上海')
  assert.deepEqual(results, [
    {
      id: 'om:1796236',
      name: '上海',
      region: '上海市',
      country: '中国',
      countryCode: 'CN',
      latitude: 31.22222,
      longitude: 121.45806,
      timezone: 'Asia/Shanghai',
      cnCode: '101020100',
    },
    {
      id: 'om:1816670',
      name: '北京',
      region: '北京市',
      country: '中国',
      countryCode: 'CN',
      latitude: 39.9075,
      longitude: 116.39723,
      timezone: 'Asia/Shanghai',
      cnCode: '101010100',
    },
    {
      id: 'om:2643743',
      name: 'London',
      region: '英格兰',
      country: '英国',
      countryCode: 'GB',
      latitude: 51.5074,
      longitude: -0.1278,
      timezone: 'Europe/London',
    },
  ])
  assert.equal('cnCode' in results[2], false)
  assert.deepEqual(JSON.parse(JSON.stringify({ results })), { results })

  const geoCall = h.upstream.callsTo('geocoding-api.open-meteo.com')
  assert.equal(geoCall.length, 1)
  const geoUrl = new URL(geoCall[0].url)
  assert.equal(geoUrl.origin + geoUrl.pathname, 'https://geocoding-api.open-meteo.com/v1/search')
  assert.equal(geoUrl.searchParams.get('name'), '上海')
  assert.equal(geoUrl.searchParams.get('count'), '8')
  assert.equal(geoUrl.searchParams.get('language'), 'zh')
  assert.equal(geoUrl.searchParams.get('format'), 'json')
  const cnCall = h.upstream.callsTo('toy1.weather.com.cn')
  assert.equal(cnCall.length, 1)
  assert.equal(new URL(cnCall[0].url).searchParams.get('cityname'), '上海')
  assert.equal(cnCall[0].headers.Referer, 'http://www.weather.com.cn/')
  assert.match(cnCall[0].headers['User-Agent'], /^Mozilla\/5\.0 /)
  // Search is pure with respect to persisted state: no IP lookup, no weather, no files.
  assert.equal(h.upstream.countHost('ipwho.is'), 0)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 0)
  assert.deepEqual(await readdir(h.home), [])
})

test('searchCities still succeeds without the optional China Weather code', async () => {
  const h = await boot({ chinaSearchFail: true })
  const { results } = await h.service.searchCities('北京')
  assert.equal(results.length, 3)
  assert.equal('cnCode' in results[0], false)
  assert.equal('cnCode' in results[1], false)
  assert.equal(h.upstream.callsTo('toy1.weather.com.cn').length, 1)
  assert.equal(h.logs.length, 0, 'optional enrichment failure is swallowed silently')

  // Non-China results do not trigger a China Weather request at all.
  const foreign = await boot({ geocodeResults: [GEO_LONDON, GEO_NEW_YORK] })
  const { results: cities } = await foreign.service.searchCities('London')
  assert.deepEqual(cities.map((c) => c.name), ['London', 'New York'])
  assert.equal(foreign.upstream.countHost('toy1.weather.com.cn'), 0)
  assert.equal(foreign.upstream.calls.length, 1)
})

test('searchCities handles empty and oversized queries and invalid types', async () => {
  const h = await boot({ geocodeResults: [] })
  assert.deepEqual(await h.service.searchCities(''), { results: [] })
  assert.deepEqual(await h.service.searchCities('   \t '), { results: [] })
  for (const bad of [null, undefined, 42, {}, []]) {
    await assert.rejects(() => h.service.searchCities(bad), (error) => isWeatherError(error, 400, 'invalid_query'), String(bad))
  }
  await assert.rejects(() => h.service.searchCities('x'.repeat(81)), (error) => isWeatherError(error, 400, 'invalid_query'))
  assert.equal(h.upstream.calls.length, 0, 'invalid/blank queries never hit the network')

  // 80 characters is the inclusive limit and is trimmed before validation.
  const ok = await h.service.searchCities('  ' + 'x'.repeat(80) + '  ')
  assert.deepEqual(ok, { results: [] })
  assert.equal(h.upstream.calls.length, 1)
  assert.equal(new URL(h.upstream.calls[0].url).searchParams.get('name'), 'x'.repeat(80))

  // Unknown place: Open-Meteo returns no results → empty list, no China Weather lookup.
  const none = await h.service.searchCities('Atlantis')
  assert.deepEqual(none, { results: [] })
  assert.equal(h.upstream.countHost('toy1.weather.com.cn'), 0)
})

test('searchCities turns upstream failures into a 502 service error and leaves state alone', async () => {
  const h = await boot({ geocodeFail: true })
  await assert.rejects(
    () => h.service.searchCities('上海'),
    (error) => isWeatherError(error, 502, 'search_unavailable') && /城市搜索服务暂时不可用/.test(error.message) && error.cause instanceof Error,
  )
  assert.equal(h.logs.length, 1)
  assert.match(h.logs[0], /city search failed/)
  assert.deepEqual(await readdir(h.home), [])
  // Bad HTTP from geocoding is not mistaken for "no results".
  const http = await boot({}, {
    fetchWrap: async (url, init, baseFetch) => {
      if (new URL(String(url)).hostname === 'geocoding-api.open-meteo.com') {
        return new Response('upstream error', { status: 500 })
      }
      return baseFetch(url, init)
    },
  })
  await assert.rejects(() => http.service.searchCities('上海'), (error) => isWeatherError(error, 502, 'search_unavailable'))
  assert.deepEqual(await readdir(http.home), [])
})

// ---------------------------------------------------------------------------
// Manual city selection
// ---------------------------------------------------------------------------

test('chooseCity stores a manual city, clears the auto cache, invalidates old weather and refreshes immediately', async () => {
  const home = await makeHome()
  const h = await boot({}, { homeDir: home })
  await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)

  h.clock.advance(1 * MINUTE)
  // A city row from search carries id and maybe cnCode; only the contract fields are kept.
  const chosen = await h.service.chooseCity({ ...asCity(GEO_LONDON), cnCode: 'ignored' })
  assert.deepEqual(Object.keys(chosen.location).sort(), ['country', 'countryCode', 'latitude', 'longitude', 'name', 'region', 'source', 'timezone'])
  assert.deepEqual(chosen.location, {
    source: 'manual',
    name: 'London',
    region: '英格兰',
    country: '英国',
    countryCode: 'GB',
    latitude: 51.5074,
    longitude: -0.1278,
    timezone: 'Europe/London',
  })
  assert.equal('cnCode' in chosen.location, false)
  assert.equal('id' in chosen.location, false)
  const now = NOW0 + 1 * MINUTE
  assert.equal(chosen.now, now)
  assert.equal(chosen.weather.provider, 'openmeteo')
  assert.equal(chosen.weather.kind, 'clear')
  assert.equal(chosen.weather.stale, false)
  assert.equal(chosen.weather.fetchedAt, now)
  assert.equal(chosen.refreshedAt, now)
  assert.equal(chosen.nextRefreshAt, now + WEATHER_REFRESH_MS)
  assert.equal(chosen.dataStatus, 'live')
  assert.equal('notice' in chosen, false)
  // 01:31 in London in December is before sunrise: automatic scene is night despite clear weather.
  assert.deepEqual(chosen.sun, computeSunTimes(chosen.location, now))
  assert.deepEqual(getLocalDateParts(chosen.sun.sunrise, 'Europe/London'), { year: 2026, month: 12, day: 18 })
  assert.equal(chosen.resolvedScene, 'night')
  // 09:30Z is 01:30 local; sunrise in London in December is ~08:02Z.
  assert.ok(chosen.sun.sunrise > now)

  assert.equal(h.upstream.countHost('ipwho.is'), 1, 'manual selection does not re-run IP lookup')
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  const forecast = new URL(h.upstream.callsTo('api.open-meteo.com')[1].url)
  assert.equal(forecast.searchParams.get('latitude'), '51.5074')
  assert.equal(forecast.searchParams.get('longitude'), '-0.1278')
  assert.equal(h.upstream.countHost('toy1.weather.com.cn'), 0)

  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.selection, 'manual')
  assert.equal(stateFile.manualLocation.name, 'London')
  assert.equal(stateFile.manualLocation.source, 'manual')
  assert.equal('id' in stateFile.manualLocation, false)
  assert.equal(stateFile.autoLocation, null)
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.locationKey, '51.5074,-0.1278')
  assert.equal(cacheFile.weather.fetchedAt, now)
  assert.equal(cacheFile.weather.provider, 'openmeteo')
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.nextAttemptAt, null)

  // Restart: manual city and its weather are restored without any network or IP detection.
  h.clock.advance(30 * SECOND)
  const restarted = await boot({}, { homeDir: home })
  const restored = await restarted.service.getState()
  assert.deepEqual(restored.location, chosen.location)
  assert.equal(restored.weather.fetchedAt, now)
  assert.equal(restarted.upstream.calls.length, 0)
  // After the window only weather is refreshed; there is still no IP lookup.
  restarted.clock.set(restored.nextRefreshAt)
  restarted.upstream.config.wmoCode = 3
  const later = await restarted.service.getState()
  assert.deepEqual(restarted.upstream.calls.map((c) => c.host), ['api.open-meteo.com'])
  assert.equal(later.location.name, 'London')
  assert.equal(later.weather.label, '阴')
  assert.equal(later.weather.fetchedAt, now + WEATHER_REFRESH_MS)
  assert.equal(later.dataStatus, 'live')
})

test('chooseCity for a mainland city attaches the hidden China Weather code and uses CN weather first', async () => {
  const h = await boot()
  const chosen = await h.service.chooseCity(asCity(GEO_BEIJING))
  assert.deepEqual(chosen.location, {
    source: 'manual',
    name: '北京',
    region: '北京市',
    country: '中国',
    countryCode: 'CN',
    latitude: 39.9075,
    longitude: 116.39723,
    timezone: 'Asia/Shanghai',
  })
  assert.equal('cnCode' in chosen.location, false)
  assert.equal('id' in chosen.location, false)
  assert.deepEqual(chosen.weather, {
    kind: 'clear',
    label: '晴',
    temperature: 5.7,
    observedAt: Date.UTC(2026, 11, 18, 1, 0), // CN payload says 09:00 China local time
    fetchedAt: NOW0,
    provider: 'cn',
    stale: false,
  })
  assert.deepEqual(Object.keys(chosen.weather).sort(), ['fetchedAt', 'kind', 'label', 'observedAt', 'provider', 'stale', 'temperature'])
  assert.equal(chosen.resolvedScene, 'clear') // 09:30 Beijing, daylight, clear
  assert.equal(chosen.dataStatus, 'live')
  assert.equal('notice' in chosen, false)
  assert.equal(chosen.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS)

  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['toy1.weather.com.cn', 'd1.weather.com.cn'])
  const search = h.upstream.calls[0]
  assert.equal(new URL(search.url).searchParams.get('cityname'), '北京')
  assert.equal(search.headers.Referer, 'http://www.weather.com.cn/')
  assert.match(search.headers['User-Agent'], /^Mozilla\/5\.0 /)
  const current = h.upstream.calls[1]
  assert.equal(current.url, 'https://d1.weather.com.cn/sk_2d/101010100.html')
  assert.equal(current.headers.Referer, 'http://www.weather.com.cn/')
  assert.match(current.headers['User-Agent'], /^Mozilla\/5\.0 /)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 0, 'CN weather succeeded; no fallback')
  assert.equal(h.upstream.countHost('ipwho.is'), 0)

  // Internal cnCode is persisted with the manual location, but never exposed on the wire.
  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.selection, 'manual')
  assert.equal(stateFile.manualLocation.cnCode, '101010100')
  assert.equal(stateFile.manualLocation.source, 'manual')
  assert.equal(stateFile.autoLocation, null)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.locationKey, '39.9075,116.3972')
  assert.equal(cacheFile.weather.provider, 'cn')

  // Restart → still CN provider, no new lookup, and the cached weather is reused.
  const restarted = await boot({}, { homeDir: h.home })
  const restored = await restarted.service.getState()
  assert.deepEqual(restored.weather, chosen.weather)
  assert.equal(restarted.upstream.calls.length, 0)
  // Once due, the persisted cnCode is reused for China Weather without another search call.
  restarted.clock.set(restored.nextRefreshAt)
  restarted.upstream.config.cnWeather = '中雪'
  restarted.upstream.config.cnWeatherCode = 'd15'
  restarted.upstream.config.cnTemp = '-2.5'
  const later = await restarted.service.getState()
  assert.deepEqual(restarted.upstream.calls.map((c) => c.host), ['d1.weather.com.cn'])
  assert.equal(later.weather.kind, 'snow')
  assert.equal(later.weather.label, '中雪')
  assert.equal(later.weather.temperature, -2.5)
  assert.equal(later.resolvedScene, 'snow')
  assert.equal(later.weather.provider, 'cn')
})

test('chooseCity with a valid supplied cnCode skips the China Weather search', async () => {
  const h = await boot()
  const chosen = await h.service.chooseCity({ ...asCity(GEO_SHANGHAI), cnCode: '101020100' })
  assert.equal(chosen.weather.provider, 'cn')
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['d1.weather.com.cn'])
  assert.equal(h.upstream.calls[0].url, 'https://d1.weather.com.cn/sk_2d/101020100.html')
  assert.equal('cnCode' in chosen.location, false)
})

test('chooseCity falls back to Open-Meteo when China Weather is down, and skips d1 when no CN code can be found', async () => {
  // d1 fails after the code lookup succeeded.
  const down = await boot({ chinaFail: true })
  const chosen = await down.service.chooseCity(asCity(GEO_SHANGHAI))
  assert.deepEqual(down.upstream.calls.map((c) => c.host), ['toy1.weather.com.cn', 'd1.weather.com.cn', 'api.open-meteo.com'])
  assert.equal(chosen.weather.provider, 'openmeteo')
  assert.equal(chosen.weather.kind, 'clear')
  assert.equal(chosen.weather.label, '晴')
  assert.equal(chosen.weather.temperature, 12.3)
  assert.equal(chosen.weather.stale, false)
  assert.equal(chosen.dataStatus, 'live')
  assert.equal('notice' in chosen, false)
  assert.equal(chosen.location.name, '上海')
  assert.equal(chosen.location.countryCode, 'CN')
  assert.equal('cnCode' in chosen.location, false)
  assert.equal(new URL(down.upstream.callsTo('api.open-meteo.com')[0].url).searchParams.get('latitude'), '31.22222')

  // China Weather search is offline: no code → no d1 request → Open-Meteo is used directly.
  const searchDown = await boot({ chinaSearchFail: true })
  const chosen2 = await searchDown.service.chooseCity(asCity(GEO_SHANGHAI))
  assert.deepEqual(searchDown.upstream.calls.map((c) => c.host), ['toy1.weather.com.cn', 'api.open-meteo.com'])
  assert.equal(chosen2.location.name, '上海')
  assert.equal(chosen2.location.countryCode, 'CN')
  assert.equal(chosen2.weather.provider, 'openmeteo')
  assert.equal(chosen2.dataStatus, 'live')

  // Search returns no matching entry: same path.
  const noMatch = await boot({ chinaSearchBody: '([])' })
  const chosen3 = await noMatch.service.chooseCity(asCity(GEO_SHANGHAI))
  assert.deepEqual(noMatch.upstream.calls.map((c) => c.host), ['toy1.weather.com.cn', 'api.open-meteo.com'])
  assert.equal(chosen3.weather.provider, 'openmeteo')
})

test('chooseCity validates the city payload strictly without touching network or state', async () => {
  const h = await boot()
  const base = { name: '测试城', latitude: 10, longitude: 20, timezone: 'UTC' }
  const bad = [
    null,
    undefined,
    '上海',
    42,
    [],
    {},
    { ...base, name: '' },
    { ...base, name: '   ' },
    { ...base, latitude: 90.0001 },
    { ...base, latitude: -91 },
    { ...base, longitude: 180.0001 },
    { ...base, latitude: 'north' },
    { ...base, longitude: 'east' },
    { ...base, latitude: Number.NaN },
    { ...base, longitude: Infinity },
    { name: '无时区', latitude: 10, longitude: 20 },
    { ...base, timezone: 'Not/AZone' },
    { ...base, timezone: '' },
  ]
  for (const input of bad) {
    await assert.rejects(() => h.service.chooseCity(input), (error) => isWeatherError(error, 400, 'invalid_city'), JSON.stringify(input))
  }
  assert.equal(h.upstream.calls.length, 0)
  assert.deepEqual(await readdir(h.home), [], 'invalid city requests do nothing')

  // Numeric strings are coerced; optional text fields are dropped when blank; unknown fields are ignored.
  const accepted = await h.service.chooseCity({
    name: '赤道城',
    region: '  ',
    country: '',
    countryCode: 'CHN', // not a 2-letter code → omitted, so this is not treated as China
    latitude: '0',
    longitude: '-78.5',
    timezone: 'America/Guayaquil',
    cnCode: 'not-a-code',
    id: 'om:whatever',
    extra: true,
  })
  assert.deepEqual(accepted.location, {
    source: 'manual',
    name: '赤道城',
    latitude: 0,
    longitude: -78.5,
    timezone: 'America/Guayaquil',
  })
  assert.deepEqual(Object.keys(accepted.location).sort(), ['latitude', 'longitude', 'name', 'source', 'timezone'])
  assert.equal(accepted.weather.provider, 'openmeteo')
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)
  assert.equal(h.upstream.countHost('toy1.weather.com.cn'), 0)
  assert.equal(h.upstream.countHost('d1.weather.com.cn'), 0)
})

// ---------------------------------------------------------------------------
// Auto location: lookup, fallbacks, useAutoLocation
// ---------------------------------------------------------------------------

test('useAutoLocation drops the manual choice, clears IP cache, re-detects IP, refreshes weather, and persists', async () => {
  const home = await makeHome()
  const h = await boot({}, { homeDir: home })
  await h.service.getState() // auto HK
  h.clock.advance(MINUTE)
  const manual = await h.service.chooseCity(asCity(GEO_LONDON))
  assert.equal(manual.location.source, 'manual')
  assert.equal(h.upstream.countHost('ipwho.is'), 1)

  h.clock.advance(MINUTE)
  const auto = await h.service.useAutoLocation()
  const now = NOW0 + 2 * MINUTE
  assert.deepEqual(auto.location, HK_LOCATION)
  assert.equal(auto.location.source, 'auto')
  assert.equal('cnCode' in auto.location, false)
  assert.equal(auto.now, now)
  assert.equal(auto.weather.fetchedAt, now)
  assert.equal(auto.weather.stale, false)
  assert.equal(auto.weather.provider, 'openmeteo')
  assert.equal(auto.dataStatus, 'live')
  assert.equal(auto.refreshedAt, now)
  assert.equal(auto.nextRefreshAt, now + WEATHER_REFRESH_MS)
  assert.equal(auto.resolvedScene, 'clear')
  assert.equal('notice' in auto, false)
  assert.deepEqual(auto.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })

  assert.equal(h.upstream.countHost('ipwho.is'), 2, 'useAutoLocation performs a fresh IP lookup even though auto had succeeded before')
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 3)
  assert.equal(h.upstream.countHost('toy1.weather.com.cn'), 0)
  const latestForecast = new URL(h.upstream.callsTo('api.open-meteo.com')[2].url)
  assert.equal(latestForecast.searchParams.get('latitude'), '22.2783173')
  assert.equal(latestForecast.searchParams.get('longitude'), '114.1746856')

  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.selection, 'auto')
  assert.equal(stateFile.manualLocation, null)
  assert.equal(stateFile.autoLocation.name, 'Hong Kong')
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.locationKey, '22.2783,114.1747')
  assert.equal(cacheFile.weather.fetchedAt, now)
  assert.equal(cacheFile.failures, 0)

  // Restart: auto location is cached again and no IP lookup is repeated.
  const restarted = await boot({}, { homeDir: home })
  const restored = await restarted.service.getState()
  assert.deepEqual(restored.location, HK_LOCATION)
  assert.equal(restored.weather.fetchedAt, now)
  assert.equal(restarted.upstream.calls.length, 0)
  assert.equal(restarted.logs.length, 0)
})

test('auto detection in mainland China enriches with a CN code and uses China Weather; failures degrade cleanly', async () => {
  const cn = await boot({ ipMode: 'CN' })
  const state = await cn.service.getState()
  assert.deepEqual(state.location, {
    source: 'auto',
    name: '上海',
    region: '上海市',
    country: 'China',
    countryCode: 'CN',
    latitude: 31.2304,
    longitude: 121.4737,
    timezone: 'Asia/Shanghai',
  })
  assert.equal('cnCode' in state.location, false)
  assert.equal(state.weather.provider, 'cn')
  assert.equal(state.weather.label, '晴')
  assert.equal(state.weather.temperature, 5.7)
  assert.equal(state.weather.observedAt, Date.UTC(2026, 11, 18, 1, 0))
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.dataStatus, 'live')
  assert.equal(state.resolvedScene, 'clear')
  assert.deepEqual(cn.upstream.calls.map((c) => c.host), ['ipwho.is', 'toy1.weather.com.cn', 'd1.weather.com.cn'])
  const search = cn.upstream.callsTo('toy1.weather.com.cn')[0]
  assert.equal(new URL(search.url).searchParams.get('cityname'), '上海')
  assert.equal(search.headers.Referer, 'http://www.weather.com.cn/')
  assert.equal(cn.upstream.callsTo('d1.weather.com.cn')[0].url, 'https://d1.weather.com.cn/sk_2d/101020100.html')
  const stateFile = await readJson(cn.statePath)
  assert.equal(stateFile.selection, 'auto')
  assert.equal(stateFile.autoLocation.cnCode, '101020100')
  assert.equal(stateFile.autoLocationFailures, 0)

  // CN detected, but the optional CN search fails: location is kept, Open-Meteo provides weather.
  const searchDown = await boot({ ipMode: 'CN', chinaSearchFail: true })
  const viaOpenMeteo = await searchDown.service.getState()
  assert.equal(viaOpenMeteo.location.name, '上海')
  assert.equal(viaOpenMeteo.location.countryCode, 'CN')
  assert.equal('cnCode' in viaOpenMeteo.location, false)
  assert.equal(viaOpenMeteo.weather.provider, 'openmeteo')
  assert.equal(viaOpenMeteo.weather.temperature, 12.3)
  assert.equal(viaOpenMeteo.dataStatus, 'live')
  assert.equal('notice' in viaOpenMeteo, false)
  assert.deepEqual(searchDown.upstream.calls.map((c) => c.host), ['ipwho.is', 'toy1.weather.com.cn', 'api.open-meteo.com'])
  assert.equal(new URL(searchDown.upstream.callsTo('api.open-meteo.com')[0].url).searchParams.get('latitude'), '31.2304')
  assert.equal(searchDown.upstream.countHost('d1.weather.com.cn'), 0)
  assert.equal((await readJson(searchDown.statePath)).autoLocation.cnCode, undefined)

  // CN detected and code found, but China Weather current fails: Open-Meteo fallback, CN location kept.
  const d1Down = await boot({ ipMode: 'CN', chinaFail: true })
  const fallback = await d1Down.service.getState()
  assert.equal(fallback.weather.provider, 'openmeteo')
  assert.equal(fallback.location.countryCode, 'CN')
  assert.equal(fallback.dataStatus, 'live')
  assert.deepEqual(d1Down.upstream.calls.map((c) => c.host), ['ipwho.is', 'toy1.weather.com.cn', 'd1.weather.com.cn', 'api.open-meteo.com'])
  assert.equal('notice' in fallback, false)
})

test('auto detection falls back across IP providers in order', async () => {
  const sb = await boot({ ipwhoFail: true, ipSbBody: IPSB_HK })
  const viaSb = await sb.service.getState()
  assert.deepEqual(viaSb.location, {
    source: 'auto',
    name: 'Kowloon Bay',
    region: 'Kwun Tong District',
    country: 'Hong Kong',
    countryCode: 'HK',
    latitude: 22.2578,
    longitude: 114.1657,
    timezone: 'Asia/Hong_Kong',
  })
  assert.equal(viaSb.weather.provider, 'openmeteo')
  assert.equal(viaSb.weather.stale, false)
  assert.equal(viaSb.dataStatus, 'live')
  assert.deepEqual(sb.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.ip.sb', 'api.open-meteo.com'])
  assert.equal(new URL(sb.upstream.callsTo('api.open-meteo.com')[0].url).searchParams.get('latitude'), '22.2578')

  const ipinfo = await boot({ ipwhoFail: true, ipSbBody: null, ipinfoBody: IPINFO_HK })
  const viaIpinfo = await ipinfo.service.getState()
  assert.deepEqual(viaIpinfo.location, {
    source: 'auto',
    name: 'Hong Kong',
    region: 'Hong Kong',
    countryCode: 'HK',
    latitude: 22.2783,
    longitude: 114.1747,
    timezone: 'Asia/Hong_Kong',
  })
  assert.equal(viaIpinfo.dataStatus, 'live')
  assert.deepEqual(ipinfo.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.ip.sb', 'ipinfo.io', 'api.open-meteo.com'])
})

// ---------------------------------------------------------------------------
// Failure handling and backoff
// ---------------------------------------------------------------------------

test('when every IP provider fails, getState returns an offline state and retries at 1/5/15/30/30 minutes', async () => {
  const h = await boot({ ipwhoFail: true }) // api.ip.sb and ipinfo.io are offline by default
  const first = await h.service.getState()
  assert.equal(first.location, null)
  assert.equal(first.weather, null)
  assert.equal(first.sun, null)
  assert.equal(first.now, NOW0)
  assert.equal(first.refreshedAt, null)
  assert.equal(first.dataStatus, 'unavailable')
  assert.equal(first.notice, '自动定位失败，稍后会自动重试')
  assert.equal(first.nextRefreshAt, NOW0 + 1 * MINUTE)
  assert.equal(first.resolvedScene, resolveScene({ preferences: first.preferences, weather: null, sun: null, now: NOW0, timezone: null }))
  assert.deepEqual(first.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.ip.sb', 'ipinfo.io'])
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 0)
  assert.match(h.logs.join('\n'), /automatic IP location failed/)

  let stateFile = await readJson(h.statePath)
  assert.equal(stateFile.selection, 'auto')
  assert.equal(stateFile.autoLocation, null)
  assert.equal(stateFile.autoLocationFailures, 1)
  assert.equal(stateFile.autoLocationNextAttemptAt, NOW0 + 1 * MINUTE)
  assert.equal(stateFile.manualLocation, null)

  // Just before the retry deadline: no request, same schedule.
  h.clock.set(first.nextRefreshAt - 1)
  const stillWaiting = await h.service.getState()
  assert.equal(h.upstream.calls.length, 3)
  assert.equal(stillWaiting.notice, '自动定位失败，稍后会自动重试')
  assert.equal(stillWaiting.location, null)
  assert.equal(stillWaiting.nextRefreshAt, NOW0 + 1 * MINUTE)
  assert.equal(stillWaiting.now, NOW0 + 1 * MINUTE - 1)

  // Failure 2 at +1 min → 5 min delay.
  h.clock.set(first.nextRefreshAt)
  const secondFail = await h.service.getState()
  const t2 = NOW0 + 1 * MINUTE
  assert.equal(h.upstream.calls.length, 6)
  assert.equal(secondFail.nextRefreshAt, t2 + 5 * MINUTE)
  assert.equal(secondFail.dataStatus, 'unavailable')
  assert.equal(secondFail.notice, '自动定位失败，稍后会自动重试')
  assert.equal((await readJson(h.statePath)).autoLocationFailures, 2)

  // Failure 3 at t2+5m → 15 min delay.
  h.clock.set(secondFail.nextRefreshAt - 1)
  await h.service.getState()
  assert.equal(h.upstream.calls.length, 6, 'backoff respected before failure 3')
  h.clock.set(secondFail.nextRefreshAt)
  const thirdFail = await h.service.getState()
  const t3 = t2 + 5 * MINUTE
  assert.equal(h.upstream.calls.length, 9)
  assert.equal(thirdFail.nextRefreshAt, t3 + 15 * MINUTE)
  assert.equal((await readJson(h.statePath)).autoLocationFailures, 3)

  // Failure 4 → 30 min; failure 5 → 30 min (cap); failure 6 → still 30 min.
  h.clock.set(thirdFail.nextRefreshAt)
  const fourthFail = await h.service.getState()
  const t4 = t3 + 15 * MINUTE
  assert.equal(fourthFail.nextRefreshAt, t4 + 30 * MINUTE)
  assert.equal((await readJson(h.statePath)).autoLocationFailures, 4)
  h.clock.set(fourthFail.nextRefreshAt)
  const fifthFail = await h.service.getState()
  const t5 = t4 + 30 * MINUTE
  assert.equal(fifthFail.nextRefreshAt, t5 + 30 * MINUTE)
  assert.equal((await readJson(h.statePath)).autoLocationFailures, 5)
  h.clock.set(fifthFail.nextRefreshAt)
  const sixthFail = await h.service.getState()
  const t6 = t5 + 30 * MINUTE
  assert.equal(sixthFail.nextRefreshAt, t6 + 30 * MINUTE)
  assert.equal((await readJson(h.statePath)).autoLocationFailures, 6)
  assert.equal(h.upstream.calls.length, 18)

  // Recovery: the next due getState detects IP, resets auto-location failures and fetches weather.
  const t7 = sixthFail.nextRefreshAt
  h.clock.set(t7)
  h.upstream.config.ipwhoFail = false
  const recovered = await h.service.getState()
  assert.deepEqual(recovered.location, HK_LOCATION)
  assert.equal(recovered.weather.provider, 'openmeteo')
  assert.equal(recovered.weather.fetchedAt, t7)
  assert.equal(recovered.weather.stale, false)
  assert.equal(recovered.refreshedAt, t7)
  assert.equal(recovered.nextRefreshAt, t7 + WEATHER_REFRESH_MS)
  assert.equal(recovered.dataStatus, 'live')
  assert.equal(recovered.now, t7)
  assert.equal('notice' in recovered, false)
  stateFile = await readJson(h.statePath)
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)
  assert.equal(stateFile.autoLocation.name, 'Hong Kong')
  assert.equal(h.upstream.calls.length, 20)

  // A fresh weather failure later backs off from 1 minute again (its counter was reset by success).
  h.clock.set(recovered.nextRefreshAt)
  h.upstream.config.openMeteoFail = true
  const staleAfterRecovery = await h.service.getState()
  assert.equal(staleAfterRecovery.weather.stale, true)
  assert.equal(staleAfterRecovery.nextRefreshAt, h.clock.value + 1 * MINUTE)
  assert.equal((await readJson(h.weatherPath)).failures, 1)
  assert.equal((await readJson(h.statePath)).autoLocationFailures, 0)
})

test('refresh() retries automatic location immediately and recovers even inside the backoff window', async () => {
  const h = await boot({ ipwhoFail: true })
  const failed = await h.service.getState()
  assert.equal(failed.location, null)
  assert.equal(failed.nextRefreshAt, NOW0 + 1 * MINUTE)

  h.clock.advance(10 * SECOND)
  const waiting = await h.service.getState()
  assert.equal(h.upstream.calls.length, 3, 'plain getState respects the IP backoff')
  assert.equal(waiting.location, null)

  // Recovery now becomes possible; an explicit refresh forces a new IP attempt right away.
  h.upstream.config.ipwhoFail = false
  const recovered = await h.service.refresh()
  assert.deepEqual(recovered.location, HK_LOCATION)
  assert.equal(recovered.weather.fetchedAt, NOW0 + 10 * SECOND)
  assert.equal(recovered.weather.stale, false)
  assert.equal(recovered.dataStatus, 'live')
  assert.equal(recovered.now, NOW0 + 10 * SECOND)
  assert.equal(recovered.nextRefreshAt, NOW0 + 10 * SECOND + WEATHER_REFRESH_MS)
  assert.equal('notice' in recovered, false)
  assert.deepEqual(h.upstream.calls.slice(3).map((c) => c.host), ['ipwho.is', 'api.open-meteo.com'])
  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)

  // refresh() with IP still down reports another failure immediately and advances the backoff.
  const down = await boot({ ipwhoFail: true })
  const before = await down.service.getState()
  assert.equal(before.nextRefreshAt, NOW0 + 1 * MINUTE)
  down.clock.advance(15 * SECOND)
  const forced = await down.service.refresh()
  assert.equal(down.upstream.calls.length, 6, 'refresh bypasses the IP backoff and tries all providers again')
  assert.equal(forced.location, null)
  assert.equal(forced.notice, '自动定位失败，稍后会自动重试')
  assert.equal(forced.now, NOW0 + 15 * SECOND)
  assert.equal(forced.nextRefreshAt, NOW0 + 15 * SECOND + 5 * MINUTE)
  assert.equal((await readJson(down.statePath)).autoLocationFailures, 2)
})

test('a failed first weather fetch leaves weather null, retries with backoff, and recovers with live data', async () => {
  const h = await boot({ openMeteoFail: true })
  const first = await h.service.getState()
  assert.deepEqual(first.location, HK_LOCATION)
  assert.equal(first.weather, null)
  assert.equal(first.refreshedAt, null)
  assert.equal(first.dataStatus, 'unavailable')
  assert.equal(first.notice, '天气暂时无法获取，稍后会自动重试')
  assert.equal(first.sun !== null, true)
  assert.equal(first.resolvedScene, 'clear', 'scene still derives from sun at 09:30 HKT even without weather')
  assert.equal(first.nextRefreshAt, NOW0 + 1 * MINUTE)
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.open-meteo.com'])
  let cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.locationKey, '22.2783,114.1747')
  assert.equal(cacheFile.weather, null)
  assert.equal(cacheFile.failures, 1)
  assert.equal(cacheFile.lastAttemptAt, NOW0)
  assert.equal(cacheFile.nextAttemptAt, NOW0 + 1 * MINUTE)
  assert.match(cacheFile.lastError, /api\.open-meteo\.com request failed/)

  // Before the retry time: nothing happens.
  h.clock.set(first.nextRefreshAt - 1)
  const waiting = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)
  assert.equal(waiting.weather, null)
  assert.equal(waiting.dataStatus, 'unavailable')
  assert.equal(waiting.nextRefreshAt, NOW0 + 1 * MINUTE)
  assert.equal(waiting.notice, '天气暂时无法获取，稍后会自动重试')

  // Failure 2 → 5 min; failure 3 → 15 min; failure 4 → 30 min; failure 5 → 30 min.
  h.clock.set(first.nextRefreshAt)
  const second = await h.service.getState()
  const t2 = NOW0 + 1 * MINUTE
  assert.equal(second.nextRefreshAt, t2 + 5 * MINUTE)
  assert.equal((await readJson(h.weatherPath)).failures, 2)
  assert.equal(h.upstream.countHost('ipwho.is'), 1, 'IP lookup is not repeated while weather retries')

  h.clock.set(second.nextRefreshAt)
  const third = await h.service.getState()
  const t3 = t2 + 5 * MINUTE
  assert.equal(third.nextRefreshAt, t3 + 15 * MINUTE)
  h.clock.set(third.nextRefreshAt)
  const fourth = await h.service.getState()
  const t4 = t3 + 15 * MINUTE
  assert.equal(fourth.nextRefreshAt, t4 + 30 * MINUTE)
  h.clock.set(fourth.nextRefreshAt)
  const fifth = await h.service.getState()
  const t5 = t4 + 30 * MINUTE
  assert.equal(fifth.nextRefreshAt, t5 + 30 * MINUTE)
  h.clock.set(fifth.nextRefreshAt)
  const sixth = await h.service.getState()
  const t6 = t5 + 30 * MINUTE
  assert.equal(sixth.nextRefreshAt, t6 + 30 * MINUTE)
  assert.equal((await readJson(h.weatherPath)).failures, 6)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 6)
  assert.equal(sixth.weather, null)

  // Recovery at the next retry time.
  const t7 = sixth.nextRefreshAt
  h.clock.set(t7)
  h.upstream.config.openMeteoFail = false
  h.upstream.config.wmoCode = 71
  const recovered = await h.service.getState()
  assert.deepEqual(recovered.weather, {
    kind: 'snow',
    label: '小雪',
    temperature: 12.3,
    observedAt: OBSERVED_AT,
    fetchedAt: t7,
    provider: 'openmeteo',
    stale: false,
  })
  assert.equal(recovered.dataStatus, 'live')
  assert.equal(recovered.refreshedAt, t7)
  assert.equal(recovered.nextRefreshAt, t7 + WEATHER_REFRESH_MS)
  assert.equal('notice' in recovered, false)
  assert.equal(recovered.resolvedScene, 'snow')
  cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.nextAttemptAt, null)
  assert.equal(cacheFile.lastError, null)
  assert.equal(cacheFile.lastAttemptAt, t7)
  assert.equal(cacheFile.weather.fetchedAt, t7)
  // The following getState within the window does not refetch.
  const quiet = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 7)
  assert.equal(quiet.weather.fetchedAt, t7)
})

test('a failed refresh keeps the last good weather marked stale, and success restores live data and resets backoff', async () => {
  const h = await boot()
  const initial = await h.service.getState()
  assert.equal(initial.weather.stale, false)
  const goodWeather = { ...initial.weather }
  const t1 = NOW0 + WEATHER_REFRESH_MS
  h.clock.set(t1)
  h.upstream.config.openMeteoFail = true
  const stale = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  assert.deepEqual(stale.weather, { ...goodWeather, stale: true })
  assert.deepEqual(Object.keys(stale.weather).sort(), ['fetchedAt', 'kind', 'label', 'observedAt', 'provider', 'stale', 'temperature'])
  assert.equal(stale.now, t1)
  assert.equal(stale.dataStatus, 'stale')
  assert.equal(stale.refreshedAt, NOW0, 'refreshedAt still reports the last successful fetch')
  assert.equal(stale.nextRefreshAt, t1 + 1 * MINUTE)
  assert.equal(stale.notice, '天气更新失败，正在显示上次缓存的数据')
  assert.equal(stale.resolvedScene, 'clear')
  assert.deepEqual(stale.location, HK_LOCATION)
  assert.deepEqual(stale.sun, computeSunTimes(HK_LOCATION, t1))
  let cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.weather.fetchedAt, NOW0)
  assert.equal(cacheFile.failures, 1)
  assert.equal(cacheFile.nextAttemptAt, t1 + 1 * MINUTE)
  assert.match(cacheFile.lastError, /api\.open-meteo\.com request failed/)

  // Inside the backoff: still stale, no new request.
  h.clock.set(t1 + 30 * SECOND)
  const waiting = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  assert.equal(waiting.weather.stale, true)
  assert.equal(waiting.dataStatus, 'stale')
  assert.equal(waiting.nextRefreshAt, t1 + 1 * MINUTE)

  // Failure 2 → next retry is 5 minutes after the attempt.
  h.clock.set(t1 + 1 * MINUTE)
  const t2 = t1 + 1 * MINUTE
  const second = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 3)
  assert.equal(second.weather.stale, true)
  assert.equal(second.nextRefreshAt, t2 + 5 * MINUTE)
  assert.equal((await readJson(h.weatherPath)).failures, 2)
  assert.equal(second.notice, '天气更新失败，正在显示上次缓存的数据')

  // Recovery at the next retry time: new weather replaces the stale cache.
  const t3 = second.nextRefreshAt
  h.clock.set(t3)
  h.upstream.config.openMeteoFail = false
  h.upstream.config.wmoCode = 61
  h.upstream.config.openMeteoTemperature = 8.1
  const live = await h.service.getState()
  assert.deepEqual(live.weather, {
    kind: 'rain',
    label: '小雨',
    temperature: 8.1,
    observedAt: OBSERVED_AT,
    fetchedAt: t3,
    provider: 'openmeteo',
    stale: false,
  })
  assert.equal(live.dataStatus, 'live')
  assert.equal(live.refreshedAt, t3)
  assert.equal(live.nextRefreshAt, t3 + WEATHER_REFRESH_MS)
  assert.equal('notice' in live, false)
  assert.equal(live.resolvedScene, 'rain')
  cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.nextAttemptAt, null)
  assert.equal(cacheFile.lastError, null)
  assert.equal(cacheFile.weather.fetchedAt, t3)

  // The failure counter was reset: the next failure waits only 1 minute again.
  h.clock.set(live.nextRefreshAt)
  h.upstream.config.openMeteoFail = true
  const staleAgain = await h.service.getState()
  assert.equal(staleAgain.weather.stale, true)
  assert.equal(staleAgain.weather.fetchedAt, t3)
  assert.equal(staleAgain.nextRefreshAt, live.nextRefreshAt + 1 * MINUTE)
  assert.equal((await readJson(h.weatherPath)).failures, 1)
})

test('refresh() forces an early fetch, and repeated forced failures advance backoff until a forced success resets it', async () => {
  const h = await boot()
  await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)

  h.clock.advance(2 * MINUTE)
  h.upstream.config.wmoCode = 63
  const forced = await h.service.refresh()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  assert.equal(forced.weather.kind, 'rain')
  assert.equal(forced.weather.label, '中雨')
  assert.equal(forced.weather.fetchedAt, NOW0 + 2 * MINUTE)
  assert.equal(forced.weather.stale, false)
  assert.equal(forced.nextRefreshAt, NOW0 + 2 * MINUTE + WEATHER_REFRESH_MS)
  assert.equal(forced.dataStatus, 'live')

  // Forced failure before the refresh window is due still attempts the network.
  h.clock.advance(1 * MINUTE)
  h.upstream.config.openMeteoFail = true
  const failedOnce = await h.service.refresh()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 3)
  assert.equal(failedOnce.weather.stale, true)
  assert.equal(failedOnce.weather.fetchedAt, NOW0 + 2 * MINUTE)
  assert.equal(failedOnce.nextRefreshAt, NOW0 + 3 * MINUTE + 1 * MINUTE)
  assert.equal(failedOnce.dataStatus, 'stale')
  assert.equal(failedOnce.notice, '天气更新失败，正在显示上次缓存的数据')

  // Second forced failure immediately (inside the 1-minute backoff) → 5-minute delay.
  const failedTwice = await h.service.refresh()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 4)
  assert.equal(failedTwice.weather.stale, true)
  assert.equal(failedTwice.nextRefreshAt, NOW0 + 3 * MINUTE + 5 * MINUTE)
  assert.equal((await readJson(h.weatherPath)).failures, 2)

  // Forced success inside the backoff recovers immediately and resets everything.
  h.upstream.config.openMeteoFail = false
  h.upstream.config.wmoCode = 0
  const recovered = await h.service.refresh()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 5)
  assert.equal(recovered.weather.stale, false)
  assert.equal(recovered.weather.kind, 'clear')
  assert.equal(recovered.weather.fetchedAt, NOW0 + 3 * MINUTE)
  assert.equal(recovered.dataStatus, 'live')
  assert.equal(recovered.nextRefreshAt, NOW0 + 3 * MINUTE + WEATHER_REFRESH_MS)
  assert.equal('notice' in recovered, false)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.nextAttemptAt, null)
})

test('refresh() on a fresh service detects IP and fetches weather; offline it returns the unavailable state', async () => {
  const online = await boot()
  const state = await online.service.refresh()
  assert.deepEqual(state.location, HK_LOCATION)
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.dataStatus, 'live')
  assert.deepEqual(online.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.open-meteo.com'])

  const offline = await boot({ ipwhoFail: true })
  const down = await offline.service.refresh()
  assert.equal(down.location, null)
  assert.equal(down.weather, null)
  assert.equal(down.dataStatus, 'unavailable')
  assert.equal(down.notice, '自动定位失败，稍后会自动重试')
  assert.equal(down.now, NOW0)
  assert.equal(down.nextRefreshAt, NOW0 + 1 * MINUTE)
  assert.equal(offline.upstream.calls.length, 3)
})

// ---------------------------------------------------------------------------
// Concurrency
// ---------------------------------------------------------------------------

test('concurrent getState calls share a single IP lookup and a single weather fetch', async () => {
  const ipGate = deferred()
  const forecastGate = deferred()
  const counts = { ip: 0, forecast: 0 }
  const h = await boot({}, {
    fetchWrap: async (url, init, baseFetch) => {
      const host = new URL(String(url)).hostname
      if (host === 'ipwho.is') {
        counts.ip += 1
        await ipGate.promise
      } else if (host === 'api.open-meteo.com') {
        counts.forecast += 1
        await forecastGate.promise
      }
      return baseFetch(url, init)
    },
  })
  const pending = [h.service.getState(), h.service.getState(), h.service.getState()]
  await waitFor(() => counts.ip === 1)
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(counts.ip, 1, 'later callers join the in-flight IP lookup')
  ipGate.resolve()
  await waitFor(() => counts.forecast === 1)
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(counts.forecast, 1, 'later callers join the in-flight weather refresh')
  forecastGate.resolve()
  const states = await Promise.all(pending)
  assert.equal(counts.ip, 1)
  assert.equal(counts.forecast, 1)
  assert.equal(h.upstream.countHost('ipwho.is'), 1)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)
  for (const state of states) {
    assert.deepEqual(state, states[0])
    assert.equal(state.dataStatus, 'live')
    assert.equal(state.weather.fetchedAt, NOW0)
    assert.equal(state.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS)
    assert.equal(state.preferences.showTree, true)
  }
})

test('concurrent refresh() calls share one in-flight force refresh', async () => {
  const gate = deferred()
  let forecastCalls = 0
  const h = await boot({}, {
    fetchWrap: async (url, init, baseFetch) => {
      if (new URL(String(url)).hostname === 'api.open-meteo.com') {
        forecastCalls += 1
        if (forecastCalls === 2) await gate.promise
      }
      return baseFetch(url, init)
    },
  })
  await h.service.getState()
  assert.equal(forecastCalls, 1)

  h.clock.advance(30 * SECOND)
  h.upstream.config.wmoCode = 2
  const p1 = h.service.refresh()
  const p2 = h.service.refresh()
  const p3 = h.service.refresh()
  await waitFor(() => forecastCalls === 2)
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(forecastCalls, 2, 'forced refreshes for the same location share one fetch')
  gate.resolve()
  const results = await Promise.all([p1, p2, p3])
  assert.equal(forecastCalls, 2)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  for (const state of results) {
    assert.equal(state.weather.kind, 'clear')
    assert.equal(state.weather.label, '多云')
    assert.equal(state.weather.fetchedAt, NOW0 + 30 * SECOND)
    assert.equal(state.nextRefreshAt, NOW0 + 30 * SECOND + WEATHER_REFRESH_MS)
    assert.equal(state.weather.stale, false)
  }
})

test('a late IP lookup result never overwrites a manual city chosen while it was in flight', async () => {
  const ipGate = deferred()
  let ipCalls = 0
  const h = await boot({}, {
    fetchWrap: async (url, init, baseFetch) => {
      if (new URL(String(url)).hostname === 'ipwho.is') {
        ipCalls += 1
        await ipGate.promise
      }
      return baseFetch(url, init)
    },
  })
  const pending = h.service.getState()
  await waitFor(() => ipCalls === 1)
  // The user picks London while the automatic IP lookup is still pending.
  const chosen = await h.service.chooseCity(asCity(GEO_LONDON))
  assert.equal(chosen.location.source, 'manual')
  assert.equal(chosen.location.name, 'London')
  assert.equal(chosen.weather.fetchedAt, NOW0)
  assert.equal(chosen.weather.provider, 'openmeteo')
  assert.equal(chosen.dataStatus, 'live')
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)

  // Now the stale IP lookup finishes with Hong Kong. It must be discarded.
  ipGate.resolve()
  const late = await pending
  assert.deepEqual(late, chosen)
  assert.equal(late.location.name, 'London')
  assert.equal(late.location.source, 'manual')
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1, 'the stale result did not trigger a second weather fetch')
  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.selection, 'manual')
  assert.equal(stateFile.manualLocation.name, 'London')
  assert.equal(stateFile.autoLocation, null, 'stale auto location was not written')
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal((await readJson(h.weatherPath)).locationKey, '51.5074,-0.1278')

  // A later restart honours the manual choice without touching IP.
  const restarted = await boot({}, { homeDir: h.home })
  const restored = await restarted.service.getState()
  assert.equal(restored.location.name, 'London')
  assert.equal(restored.location.source, 'manual')
  assert.equal(restarted.upstream.calls.length, 0)
})

test('a late weather response for the previous city is discarded after switching city mid-refresh', async () => {
  let holdLat = null
  let holdGate = null
  let forecastCalls = 0
  const h = await boot({}, {
    fetchWrap: async (url, init, baseFetch) => {
      const parsed = new URL(String(url))
      if (parsed.hostname !== 'api.open-meteo.com') return baseFetch(url, init)
      forecastCalls += 1
      if (holdLat !== null && parsed.searchParams.get('latitude') === holdLat) {
        holdLat = null
        const gate = holdGate
        // Snapshot the upstream payload while the configuration still produces rain for Hong Kong.
        const response = baseFetch(url, init)
        await gate.promise
        return response
      }
      return baseFetch(url, init)
    },
  })
  const initial = await h.service.getState()
  assert.equal(initial.weather.label, '晴')
  assert.equal(forecastCalls, 1)

  // 15 minutes later a due refresh for Hong Kong starts but hangs in flight.
  h.clock.set(NOW0 + WEATHER_REFRESH_MS)
  h.upstream.config.wmoCode = 61 // old request would be 小雨 if its result leaked
  holdLat = '22.2783173'
  holdGate = deferred()
  const oldPending = h.service.getState()
  await waitFor(() => forecastCalls === 2)

  // While Hong Kong's refresh is stuck, the user chooses London.
  const nowConfig = h.upstream.config.wmoCode
  assert.equal(nowConfig, 61)
  const chosenPending = h.service.chooseCity(asCity(GEO_LONDON))
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(forecastCalls, 2, 'the London refresh waits for the older in-flight refresh instead of racing it')

  // London's weather will be clear/阴; the stale Hong Kong response would be rain/小雨.
  h.upstream.config.wmoCode = 3
  holdGate.resolve()
  const [oldResult, chosen] = await Promise.all([oldPending, chosenPending])
  assert.equal(forecastCalls, 3)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 3)

  // The in-flight caller may settle before or after London's own fetch, but it must
  // never receive the discarded Hong Kong response (which would have been 小雨).
  assert.equal(oldResult.location.name, 'London')
  assert.equal(oldResult.location.source, 'manual')
  assert.notEqual(oldResult.weather?.label, '小雨')
  assert.notEqual(oldResult.weather?.kind, 'rain')
  for (const state of [chosen, oldResult]) {
    assert.equal(state.location.name, 'London')
    assert.equal(state.location.source, 'manual')
  }
  for (const state of [chosen]) {
    assert.equal(state.weather.label, '阴')
    assert.equal(state.weather.kind, 'clear')
    assert.equal(state.weather.provider, 'openmeteo')
    assert.equal(state.weather.fetchedAt, NOW0 + WEATHER_REFRESH_MS)
    assert.equal(state.weather.stale, false)
    assert.equal(state.dataStatus, 'live')
    assert.equal('notice' in state, false)
  }
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.locationKey, '51.5074,-0.1278')
  assert.equal(cacheFile.weather.label, '阴')
  assert.equal(cacheFile.weather.kind, 'clear')
  assert.equal(cacheFile.weather.fetchedAt, NOW0 + WEATHER_REFRESH_MS)
  assert.equal(cacheFile.failures, 0)

  // Subsequent reads stay on London's weather; no further fetch until its window elapses.
  const next = await h.service.getState()
  assert.equal(forecastCalls, 3)
  assert.equal(next.location.name, 'London')
  assert.equal(next.weather.label, '阴')
  assert.equal(next.nextRefreshAt, NOW0 + 2 * WEATHER_REFRESH_MS)
})

// ---------------------------------------------------------------------------
// Damaged / hand-edited persistence
// ---------------------------------------------------------------------------

test('corrupt JSON files are tolerated, logged, and rewritten with fresh live data', async () => {
  const h = await boot()
  await mkdir(h.dataDir, { recursive: true })
  await writeFile(h.statePath, '{"version": 1, "preferences": {"follow": ', 'utf8')
  await writeFile(h.weatherPath, 'not json at all', 'utf8')

  const state = await h.service.getState()
  assert.equal(state.dataStatus, 'live')
  assert.deepEqual(state.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.deepEqual(state.location, HK_LOCATION)
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.weather.stale, false)
  assert.equal(h.upstream.countHost('ipwho.is'), 1)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)
  assert.ok(h.logs.some((line) => /ignoring corrupt JSON/.test(line) && line.includes(h.statePath)))
  assert.ok(h.logs.some((line) => /ignoring corrupt JSON/.test(line) && line.includes(h.weatherPath)))

  // The broken files were replaced with valid documents.
  const stateFile = await readJson(h.statePath)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(stateFile.preferences.follow, true)
  assert.equal(stateFile.autoLocation.name, 'Hong Kong')
  assert.equal(cacheFile.weather.fetchedAt, NOW0)
  const entries = await readdir(h.dataDir)
  assert.deepEqual(entries.sort(), ['state.json', 'weather-cache.json'])
})

test('an unusable data directory never crashes the service and it still serves live state', async () => {
  const home = await makeHome()
  // A regular file occupies the location where the data directory should be.
  await writeFile(path.join(home, 'dsh-tree'), 'not a directory', 'utf8')
  const h = await boot({}, { homeDir: home })
  const state = await h.service.getState()
  assert.equal(state.dataStatus, 'live')
  assert.deepEqual(state.location, HK_LOCATION)
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.now, NOW0)
  assert.equal(h.upstream.countHost('ipwho.is'), 1)
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 1)
  assert.ok(h.logs.some((line) => /cannot read/.test(line)))
  assert.ok(h.logs.some((line) => /cannot write/.test(line)))

  // Mutations still return valid state in memory even though persistence is impossible.
  const updated = await h.service.updatePreferences({ scene: 'night', follow: false })
  assert.equal(updated.resolvedScene, 'night')
  assert.equal(updated.preferences.follow, false)
  const forced = await h.service.refresh()
  assert.equal(forced.weather.fetchedAt, NOW0)
  assert.equal(forced.dataStatus, 'live')
})

test('unknown persisted schema versions are discarded in favour of safe defaults', async () => {
  const home = await makeHome()
  const dataDir = path.join(home, 'dsh-tree')
  await mkdir(dataDir, { recursive: true })
  await writeFile(
    path.join(dataDir, 'state.json'),
    JSON.stringify({
      version: 99,
      preferences: { follow: false, scene: 'snow', showTree: false },
      selection: 'manual',
      manualLocation: { ...GEO_SHANGHAI, source: 'manual' },
      autoLocation: null,
      autoLocationFailures: 4,
      autoLocationNextAttemptAt: NOW0 + 30 * MINUTE,
    }),
    'utf8',
  )
  await writeFile(
    path.join(dataDir, 'weather-cache.json'),
    JSON.stringify({
      version: 99,
      locationKey: '31.2222,121.4581',
      weather: { kind: 'snow', label: '旧数据', temperature: -1, observedAt: NOW0 - HOUR, fetchedAt: NOW0 - 5 * MINUTE, provider: 'cn' },
      failures: 3,
      lastAttemptAt: NOW0 - 5 * MINUTE,
      nextAttemptAt: NOW0 + 10 * MINUTE,
      lastError: 'old error',
    }),
    'utf8',
  )
  const h = await boot({}, { homeDir: home })
  const state = await h.service.getState()
  assert.deepEqual(state.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.deepEqual(state.location, HK_LOCATION)
  assert.equal(state.weather.kind, 'clear')
  assert.equal(state.weather.label, '晴')
  assert.equal(state.weather.temperature, 12.3)
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.weather.stale, false)
  assert.equal(state.dataStatus, 'live')
  assert.equal(state.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS)
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.open-meteo.com'])
  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.version, STATE_VERSION)
  assert.equal(stateFile.selection, 'auto')
  assert.equal(stateFile.autoLocation.name, 'Hong Kong')
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.version, WEATHER_CACHE_VERSION)
  assert.equal(cacheFile.locationKey, '22.2783,114.1747')
  assert.equal(cacheFile.weather.fetchedAt, NOW0)
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.lastError, null)
  assert.equal(cacheFile.nextAttemptAt, null)
})

test('partially invalid persisted fields are normalized field-by-field and a broken manual record falls back to auto', async () => {
  const home = await makeHome()
  const dataDir = path.join(home, 'dsh-tree')
  await mkdir(dataDir, { recursive: true })
  await writeFile(
    path.join(dataDir, 'state.json'),
    JSON.stringify({
      version: STATE_VERSION,
      preferences: { follow: false, scene: 'tornado', showTree: 'nope', unknown: 1 },
      selection: 'manual',
      manualLocation: { name: '', latitude: 999, longitude: 'x', timezone: 'Bad/Zone' },
      autoLocation: null,
      autoLocationFailures: -7,
      autoLocationNextAttemptAt: 'tomorrow',
    }),
    'utf8',
  )
  await writeFile(
    path.join(dataDir, 'weather-cache.json'),
    JSON.stringify({
      version: WEATHER_CACHE_VERSION,
      locationKey: 'somewhere',
      weather: { kind: 'hail', label: '冰雹', temperature: 1, observedAt: 1, fetchedAt: NOW0, provider: 'cn' },
      failures: -3,
      lastAttemptAt: 'never',
      nextAttemptAt: 'later',
      lastError: 12345,
    }),
    'utf8',
  )
  const h = await boot({}, { homeDir: home })
  const state = await h.service.getState()
  assert.deepEqual(state.preferences, { follow: false, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.equal(state.resolvedScene, 'clear')
  assert.deepEqual(state.location, HK_LOCATION)
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.weather.stale, false)
  assert.equal(state.dataStatus, 'live')
  assert.equal(state.nextRefreshAt, NOW0 + WEATHER_REFRESH_MS)
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['ipwho.is', 'api.open-meteo.com'])
  const stateFile = await readJson(h.statePath)
  assert.equal(stateFile.selection, 'auto')
  assert.equal(stateFile.autoLocationFailures, 0)
  assert.equal(stateFile.autoLocationNextAttemptAt, null)
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.weather.fetchedAt, NOW0)
  assert.equal(cacheFile.failures, 0)
  assert.equal(cacheFile.lastAttemptAt, NOW0)
  assert.equal(cacheFile.nextAttemptAt, null)
  assert.equal(cacheFile.lastError, null)
})

test('a hand-written valid manual location + weather cache is restored without network and uses the persisted CN code when due', async () => {
  const home = await makeHome()
  const dataDir = path.join(home, 'dsh-tree')
  await mkdir(dataDir, { recursive: true })
  const fetchedAt = NOW0 - 5 * MINUTE
  const observedAt = Date.UTC(2026, 11, 17, 17, 0) // 01:00 +08
  await writeFile(
    path.join(dataDir, 'state.json'),
    JSON.stringify({
      version: STATE_VERSION,
      preferences: { follow: false, scene: 'night', showTree: false, extra: 'ignored' },
      selection: 'manual',
      manualLocation: {
        source: 'manual',
        name: '上海',
        region: '上海市',
        country: '中国',
        countryCode: 'CN',
        latitude: 31.22222,
        longitude: 121.45806,
        timezone: 'Asia/Shanghai',
        cnCode: '101020100',
        id: 'om:1796236',
      },
      autoLocation: null,
      autoLocationFailures: 0,
      autoLocationNextAttemptAt: null,
    }),
    'utf8',
  )
  await writeFile(
    path.join(dataDir, 'weather-cache.json'),
    JSON.stringify({
      version: WEATHER_CACHE_VERSION,
      locationKey: '31.2222,121.4581',
      weather: { kind: 'clear', label: '晴', temperature: 5.7, observedAt, fetchedAt, provider: 'cn' },
      failures: 0,
      lastAttemptAt: fetchedAt,
      nextAttemptAt: null,
      lastError: null,
    }),
    'utf8',
  )
  const h = await boot({}, { homeDir: home, start: NOW0 })
  const restored = await h.service.getState()
  assert.equal(h.upstream.calls.length, 0, 'fresh cache and persisted location mean zero upstream requests')
  assert.deepEqual(restored.preferences, { follow: false, scene: 'night', showTree: false, tree: 'maple', font: 'serif', customFont: '' })
  assert.deepEqual(restored.location, {
    source: 'manual',
    name: '上海',
    region: '上海市',
    country: '中国',
    countryCode: 'CN',
    latitude: 31.22222,
    longitude: 121.45806,
    timezone: 'Asia/Shanghai',
  })
  assert.equal('cnCode' in restored.location, false)
  assert.equal('id' in restored.location, false)
  assert.deepEqual(restored.weather, {
    kind: 'clear',
    label: '晴',
    temperature: 5.7,
    observedAt,
    fetchedAt,
    provider: 'cn',
    stale: false,
  })
  assert.equal(restored.resolvedScene, 'night')
  assert.equal(restored.dataStatus, 'live')
  assert.equal(restored.nextRefreshAt, fetchedAt + WEATHER_REFRESH_MS)
  assert.equal(restored.now, NOW0)
  assert.ok(restored.sun !== null)
  assert.deepEqual(getLocalDateParts(restored.sun.sunrise, 'Asia/Shanghai'), { year: 2026, month: 12, day: 18 })

  // When due, the hidden persisted cnCode is used directly against d1 (no search request).
  h.clock.set(restored.nextRefreshAt)
  h.upstream.config.cnWeather = '雷阵雨'
  h.upstream.config.cnTemp = '9.9'
  h.upstream.config.cnTime = '05:05'
  const refreshed = await h.service.getState()
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['d1.weather.com.cn'])
  assert.equal(h.upstream.calls[0].url, 'https://d1.weather.com.cn/sk_2d/101020100.html')
  // 05:05 China local on Dec 18 is earlier than the 09:40 local fetch time of the same day.
  assert.equal(refreshed.weather.kind, 'rain')
  assert.equal(refreshed.weather.label, '雷阵雨')
  assert.equal(refreshed.weather.temperature, 9.9)
  assert.equal(refreshed.weather.provider, 'cn')
  assert.equal(refreshed.weather.fetchedAt, restored.nextRefreshAt)
  assert.equal(refreshed.weather.stale, false)
  assert.equal(refreshed.resolvedScene, 'night', 'manual scene wins while follow is off')
})

test('a weather cache recorded for another location is ignored', async () => {
  const home = await makeHome()
  const dataDir = path.join(home, 'dsh-tree')
  await mkdir(dataDir, { recursive: true })
  const autoLocation = { ...HK_LOCATION, source: 'auto' }
  await writeFile(
    path.join(dataDir, 'state.json'),
    JSON.stringify({
      version: STATE_VERSION,
      preferences: { follow: true, scene: 'clear', showTree: true },
      selection: 'auto',
      manualLocation: null,
      autoLocation,
      autoLocationFailures: 0,
      autoLocationNextAttemptAt: null,
    }),
    'utf8',
  )
  await writeFile(
    path.join(dataDir, 'weather-cache.json'),
    JSON.stringify({
      version: WEATHER_CACHE_VERSION,
      locationKey: '51.5074,-0.1278', // belongs to London, not Hong Kong
      weather: { kind: 'snow', label: '伦敦的雪', temperature: -4, observedAt: NOW0, fetchedAt: NOW0, provider: 'openmeteo' },
      failures: 0,
      lastAttemptAt: NOW0,
      nextAttemptAt: null,
      lastError: null,
    }),
    'utf8',
  )
  const h = await boot({}, { homeDir: home })
  const state = await h.service.getState()
  // The IP location is already cached, so only the weather request is made.
  assert.deepEqual(h.upstream.calls.map((c) => c.host), ['api.open-meteo.com'])
  const forecastUrl = new URL(h.upstream.calls[0].url)
  assert.equal(forecastUrl.searchParams.get('latitude'), '22.2783173')
  assert.equal(forecastUrl.searchParams.get('longitude'), '114.1746856')
  assert.equal(state.weather.label, '晴')
  assert.equal(state.weather.kind, 'clear')
  assert.equal(state.weather.fetchedAt, NOW0)
  assert.equal(state.weather.stale, false)
  assert.equal(state.dataStatus, 'live')
  const cacheFile = await readJson(h.weatherPath)
  assert.equal(cacheFile.locationKey, '22.2783,114.1747')
  assert.equal(cacheFile.weather.label, '晴')
})

test('the service constructor validates its options and never fetches at construction', async () => {
  assert.throws(() => createWeatherService(), TypeError)
  assert.throws(() => createWeatherService({}), /homeDir/)
  assert.throws(() => createWeatherService({ homeDir: '   ' }), /homeDir/)
  assert.throws(() => createWeatherService({ homeDir: '/tmp/x', now: 42 }), /now/)

  // Construction alone performs no I/O and no fetch; default options are accepted.
  const home = await makeHome()
  const upstream = createUpstream()
  const clock = createClock(NOW0)
  const logs = silentLogs()
  const service = createWeatherService({ homeDir: home, fetchImpl: upstream.fetchImpl, now: clock.now, logger: logs })
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(upstream.calls.length, 0)
  assert.deepEqual(await readdir(home), [])
  assert.equal(typeof service.getState, 'function')
  assert.equal(typeof service.updatePreferences, 'function')
  assert.equal(typeof service.searchCities, 'function')
  assert.equal(typeof service.chooseCity, 'function')
  assert.equal(typeof service.useAutoLocation, 'function')
  assert.equal(typeof service.refresh, 'function')
  // Defaults: global fetch/clock/console are usable — a state call returns a plain object.
  const defaulted = createWeatherService({ homeDir: home, fetchImpl: upstream.fetchImpl, now: clock.now })
  const state = await defaulted.getState()
  assert.equal(state.dataStatus, 'live')
})

test('a 24-hour clock change does not confuse sun times or the resolved scene in the state view', async () => {
  const h = await boot()
  const day1 = await h.service.getState()
  assert.equal(day1.resolvedScene, 'clear')
  // Next local day at the same wall time: weather is due, scene still clear, sun belongs to the new date.
  h.clock.set(NOW0 + DAY)
  const day2 = await h.service.getState()
  assert.equal(h.upstream.countHost('api.open-meteo.com'), 2)
  assert.equal(day2.weather.fetchedAt, NOW0 + DAY)
  assert.equal(day2.resolvedScene, 'clear')
  assert.deepEqual(getLocalDateParts(day2.sun.sunrise, 'Asia/Hong_Kong'), { year: 2026, month: 12, day: 19 })
  assert.deepEqual(getLocalDateParts(day2.sun.sunset, 'Asia/Hong_Kong'), { year: 2026, month: 12, day: 19 })
  assert.ok(day2.sun.sunrise > day1.sun.sunrise)
  assert.equal(day2.nextRefreshAt, NOW0 + DAY + WEATHER_REFRESH_MS)
})

test('dusk scene in the live state view comes from the sun window, while rain/snow weather overrides it', async () => {
  // 17:30 HKT on 2026-12-18 = 09:30Z; Hong Kong sunset is ~17:46 HKT, inside the sunset ±35 min window.
  const duskMs = Date.UTC(2026, 11, 18, 9, 30)
  const h = await boot({}, { start: duskMs })
  const dusk = await h.service.getState()
  assert.equal(dusk.resolvedScene, 'dusk')
  assert.equal(dusk.weather.kind, 'clear')
  assert.equal(dusk.now, duskMs)
  assert.equal(dusk.weather.fetchedAt, duskMs)
  assert.equal(dusk.nextRefreshAt, duskMs + WEATHER_REFRESH_MS)

  // Same instant with rainy weather → rain wins over dusk.
  const rainy = await boot({ wmoCode: 61 }, { start: duskMs })
  const rainScene = await rainy.service.getState()
  assert.equal(rainScene.resolvedScene, 'rain')
  assert.equal(rainScene.weather.kind, 'rain')

  // Manual scene can still force 'clear' during dusk.
  const forced = await h.service.updatePreferences({ follow: false, scene: 'clear' })
  assert.equal(forced.resolvedScene, 'clear')
  // And with follow back on it returns to dusk without touching the weather cache.
  const follow = await h.service.updatePreferences({ follow: true })
  assert.equal(follow.resolvedScene, 'dusk')
  assert.equal(follow.weather.fetchedAt, duskMs)
})
