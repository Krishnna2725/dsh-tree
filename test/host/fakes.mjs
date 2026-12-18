/**
 * Shared offline fixtures and a fake upstream for host tests.
 *
 * The payload shapes mirror the real provider responses recorded while
 * implementing the host layer (see src/plugin/host/README.md); no test ever
 * touches the network.
 */

export const SECOND = 1000
export const MINUTE = 60 * SECOND
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

/** 2026-12-18 09:30 in Asia/Shanghai and Asia/Hong_Kong (01:30 UTC). */
export const NOW0 = Date.UTC(2026, 11, 18, 1, 30, 0)

export const IPWHO_HK = {
  ip: '43.251.24.132',
  success: true,
  country: 'Hong Kong',
  country_code: 'HK',
  region: 'Hong Kong',
  city: 'Hong Kong',
  latitude: 22.2783173,
  longitude: 114.1746856,
  timezone: { id: 'Asia/Hong_Kong', abbr: 'HKT', offset: 28800, utc: '+08:00' },
}

export const IPWHO_CN = {
  ip: '203.0.113.10',
  success: true,
  country: 'China',
  country_code: 'CN',
  region: '上海市',
  city: '上海',
  latitude: 31.2304,
  longitude: 121.4737,
  timezone: { id: 'Asia/Shanghai', abbr: 'CST', offset: 28800, utc: '+08:00' },
}

export const IPSB_HK = {
  city: 'Kowloon Bay',
  region: 'Kwun Tong District',
  country: 'Hong Kong',
  country_code: 'HK',
  latitude: 22.2578,
  longitude: 114.1657,
  timezone: 'Asia/Hong_Kong',
}

export const IPINFO_HK = {
  ip: '43.251.24.132',
  city: 'Hong Kong',
  region: 'Hong Kong',
  country: 'HK',
  loc: '22.2783,114.1747',
  timezone: 'Asia/Hong_Kong',
}

export const GEO_SHANGHAI = {
  id: 1796236,
  name: '上海',
  latitude: 31.22222,
  longitude: 121.45806,
  country_code: 'CN',
  timezone: 'Asia/Shanghai',
  country: '中国',
  admin1: '上海市',
}

export const GEO_BEIJING = {
  id: 1816670,
  name: '北京',
  latitude: 39.9075,
  longitude: 116.39723,
  country_code: 'CN',
  timezone: 'Asia/Shanghai',
  country: '中国',
  admin1: '北京市',
}

export const GEO_LONDON = {
  id: 2643743,
  name: 'London',
  latitude: 51.5074,
  longitude: -0.1278,
  country_code: 'GB',
  timezone: 'Europe/London',
  country: '英国',
  admin1: '英格兰',
}

export const GEO_NEW_YORK = {
  id: 5128581,
  name: 'New York',
  latitude: 40.71427,
  longitude: -74.00597,
  country_code: 'US',
  timezone: 'America/New_York',
  country: '美国',
  admin1: '纽约州',
}

/** Recorded toy1.weather.com.cn search body shape: a parenthesized JSON array. */
export const CHINA_SEARCH_BODY =
  '([{"ref":"101020100~shanghai~上海~Shanghai~上海~Shanghai~21~200000~SH~上海"},' +
  '{"ref":"101010100~beijing~北京~Beijing~北京~Beijing~11~100000~BJ~北京"}])'

export const silentLogger = { warn() {}, error() {}, log() {} }

/** A controllable clock: tests advance it explicitly. */
export function createClock(start = NOW0) {
  let current = start
  return {
    now: () => current,
    advance(ms) {
      current += ms
      return current
    },
    set(value) {
      current = value
    },
    get value() {
      return current
    },
  }
}

export function okJson(value, status = 200) {
  const body = typeof value === 'string' ? value : JSON.stringify(value)
  return new Response(body, { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

/**
 * Create a mutable fake upstream. Flip `upstream.config.*` between calls to
 * simulate outages or changing weather.
 *
 * Hosts:
 *   ipwho.is · api.ip.sb · ipinfo.io · geocoding-api.open-meteo.com
 *   toy1.weather.com.cn · d1.weather.com.cn · api.open-meteo.com
 */
export function createUpstream(overrides = {}) {
  const config = {
    ipMode: 'HK',
    ipwhoFail: false,
    ipwhoBody: null,
    ipSbBody: null,
    ipinfoBody: null,
    geocodeFail: false,
    geocodeBody: null,
    geocodeResults: [GEO_SHANGHAI, GEO_BEIJING, GEO_LONDON],
    chinaSearchFail: false,
    chinaSearchBody: CHINA_SEARCH_BODY,
    chinaFail: false,
    cnWeather: '晴',
    cnWeatherCode: 'd00',
    cnTemp: '5.7',
    cnTime: '09:00',
    cnCityName: '上海',
    openMeteoFail: false,
    wmoCode: 0,
    openMeteoTemperature: 12.3,
    openMeteoTime: '2026-12-18T09:30',
    utcOffsetSeconds: 28800,
    ...overrides,
  }
  const calls = []

  async function fetchImpl(input, init = {}) {
    const url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url)
    const call = {
      url: url.toString(),
      host: url.hostname,
      pathname: url.pathname,
      params: url.searchParams,
      init,
      headers: { ...(init.headers ?? {}) },
    }
    calls.push(call)
    switch (url.hostname) {
      case 'ipwho.is': {
        if (config.ipwhoFail) throw new TypeError('fetch failed: ipwho.is offline')
        return okJson(config.ipwhoBody ?? (config.ipMode === 'CN' ? IPWHO_CN : IPWHO_HK))
      }
      case 'api.ip.sb': {
        if (config.ipSbBody === null) throw new TypeError('fetch failed: api.ip.sb offline')
        return okJson(config.ipSbBody)
      }
      case 'ipinfo.io': {
        if (config.ipinfoBody === null) throw new TypeError('fetch failed: ipinfo.io offline')
        return okJson(config.ipinfoBody)
      }
      case 'geocoding-api.open-meteo.com': {
        if (config.geocodeFail) throw new TypeError('fetch failed: geocoding offline')
        return okJson(config.geocodeBody ?? { results: config.geocodeResults })
      }
      case 'toy1.weather.com.cn': {
        if (config.chinaSearchFail) throw new Error('fetch failed: toy1 offline')
        return okJson(config.chinaSearchBody)
      }
      case 'd1.weather.com.cn': {
        if (config.chinaFail) throw new Error('fetch failed: d1 offline')
        const code = url.pathname.match(/\/(\d+)\.html$/)?.[1] ?? ''
        const data = {
          nameen: 'shanghai',
          cityname: config.cnCityName,
          city: code,
          temp: String(config.cnTemp),
          weather: config.cnWeather,
          weathere: 'Sunny',
          weathercode: config.cnWeatherCode,
          time: config.cnTime,
          date: '12月18日',
        }
        return okJson(`var dataSK = ${JSON.stringify(data)};`)
      }
      case 'api.open-meteo.com': {
        if (config.openMeteoFail) throw new TypeError('fetch failed: forecast offline')
        return okJson({
          latitude: Number(url.searchParams.get('latitude')),
          longitude: Number(url.searchParams.get('longitude')),
          utc_offset_seconds: config.utcOffsetSeconds,
          timezone: 'Asia/Shanghai',
          current: {
            time: config.openMeteoTime,
            interval: 900,
            weather_code: config.wmoCode,
            temperature_2m: config.openMeteoTemperature,
            is_day: 1,
          },
        })
      }
      default:
        throw new Error(`fake upstream: unexpected request ${url}`)
    }
  }

  return {
    config,
    calls,
    fetchImpl,
    countHost(host) {
      return calls.filter((call) => call.host === host).length
    },
    callsTo(host) {
      return calls.filter((call) => call.host === host)
    },
  }
}

export function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

export async function waitFor(predicate, { timeoutMs = 2000, intervalMs = 2 } = {}) {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('waitFor timeout')
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }
}
