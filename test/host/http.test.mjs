import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ASSET_CACHE_CONTROL,
  DEFAULT_ASSETS_DIR,
  MAX_BODY_BYTES,
  createRequestHandler,
  normalizeBase,
} from '../../src/plugin/host/http.js'
import {
  BASE_PATH,
  apply,
  inject,
  registerRoutes,
  resolveHomeDir,
} from '../../src/plugin/host/index.js'
import { WeatherServiceError } from '../../src/plugin/host/errors.js'
import { createWeatherService } from '../../src/plugin/host/service.js'
import {
  IPWHO_HK,
  MINUTE,
  NOW0,
  createClock,
  createUpstream,
  silentLogger,
} from './fakes.mjs'

// ---------------------------------------------------------------------------
// Helpers: real loopback servers + a raw request helper for adversarial paths
// ---------------------------------------------------------------------------

async function makeHome() {
  return mkdtemp(path.join(tmpdir(), 'dsh-weather-http-'))
}

async function startServer(handler) {
  const server = createServer((req, res) => {
    void handler(req, res)
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  return { server, port, origin: `http://127.0.0.1:${port}` }
}

async function stop(server) {
  server.closeAllConnections?.()
  await new Promise((resolve) => server.close(() => resolve()))
}

function captureLogger() {
  const entries = []
  return {
    entries,
    warn(message) {
      entries.push({ level: 'warn', message: String(message) })
    },
    error(message) {
      entries.push({ level: 'error', message: String(message) })
    },
  }
}

function postJson(url, value) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof value === 'string' ? value : JSON.stringify(value),
  })
}

async function jsonBody(res) {
  const text = await res.text()
  return text === '' ? null : JSON.parse(text)
}

async function assertError(res, status, code) {
  assert.equal(res.status, status)
  assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(res.headers.get('cache-control'), 'no-store')
  const body = await jsonBody(res)
  assert.deepEqual(Object.keys(body), ['error'])
  assert.equal(body.error.code, code)
  assert.equal(typeof body.error.message, 'string')
  assert.ok(body.error.message.length > 0)
  return body.error
}

/**
 * Send a request over a raw socket path (fetch/URL would normalize dot
 * segments before the request leaves the process). `body` may be a string or
 * an array of chunks written one after another. `flushOnly` sends headers with
 * a declared Content-Length and never sends the body (for early 413 replies).
 */
function rawRequest({ port, method = 'GET', path: reqPath, headers = {}, body, flushOnly = false }) {
  return new Promise((resolve, reject) => {
    let settled = false
    let req
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      fn(value)
    }
    req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => {
        const buffer = Buffer.concat(chunks)
        finish(resolve, {
          status: res.statusCode,
          headers: res.headers,
          body: buffer.toString('utf8'),
          buffer,
        })
        if (flushOnly) req.destroy()
      })
      res.on('error', (error) => finish(reject, error))
    })
    req.on('error', (error) => finish(reject, error))
    if (flushOnly) {
      req.flushHeaders()
      return
    }
    if (Array.isArray(body)) {
      req.write(body[0])
      setTimeout(() => {
        if (!req.destroyed) req.end(body[1])
      }, 10)
    } else if (body !== undefined) {
      req.end(body)
    } else {
      req.end()
    }
  })
}

/** Weather API server backed by the real service and the deterministic fake upstream. */
async function setupApi(upstreamOverrides = {}) {
  const home = await makeHome()
  const upstream = createUpstream(upstreamOverrides)
  const clock = createClock()
  const logger = captureLogger()
  const service = createWeatherService({
    homeDir: home,
    fetchImpl: upstream.fetchImpl,
    now: clock.now,
    logger,
  })
  const assetsDir = path.join(home, 'not-an-assets-dir')
  const handler = createRequestHandler({ service, assetsDir, logger })
  const { server, port, origin } = await startServer(handler)
  const base = origin + BASE_PATH
  return {
    home,
    assetsDir,
    upstream,
    clock,
    logger,
    service,
    server,
    port,
    origin,
    base,
    url(suffix) {
      return base + suffix
    },
    async close() {
      await stop(server)
      await rm(home, { recursive: true, force: true })
    },
  }
}

const HK_LOCATION = {
  source: 'auto',
  name: 'Hong Kong',
  region: 'Hong Kong',
  country: 'Hong Kong',
  countryCode: 'HK',
  latitude: IPWHO_HK.latitude,
  longitude: IPWHO_HK.longitude,
  timezone: 'Asia/Hong_Kong',
}

const LONDON_CITY = {
  id: 'om:2643743',
  name: 'London',
  region: '英格兰',
  country: '英国',
  countryCode: 'GB',
  latitude: 51.5074,
  longitude: -0.1278,
  timezone: 'Europe/London',
}

// ---------------------------------------------------------------------------
// JSON API
// ---------------------------------------------------------------------------

test('GET /api/state returns the live state contract with JSON + no-store headers', async () => {
  const env = await setupApi()
  try {
    const res = await fetch(env.url('/api/state'))
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    const state = await res.json()

    assert.deepEqual(state.preferences, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
    assert.deepEqual(state.location, HK_LOCATION)
    assert.deepEqual(state.weather, {
      kind: 'clear',
      label: '晴',
      temperature: 12.3,
      observedAt: NOW0,
      fetchedAt: NOW0,
      provider: 'openmeteo',
      stale: false,
    })
    assert.deepEqual(Object.keys(state.weather).sort(), [
      'fetchedAt',
      'kind',
      'label',
      'observedAt',
      'provider',
      'stale',
      'temperature',
    ])
    assert.equal(typeof state.sun.sunrise, 'number')
    assert.equal(typeof state.sun.sunset, 'number')
    assert.ok(state.sun.sunrise < state.sun.sunset)
    assert.equal(state.resolvedScene, 'clear')
    assert.equal(state.now, NOW0)
    assert.equal(state.nextRefreshAt, NOW0 + 15 * MINUTE)
    assert.equal(state.refreshedAt, NOW0)
    assert.equal(state.dataStatus, 'live')
    assert.equal('notice' in state, false)
    assert.equal('cnCode' in state.location, false)
    assert.deepEqual(env.upstream.calls.map((call) => call.host), ['ipwho.is', 'api.open-meteo.com'])

    // HEAD on a JSON GET endpoint is rejected with an empty 405 body.
    const head = await fetch(env.url('/api/state'), { method: 'HEAD' })
    assert.equal(head.status, 405)
    assert.equal(head.headers.get('allow'), 'GET')
    assert.equal(await head.text(), '')
    assert.equal(head.headers.get('content-type'), 'application/json; charset=utf-8')

    // A second GET within 15 minutes is served from the cache with no upstream traffic.
    const again = await fetch(env.url('/api/state'))
    assert.equal(again.status, 200)
    assert.deepEqual(await again.json(), state)
    assert.equal(env.upstream.calls.length, 2)
  } finally {
    await env.close()
  }
})

test('GET /api/state?refresh=1 forces a refresh while refresh=0 does not', async () => {
  const env = await setupApi()
  try {
    const initial = await (await fetch(env.url('/api/state'))).json()
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 1)

    env.clock.advance(MINUTE)
    env.upstream.config.wmoCode = 63 // 中雨

    for (const query of ['', '?refresh=0', '?refresh=no']) {
      const res = await fetch(env.url(`/api/state${query}`))
      assert.equal(res.status, 200)
      const state = await res.json()
      assert.deepEqual(state.weather, initial.weather, `query ${query || '(none)'} must not refresh`)
    }
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 1)

    const forced = await fetch(env.url('/api/state?refresh=1'))
    assert.equal(forced.status, 200)
    assert.equal(forced.headers.get('cache-control'), 'no-store')
    const state = await forced.json()
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 2)
    assert.equal(state.weather.kind, 'rain')
    assert.equal(state.weather.label, '中雨')
    assert.equal(state.weather.provider, 'openmeteo')
    assert.equal(state.weather.stale, false)
    assert.equal(state.weather.fetchedAt, NOW0 + MINUTE)
    assert.equal(state.resolvedScene, 'rain')
    assert.equal(state.now, NOW0 + MINUTE)
    assert.equal(state.nextRefreshAt, NOW0 + MINUTE + 15 * MINUTE)

    const forcedTrue = await fetch(env.url('/api/state?refresh=true'))
    assert.equal(forcedTrue.status, 200)
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 3)
    assert.equal(env.upstream.countHost('ipwho.is'), 1, 'refresh=1 never repeats IP location')
  } finally {
    await env.close()
  }
})

test('POST /api/preferences validates strictly, persists, and never triggers upstream calls', async () => {
  const env = await setupApi()
  try {
    await fetch(env.url('/api/state'))
    assert.equal(env.upstream.calls.length, 2)
    env.clock.advance(2 * MINUTE)

    const res = await postJson(env.url('/api/preferences'), { follow: false, scene: 'snow', showTree: false, tree: 'bamboo', font: 'custom', customFont: '  Songti SC  ' })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const state = await res.json()
    assert.deepEqual(state.preferences, { follow: false, scene: 'snow', showTree: false, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })
    assert.equal(state.resolvedScene, 'snow', 'manual scene wins even at midday with clear weather')
    assert.equal(state.weather.label, '晴')
    assert.equal(state.weather.fetchedAt, NOW0)
    assert.equal(state.now, NOW0 + 2 * MINUTE)
    assert.equal(state.nextRefreshAt, NOW0 + 15 * MINUTE)
    assert.equal(env.upstream.calls.length, 2, 'preference changes never hit the network')
    const stateFile = JSON.parse(await readFile(path.join(env.home, 'dsh-tree', 'state.json'), 'utf8'))
    assert.deepEqual(stateFile.preferences, { follow: false, scene: 'snow', showTree: false, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })

    // Partial patches merge with what is already stored.
    const partial = await postJson(env.url('/api/preferences'), { scene: 'rain' })
    assert.equal(partial.status, 200)
    assert.deepEqual((await partial.json()).preferences, { follow: false, scene: 'rain', showTree: false, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })

    const following = await postJson(env.url('/api/preferences'), { follow: true })
    assert.equal(following.status, 200)
    const followingState = await following.json()
    assert.deepEqual(followingState.preferences, { follow: true, scene: 'rain', showTree: false, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })
    assert.equal(followingState.resolvedScene, 'clear', 'follow=true derives from sun/weather and ignores the stored manual scene')

    // An empty patch is valid and changes nothing.
    const noop = await postJson(env.url('/api/preferences'), {})
    assert.equal(noop.status, 200)
    assert.deepEqual((await noop.json()).preferences, { follow: true, scene: 'rain', showTree: false, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })

    const persistedBefore = await readFile(path.join(env.home, 'dsh-tree', 'state.json'), 'utf8')
    const invalidJson = [
      ['{bad', 'invalid_json'],
      ['', 'invalid_json'],
      ['   ', 'invalid_json'],
      ['[]', 'invalid_body'],
      ['"text"', 'invalid_body'],
      ['123', 'invalid_body'],
      ['null', 'invalid_body'],
      ['{"scene":"rainbow"}', 'invalid_preferences'],
      ['{"follow":"yes"}', 'invalid_preferences'],
      ['{"showTree":1}', 'invalid_preferences'],
      ['{"showTree":null}', 'invalid_preferences'],
      ['{"tree":"pine"}', 'invalid_preferences'],
      ['{"tree":null}', 'invalid_preferences'],
      ['{"font":"comic"}', 'invalid_preferences'],
      ['{"customFont":123}', 'invalid_preferences'],
      ['{"customFont":"Songti; color:red"}', 'invalid_preferences'],
      ['{"extra":true}', 'invalid_preferences'],
      ['{"mode":"clear"}', 'invalid_preferences'],
      ['{"follow":false,"scene":"storm"}', 'invalid_preferences'],
    ]
    for (const [payload, code] of invalidJson) {
      const bad = await postJson(env.url('/api/preferences'), payload)
      await assertError(bad, 400, code)
    }
    assert.equal(
      await readFile(path.join(env.home, 'dsh-tree', 'state.json'), 'utf8'),
      persistedBefore,
      'rejected patches never modify persisted preferences',
    )

    const wrongMethod = await fetch(env.url('/api/preferences'))
    await assertError(wrongMethod, 405, 'method_not_allowed')
    assert.equal(wrongMethod.headers.get('allow'), 'POST')

    // Valid preferences persist across a restart and are visible on GET /api/state.
    const restored = await (await fetch(env.url('/api/state'))).json()
    assert.deepEqual(restored.preferences, { follow: true, scene: 'rain', showTree: false, tree: 'bamboo', font: 'custom', customFont: 'Songti SC' })
  } finally {
    await env.close()
  }
})

test('GET /api/search returns canonical City rows, enriches CN codes, and reports upstream failure as 502 JSON', async () => {
  const env = await setupApi()
  try {
    const res = await fetch(env.url(`/api/search?q=${encodeURIComponent('上海')}`))
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const body = await res.json()
    assert.deepEqual(Object.keys(body), ['results'])
    assert.equal(body.results.length, 3)
    assert.deepEqual(body.results[0], {
      id: 'om:1796236',
      name: '上海',
      region: '上海市',
      country: '中国',
      countryCode: 'CN',
      latitude: 31.22222,
      longitude: 121.45806,
      timezone: 'Asia/Shanghai',
      cnCode: '101020100',
    })
    assert.deepEqual(body.results[1], {
      id: 'om:1816670',
      name: '北京',
      region: '北京市',
      country: '中国',
      countryCode: 'CN',
      latitude: 39.9075,
      longitude: 116.39723,
      timezone: 'Asia/Shanghai',
      cnCode: '101010100',
    })
    assert.deepEqual(body.results[2], LONDON_CITY)
    assert.deepEqual(env.upstream.calls.map((call) => call.host), [
      'geocoding-api.open-meteo.com',
      'toy1.weather.com.cn',
    ])
    assert.equal(new URL(env.upstream.calls[0].url).searchParams.get('name'), '上海')
    assert.equal(new URL(env.upstream.calls[1].url).searchParams.get('cityname'), '上海')
    assert.equal(env.upstream.calls[1].headers.Referer, 'http://www.weather.com.cn/')

    // Missing q is a client error; an empty / whitespace q is an empty result without upstream calls.
    await assertError(await fetch(env.url('/api/search')), 400, 'missing_query')
    for (const q of ['', '%20%20']) {
      const empty = await fetch(env.url(`/api/search?q=${q}`))
      assert.equal(empty.status, 200)
      assert.deepEqual(await empty.json(), { results: [] })
    }
    assert.equal(env.upstream.calls.length, 2)

    // A geocoding outage becomes a 502 JSON error, and the server recovers once upstream is back.
    env.upstream.config.geocodeFail = true
    const failed = await fetch(env.url('/api/search?q=London'))
    await assertError(failed, 502, 'search_unavailable')
    assert.equal(env.upstream.calls.length, 3)

    env.upstream.config.geocodeFail = false
    const recovered = await fetch(env.url('/api/search?q=London'))
    assert.equal(recovered.status, 200)
    assert.equal((await recovered.json()).results.length, 3)

    const wrongMethod = await fetch(env.url('/api/search?q=London'), { method: 'POST' })
    await assertError(wrongMethod, 405, 'method_not_allowed')
    assert.equal(wrongMethod.headers.get('allow'), 'GET')
  } finally {
    await env.close()
  }
})

test('POST /api/city switches between manual city and auto IP location, persisting each choice', async () => {
  const env = await setupApi()
  try {
    const initial = await (await fetch(env.url('/api/state'))).json()
    assert.equal(initial.location.source, 'auto')
    assert.equal(env.upstream.calls.length, 2)

    const manualRes = await postJson(env.url('/api/city'), { city: LONDON_CITY })
    assert.equal(manualRes.status, 200)
    assert.equal(manualRes.headers.get('cache-control'), 'no-store')
    const manual = await manualRes.json()
    assert.deepEqual(manual.location, {
      source: 'manual',
      name: 'London',
      region: '英格兰',
      country: '英国',
      countryCode: 'GB',
      latitude: 51.5074,
      longitude: -0.1278,
      timezone: 'Europe/London',
    })
    assert.equal(manual.weather.label, '晴')
    assert.equal(manual.weather.provider, 'openmeteo')
    assert.equal(manual.weather.fetchedAt, NOW0)
    assert.equal(manual.refreshedAt, NOW0)
    assert.equal(manual.dataStatus, 'live')
    assert.equal('cnCode' in manual.location, false)
    assert.equal('id' in manual.location, false)
    assert.deepEqual(env.upstream.calls.map((call) => call.host), [
      'ipwho.is',
      'api.open-meteo.com',
      'api.open-meteo.com',
    ])
    const forecastCall = env.upstream.calls[2]
    assert.equal(new URL(forecastCall.url).searchParams.get('latitude'), '51.5074')
    assert.equal(new URL(forecastCall.url).searchParams.get('longitude'), '-0.1278')

    // {auto:true} clears the manual choice, repeats IP detection, and refreshes weather.
    const autoRes = await postJson(env.url('/api/city'), { auto: true })
    assert.equal(autoRes.status, 200)
    const auto = await autoRes.json()
    assert.deepEqual(auto.location, HK_LOCATION)
    assert.equal(auto.location.source, 'auto')
    assert.equal(auto.weather.label, '晴')
    assert.deepEqual(env.upstream.calls.slice(3).map((call) => call.host), ['ipwho.is', 'api.open-meteo.com'])

    // The dedicated endpoint behaves identically and accepts an empty body.
    const dedicated = await fetch(env.url('/api/location/auto'), { method: 'POST' })
    assert.equal(dedicated.status, 200)
    const dedicatedState = await dedicated.json()
    assert.deepEqual(dedicatedState.location, HK_LOCATION)
    assert.equal((await readFile(path.join(env.home, 'dsh-tree', 'state.json'), 'utf8')).includes('"selection": "auto"'), true)

    // Invalid payloads are rejected without touching upstream or state.
    const callsBefore = env.upstream.calls.length
    for (const payload of [{}, { auto: false }, { city: null }, { auto: 'yes' }, [], '"text"', 'null']) {
      const res = await postJson(env.url('/api/city'), payload)
      await assertError(res, 400, 'invalid_body')
    }
    await assertError(await postJson(env.url('/api/city'), { city: { name: '无坐标' } }), 400, 'invalid_city')
    await assertError(await postJson(env.url('/api/city'), '{oops'), 400, 'invalid_json')
    assert.equal(env.upstream.calls.length, callsBefore, 'invalid city requests never hit upstream')
    const unchanged = await (await fetch(env.url('/api/state'))).json()
    assert.deepEqual(unchanged.location, HK_LOCATION)
    assert.deepEqual(unchanged.preferences, initial.preferences)

    const wrongMethod = await fetch(env.url('/api/city'))
    await assertError(wrongMethod, 405, 'method_not_allowed')
    assert.equal(wrongMethod.headers.get('allow'), 'POST')
    await assertError(await fetch(env.url('/api/location/auto')), 405, 'method_not_allowed')
  } finally {
    await env.close()
  }
})

test('POST /api/refresh forces a weather refresh without redoing IP location; GET is 405', async () => {
  const env = await setupApi()
  try {
    await fetch(env.url('/api/state'))
    assert.equal(env.upstream.calls.length, 2)
    env.clock.advance(MINUTE)
    env.upstream.config.wmoCode = 71 // 小雪
    env.upstream.config.openMeteoTemperature = -2.5

    const res = await fetch(env.url('/api/refresh'), { method: 'POST' })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const state = await res.json()
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 2)
    assert.equal(env.upstream.countHost('ipwho.is'), 1)
    assert.equal(state.weather.kind, 'snow')
    assert.equal(state.weather.label, '小雪')
    assert.equal(state.weather.temperature, -2.5)
    assert.equal(state.weather.fetchedAt, NOW0 + MINUTE)
    assert.equal(state.weather.stale, false)
    assert.equal(state.resolvedScene, 'snow')
    assert.equal(state.nextRefreshAt, NOW0 + MINUTE + 15 * MINUTE)

    // A non-empty but arbitrary body is drained and ignored for refresh.
    const again = await fetch(env.url('/api/refresh'), { method: 'POST', body: 'anything' })
    assert.equal(again.status, 200)
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 3)

    const wrongMethod = await fetch(env.url('/api/refresh'))
    await assertError(wrongMethod, 405, 'method_not_allowed')
    assert.equal(wrongMethod.headers.get('allow'), 'POST')
    assert.equal(env.upstream.countHost('api.open-meteo.com'), 3)
  } finally {
    await env.close()
  }
})

test('unknown routes and paths outside the mount return JSON 404 without touching the service', async () => {
  const env = await setupApi()
  try {
    const paths = [
      '/', // origin root, not the mount
      '/dsh-tree', // the bare mount has no handler
      '/dsh-tree/',
      '/dsh-treeish/api/state',
      '/dsh-tree/api/nope',
      '/dsh-tree/api',
      '/dsh-tree/nope',
      '/dsh-tree/assets',
      '/dsh-tree/assets/missing.webp',
      '/dsh-tree/assets/a/b/c.webp',
    ]
    for (const suffix of paths) {
      const res = await fetch(env.origin + suffix)
      assert.equal(res.status, 404, suffix)
      assert.equal(res.headers.get('content-type'), 'application/json; charset=utf-8', suffix)
      assert.equal(res.headers.get('cache-control'), 'no-store', suffix)
      const body = await res.json()
      assert.equal(body.error.code, 'not_found', suffix)
      assert.equal(typeof body.error.message, 'string')
    }
    assert.equal(env.upstream.calls.length, 0)

    await assertError(await fetch(env.url('/api/state'), { method: 'POST' }), 405, 'method_not_allowed')
    await assertError(await fetch(env.url('/api/refresh'), { method: 'DELETE' }), 405, 'method_not_allowed')
    assert.equal(env.upstream.calls.length, 0)
  } finally {
    await env.close()
  }
})

test('request bodies over 16 KiB are rejected with 413 for Content-Length and chunked uploads; exactly 16 KiB is accepted', async () => {
  const env = await setupApi()
  try {
    // 1) Declared Content-Length above the cap: rejected before the body is read.
    const early = await rawRequest({
      port: env.port,
      method: 'POST',
      path: `${BASE_PATH}/api/preferences`,
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(MAX_BODY_BYTES + 1) },
      flushOnly: true,
    })
    assert.equal(early.status, 413)
    assert.equal(JSON.parse(early.body).error.code, 'payload_too_large')
    assert.equal(early.headers['content-type'], 'application/json; charset=utf-8')

    // 2) Chunked body without Content-Length: counted as it streams.
    const chunked = await rawRequest({
      port: env.port,
      method: 'POST',
      path: `${BASE_PATH}/api/preferences`,
      headers: { 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' },
      body: [' '.repeat(9000), ' '.repeat(9000)],
    })
    assert.equal(chunked.status, 413)
    assert.equal(JSON.parse(chunked.body).error.code, 'payload_too_large')
    assert.equal(env.upstream.calls.length, 0, 'oversized requests never reach the service')

    // 3) Exactly at the cap is valid: pad a real patch with trailing JSON whitespace.
    const patch = JSON.stringify({ scene: 'night', follow: false })
    const exactBody = patch + ' '.repeat(MAX_BODY_BYTES - patch.length)
    assert.equal(Buffer.byteLength(exactBody), MAX_BODY_BYTES)
    const accepted = await fetch(env.url('/api/preferences'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: exactBody,
    })
    assert.equal(accepted.status, 200)
    assert.equal((await accepted.json()).resolvedScene, 'night')
    assert.equal(env.upstream.calls.length, 0)

    // 4) One byte over the cap through fetch → 413.
    const overByOne = await fetch(env.url('/api/preferences'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: patch + ' '.repeat(MAX_BODY_BYTES - patch.length + 1),
    })
    await assertError(overByOne, 413, 'payload_too_large')

    // The server is still healthy and the accepted patch persisted.
    const state = await (await fetch(env.url('/api/state'))).json()
    assert.deepEqual(state.preferences, { follow: false, scene: 'night', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
    assert.equal(state.resolvedScene, 'night')
    assert.equal(env.upstream.calls.length, 2)
  } finally {
    await env.close()
  }
})

test('service exceptions become JSON errors without leaking internals, and aborted uploads do not crash the server', async () => {
  const calls = { getState: 0, updatePreferences: 0, searchCities: 0, chooseCity: 0, refresh: 0, useAutoLocation: 0 }
  const stub = {
    async getState() {
      calls.getState += 1
      return { ok: true, count: calls.getState }
    },
    async updatePreferences() {
      calls.updatePreferences += 1
      throw new WeatherServiceError('请求过于频繁', { status: 429, code: 'rate_limited' })
    },
    async searchCities(q) {
      calls.searchCities += 1
      return { results: [{ q }] }
    },
    async chooseCity() {
      calls.chooseCity += 1
      throw new Error('secret internal detail: db password at /etc/secret')
    },
    async refresh() {
      calls.refresh += 1
      return { ok: true, refreshed: true }
    },
    async useAutoLocation() {
      calls.useAutoLocation += 1
      throw new WeatherServiceError('未指定状态码', { status: 999, code: 'odd_error' })
    },
  }
  const logger = captureLogger()
  const handler = createRequestHandler({ service: stub, assetsDir: path.join(tmpdir(), 'no-such-assets-xyz'), logger })
  const { server, port, origin } = await startServer(handler)
  const base = origin + BASE_PATH
  try {
    const first = await fetch(`${base}/api/state`)
    assert.equal(first.status, 200)
    assert.deepEqual(await first.json(), { ok: true, count: 1 })

    // WeatherServiceError keeps its status/code/message.
    const limited = await postJson(`${base}/api/preferences`, {})
    const limitedError = await assertError(limited, 429, 'rate_limited')
    assert.equal(limitedError.message, '请求过于频繁')

    // Unknown errors are logged but never exposed to the client.
    const crash = await postJson(`${base}/api/city`, { city: {} })
    const crashError = await assertError(crash, 500, 'internal_error')
    assert.equal(crashError.message, '服务器内部错误')
    assert.equal(JSON.stringify(crashError).includes('secret'), false)
    assert.equal(crashError.message.includes('/etc/secret'), false)
    assert.equal(logger.entries.length, 1)
    assert.equal(logger.entries[0].level, 'error')
    assert.match(logger.entries[0].message, /secret internal detail/)

    // An out-of-range status on a service error falls back to 400.
    const odd = await fetch(`${base}/api/location/auto`, { method: 'POST' })
    await assertError(odd, 400, 'odd_error')

    // The server keeps serving after both kinds of failure.
    const search = await fetch(`${base}/api/search?q=abc`)
    assert.equal(search.status, 200)
    assert.deepEqual(await search.json(), { results: [{ q: 'abc' }] })
    const refresh = await fetch(`${base}/api/refresh`, { method: 'POST' })
    assert.equal(refresh.status, 200)
    assert.deepEqual(await refresh.json(), { ok: true, refreshed: true })

    // A client that aborts mid-upload must not crash the process or invoke the service.
    const updatesBeforeAbort = calls.updatePreferences
    await new Promise((resolve) => {
      const req = http.request({
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: `${BASE_PATH}/api/preferences`,
        headers: { 'Content-Type': 'application/json', 'Content-Length': '1000' },
      })
      req.on('error', () => {})
      req.on('response', (res) => res.resume())
      req.write('{"follow":')
      setTimeout(() => {
        req.destroy()
        resolve()
      }, 20)
    })
    await new Promise((resolve) => setTimeout(resolve, 50))
    assert.equal(calls.updatePreferences, updatesBeforeAbort, 'an aborted body never reaches updatePreferences')

    const afterAbort = await fetch(`${base}/api/state`)
    assert.equal(afterAbort.status, 200)
    assert.deepEqual(await afterAbort.json(), { ok: true, count: 2 })
  } finally {
    await stop(server)
  }
})

// ---------------------------------------------------------------------------
// Static plugin artwork
// ---------------------------------------------------------------------------

const WEBP_BYTES = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])

async function setupAssets(stubService = { getState: async () => ({ ok: true }) }) {
  const root = await mkdtemp(path.join(tmpdir(), 'dsh-weather-assets-'))
  const assetsDir = path.join(root, 'assets')
  const outsideDir = path.join(root, 'outside')
  await mkdir(path.join(assetsDir, 'nested'), { recursive: true })
  await mkdir(path.join(assetsDir, 'folder.webp'), { recursive: true })
  await mkdir(outsideDir, { recursive: true })
  await writeFile(path.join(assetsDir, 'maple.webp'), WEBP_BYTES)
  await writeFile(path.join(assetsDir, 'UPPER.WEBP'), WEBP_BYTES)
  await writeFile(path.join(assetsDir, 'nested', '图 标.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]))
  await writeFile(path.join(assetsDir, 'nested', 'photo.JPG'), Buffer.from([0xff, 0xd8, 0xff, 0xe0]))
  await writeFile(path.join(assetsDir, 'nested', 'pic.gif'), Buffer.from('GIF89a'))
  await writeFile(path.join(assetsDir, 'art.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
  await writeFile(path.join(assetsDir, '.hidden.webp'), WEBP_BYTES)
  await writeFile(path.join(assetsDir, 'manifest.json'), '{"name":"dsh-tree"}')
  await writeFile(path.join(assetsDir, 'notes.txt'), 'private notes')
  await writeFile(path.join(outsideDir, 'secret.webp'), 'OUTSIDE SECRET')
  await writeFile(path.join(outsideDir, 'secret.txt'), 'OUTSIDE SECRET')
  await symlink('../outside/secret.webp', path.join(assetsDir, 'leak.webp'))
  await symlink('../outside', path.join(assetsDir, 'leakdir'))
  await symlink('maple.webp', path.join(assetsDir, 'alias.webp'))
  const handler = createRequestHandler({ service: stubService, assetsDir, logger: silentLogger })
  const { server, port, origin } = await startServer(handler)
  return {
    root,
    assetsDir,
    outsideDir,
    server,
    port,
    origin,
    url(suffix) {
      return `${origin}${BASE_PATH}${suffix}`
    },
    async close() {
      await stop(server)
      await rm(root, { recursive: true, force: true })
    },
  }
}

test('GET and HEAD under /assets serve artwork with revalidatable cache headers and correct content types', async () => {
  const env = await setupAssets()
  try {
    const res = await fetch(env.url('/assets/maple.webp?v=3'))
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'image/webp')
    assert.equal(res.headers.get('cache-control'), 'public, max-age=3600, must-revalidate')
    assert.equal(res.headers.get('cache-control'), ASSET_CACHE_CONTROL)
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(res.headers.get('content-length'), String(WEBP_BYTES.length))
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), WEBP_BYTES)

    const head = await fetch(env.url('/assets/maple.webp'), { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(head.headers.get('content-type'), 'image/webp')
    assert.equal(head.headers.get('content-length'), String(WEBP_BYTES.length))
    assert.equal(head.headers.get('cache-control'), ASSET_CACHE_CONTROL)
    assert.equal(await head.text(), '')

    const cases = [
      ['/assets/nested/%E5%9B%BE%20%E6%A0%87.png', 'image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])],
      ['/assets/nested/photo.JPG', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0])],
      ['/assets/nested/pic.gif', 'image/gif', Buffer.from('GIF89a')],
      ['/assets/art.svg', 'image/svg+xml', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
      ['/assets/UPPER.WEBP', 'image/webp', WEBP_BYTES],
      ['/assets/alias.webp', 'image/webp', WEBP_BYTES], // symlink that stays inside the artwork root
    ]
    for (const [suffix, type, expected] of cases) {
      const response = await fetch(env.url(suffix))
      assert.equal(response.status, 200, suffix)
      assert.equal(response.headers.get('content-type'), type, suffix)
      assert.equal(response.headers.get('cache-control'), ASSET_CACHE_CONTROL, suffix)
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected, suffix)
    }

    // Only image files are served: JSON manifests, text, dotfiles and directories are 404.
    for (const suffix of [
      '/assets/manifest.json',
      '/assets/notes.txt',
      '/assets/.hidden.webp',
      '/assets/folder.webp',
      '/assets/folder.webp/',
      '/assets/',
      '/assets',
      '/assets/nested',
    ]) {
      const missing = await fetch(env.url(suffix))
      assert.equal(missing.status, 404, suffix)
      assert.equal(missing.headers.get('content-type'), 'application/json; charset=utf-8', suffix)
      const body = await missing.json()
      assert.equal(body.error.code, 'not_found', suffix)
    }

    const headHidden = await fetch(env.url('/assets/.hidden.webp'), { method: 'HEAD' })
    assert.equal(headHidden.status, 404)
    assert.equal(await headHidden.text(), '')

    const wrongMethod = await fetch(env.url('/assets/maple.webp'), { method: 'POST' })
    await assertError(wrongMethod, 405, 'method_not_allowed')
    assert.equal(wrongMethod.headers.get('allow'), 'GET, HEAD')
  } finally {
    await env.close()
  }
})

test('asset paths reject traversal, encoded traversal, null bytes, backslashes, malformed escapes and symlink escapes', async () => {
  const env = await setupAssets()
  try {
    // Sanity: a direct file is served, so the 404s below are caused by the guards.
    const ok = await rawRequest({ port: env.port, path: `${BASE_PATH}/assets/maple.webp` })
    assert.equal(ok.status, 200)
    assert.equal(ok.headers['content-type'], 'image/webp')

    const attacks = [
      '/assets/../outside/secret.webp',
      '/assets/../outside/secret.txt',
      '/assets/%2e%2e/outside/secret.webp',
      '/assets/..%2foutside%2fsecret.webp',
      '/assets/%2e%2e%2foutside%2fsecret.webp',
      '/assets/nested/..%2f..%2foutside%2fsecret.webp',
      '/assets/nested/%2e%2e/%2e%2e/outside/secret.webp',
      '/assets/%2e%2e%2f%2e%2e%2fetc%2fpasswd.webp',
      '/assets/..%5coutside%5csecret.webp',
      '/assets/..%5c..%5coutside%5csecret.webp',
      '/assets/%2fetc%2fpasswd.webp',
      '/assets/%2foutside%2fsecret.webp',
      '/assets/%00maple.webp',
      '/assets/maple.webp%00.png',
      '/assets/%E0%A4%A.webp',
      '/assets/%252e%252e/outside/secret.webp',
      '/assets//maple.webp',
      '/assets/leak.webp',
      '/assets/leakdir/secret.webp',
      '/assets/leakdir/secret.txt',
    ]
    for (const attack of attacks) {
      const res = await rawRequest({ port: env.port, path: `${BASE_PATH}${attack}` })
      assert.equal(res.status, 404, attack)
      assert.equal(res.headers['content-type'], 'application/json; charset=utf-8', attack)
      assert.equal(res.headers['cache-control'], 'no-store', attack)
      assert.equal(JSON.parse(res.body).error.code, 'not_found', attack)
      assert.equal(res.body.includes('OUTSIDE'), false, attack)
      assert.equal(res.body.includes('root:'), false, attack)
    }

    // A plain `.` segment is normalized by URL parsing to the same in-root file;
    // it is not traversal and may be served normally.
    const dotSegment = await rawRequest({ port: env.port, path: `${BASE_PATH}/assets/./maple.webp` })
    assert.equal(dotSegment.status, 200)

    // Ordinary requests still work after the hostile ones.
    const stillOk = await fetch(env.url('/assets/maple.webp'))
    assert.equal(stillOk.status, 200)
    assert.deepEqual(Buffer.from(await stillOk.arrayBuffer()), WEBP_BYTES)
  } finally {
    await env.close()
  }
})

test('a missing artwork directory yields 404 for assets while the API keeps working', async () => {
  const stub = { getState: async () => ({ ok: true, mode: 'stub' }) }
  const handler = createRequestHandler({
    service: stub,
    assetsDir: path.join(tmpdir(), 'dsh-weather-definitely-missing-assets'),
    logger: silentLogger,
  })
  const { server, origin } = await startServer(handler)
  try {
    const asset = await fetch(`${origin}${BASE_PATH}/assets/maple.webp`)
    await assertError(asset, 404, 'not_found')
    const api = await fetch(`${origin}${BASE_PATH}/api/state`)
    assert.equal(api.status, 200)
    assert.deepEqual(await api.json(), { ok: true, mode: 'stub' })
  } finally {
    await stop(server)
  }
})

// ---------------------------------------------------------------------------
// DSH Host plugin wiring
// ---------------------------------------------------------------------------

test('registerRoutes registers one unauthenticated-default prefix route at /dsh-tree and the handler serves API + assets', async () => {
  const home = await makeHome()
  const assetsDir = await mkdtemp(path.join(tmpdir(), 'dsh-weather-wire-assets-'))
  await writeFile(path.join(assetsDir, 'art.svg'), '<svg/>')
  const upstream = createUpstream()
  const routes = []
  let disposed = 0
  const ctx = {
    webServer: {
      register(route) {
        routes.push(route)
        return () => {
          disposed += 1
        }
      },
    },
  }
  let server
  try {
    const dispose = registerRoutes(ctx, {
      homeDir: home,
      assetsDir,
      fetchImpl: upstream.fetchImpl,
      now: createClock().now,
      logger: silentLogger,
    })
    assert.equal(routes.length, 1)
    const route = routes[0]
    assert.equal(route.kind, 'prefix')
    assert.equal(route.path, '/dsh-tree')
    assert.equal(route.path, BASE_PATH)
    assert.equal(typeof route.handler, 'function')
    assert.equal(Object.hasOwn(route, 'auth'), false, 'DSH default route auth must not be overridden')
    assert.deepEqual(Object.keys(route).sort(), ['handler', 'kind', 'path'])
    assert.equal(typeof dispose, 'function')
    assert.equal(upstream.calls.length, 0, 'registering the route never performs a network request')

    const started = await startServer(route.handler)
    server = started.server
    assert.equal(disposed, 0)

    const stateRes = await fetch(`${started.origin}/dsh-tree/api/state`)
    assert.equal(stateRes.status, 200)
    assert.equal(stateRes.headers.get('cache-control'), 'no-store')
    const state = await stateRes.json()
    assert.equal(state.location.name, 'Hong Kong')
    assert.equal(state.weather.label, '晴')
    assert.deepEqual(upstream.calls.map((call) => call.host), ['ipwho.is', 'api.open-meteo.com'])

    const assetRes = await fetch(`${started.origin}/dsh-tree/assets/art.svg`)
    assert.equal(assetRes.status, 200)
    assert.equal(assetRes.headers.get('content-type'), 'image/svg+xml')
    assert.equal(await assetRes.text(), '<svg/>')

    const prefixMismatch = await fetch(`${started.origin}/other/api/state`)
    assert.equal(prefixMismatch.status, 404)

    dispose()
    assert.equal(disposed, 1)
  } finally {
    if (server) await stop(server)
    await rm(home, { recursive: true, force: true })
    await rm(assetsDir, { recursive: true, force: true })
  }
})

test('apply() registers inside ctx.effect exactly once, depends on webServer, and cleans up via the effect disposer', async () => {
  assert.deepEqual(inject, ['webServer'])
  assert.equal(typeof apply, 'function')
  const home = await makeHome()
  const originalHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const effects = []
  const routes = []
  let disposed = 0
  const ctx = {
    effect(callback, label) {
      const cleanup = callback()
      effects.push({ label, cleanup })
      return cleanup
    },
    webServer: {
      register(route) {
        routes.push(route)
        return () => {
          disposed += 1
        }
      },
    },
  }
  try {
    const result = apply(ctx)
    assert.equal(result, undefined)
    assert.equal(effects.length, 1)
    assert.equal(effects[0].label, 'dsh-tree: routes')
    assert.equal(typeof effects[0].cleanup, 'function')
    assert.equal(routes.length, 1)
    assert.equal(routes[0].kind, 'prefix')
    assert.equal(routes[0].path, '/dsh-tree')
    assert.equal(Object.hasOwn(routes[0], 'auth'), false)
    assert.equal(typeof routes[0].handler, 'function')
    assert.equal(disposed, 0)
    assert.deepEqual(await readdir(home), [], 'apply performs no I/O at registration time')

    effects[0].cleanup()
    assert.equal(disposed, 1, 'running the effect disposer unregisters the route')
    assert.equal(routes.length, 1)
  } finally {
    if (originalHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = originalHome
    await rm(home, { recursive: true, force: true })
  }
})

test('registerRoutes honours a custom mount base and rejects invalid bases before registering', async () => {
  assert.equal(normalizeBase(), '/dsh-tree')
  assert.equal(normalizeBase('/x/y/'), '/x/y')
  assert.equal(normalizeBase('/x/y///'), '/x/y')
  assert.equal(normalizeBase('/a'), '/a')
  for (const bad of ['/', '///', '', 'relative/path', null, 42]) {
    assert.throws(() => normalizeBase(bad), TypeError, String(bad))
  }
  assert.equal(normalizeBase(undefined), '/dsh-tree')

  const home = await makeHome()
  const assetsDir = await mkdtemp(path.join(tmpdir(), 'dsh-weather-base-assets-'))
  const gif = Buffer.from('GIF89a-weather')
  await writeFile(path.join(assetsDir, 'pic.gif'), gif)
  const upstream = createUpstream()
  const routes = []
  let disposed = 0
  const ctx = {
    webServer: {
      register(route) {
        routes.push(route)
        return () => {
          disposed += 1
        }
      },
    },
  }
  let server
  try {
    for (const bad of ['/', 'relative']) {
      assert.throws(
        () => registerRoutes(ctx, { base: bad, homeDir: home, assetsDir, fetchImpl: upstream.fetchImpl, logger: silentLogger }),
        TypeError,
      )
    }
    assert.equal(routes.length, 0, 'invalid bases never register a route')

    const dispose = registerRoutes(ctx, {
      base: '/custom/root//',
      homeDir: home,
      assetsDir,
      fetchImpl: upstream.fetchImpl,
      logger: silentLogger,
    })
    assert.equal(routes.length, 1)
    assert.equal(routes[0].path, '/custom/root')
    assert.equal(routes[0].kind, 'prefix')
    assert.equal(typeof routes[0].handler, 'function')
    assert.equal(upstream.calls.length, 0)

    const started = await startServer(routes[0].handler)
    server = started.server
    const stateRes = await fetch(`${started.origin}/custom/root/api/state`)
    assert.equal(stateRes.status, 200)
    assert.equal((await stateRes.json()).location.name, 'Hong Kong')
    const assetRes = await fetch(`${started.origin}/custom/root/assets/pic.gif`)
    assert.equal(assetRes.status, 200)
    assert.equal(assetRes.headers.get('content-type'), 'image/gif')
    assert.equal(assetRes.headers.get('cache-control'), 'public, max-age=3600, must-revalidate')
    assert.deepEqual(Buffer.from(await assetRes.arrayBuffer()), gif)
    const defaultBase = await fetch(`${started.origin}/dsh-tree/api/state`)
    assert.equal(defaultBase.status, 404)
    dispose()
    assert.equal(disposed, 1)
  } finally {
    if (server) await stop(server)
    await rm(home, { recursive: true, force: true })
    await rm(assetsDir, { recursive: true, force: true })
  }
})

test('resolveHomeDir prefers a non-blank DSH_HOME and otherwise falls back to ~/.dsh', () => {
  assert.equal(resolveHomeDir({ DSH_HOME: '/tmp/custom-dsh-home' }), '/tmp/custom-dsh-home')
  assert.equal(resolveHomeDir({ DSH_HOME: '  /tmp/trimmed-dsh  ' }), '/tmp/trimmed-dsh')
  assert.equal(resolveHomeDir({ DSH_HOME: '' }), path.join(os.homedir(), '.dsh'))
  assert.equal(resolveHomeDir({ DSH_HOME: '   ' }), path.join(os.homedir(), '.dsh'))
  assert.equal(resolveHomeDir({}), path.join(os.homedir(), '.dsh'))
  assert.equal(DEFAULT_ASSETS_DIR, path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/plugin'))
  assert.equal(MAX_BODY_BYTES, 16 * 1024)
})
