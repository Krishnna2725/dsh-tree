import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CLOCK_FALLBACK,
  DEFAULT_PREFERENCES,
  FONTS,
  SCENES,
  SUNRISE_WINDOW,
  SUNSET_WINDOW,
  TREES,
  resolveScene,
} from '../../src/plugin/host/scene.js'

const MIN = 60_000
const SUNRISE = Date.UTC(2026, 11, 18, 0, 0) // 08:00 in UTC+8
const SUNSET = SUNRISE + 9 * 60 * MIN // 17:00 local → 9h of daylight
const SUN = { sunrise: SUNRISE, sunset: SUNSET }

const evalAt = (now, extra = {}) =>
  resolveScene({ preferences: { follow: true, scene: 'clear' }, weather: null, sun: SUN, now, timezone: 'Asia/Shanghai', ...extra })

test('default preferences and scene vocabulary are what the state contract promises', () => {
  assert.deepEqual({ ...DEFAULT_PREFERENCES }, { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' })
  assert.deepEqual([...SCENES], ['clear', 'rain', 'snow', 'dusk', 'night'])
  assert.deepEqual([...TREES], ['maple', 'bamboo'])
  assert.deepEqual([...FONTS], ['default', 'serif', 'kai', 'custom'])
})

test('follow=false returns exactly preferences.scene regardless of weather, sun or time', () => {
  for (const scene of SCENES) {
    const input = {
      preferences: { follow: false, scene },
      weather: { kind: 'snow' },
      sun: SUN,
      now: SUNRISE - 2 * 60 * MIN,
      timezone: 'Asia/Shanghai',
    }
    assert.equal(resolveScene(input), scene)
  }
  // invalid manual scene falls back to clear, never throws
  assert.equal(resolveScene({ preferences: { follow: false, scene: 'storm' }, weather: { kind: 'rain' }, now: 0 }), 'clear')
})

test('rain and snow override sun/time while follow is on', () => {
  const midnight = SUNRISE - 3 * 60 * MIN
  assert.equal(evalAt(midnight, { weather: { kind: 'rain' } }), 'rain')
  assert.equal(evalAt(midnight, { weather: { kind: 'snow' } }), 'snow')
  assert.equal(evalAt(SUNRISE - 20 * MIN, { weather: { kind: 'rain' } }), 'rain')
  assert.equal(evalAt(SUNSET, { weather: { kind: 'snow' } }), 'snow')
  // clear weather (or no weather) falls through to the light rules
  assert.equal(evalAt(SUNRISE - 20 * MIN, { weather: { kind: 'clear' } }), 'dusk')
  assert.equal(evalAt(midnight, { weather: { kind: 'clear' } }), 'night')
  assert.equal(evalAt(midnight, { weather: null }), 'night')
  // an unknown weather kind never forces a scene
  assert.equal(evalAt(SUNRISE + 60 * MIN, { weather: { kind: 'fog' } }), 'clear')
})

test('sunrise window is [sunrise−25min, sunrise+40min)', () => {
  const start = SUNRISE - SUNRISE_WINDOW.beforeMs
  const end = SUNRISE + SUNRISE_WINDOW.afterMs
  assert.equal(start, SUNRISE - 25 * MIN)
  assert.equal(end, SUNRISE + 40 * MIN)
  assert.equal(evalAt(start - 1), 'night')
  assert.equal(evalAt(start), 'dusk')
  assert.equal(evalAt(SUNRISE - 1), 'dusk')
  assert.equal(evalAt(SUNRISE), 'dusk')
  assert.equal(evalAt(SUNRISE + 1), 'dusk')
  assert.equal(evalAt(end - 1), 'dusk')
  assert.equal(evalAt(end), 'clear')
})

test('sunset window is [sunset−35min, sunset+35min)', () => {
  const start = SUNSET - SUNSET_WINDOW.beforeMs
  const end = SUNSET + SUNSET_WINDOW.afterMs
  assert.equal(start, SUNSET - 35 * MIN)
  assert.equal(end, SUNSET + 35 * MIN)
  assert.equal(evalAt(start - 1), 'clear')
  assert.equal(evalAt(start), 'dusk')
  assert.equal(evalAt(SUNSET - 1), 'dusk')
  assert.equal(evalAt(SUNSET), 'dusk')
  assert.equal(evalAt(SUNSET + 1), 'dusk')
  assert.equal(evalAt(end - 1), 'dusk')
  assert.equal(evalAt(end), 'night')
  assert.equal(evalAt(end + 1), 'night')
})

test('daylight between the windows is clear and deep night is night', () => {
  assert.equal(evalAt(SUNRISE + 40 * MIN), 'clear')
  assert.equal(evalAt(SUNRISE + 2 * 60 * MIN), 'clear')
  assert.equal(evalAt(SUNSET - 35 * MIN - 1), 'clear')
  assert.equal(evalAt(SUNSET + 35 * MIN + 60 * MIN), 'night')
  assert.equal(evalAt(SUNRISE - 25 * MIN - 60 * MIN), 'night')
})

test('overlapping sunrise and sunset windows during a very short day still resolve to dusk', () => {
  const shortSun = { sunrise: SUNRISE, sunset: SUNRISE + 50 * MIN }
  // sunrise window [S−25, S+40), sunset window [S+15, S+85) → union [S−25, S+85)
  assert.equal(evalAt(SUNRISE - 25 * MIN, { sun: shortSun }), 'dusk')
  assert.equal(evalAt(SUNRISE + 20 * MIN, { sun: shortSun }), 'dusk')
  assert.equal(evalAt(SUNRISE + 40 * MIN, { sun: shortSun }), 'dusk')
  assert.equal(evalAt(SUNRISE + 60 * MIN, { sun: shortSun }), 'dusk')
  assert.equal(evalAt(SUNRISE + 84 * MIN, { sun: shortSun }), 'dusk')
  assert.equal(evalAt(SUNRISE + 85 * MIN, { sun: shortSun }), 'night')
  assert.equal(evalAt(SUNRISE - 25 * MIN - 1, { sun: shortSun }), 'night')
})

test('missing or unusable sun falls back to the local clock in the given timezone', () => {
  // Shanghai is UTC+8 in December. Build instants from local wall times.
  const shanghai = (hour, minute = 0) => Date.UTC(2026, 11, 18, hour - 8, minute)
  const cases = [
    [0, 0, 'night'],
    [4, 59, 'night'],
    [5, 0, 'dusk'],
    [7, 59, 'dusk'],
    [8, 0, 'clear'],
    [12, 0, 'clear'],
    [16, 59, 'clear'],
    [17, 0, 'dusk'],
    [19, 59, 'dusk'],
    [20, 0, 'night'],
    [23, 59, 'night'],
  ]
  for (const badSun of [null, undefined, {}, { sunrise: Number.NaN, sunset: Number.NaN }, { sunrise: SUNSET, sunset: SUNRISE }]) {
    for (const [hour, minute, expected] of cases) {
      const now = shanghai(hour, minute)
      const actual = resolveScene({ preferences: { follow: true, scene: 'clear' }, weather: null, sun: badSun, now, timezone: 'Asia/Shanghai' })
      assert.equal(actual, expected, `sun=${JSON.stringify(badSun)} local ${hour}:${String(minute).padStart(2, '0')}`)
    }
  }
  assert.deepEqual(
    CLOCK_FALLBACK.map((band) => [band.from, band.to, band.scene]),
    [
      [300, 480, 'dusk'],
      [480, 1020, 'clear'],
      [1020, 1200, 'dusk'],
    ],
  )
})

test('clock fallback honours other timezones and weather still wins there', () => {
  // New York in December is UTC−5. 18:00 local = 23:00 UTC.
  const nyEvening = Date.UTC(2026, 11, 18, 23, 0)
  const base = { preferences: { follow: true }, weather: null, sun: null, now: nyEvening, timezone: 'America/New_York' }
  assert.equal(resolveScene(base), 'dusk')
  assert.equal(resolveScene({ ...base, weather: { kind: 'snow' } }), 'snow')
  // 12:00 local in New York = 17:00 UTC → clear
  assert.equal(resolveScene({ ...base, now: Date.UTC(2026, 11, 18, 17, 0) }), 'clear')
})

test('without a valid timezone the clock fallback still returns a scene (host local clock)', () => {
  const now = Date.UTC(2026, 11, 18, 4, 0)
  const result = resolveScene({ preferences: { follow: true, scene: 'clear' }, weather: null, sun: null, now, timezone: 'Not/AZone' })
  assert.ok(SCENES.includes(result))
})

test('showTree, tree, font, and customFont have no influence on scene resolution', () => {
  for (const showTree of [true, false]) {
    for (const tree of TREES) {
      assert.equal(
        evalAt(SUNSET, { preferences: { follow: true, scene: 'night', showTree, tree, font: 'kai', customFont: 'Songti SC' }, weather: { kind: 'clear' } }),
        'dusk',
      )
      assert.equal(
        evalAt(SUNRISE + 2 * 60 * MIN, { preferences: { follow: true, scene: 'night', showTree, tree, font: 'custom', customFont: 'KaiTi' }, weather: { kind: 'rain' } }),
        'rain',
      )
    }
  }
})
