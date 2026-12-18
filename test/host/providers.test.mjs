import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CHINA_WEATHER_HEADERS,
  IP_PROVIDERS,
  errorMessage,
  fetchChinaWeather,
  fetchChinaWeatherSearch,
  fetchIpLocation,
  fetchOpenMeteoGeocode,
  fetchOpenMeteoWeather,
  fetchWeather,
  isValidChinaCode,
  labelForWmoCode,
  lookupChinaCode,
  mapChinaWeatherKind,
  mapOpenMeteoGeocode,
  mapWmoCode,
  matchChinaEntry,
  normalizeCountryCode,
  parseChinaCurrent,
  parseChinaSearch,
  parseIpSb,
  parseIpWhois,
  parseIpinfo,
  parseOpenMeteoCurrent,
  usesChinaProvider,
} from '../../src/plugin/host/providers.js'

// ---------------------------------------------------------------------------
// Fixtures (captured from the real services on 2026-12-18; no network needed)
// ---------------------------------------------------------------------------

const IPWHO_HK = {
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
const IPWHO_CN = {
  country: 'China',
  country_code: 'CN',
  region: '上海市',
  city: '上海',
  latitude: 31.2304,
  longitude: 121.4737,
  timezone: { id: 'Asia/Shanghai' },
}
const IPSB_HK = {
  city: 'Kowloon Bay',
  region: 'Kwun Tong District',
  country: 'Hong Kong',
  country_code: 'HK',
  latitude: 22.2578,
  longitude: 114.1657,
  timezone: 'Asia/Hong_Kong',
}
const IPINFO_HK = {
  ip: '43.251.24.132',
  city: 'Hong Kong',
  region: 'Hong Kong',
  country: 'HK',
  loc: '22.2783,114.1747',
  timezone: 'Asia/Hong_Kong',
}

const CN_SEARCH_BODY =
  '([{"ref":"101020100~shanghai~上海~Shanghai~上海~Shanghai~21~200000~SH~上海"},' +
  '{"ref":"101010100~beijing~北京~Beijing~北京~Beijing~11~100000~BJ~北京"}])'
const CN_CURRENT_SHANGHAI =
  'var dataSK = {"nameen":"shanghai","cityname":"上海","city":"101020100","temp":"5.7","tempf":"42.3","WD":"东北风","time":"01:00","rain":"0","weather":"晴","weathere":"Sunny","weathercode":"d00","date":"12月18日(星期五)"};'

const GEO_RESPONSE = {
  results: [
    { id: 1796236, name: '上海', latitude: 31.22222, longitude: 121.45806, country_code: 'CN', timezone: 'Asia/Shanghai', country: '中国', admin1: '上海市', population: 22315474 },
    { id: 1816670, name: '北京', latitude: 39.9075, longitude: 116.39723, country_code: 'CN', timezone: 'Asia/Shanghai', country: '中国', admin1: '北京市' },
  ],
}

const OPEN_METEO_RESPONSE = {
  latitude: 31.22222,
  longitude: 121.45806,
  utc_offset_seconds: 28800,
  timezone: 'Asia/Shanghai',
  current: { time: '2026-12-18T09:30', interval: 900, weather_code: 3, temperature_2m: 2.7, is_day: 1 },
}

const HOST_NS = new URL('http://fakes.invalid')

function makeFetch(handler) {
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init })
    const result = await handler(url, init)
    if (result instanceof Error) throw result
    if (typeof result === 'string') return new Response(result, { status: 200 })
    if (result && result.__response) return new Response(result.body, { status: result.status, headers: result.headers })
    return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  return { fetchImpl, calls }
}
const reply = (body, status = 200) => ({ __response: true, body, status })
const hostOf = (url) => new URL(url).host

// ---------------------------------------------------------------------------
// Pure mapping helpers
// ---------------------------------------------------------------------------

test('IP parsers normalize the three provider shapes', () => {
  assert.deepEqual(parseIpWhois(IPWHO_HK), {
    source: 'auto',
    name: 'Hong Kong',
    region: 'Hong Kong',
    country: 'Hong Kong',
    countryCode: 'HK',
    latitude: 22.2783173,
    longitude: 114.1746856,
    timezone: 'Asia/Hong_Kong',
  })
  assert.deepEqual(parseIpSb(IPSB_HK), {
    source: 'auto',
    name: 'Kowloon Bay',
    region: 'Kwun Tong District',
    country: 'Hong Kong',
    countryCode: 'HK',
    latitude: 22.2578,
    longitude: 114.1657,
    timezone: 'Asia/Hong_Kong',
  })
  assert.deepEqual(parseIpinfo(IPINFO_HK), {
    source: 'auto',
    name: 'Hong Kong',
    region: 'Hong Kong',
    countryCode: 'HK',
    latitude: 22.2783,
    longitude: 114.1747,
    timezone: 'Asia/Hong_Kong',
  })
  // ipwho.is accepts a string timezone too; numeric strings coerce
  assert.equal(parseIpWhois({ ...IPWHO_HK, timezone: 'Asia/Hong_Kong', latitude: '22.5' }).latitude, 22.5)
  // country_code is normalized to uppercase, non-2-letter values are dropped
  assert.equal(parseIpWhois(IPWHO_CN).countryCode, 'CN')
  assert.equal(parseIpSb({ ...IPSB_HK, country_code: 'hk' }).countryCode, 'HK')
  assert.equal(parseIpSb({ ...IPSB_HK, country_code: 'Hong Kong' }).countryCode, undefined)
  assert.equal('countryCode' in parseIpSb({ ...IPSB_HK, country_code: 'Hong Kong' }), false)
})

test('IP parsers reject incomplete or invalid payloads instead of inventing coordinates', () => {
  assert.equal(parseIpWhois({ ...IPWHO_HK, success: false }), null)
  assert.equal(parseIpWhois({ ...IPWHO_HK, timezone: undefined }), null)
  assert.equal(parseIpWhois({ ...IPWHO_HK, timezone: { id: 'Not/AZone' } }), null)
  assert.equal(parseIpWhois({ ...IPWHO_HK, latitude: 120 }), null)
  assert.equal(parseIpWhois({ ...IPWHO_HK, longitude: 'east' }), null)
  assert.equal(parseIpWhois({ ...IPWHO_HK, city: '', region: '', country: '' }), null)
  assert.equal(parseIpWhois(null), null)
  assert.equal(parseIpWhois([IPWHO_HK]), null)
  assert.equal(parseIpWhois('<html>blocked</html>'), null)
  assert.equal(parseIpSb({ ...IPSB_HK, timezone: '' }), null)
  assert.equal(parseIpSb({ ...IPSB_HK, latitude: 91 }), null)
  assert.equal(parseIpSb(undefined), null)
  assert.equal(parseIpinfo({ ...IPINFO_HK, city: undefined, region: undefined }), null)
  assert.equal(parseIpinfo({ ...IPINFO_HK, loc: 'north' }), null)
  assert.equal(parseIpinfo({ ...IPINFO_HK, loc: undefined, latitude: 22.3, longitude: 114.2 }).latitude, 22.3)
  assert.equal(parseIpinfo('nope'), null)
})

test('IP parsers apply name fallbacks and accept coordinate extremes', () => {
  assert.equal(parseIpWhois({ ...IPWHO_HK, city: '', region: '香港', country: '中国' }).name, '香港')
  assert.equal(parseIpWhois({ ...IPWHO_HK, city: '', region: '', country: '中国' }).name, '中国')
  assert.equal(parseIpSb({ ...IPSB_HK, city: '', region: 'Kwun Tong District' }).name, 'Kwun Tong District')
  assert.equal(parseIpSb({ ...IPSB_HK, city: '', region: '' }).name, 'Hong Kong')
  assert.equal(parseIpinfo({ ...IPINFO_HK, city: '', region: '香港' }).name, '香港')
  assert.equal(parseIpSb({ ...IPSB_HK, latitude: -90, longitude: 180 }).latitude, -90)
  assert.equal(parseIpSb({ ...IPSB_HK, latitude: 90, longitude: -180 }).longitude, -180)
})

test('tiny value helpers behave defensively', () => {
  assert.equal(errorMessage(new Error('boom')), 'boom')
  assert.equal(errorMessage('plain'), 'plain')
  assert.equal(errorMessage({ message: 42 }), '42')
  assert.equal(normalizeCountryCode(' cn '), 'CN')
  assert.equal(normalizeCountryCode('CHN'), undefined)
  assert.equal(normalizeCountryCode(null), undefined)
  assert.equal(isValidChinaCode('101020100'), true)
  assert.equal(isValidChinaCode(' 101020100 '), true)
  assert.equal(isValidChinaCode('10102'), false)
  assert.equal(isValidChinaCode('1010201001'), true)
  assert.equal(isValidChinaCode('10102010a'), false)
  assert.equal(isValidChinaCode(101020100), false)
  assert.deepEqual([...IP_PROVIDERS.map((p) => p.url)], ['https://ipwho.is/', 'https://api.ip.sb/geoip', 'https://ipinfo.io/json'])
  assert.equal(CHINA_WEATHER_HEADERS.Referer, 'http://www.weather.com.cn/')
  assert.match(CHINA_WEATHER_HEADERS['User-Agent'], /^Mozilla\/5\.0 /)
})

// ---------------------------------------------------------------------------
// IP lookup chain
// ---------------------------------------------------------------------------

test('fetchIpLocation tries providers in order with browser fetch options', async () => {
  const { fetchImpl, calls } = makeFetch(async () => IPWHO_HK)
  const location = await fetchIpLocation(fetchImpl)
  assert.equal(location.name, 'Hong Kong')
  assert.equal(location.source, 'auto')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://ipwho.is/')
  assert.equal(calls[0].init.method, 'GET')
  assert.equal(calls[0].init.redirect, 'follow')
  assert.ok(calls[0].init.signal instanceof AbortSignal)
  assert.equal(typeof calls[0].init.headers['User-Agent'], 'string')
})

test('fetchIpLocation falls through offline/HTTP/invalid providers and keeps the first valid fix', async () => {
  const scenarios = [
    {
      label: 'first offline, second invalid payload, third valid',
      handler: (url) => {
        const host = hostOf(url)
        if (host === 'ipwho.is') return new Error('getaddrinfo ENOTFOUND ipwho.is')
        if (host === 'api.ip.sb') return '<html>challenge</html>'
        return IPINFO_HK
      },
      expected: ['ipwho.is', 'api.ip.sb', 'ipinfo.io'],
      name: 'Hong Kong',
    },
    {
      label: 'first HTTP 500, second valid',
      handler: (url) => (hostOf(url) === 'ipwho.is' ? reply('oops', 500) : IPSB_HK),
      expected: ['ipwho.is', 'api.ip.sb'],
      name: 'Kowloon Bay',
    },
    {
      label: 'first success:false, second offline, third valid',
      handler: (url) => {
        const host = hostOf(url)
        if (host === 'ipwho.is') return { success: false, message: 'reserved range' }
        if (host === 'api.ip.sb') return new Error('timeout')
        return IPINFO_HK
      },
      expected: ['ipwho.is', 'api.ip.sb', 'ipinfo.io'],
      name: 'Hong Kong',
    },
  ]
  for (const scenario of scenarios) {
    const { fetchImpl, calls } = makeFetch(scenario.handler)
    const location = await fetchIpLocation(fetchImpl)
    assert.equal(location.name, scenario.name, scenario.label)
    assert.equal(location.source, 'auto', scenario.label)
    assert.deepEqual(calls.map((c) => hostOf(c.url)), scenario.expected, scenario.label)
    assert.deepEqual(calls.map((c) => new URL(c.url).pathname), scenario.expected.map((h) => new URL(IP_PROVIDERS.find((p) => new URL(p.url).host === h).url).pathname))
  }
})

test('fetchIpLocation throws IP_LOCATION_FAILED after every provider fails, with all causes listed', async () => {
  const { fetchImpl, calls } = makeFetch(async (url) => {
    if (hostOf(url) === 'ipinfo.io') return new Error('socket hang up')
    return { success: false, latitude: 'none' }
  })
  await assert.rejects(
    () => fetchIpLocation(fetchImpl),
    (error) => {
      assert.equal(error.code, 'IP_LOCATION_FAILED')
      assert.match(error.message, /^IP geolocation failed/)
      assert.match(error.message, /ipwho\.is: unusable payload/)
      assert.match(error.message, /api\.ip\.sb: unusable payload/)
      assert.match(error.message, /ipinfo\.io: ipinfo\.io request failed: socket hang up/)
      return true
    },
  )
  assert.equal(calls.length, 3)
})

test('fetchIpLocation does not start when its signal is already aborted', async () => {
  const { fetchImpl, calls } = makeFetch(async () => IPWHO_HK)
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(() => fetchIpLocation(fetchImpl, { signal: controller.signal }), /IP geolocation failed/)
  assert.equal(calls.length, 0)
})

// ---------------------------------------------------------------------------
// Open-Meteo geocoding
// ---------------------------------------------------------------------------

test('mapOpenMeteoGeocode maps candidates and drops malformed or duplicate rows', () => {
  const cities = mapOpenMeteoGeocode(GEO_RESPONSE)
  assert.deepEqual(cities, [
    { id: 'om:1796236', name: '上海', region: '上海市', country: '中国', countryCode: 'CN', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' },
    { id: 'om:1816670', name: '北京', region: '北京市', country: '中国', countryCode: 'CN', latitude: 39.9075, longitude: 116.39723, timezone: 'Asia/Shanghai' },
  ])
  assert.deepEqual(mapOpenMeteoGeocode({ results: 'nope' }), [])
  assert.deepEqual(mapOpenMeteoGeocode(null), [])
  assert.deepEqual(mapOpenMeteoGeocode({}), [])
  assert.deepEqual(mapOpenMeteoGeocode({ results: [null, 'x'] }), [])
})

test('mapOpenMeteoGeocode handles optional fields, numeric strings, coordinate fallback ids and dedupe', () => {
  const cities = mapOpenMeteoGeocode({
    results: [
      { latitude: '31.5', longitude: '121.5', name: 'A', timezone: 'Asia/Shanghai' },
      { latitude: 31.5, longitude: 121.5, name: 'A duplicate', timezone: 'Asia/Shanghai' },
      { id: '', name: 'B', latitude: 0, longitude: 0, timezone: 'UTC', country_code: 'us', admin1: '', country: '' },
      { id: 1796236, name: 'C', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai', country_code: 'CHN' },
      { id: 7, name: 'D', latitude: 10, longitude: 10, timezone: 'Not/AZone' },
      { id: 8, name: '', latitude: 10, longitude: 10, timezone: 'UTC' },
      { id: 9, name: 'E', latitude: 10, longitude: 10 },
      { id: 10, name: 'F', latitude: 91, longitude: 10, timezone: 'UTC' },
      { name: 'G', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris', country_code: 'FR' },
    ],
  })
  assert.deepEqual(cities, [
    { id: 'om:31.5000,121.5000', name: 'A', latitude: 31.5, longitude: 121.5, timezone: 'Asia/Shanghai' },
    { id: 'om:0.0000,0.0000', name: 'B', countryCode: 'US', latitude: 0, longitude: 0, timezone: 'UTC' },
    { id: 'om:1796236', name: 'C', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' },
    { id: 'om:48.8566,2.3522', name: 'G', countryCode: 'FR', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris' },
  ])
  // countryCode is only kept for two-letter codes; here 'B' keeps US, C drops CHN.
  const byName = Object.fromEntries(cities.map((c) => [c.name, c]))
  assert.equal(byName.B.countryCode, 'US')
  assert.equal('countryCode' in byName.C, false)
  assert.equal('region' in byName.B, false)
  assert.equal('country' in byName.B, false)
  assert.equal(byName.D, undefined)
  assert.equal(byName.E, undefined)
  assert.equal(byName.F, undefined)
})

test('fetchOpenMeteoGeocode builds the documented zh search URL and parses results', async () => {
  const { fetchImpl, calls } = makeFetch(async () => GEO_RESPONSE)
  const cities = await fetchOpenMeteoGeocode(fetchImpl, 'New York', { count: 5 })
  assert.equal(cities.length, 2)
  assert.equal(calls.length, 1)
  const url = new URL(calls[0].url)
  assert.equal(url.origin + url.pathname, 'https://geocoding-api.open-meteo.com/v1/search')
  assert.equal(url.searchParams.get('name'), 'New York')
  assert.equal(url.searchParams.get('count'), '5')
  assert.equal(url.searchParams.get('language'), 'zh')
  assert.equal(url.searchParams.get('format'), 'json')
  assert.equal(calls[0].init.headers.Accept, 'application/json')
})

test('fetchOpenMeteoGeocode surfaces HTTP and JSON failures as errors', async () => {
  const http = makeFetch(async () => reply('upstream down', 503))
  await assert.rejects(() => fetchOpenMeteoGeocode(http.fetchImpl, '上海'), /geocoding-api\.open-meteo\.com responded with HTTP 503/)
  const badJson = makeFetch(async () => '<html>rate limited</html>')
  await assert.rejects(() => fetchOpenMeteoGeocode(badJson.fetchImpl, '上海'), /not valid JSON/)
  const offline = makeFetch(async () => new Error('connect ECONNREFUSED'))
  await assert.rejects(() => fetchOpenMeteoGeocode(offline.fetchImpl, '上海'), /geocoding-api\.open-meteo\.com request failed/)
})

// ---------------------------------------------------------------------------
// China Weather search + matching
// ---------------------------------------------------------------------------

test('parseChinaSearch accepts the parenthesized JS-like payload and extracts ref fields', () => {
  const entries = parseChinaSearch(CN_SEARCH_BODY)
  assert.deepEqual(entries, [
    { code: '101020100', pinyin: 'shanghai', name: '上海', nameEn: 'Shanghai', province: '上海' },
    { code: '101010100', pinyin: 'beijing', name: '北京', nameEn: 'Beijing', province: '北京' },
  ])
})

test('parseChinaSearch handles plain arrays, empty results, wrappers and malformed rows', () => {
  const ref = '101071201~chaoyang~朝阳~Chaoyang~朝阳~Chaoyang~21~122000~CY~辽宁'
  const plain = parseChinaSearch(JSON.stringify([{ ref }, { ref: 'bad' }, { ref: '10102010x~x~名字' }, { nope: true }, 'str', null]))
  assert.deepEqual(plain, [{ code: '101071201', pinyin: 'chaoyang', name: '朝阳', nameEn: 'Chaoyang', province: '辽宁' }])
  assert.deepEqual(parseChinaSearch('([])'), [])
  assert.deepEqual(parseChinaSearch('[]'), [])
  assert.deepEqual(parseChinaSearch('   '), [])
  assert.deepEqual(parseChinaSearch(''), [])
  assert.deepEqual(parseChinaSearch('upstream error'), [])
  assert.deepEqual(parseChinaSearch(null), [])
  assert.deepEqual(parseChinaSearch(42), [])
  // Fewer than 10 tilde fields → missing text fields become empty strings
  assert.deepEqual(parseChinaSearch('[{"ref":"101020100"}]'), [
    { code: '101020100', pinyin: '', name: '', nameEn: '', province: '' },
  ])
  // Leading/extra text around the array is ignored by locating [ … ]
  assert.deepEqual(parseChinaSearch('var city = ' + JSON.stringify([{ ref }]) + ';'), [
    { code: '101071201', pinyin: 'chaoyang', name: '朝阳', nameEn: 'Chaoyang', province: '辽宁' },
  ])
})

const CHAOYANG_ENTRIES = parseChinaSearch(
  JSON.stringify([
    { ref: '101010300~chaoyang~朝阳~Chaoyang~朝阳~Chaoyang~1~100020~CY~北京' },
    { ref: '101071201~chaoyang~朝阳~Chaoyang~朝阳~Chaoyang~21~122000~CY~辽宁' },
  ]),
)

test('matchChinaEntry matches by Chinese name, English name or pinyin and disambiguates by province', () => {
  assert.equal(matchChinaEntry(parseChinaSearch(CN_SEARCH_BODY), { name: '上海' }).code, '101020100')
  assert.equal(matchChinaEntry(parseChinaSearch(CN_SEARCH_BODY), { name: 'Shanghai' }).code, '101020100')
  assert.equal(matchChinaEntry(parseChinaSearch(CN_SEARCH_BODY), { name: ' shanghai ' }).code, '101020100')
  assert.equal(matchChinaEntry(parseChinaSearch(CN_SEARCH_BODY), { name: '上海市' }).code, '101020100')
  assert.equal(matchChinaEntry(parseChinaSearch(CN_SEARCH_BODY), { name: '北京市' }).code, '101010100')
  // Duplicate city names: the region/province matching the candidate wins.
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '朝阳', region: '辽宁' }).code, '101071201')
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '朝阳', region: '辽宁省' }).code, '101071201')
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '朝阳', region: '北京' }).code, '101010300')
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '朝阳', region: '北京市' }).code, '101010300')
  // Ambiguous without a region → first entry. Unknown region → first entry.
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '朝阳' }).code, '101010300')
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '朝阳', region: '广东' }).code, '101010300')
  // Different name with matching province does not match.
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '沈阳', region: '辽宁' }), null)
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, { name: '' }), null)
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, {}), null)
  assert.equal(matchChinaEntry(CHAOYANG_ENTRIES, null), null)
  assert.equal(matchChinaEntry([], { name: '上海' }), null)
  assert.equal(matchChinaEntry(null, { name: '上海' }), null)
  // English names are compared regardless of case and spacing.
  const newYork = parseChinaSearch(JSON.stringify([{ ref: '401110101~New York~纽约~New York~纽约~United States of America~null~null~ny~美国' }]))
  assert.equal(matchChinaEntry(newYork, { name: 'new york' }).code, '401110101')
  assert.equal(matchChinaEntry(newYork, { name: '纽约' }).code, '401110101')
})

test('fetchChinaWeatherSearch / lookupChinaCode use browser-like headers and degrade to null', async () => {
  const ok = makeFetch(async () => CN_SEARCH_BODY)
  const entries = await fetchChinaWeatherSearch(ok.fetchImpl, '上海')
  assert.equal(entries.length, 2)
  const url = new URL(ok.calls[0].url)
  assert.equal(url.origin + url.pathname, 'https://toy1.weather.com.cn/search')
  assert.equal(url.searchParams.get('cityname'), '上海')
  assert.equal(ok.calls[0].init.headers.Referer, 'http://www.weather.com.cn/')
  assert.match(ok.calls[0].init.headers['User-Agent'], /Mozilla\/5\.0/)

  const code = await lookupChinaCode(ok.fetchImpl, { name: '北京', region: '北京' })
  assert.equal(code, '101010100')

  const offline = makeFetch(async () => new Error('toy1 unreachable'))
  assert.equal(await lookupChinaCode(offline.fetchImpl, { name: '上海' }), null)
  const serverError = makeFetch(async () => reply('busy', 502))
  assert.equal(await lookupChinaCode(serverError.fetchImpl, { name: '上海' }), null)
  const notFound = makeFetch(async () => '([])')
  assert.equal(await lookupChinaCode(notFound.fetchImpl, { name: 'Atlantis' }), null)
  assert.equal(await lookupChinaCode(ok.fetchImpl, { name: '   ' }), null)
  assert.equal(await lookupChinaCode(ok.fetchImpl, null), null)
  assert.equal(await lookupChinaCode(ok.fetchImpl, '上海'), '101020100')
})

// ---------------------------------------------------------------------------
// China Weather current conditions
// ---------------------------------------------------------------------------

test('mapChinaWeatherKind follows text-first rules (雪 → snow, 雨/雷 → rain, else clear)', () => {
  const cases = [
    ['晴', 'clear'],
    ['多云', 'clear'],
    ['阴', 'clear'],
    ['雾', 'clear'],
    ['霾', 'clear'],
    ['小雨', 'rain'],
    ['中雨', 'rain'],
    ['雷阵雨', 'rain'],
    ['雷阵雨伴有冰雹', 'rain'],
    ['雷暴', 'rain'],
    ['冻雨', 'rain'],
    ['小雪', 'snow'],
    ['中雪', 'snow'],
    ['大雪', 'snow'],
    ['暴雪', 'snow'],
    ['雨夹雪', 'snow'], // 雪 wins when both appear
    ['雨转雪', 'snow'],
    ['雪转雨', 'snow'],
  ]
  for (const [text, expected] of cases) {
    assert.equal(mapChinaWeatherKind(text, 'd99'), expected, `${text} should map to ${expected}`)
  }
  assert.equal(mapChinaWeatherKind('  ', 'd00'), 'clear')
})

test('mapChinaWeatherKind consults icon digits only when the text is empty', () => {
  assert.equal(mapChinaWeatherKind('', 'd00'), 'clear')
  assert.equal(mapChinaWeatherKind('', 'd03'), 'rain')
  assert.equal(mapChinaWeatherKind('', 'd08'), 'rain')
  assert.equal(mapChinaWeatherKind('', 'd13'), 'snow')
  assert.equal(mapChinaWeatherKind('', 'd17'), 'snow')
  assert.equal(mapChinaWeatherKind('', 'd26'), 'snow')
  assert.equal(mapChinaWeatherKind('', 'd28'), 'snow')
  assert.equal(mapChinaWeatherKind('', 'd19'), 'rain')
  assert.equal(mapChinaWeatherKind('', 'd25'), 'rain')
  assert.equal(mapChinaWeatherKind('', 'd01'), 'clear')
  assert.equal(mapChinaWeatherKind('', 'd18'), 'clear')
  assert.equal(mapChinaWeatherKind('', 13), 'snow')
  assert.equal(mapChinaWeatherKind('', 3), 'rain')
  assert.equal(mapChinaWeatherKind('', 25), 'rain')
  assert.equal(mapChinaWeatherKind('', 'p13'), 'snow')
  assert.equal(mapChinaWeatherKind('', ''), 'clear')
  assert.equal(mapChinaWeatherKind('', null), 'clear')
  assert.equal(mapChinaWeatherKind('', { numeric: 13 }), 'clear')
  assert.equal(mapChinaWeatherKind(undefined, undefined), 'clear')
  // A non-empty text wins over a contradicting code.
  assert.equal(mapChinaWeatherKind('晴', 'd13'), 'clear')
  assert.equal(mapChinaWeatherKind('雷阵雨', 'd00'), 'rain')
  assert.equal(mapChinaWeatherKind('小雪', 'd03'), 'snow')
})

test('parseChinaCurrent parses the real dataSK wrapper into a weather partial', () => {
  const nowMs = Date.UTC(2026, 11, 17, 17, 30) // 2026-12-18 01:30 Asia/Shanghai
  const weather = parseChinaCurrent(CN_CURRENT_SHANGHAI, { nowMs, timezone: 'Asia/Shanghai' })
  assert.deepEqual(weather, {
    kind: 'clear',
    label: '晴',
    temperature: 5.7,
    observedAt: Date.UTC(2026, 11, 17, 17, 0), // 01:00 local
    provider: 'cn',
  })
  // Rain/snow comes from the Chinese weather text.
  assert.equal(parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"weather":"晴"', '"weather":"小雨"'), { nowMs }).kind, 'rain')
  assert.equal(parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"weather":"晴"', '"weather":"中雪"'), { nowMs }).label, '中雪')
  assert.equal(parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"weather":"晴"', '"weather":"小雪"'), { nowMs }).kind, 'snow')
  assert.equal(parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"weather":"晴"', '"weather":"雷阵雨"'), { nowMs }).kind, 'rain')
})

test('parseChinaCurrent anchors HH:MM to the local date and rolls back a day just after midnight', () => {
  // Local 00:10 on Dec 18; a station still reporting 23:40 means Dec 17 23:40 local.
  const justAfterMidnight = Date.UTC(2026, 11, 17, 16, 10)
  const rolled = parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"time":"01:00"', '"time":"23:40"'), { nowMs: justAfterMidnight })
  assert.equal(rolled.observedAt, Date.UTC(2026, 11, 17, 15, 40))
  // Local 09:30; 09:00 is the same local day.
  const normal = parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"time":"01:00"', '"time":"09:00"'), { nowMs: Date.UTC(2026, 11, 18, 1, 30) })
  assert.equal(normal.observedAt, Date.UTC(2026, 11, 18, 1, 0))
  // Exactly at local midnight with time 00:00 is the new day (not rolled back).
  const midnight = parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"time":"01:00"', '"time":"00:00"'), { nowMs: Date.UTC(2026, 11, 17, 16, 0) })
  assert.equal(midnight.observedAt, Date.UTC(2026, 11, 17, 16, 0))
  // A time only ~2 minutes ahead of the clock is same-day, not yesterday.
  const ahead = parseChinaCurrent(CN_CURRENT_SHANGHAI.replace('"time":"01:00"', '"time":"01:03"'), { nowMs: Date.UTC(2026, 11, 17, 17, 1) })
  assert.equal(ahead.observedAt, Date.UTC(2026, 11, 17, 17, 3))
  // Non-China timezone passed explicitly is honored.
  const newYork = parseChinaCurrent(
    CN_CURRENT_SHANGHAI.replace('"time":"01:00"', '"time":"01:00"'),
    { nowMs: Date.UTC(2026, 11, 18, 6, 30), timezone: 'America/New_York' }, // 01:30 EST
  )
  assert.equal(newYork.observedAt, Date.UTC(2026, 11, 18, 6, 0))
  // Invalid timezone falls back to Asia/Shanghai.
  const badTz = parseChinaCurrent(CN_CURRENT_SHANGHAI, { nowMs: Date.UTC(2026, 11, 17, 17, 30), timezone: 'Not/AZone' })
  assert.equal(badTz.observedAt, Date.UTC(2026, 11, 17, 17, 0))
})

test('parseChinaCurrent tolerates missing temp/weather/time fields and seconds', () => {
  const nowMs = Date.UTC(2026, 11, 17, 17, 30)
  const base = { nameen: 'shanghai', cityname: '上海', time: '01:00', weather: '晴', weathercode: 'd00' }
  const partial = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, temp: '--' }) + ';', { nowMs })
  assert.equal(partial.temperature, null)
  const noTemp = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, temp: undefined }) + ';', { nowMs })
  assert.equal(noTemp.temperature, null)
  assert.equal(parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, temp: 8 }) + ';', { nowMs }).temperature, 8)
  const noWeather = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, weather: undefined, weathercode: 'd13' }) + ';', { nowMs })
  assert.equal(noWeather.kind, 'snow')
  assert.equal(noWeather.label, '天气')
  const englishLabel = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, weather: undefined, weathere: 'Sunny' }) + ';', { nowMs })
  assert.equal(englishLabel.label, 'Sunny')
  assert.equal(englishLabel.kind, 'clear')
  const noTime = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, time: 'soon' }) + ';', { nowMs })
  assert.equal(noTime.observedAt, null)
  const seconds = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, time: '01:00:45' }) + ';', { nowMs })
  assert.equal(seconds.observedAt, Date.UTC(2026, 11, 17, 17, 0, 45))
  const noTimeField = parseChinaCurrent('var dataSK = ' + JSON.stringify({ ...base, time: undefined }) + ';', { nowMs })
  assert.equal(noTimeField.observedAt, null)
})

test('parseChinaCurrent rejects payloads that are not a dataSK JSON object', () => {
  assert.throws(() => parseChinaCurrent(null), /empty response/)
  assert.throws(() => parseChinaCurrent(42), /empty response/)
  assert.throws(() => parseChinaCurrent('<html>gateway</html>'), /unexpected payload/)
  assert.throws(() => parseChinaCurrent('var dataSK = {broken json};'), /invalid JSON/)
  assert.throws(() => parseChinaCurrent('var dataSK = [1,2,3];'), /unexpected payload/)
  // A syntactically valid but empty object yields an all-fallback weather partial.
  assert.deepEqual(parseChinaCurrent('{}', { nowMs: 0 }), { kind: 'clear', label: '天气', temperature: null, observedAt: null, provider: 'cn' })
})

test('fetchChinaWeather hits sk_2d/<code>.html with Referer/UA and validates the code first', async () => {
  const { fetchImpl, calls } = makeFetch(async () => CN_CURRENT_SHANGHAI)
  const nowMs = Date.UTC(2026, 11, 17, 17, 30)
  const weather = await fetchChinaWeather(fetchImpl, { cnCode: '101020100', timezone: 'Asia/Shanghai', countryCode: 'CN' }, { nowMs })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://d1.weather.com.cn/sk_2d/101020100.html')
  assert.equal(calls[0].init.method, 'GET')
  assert.equal(calls[0].init.headers.Referer, 'http://www.weather.com.cn/')
  assert.match(calls[0].init.headers['User-Agent'], /Mozilla\/5\.0/)
  assert.equal(weather.provider, 'cn')
  assert.equal(weather.kind, 'clear')
  assert.equal(weather.observedAt, Date.UTC(2026, 11, 17, 17, 0))
})

test('fetchChinaWeather rejects missing/invalid codes without a request and wraps HTTP failures', async () => {
  const { fetchImpl, calls } = makeFetch(async () => CN_CURRENT_SHANGHAI)
  await assert.rejects(() => fetchChinaWeather(fetchImpl, { timezone: 'Asia/Shanghai' }), /no usable China Weather city code/)
  await assert.rejects(() => fetchChinaWeather(fetchImpl, { cnCode: 'not-a-code' }), /no usable China Weather city code/)
  await assert.rejects(() => fetchChinaWeather(fetchImpl, null), /no usable China Weather city code/)
  assert.equal(calls.length, 0)

  const down = makeFetch(async () => reply('unavailable', 503))
  await assert.rejects(
    () => fetchChinaWeather(down.fetchImpl, { cnCode: '101020100', timezone: 'Asia/Shanghai' }, { nowMs: 0 }),
    /d1\.weather\.com\.cn responded with HTTP 503/,
  )
  const offline = makeFetch(async () => new Error('ETIMEDOUT'))
  await assert.rejects(
    () => fetchChinaWeather(offline.fetchImpl, { cnCode: '101020100', timezone: 'Asia/Shanghai' }),
    /d1\.weather\.com\.cn request failed: ETIMEDOUT/,
  )
})

// ---------------------------------------------------------------------------
// Open-Meteo current weather
// ---------------------------------------------------------------------------

test('mapWmoCode covers the documented snow, rain and clear buckets', () => {
  const snow = [71, 73, 75, 77, 85, 86]
  const rain = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]
  for (const code of snow) assert.equal(mapWmoCode(code), 'snow', `code ${code}`)
  for (const code of rain) assert.equal(mapWmoCode(code), 'rain', `code ${code}`)
  for (const code of [0, 1, 2, 3, 4, 10, 20, 30, 40, 45, 48, 50, 52, 58, 60, 62, 64, 68, 69, 70, 72, 74, 76, 78, 79, 83, 84, 87, 90, 94, 97, 98, 100, 999, -1]) {
    assert.equal(mapWmoCode(code), 'clear', `code ${code}`)
  }
  for (const odd of [null, undefined, 'abc', Number.NaN, Infinity, {}, [], true]) {
    assert.equal(mapWmoCode(odd), 'clear', `odd ${String(odd)}`)
  }
  assert.equal(mapWmoCode('71'), 'snow')
  assert.equal(mapWmoCode(72.9), 'clear')
  assert.equal(mapWmoCode(71.9), 'snow') // truncates to 71, consistent with isFinite + Math.trunc
  // Neighbouring codes are not misclassified by range checks.
  for (const code of [70, 72, 74, 76, 78, 79, 83, 84, 87, 88, 89, 90, 91, 92, 93, 94, 97, 98]) {
    assert.equal(mapWmoCode(code), 'clear', `gap code ${code}`)
  }
})

test('labelForWmoCode supplies Chinese labels and a safe unknown fallback', () => {
  const expected = {
    0: '晴',
    1: '晴间多云',
    2: '多云',
    3: '阴',
    45: '雾',
    48: '雾凇',
    51: '小毛毛雨',
    53: '毛毛雨',
    55: '密毛毛雨',
    56: '冻毛毛雨',
    57: '强冻毛毛雨',
    61: '小雨',
    63: '中雨',
    65: '大雨',
    66: '冻雨',
    67: '强冻雨',
    71: '小雪',
    73: '中雪',
    75: '大雪',
    77: '米雪',
    80: '小阵雨',
    81: '中阵雨',
    82: '强阵雨',
    85: '小阵雪',
    86: '强阵雪',
    95: '雷阵雨',
    96: '雷阵雨伴冰雹',
    99: '强雷阵雨伴冰雹',
  }
  for (const [code, label] of Object.entries(expected)) {
    assert.equal(labelForWmoCode(Number(code)), label, `label ${code}`)
    assert.notEqual(label, '未知')
  }
  // Every snow/rain code has a known label.
  for (const code of [71, 73, 75, 77, 85, 86, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]) {
    assert.notEqual(labelForWmoCode(code), '未知', `label for ${code}`)
  }
  assert.equal(labelForWmoCode('71'), '小雪')
  assert.equal(labelForWmoCode(4), '未知')
  assert.equal(labelForWmoCode(999), '未知')
  assert.equal(labelForWmoCode(null), '未知')
  assert.equal(labelForWmoCode(undefined), '未知')
  assert.equal(labelForWmoCode('abc'), '未知')
})

test('parseOpenMeteoCurrent converts local observation time with utc_offset_seconds', () => {
  const weather = parseOpenMeteoCurrent(OPEN_METEO_RESPONSE)
  assert.deepEqual(weather, {
    kind: 'clear',
    label: '阴',
    temperature: 2.7,
    observedAt: Date.UTC(2026, 11, 18, 1, 30),
    provider: 'openmeteo',
  })
  // Rain/snow buckets flow through the WMO mapping.
  const rain = parseOpenMeteoCurrent({ ...OPEN_METEO_RESPONSE, current: { ...OPEN_METEO_RESPONSE.current, weather_code: 61 } })
  assert.equal(rain.kind, 'rain')
  assert.equal(rain.label, '小雨')
  const snow = parseOpenMeteoCurrent({ ...OPEN_METEO_RESPONSE, current: { ...OPEN_METEO_RESPONSE.current, weather_code: 71 } })
  assert.equal(snow.kind, 'snow')
  assert.equal(snow.label, '小雪')
  const clear = parseOpenMeteoCurrent({ ...OPEN_METEO_RESPONSE, current: { ...OPEN_METEO_RESPONSE.current, weather_code: 0, temperature_2m: -3.5 } })
  assert.equal(clear.kind, 'clear')
  assert.equal(clear.label, '晴')
  assert.equal(clear.temperature, -3.5)
})

test('parseOpenMeteoCurrent falls back to the IANA timezone when the offset is absent', () => {
  const withoutOffset = { ...OPEN_METEO_RESPONSE, utc_offset_seconds: undefined }
  assert.equal(parseOpenMeteoCurrent(withoutOffset).observedAt, Date.UTC(2026, 11, 18, 1, 30))
  // DST offset is honored when present (London BST: UTC+1).
  const london = {
    utc_offset_seconds: 3600,
    timezone: 'Europe/London',
    current: { time: '2026-07-15T13:00', weather_code: 0, temperature_2m: 21 },
  }
  assert.equal(parseOpenMeteoCurrent(london).observedAt, Date.UTC(2026, 6, 15, 12, 0))
  // Offset 0 is valid and not mistaken for "absent".
  const utc = { utc_offset_seconds: 0, timezone: 'Europe/London', current: { time: '2026-01-15T12:00', weather_code: 1 } }
  assert.equal(parseOpenMeteoCurrent(utc).observedAt, Date.UTC(2026, 0, 15, 12, 0))
  // String offsets and times with seconds work.
  const withSeconds = { utc_offset_seconds: '28800', timezone: 'Asia/Shanghai', current: { time: '2026-12-18T09:30:45', weather_code: 2 } }
  assert.equal(parseOpenMeteoCurrent(withSeconds).observedAt, Date.UTC(2026, 11, 18, 1, 30, 45))
})

test('parseOpenMeteoCurrent leaves unparseable observation times null and tolerates missing temperature', () => {
  const base = { utc_offset_seconds: 28800, timezone: 'Asia/Shanghai' }
  const withTime = (time) => parseOpenMeteoCurrent({ ...base, current: { time, weather_code: 0 } })
  assert.equal(withTime('soon').observedAt, null)
  assert.equal(withTime('2026-12-18 09:30').observedAt, null)
  assert.equal(withTime('2026-13-18T09:30').observedAt, null)
  assert.equal(withTime('2026-12-18T25:30').observedAt, null)
  assert.equal(withTime(undefined).observedAt, null)
  const noTz = parseOpenMeteoCurrent({ current: { time: '2026-12-18T09:30', weather_code: 0 } })
  assert.equal(noTz.observedAt, null)
  const badTz = parseOpenMeteoCurrent({ timezone: 'Not/AZone', current: { time: '2026-12-18T09:30', weather_code: 0 } })
  assert.equal(badTz.observedAt, null)
  const noTemp = parseOpenMeteoCurrent({ ...base, current: { time: '2026-12-18T09:30', weather_code: 0, temperature_2m: null } })
  assert.equal(noTemp.temperature, null)
  const numericCode = parseOpenMeteoCurrent({ ...base, current: { weather_code: '71' } })
  assert.equal(numericCode.kind, 'snow')
  assert.equal(numericCode.observedAt, null)
})

test('parseOpenMeteoCurrent rejects payloads without a current block or weather_code', () => {
  assert.throws(() => parseOpenMeteoCurrent(null), /unexpected payload/)
  assert.throws(() => parseOpenMeteoCurrent({}), /unexpected payload/)
  assert.throws(() => parseOpenMeteoCurrent({ current: null }), /unexpected payload/)
  assert.throws(() => parseOpenMeteoCurrent({ current: [] }), /unexpected payload/)
  assert.throws(() => parseOpenMeteoCurrent({ current: { temperature_2m: 1 } }), /missing weather_code/)
  assert.throws(() => parseOpenMeteoCurrent({ current: { weather_code: null } }), /missing weather_code/)
  assert.throws(() => parseOpenMeteoCurrent({ current: { weather_code: 'rain' } }), /missing weather_code/)
})

test('fetchOpenMeteoWeather builds the documented forecast URL and validates coordinates', async () => {
  const { fetchImpl, calls } = makeFetch(async () => OPEN_METEO_RESPONSE)
  const weather = await fetchOpenMeteoWeather(fetchImpl, { latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' })
  assert.equal(weather.provider, 'openmeteo')
  assert.equal(weather.kind, 'clear')
  assert.equal(calls.length, 1)
  const url = new URL(calls[0].url)
  assert.equal(url.origin + url.pathname, 'https://api.open-meteo.com/v1/forecast')
  assert.equal(url.searchParams.get('latitude'), '31.22222')
  assert.equal(url.searchParams.get('longitude'), '121.45806')
  assert.equal(url.searchParams.get('current'), 'weather_code,temperature_2m,is_day')
  assert.equal(url.searchParams.get('timezone'), 'auto')
  assert.equal(calls[0].init.headers.Referer, undefined)

  for (const bad of [null, {}, { latitude: 31 }, { latitude: 91, longitude: 0 }, { latitude: 'x', longitude: 0 }, { latitude: 0, longitude: 181 }]) {
    await assert.rejects(() => fetchOpenMeteoWeather(fetchImpl, bad), /no valid coordinates/, JSON.stringify(bad))
  }
  assert.equal(calls.length, 1, 'no request for invalid coordinates')
})

test('fetchOpenMeteoWeather surfaces transport, HTTP and schema errors', async () => {
  const loc = { latitude: 35.6762, longitude: 139.6503 }
  const offline = makeFetch(async () => new Error('fetch failed'))
  await assert.rejects(() => fetchOpenMeteoWeather(offline.fetchImpl, loc), /api\.open-meteo\.com request failed: fetch failed/)
  const http = makeFetch(async () => reply('rate limited', 429))
  await assert.rejects(() => fetchOpenMeteoWeather(http.fetchImpl, loc), /api\.open-meteo\.com responded with HTTP 429/)
  const badJson = makeFetch(async () => 'not json')
  await assert.rejects(() => fetchOpenMeteoWeather(badJson.fetchImpl, loc), /not valid JSON/)
  const badSchema = makeFetch(async () => ({ error: true, reason: 'bad' }))
  await assert.rejects(() => fetchOpenMeteoWeather(badSchema.fetchImpl, loc), /unexpected payload/)
})

// ---------------------------------------------------------------------------
// Provider selection + fallback
// ---------------------------------------------------------------------------

test('usesChinaProvider requires countryCode CN and a valid cnCode', () => {
  assert.equal(usesChinaProvider({ countryCode: 'CN', cnCode: '101020100' }), true)
  assert.equal(usesChinaProvider({ countryCode: 'cn', cnCode: '101020100' }), true)
  assert.equal(usesChinaProvider({ countryCode: 'CN' }), false)
  assert.equal(usesChinaProvider({ countryCode: 'CN', cnCode: 'bad' }), false)
  assert.equal(usesChinaProvider({ countryCode: 'HK', cnCode: '101020100' }), false)
  assert.equal(usesChinaProvider({ countryCode: 'US', cnCode: '101020100' }), false)
  assert.equal(usesChinaProvider({ cnCode: '101020100' }), false)
  assert.equal(usesChinaProvider(null), false)
  assert.equal(usesChinaProvider(undefined), false)
})

test('fetchWeather uses China Weather first for CN locations and returns it on success', async () => {
  const { fetchImpl, calls } = makeFetch(async () => CN_CURRENT_SHANGHAI)
  const location = { countryCode: 'CN', cnCode: '101020100', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' }
  const weather = await fetchWeather(fetchImpl, location, { nowMs: Date.UTC(2026, 11, 17, 17, 30) })
  assert.equal(weather.provider, 'cn')
  assert.equal(weather.kind, 'clear')
  assert.equal(weather.label, '晴')
  assert.equal(calls.length, 1)
  assert.equal(hostOf(calls[0].url), 'd1.weather.com.cn')
})

test('fetchWeather falls back to Open-Meteo when China Weather fails for a CN location', async () => {
  const { fetchImpl, calls } = makeFetch(async (url) => {
    if (hostOf(url) === 'd1.weather.com.cn') return reply('gateway timeout', 504)
    return OPEN_METEO_RESPONSE
  })
  const location = { countryCode: 'CN', cnCode: '101020100', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' }
  const weather = await fetchWeather(fetchImpl, location)
  assert.equal(weather.provider, 'openmeteo')
  assert.equal(weather.kind, 'clear')
  assert.equal(weather.label, '阴')
  assert.deepEqual(calls.map((c) => hostOf(c.url)), ['d1.weather.com.cn', 'api.open-meteo.com'])
  assert.equal(calls[0].init.headers.Referer, 'http://www.weather.com.cn/')
  // The China Weather request carried the payload; the fallback carried coordinates.
  const fallback = new URL(calls[1].url)
  assert.equal(fallback.searchParams.get('latitude'), '31.22222')
  assert.equal(fallback.searchParams.get('longitude'), '121.45806')
})

test('fetchWeather reports both provider failures when a CN location falls back and still fails', async () => {
  const { fetchImpl, calls } = makeFetch(async (url) => {
    if (hostOf(url) === 'd1.weather.com.cn') return new Error('china reset')
    return reply('bad gateway', 502)
  })
  const location = { countryCode: 'CN', cnCode: '101020100', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' }
  await assert.rejects(
    () => fetchWeather(fetchImpl, location),
    (error) => {
      assert.match(error.message, /^weather providers failed \(China Weather: .*d1\.weather\.com\.cn request failed: china reset.*; Open-Meteo: .*api\.open-meteo\.com responded with HTTP 502.*\)$/)
      assert.ok(error.cause instanceof Error)
      return true
    },
  )
  assert.equal(calls.length, 2)
})

test('fetchWeather sends non-CN locations, and CN locations without a code, straight to Open-Meteo', async () => {
  const hk = { countryCode: 'HK', latitude: 22.2783, longitude: 114.1747, timezone: 'Asia/Hong_Kong', cnCode: '101320101' }
  const hkRun = makeFetch(async () => OPEN_METEO_RESPONSE)
  await fetchWeather(hkRun.fetchImpl, hk)
  assert.deepEqual(hkRun.calls.map((c) => hostOf(c.url)), ['api.open-meteo.com'])

  const cnNoCode = { countryCode: 'CN', latitude: 31.22222, longitude: 121.45806, timezone: 'Asia/Shanghai' }
  const cnRun = makeFetch(async () => OPEN_METEO_RESPONSE)
  await fetchWeather(cnRun.fetchImpl, cnNoCode)
  assert.deepEqual(cnRun.calls.map((c) => hostOf(c.url)), ['api.open-meteo.com'])
})

test('fetchWeather does not fall back for non-CN locations and rejects missing locations', async () => {
  const offline = makeFetch(async () => new Error('offline'))
  await assert.rejects(
    () => fetchWeather(offline.fetchImpl, { countryCode: 'US', latitude: 40.71427, longitude: -74.00597, timezone: 'America/New_York' }),
    /api\.open-meteo\.com request failed: offline/,
  )
  assert.equal(offline.calls.length, 1)
  await assert.rejects(() => fetchWeather(async () => OPEN_METEO_RESPONSE, null), /weather fetch requires a location/)
  await assert.rejects(() => fetchWeather(async () => OPEN_METEO_RESPONSE, '上海'), /weather fetch requires a location/)
})
