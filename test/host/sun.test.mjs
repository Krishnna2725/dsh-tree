import test from 'node:test'
import assert from 'node:assert/strict'

import { computeSunTimes, getSolarTimes } from '../../src/plugin/host/sun.js'
import {
  getLocalDateParts,
  getLocalMinutesOfDay,
  getTimeZoneOffsetMs,
  isValidTimeZone,
  zonedDateTimeToEpoch,
} from '../../src/plugin/host/time.js'

const MIN = 60_000
const utc = (iso) => Date.parse(iso)
const close = (actual, expected, label) => {
  assert.ok(Number.isFinite(actual), `${label}: expected finite epoch, got ${actual}`)
  const deltaMin = Math.abs(actual - expected) / MIN
  assert.ok(deltaMin <= 5, `${label}: off by ${deltaMin.toFixed(2)} min (actual ${new Date(actual).toISOString()}, reference ${new Date(expected).toISOString()})`)
}

// Reference instants from https://api.sunrise-sunset.org/json?formatted=0
// (UTC ISO, fetched 2026-12-18). The SunCalc-style algorithm used here lands
// within ~1.2–1.5 minutes of that service for all of these.
const SUN_REFERENCE = [
  { name: 'Shanghai winter', lat: 31.2304, lon: 121.4737, tz: 'Asia/Shanghai', localNoon: utc('2026-12-18T04:00:00Z'), sunrise: utc('2026-12-17T22:46:51Z'), sunset: utc('2026-12-18T08:54:18Z') },
  { name: 'Beijing winter', lat: 39.9042, lon: 116.4074, tz: 'Asia/Shanghai', localNoon: utc('2026-12-18T04:00:00Z'), sunrise: utc('2026-12-17T23:30:23Z'), sunset: utc('2026-12-18T08:51:11Z') },
  { name: 'London winter', lat: 51.5074, lon: -0.1278, tz: 'Europe/London', localNoon: utc('2026-12-18T12:00:00Z'), sunrise: utc('2026-12-18T08:01:50Z'), sunset: utc('2026-12-18T15:52:20Z') },
  { name: 'Sydney summer', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney', localNoon: utc('2026-12-18T01:00:00Z'), sunrise: utc('2026-12-17T18:39:22Z'), sunset: utc('2026-12-18T09:03:42Z') },
  { name: 'Shanghai summer solstice', lat: 31.2304, lon: 121.4737, tz: 'Asia/Shanghai', localNoon: utc('2026-06-21T04:00:00Z'), sunrise: utc('2026-06-20T20:50:30Z'), sunset: utc('2026-06-21T11:01:20Z') },
  { name: 'London summer solstice', lat: 51.5074, lon: -0.1278, tz: 'Europe/London', localNoon: utc('2026-06-21T11:00:00Z'), sunrise: utc('2026-06-21T03:43:04Z'), sunset: utc('2026-06-21T20:21:36Z') },
]

test('sunrise/sunset match published reference times within 5 minutes', () => {
  for (const ref of SUN_REFERENCE) {
    const result = computeSunTimes({ latitude: ref.lat, longitude: ref.lon, timezone: ref.tz }, ref.localNoon)
    assert.ok(result, `${ref.name}: expected sun times`)
    assert.equal(typeof result.sunrise, 'number')
    assert.equal(typeof result.sunset, 'number')
    assert.ok(result.sunrise < result.sunset, `${ref.name}: sunrise before sunset`)
    close(result.sunrise, ref.sunrise, `${ref.name} sunrise`)
    close(result.sunset, ref.sunset, `${ref.name} sunset`)
  }
})

test('getSolarTimes is the dependency-free core returning Date values', () => {
  const times = getSolarTimes(new Date(utc('2026-12-18T04:00:00Z')), 31.2304, 121.4737)
  assert.ok(times.sunrise instanceof Date)
  assert.ok(times.sunset instanceof Date)
  close(times.sunrise.getTime(), utc('2026-12-17T22:46:51Z'), 'core sunrise')
  close(times.sunset.getTime(), utc('2026-12-18T08:54:18Z'), 'core sunset')
})

test('computeSunTimes resolves the local calendar day at the location, not the UTC day', () => {
  const shanghai = { latitude: 31.2304, longitude: 121.4737, timezone: 'Asia/Shanghai' }
  const earlyMorning = computeSunTimes(shanghai, utc('2026-12-18T00:30:00Z')) // 08:30 local Dec 18
  const lateEvening = computeSunTimes(shanghai, utc('2026-12-18T15:30:00Z')) // 23:30 local Dec 18
  const previousEvening = computeSunTimes(shanghai, utc('2026-12-17T15:30:00Z')) // 23:30 local Dec 17
  assert.ok(earlyMorning && lateEvening && previousEvening)
  assert.deepEqual(earlyMorning, lateEvening, 'same local day → identical sun times')
  assert.notDeepEqual(earlyMorning, previousEvening, 'different local day → different sun times')
  assert.deepEqual(getLocalDateParts(earlyMorning.sunrise, shanghai.timezone), { year: 2026, month: 12, day: 18 })
  assert.deepEqual(getLocalDateParts(earlyMorning.sunset, shanghai.timezone), { year: 2026, month: 12, day: 18 })
  assert.deepEqual(getLocalDateParts(previousEvening.sunrise, shanghai.timezone), { year: 2026, month: 12, day: 17 })

  // Sydney is UTC+11 in December: local Dec 18 starts at 13:00Z on Dec 17.
  const sydney = { latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney' }
  const justAfterLocalMidnight = computeSunTimes(sydney, utc('2026-12-17T13:30:00Z')) // Dec 18 00:30 AEDT
  const lateAfternoon = computeSunTimes(sydney, utc('2026-12-18T05:00:00Z')) // Dec 18 16:00 AEDT
  assert.ok(justAfterLocalMidnight && lateAfternoon)
  assert.deepEqual(justAfterLocalMidnight, lateAfternoon)
  assert.deepEqual(getLocalDateParts(justAfterLocalMidnight.sunrise, sydney.timezone), { year: 2026, month: 12, day: 18 })
  assert.deepEqual(getLocalDateParts(justAfterLocalMidnight.sunset, sydney.timezone), { year: 2026, month: 12, day: 18 })
  // ...and its sunrise is on Dec 17 in UTC, which a naive UTC-day calculation would miss.
  assert.deepEqual(getLocalDateParts(justAfterLocalMidnight.sunrise, 'UTC'), { year: 2026, month: 12, day: 17 })
})

test('polar day/night and invalid inputs return null instead of NaN or nonsense epochs', () => {
  const longyearbyen = { latitude: 78.2232, longitude: 15.6267, timezone: 'Arctic/Longyearbyen' }
  assert.equal(computeSunTimes(longyearbyen, utc('2026-12-18T11:00:00Z')), null, 'polar night')
  assert.equal(computeSunTimes(longyearbyen, utc('2026-06-21T11:00:00Z')), null, 'midnight sun')
  const tromso = { latitude: 69.6492, longitude: 18.9553, timezone: 'Europe/Oslo' }
  assert.equal(computeSunTimes(tromso, utc('2026-12-18T11:00:00Z')), null, 'polar night at 69.6°N')
  assert.equal(computeSunTimes(null, 0), null)
  assert.equal(computeSunTimes({ latitude: 31.2, longitude: 121.4 }, 0), null)
  assert.equal(computeSunTimes({ latitude: 31.2, longitude: 121.4, timezone: 'Not/AZone' }, 0), null)
  assert.equal(computeSunTimes({ latitude: Number.NaN, longitude: 121.4, timezone: 'Asia/Shanghai' }, 0), null)
  assert.equal(computeSunTimes({ latitude: 91, longitude: 121.4, timezone: 'Asia/Shanghai' }, 0), null)
  assert.equal(computeSunTimes({ latitude: 31.2, longitude: 181, timezone: 'Asia/Shanghai' }, 0), null)
  assert.equal(computeSunTimes({ latitude: 31.2, longitude: 121.4, timezone: 'Asia/Shanghai' }, Number.NaN), null)
  // Equator is always valid.
  const quito = computeSunTimes({ latitude: 0, longitude: -78.5, timezone: 'America/Guayaquil' }, utc('2026-12-18T17:00:00Z'))
  assert.ok(quito && quito.sunrise < quito.sunset)
})

test('timezone helpers: validity', () => {
  for (const good of ['Asia/Shanghai', 'Asia/Hong_Kong', 'UTC', 'Europe/London', 'America/New_York', 'Australia/Sydney', 'Asia/Kolkata', 'Asia/Kathmandu', 'Arctic/Longyearbyen']) {
    assert.equal(isValidTimeZone(good), true, good)
  }
  for (const bad of ['Not/AZone', '', '   ', null, undefined, 42, 'Asia/Shanghai ']) {
    assert.equal(isValidTimeZone(bad), false, String(bad))
  }
})

test('local date/time helpers convert correctly across UTC day boundaries', () => {
  const instant = utc('2026-12-17T17:00:00Z')
  assert.deepEqual(getLocalDateParts(instant, 'Asia/Shanghai'), { year: 2026, month: 12, day: 18 })
  assert.equal(getLocalMinutesOfDay(instant, 'Asia/Shanghai'), 60) // 01:00
  assert.deepEqual(getLocalDateParts(instant, 'UTC'), { year: 2026, month: 12, day: 17 })
  assert.equal(getLocalMinutesOfDay(instant, 'UTC'), 17 * 60)
  assert.deepEqual(getLocalDateParts(instant, 'America/New_York'), { year: 2026, month: 12, day: 17 })
  assert.equal(getLocalMinutesOfDay(instant, 'America/New_York'), 12 * 60) // 12:00 EST
  // Midnight boundaries
  assert.deepEqual(getLocalDateParts(utc('2026-12-17T16:00:00Z'), 'Asia/Shanghai'), { year: 2026, month: 12, day: 18 })
  assert.equal(getLocalMinutesOfDay(utc('2026-12-17T16:00:00Z'), 'Asia/Shanghai'), 0)
  assert.deepEqual(getLocalDateParts(utc('2026-12-18T13:00:00Z'), 'Australia/Sydney'), { year: 2026, month: 12, day: 19 })
  assert.equal(getLocalMinutesOfDay(utc('2026-12-18T13:00:00Z'), 'Australia/Sydney'), 0)
  assert.equal(getLocalMinutesOfDay(utc('2026-12-18T15:59:00Z'), 'Asia/Shanghai'), 23 * 60 + 59)
  // No timezone → host local clock
  const local = new Date(instant)
  assert.deepEqual(getLocalDateParts(instant), { year: local.getFullYear(), month: local.getMonth() + 1, day: local.getDate() })
  assert.equal(getLocalMinutesOfDay(instant), local.getHours() * 60 + local.getMinutes())
})

test('timezone offsets include standard, DST and fractional-hour zones', () => {
  assert.equal(getTimeZoneOffsetMs('Asia/Shanghai', utc('2026-01-15T12:00:00Z')), 28800000)
  assert.equal(getTimeZoneOffsetMs('Asia/Shanghai', utc('2026-07-15T12:00:00Z')), 28800000)
  assert.equal(getTimeZoneOffsetMs('Europe/London', utc('2026-01-15T12:00:00Z')), 0)
  assert.equal(getTimeZoneOffsetMs('Europe/London', utc('2026-07-15T12:00:00Z')), 3600000)
  assert.equal(getTimeZoneOffsetMs('America/New_York', utc('2026-01-15T12:00:00Z')), -18000000)
  assert.equal(getTimeZoneOffsetMs('America/New_York', utc('2026-07-15T12:00:00Z')), -14400000)
  assert.equal(getTimeZoneOffsetMs('Asia/Kolkata', utc('2026-12-18T12:00:00Z')), 19800000)
  assert.equal(getTimeZoneOffsetMs('Asia/Kathmandu', utc('2026-12-18T12:00:00Z')), 20700000)
  // Sub-second instants must not leak milliseconds into the offset.
  assert.equal(getTimeZoneOffsetMs('Asia/Shanghai', utc('2026-12-18T12:00:00Z') + 750), 28800000)
})

test('zonedDateTimeToEpoch converts wall-clock time in ordinary and fractional zones', () => {
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 12, day: 18, hour: 1, minute: 0 }, 'Asia/Shanghai'), utc('2026-12-17T17:00:00Z'))
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 12, day: 18, hour: 9, minute: 0 }, 'Asia/Shanghai'), utc('2026-12-18T01:00:00Z'))
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 7, day: 15, hour: 12, minute: 0 }, 'Europe/London'), utc('2026-07-15T11:00:00Z'))
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 1, day: 15, hour: 12, minute: 0 }, 'Europe/London'), utc('2026-01-15T12:00:00Z'))
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 7, day: 15, hour: 12, minute: 0 }, 'America/New_York'), utc('2026-07-15T16:00:00Z'))
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 12, day: 18, hour: 12, minute: 0, second: 5 }, 'Asia/Kolkata'), utc('2026-12-18T06:30:05Z'))
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 12, day: 18, hour: 12, minute: 0 }, 'Asia/Kathmandu'), utc('2026-12-18T06:15:00Z'))
  // Defaults for omitted time fields are zero.
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 12, day: 18 }, 'Asia/Shanghai'), utc('2026-12-17T16:00:00Z'))
})

test('DST transitions: earlier occurrence for overlaps, after-gap instant for gaps', () => {
  // Europe/London falls back on 2026-10-25 (02:00 BST → 01:00 GMT). 01:30 happens twice.
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 10, day: 25, hour: 1, minute: 30 }, 'Europe/London'), utc('2026-10-25T00:30:00Z'))
  // America/New_York falls back on 2026-11-01. 01:30 happens twice (05:30Z EDT / 06:30Z EST).
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 11, day: 1, hour: 1, minute: 30 }, 'America/New_York'), utc('2026-11-01T05:30:00Z'))
  // Europe/London springs forward 2026-03-29 (01:00 GMT → 02:00 BST): 01:30 does not exist → 01:30Z = 02:30 BST.
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 3, day: 29, hour: 1, minute: 30 }, 'Europe/London'), utc('2026-03-29T01:30:00Z'))
  // America/New_York springs forward 2026-03-08 (02:00 EST → 03:00 EDT): 02:30 → 03:30 EDT = 07:30Z.
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 3, day: 8, hour: 2, minute: 30 }, 'America/New_York'), utc('2026-03-08T07:30:00Z'))
  // Australia/Sydney falls back 2026-04-05 (03:00 AEDT → 02:00 AEST): 02:30 → earlier 15:30Z Apr 4.
  assert.equal(zonedDateTimeToEpoch({ year: 2026, month: 4, day: 5, hour: 2, minute: 30 }, 'Australia/Sydney'), utc('2026-04-04T15:30:00Z'))
})

test('zonedDateTimeToEpoch round-trips local wall-clock fields', () => {
  const zones = ['Asia/Shanghai', 'Europe/London', 'America/New_York', 'Australia/Sydney', 'Asia/Kolkata']
  const instants = [
    utc('2026-12-18T01:30:00Z'),
    utc('2026-12-18T13:00:00Z'),
    utc('2026-12-17T16:00:00Z'),
    utc('2026-12-18T23:59:00Z'),
    utc('2026-07-18T02:15:00Z'),
    utc('2026-07-18T15:45:00Z'),
  ]
  for (const tz of zones) {
    for (const instant of instants) {
      const date = getLocalDateParts(instant, tz)
      const minutes = getLocalMinutesOfDay(instant, tz)
      const epoch = zonedDateTimeToEpoch({ ...date, hour: Math.floor(minutes / 60), minute: minutes % 60 }, tz)
      assert.equal(epoch, instant, `${tz} @ ${new Date(instant).toISOString()}`)
    }
  }
})
