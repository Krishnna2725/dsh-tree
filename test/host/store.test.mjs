import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import {
  DATA_DIR_NAME,
  STATE_FILE_NAME,
  WEATHER_CACHE_FILE_NAME,
  createStore,
  readJsonFile,
  writeJsonAtomic,
} from '../../src/plugin/host/store.js'

async function makeHome() {
  return mkdtemp(path.join(tmpdir(), 'dsh-weather-store-'))
}

function captureLogger() {
  const logs = []
  return {
    logs,
    warn(message) {
      logs.push(String(message))
    },
  }
}

test('createStore builds the namespaced data paths under homeDir and validates its argument', () => {
  const store = createStore({ homeDir: '/tmp/example-home', logger: captureLogger() })
  assert.equal(DATA_DIR_NAME, 'dsh-weather-canopy')
  assert.equal(STATE_FILE_NAME, 'state.json')
  assert.equal(WEATHER_CACHE_FILE_NAME, 'weather-cache.json')
  assert.equal(store.dir, path.join('/tmp/example-home', 'dsh-weather-canopy'))
  assert.equal(store.statePath, path.join('/tmp/example-home', 'dsh-weather-canopy', 'state.json'))
  assert.equal(store.weatherPath, path.join('/tmp/example-home', 'dsh-weather-canopy', 'weather-cache.json'))
  for (const bad of [undefined, null, '', '   ', 42, {}]) {
    assert.throws(() => createStore({ homeDir: bad }), TypeError)
  }
})

test('readJsonFile distinguishes missing, ok, corrupt and unreadable files without throwing', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'dsh-weather-store-'))
  const logger = captureLogger()
  try {
    const missing = await readJsonFile(path.join(dir, 'nope.json'), { logger })
    assert.deepEqual(missing, { value: null, status: 'missing' })
    assert.deepEqual(logger.logs, [], 'a missing file is normal and must not warn')

    const valid = path.join(dir, 'valid.json')
    await writeFile(valid, '{"version":1,"preferences":{"follow":true}}\n')
    assert.deepEqual(await readJsonFile(valid, { logger }), {
      value: { version: 1, preferences: { follow: true } },
      status: 'ok',
    })

    const array = path.join(dir, 'array.json')
    await writeFile(array, '[1,2,3]')
    assert.deepEqual((await readJsonFile(array, { logger })).value, [1, 2, 3])

    const corrupt = path.join(dir, 'corrupt.json')
    await writeFile(corrupt, '{"version":1,')
    const corruptResult = await readJsonFile(corrupt, { logger })
    assert.equal(corruptResult.status, 'corrupt')
    assert.equal(corruptResult.value, null)
    assert.equal(logger.logs.length, 1)
    assert.match(logger.logs[0], /ignoring corrupt JSON in/)
    assert.ok(logger.logs[0].includes(corrupt))

    // A directory cannot be read as a file → unreadable, not corrupt.
    const unreadable = path.join(dir, 'as-directory.json')
    await mkdir(unreadable)
    const unreadableResult = await readJsonFile(unreadable, { logger })
    assert.equal(unreadableResult.status, 'unreadable')
    assert.equal(unreadableResult.value, null)
    assert.equal(logger.logs.length, 2)
    assert.match(logger.logs[1], /cannot read/)
    assert.ok(unreadableResult.error)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('readJsonFile tolerates a throwing logger and works without options', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'dsh-weather-store-'))
  try {
    const corrupt = path.join(dir, 'corrupt.json')
    await writeFile(corrupt, 'not json')
    const throwing = {
      warn() {
        throw new Error('logger exploded')
      },
    }
    const result = await readJsonFile(corrupt, { logger: throwing })
    assert.equal(result.status, 'corrupt')
    // No logger supplied at all: the parse result is reported without any
    // logger side effects (the facade passes a logger explicitly).
    const originalWarn = console.warn
    const seen = []
    console.warn = (...args) => seen.push(args.join(' '))
    try {
      assert.equal((await readJsonFile(corrupt)).status, 'corrupt')
    } finally {
      console.warn = originalWarn
    }
    assert.deepEqual(seen, [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('writeJsonAtomic pretty-prints JSON with a trailing newline, creates parent dirs, and leaves no temp files', async () => {
  const home = await makeHome()
  try {
    const file = path.join(home, 'a', 'b', 'c.json')
    const logger = captureLogger()
    assert.equal(await writeJsonAtomic(file, { version: 1, list: ['x', 'y'], nested: { ok: true } }, { logger }), true)
    assert.deepEqual(logger.logs, [])
    const text = await readFile(file, 'utf8')
    assert.equal(text, `${JSON.stringify({ version: 1, list: ['x', 'y'], nested: { ok: true } }, null, 2)}\n`)
    const info = await stat(file)
    assert.equal(info.mode & 0o777, 0o600, 'persisted files are private to the user')
    assert.deepEqual(await readdir(path.dirname(file)), ['c.json'])

    // Overwrite replaces the whole document, not a merge.
    assert.equal(await writeJsonAtomic(file, { version: 2 }, { logger }), true)
    assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { version: 2 })
    assert.deepEqual(await readdir(path.dirname(file)), ['c.json'])
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('concurrent atomic writes never leave torn JSON or stray temp files', async () => {
  const home = await makeHome()
  try {
    const file = path.join(home, 'state.json')
    const logger = captureLogger()
    const writers = []
    for (let i = 0; i < 24; i += 1) {
      writers.push(writeJsonAtomic(file, { writer: i, padding: 'x'.repeat(2000 + i) }, { logger }))
    }
    const results = await Promise.all(writers)
    assert.ok(results.every(Boolean))
    assert.deepEqual(logger.logs, [])
    const parsed = JSON.parse(await readFile(file, 'utf8'))
    assert.ok(Number.isInteger(parsed.writer) && parsed.writer >= 0 && parsed.writer < 24)
    assert.equal(parsed.padding.length, 2000 + parsed.writer)
    assert.deepEqual(await readdir(home), ['state.json'])
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('unserializable data returns false with a warning and does not create or change the file', async () => {
  const home = await makeHome()
  try {
    const file = path.join(home, 'state.json')
    const logger = captureLogger()
    const cyclic = { name: 'loop' }
    cyclic.self = cyclic
    assert.equal(await writeJsonAtomic(file, cyclic, { logger }), false)
    assert.equal(logger.logs.length, 1)
    assert.match(logger.logs[0], /cannot serialize/)
    await assert.rejects(readFile(file, 'utf8'), { code: 'ENOENT' })

    assert.equal(await writeJsonAtomic(file, 10n, { logger }), false)
    assert.equal(logger.logs.length, 2)
    assert.deepEqual(await readdir(home), [])

    await writeFile(file, '{"keep":true}\n')
    assert.equal(await writeJsonAtomic(file, { bad: 1n }, { logger }), false)
    assert.equal(await readFile(file, 'utf8'), '{"keep":true}\n')
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('filesystem failures return false, warn, clean the temp file, and leave the old file intact', async () => {
  const home = await makeHome()
  try {
    // Parent path is a regular file → mkdir fails.
    const blocker = path.join(home, 'blocked')
    await writeFile(blocker, 'i am a file')
    const logger = captureLogger()
    assert.equal(await writeJsonAtomic(path.join(blocker, 'state.json'), { a: 1 }, { logger }), false)
    assert.equal(logger.logs.length, 1)
    assert.match(logger.logs[0], /cannot write/)
    assert.equal(await readFile(blocker, 'utf8'), 'i am a file')

    // Target path is a directory → rename over it fails and the temp is removed.
    const dir = path.join(home, 'dir')
    await mkdir(path.join(dir, 'state.json'), { recursive: true })
    const logger2 = captureLogger()
    assert.equal(await writeJsonAtomic(path.join(dir, 'state.json'), { a: 1 }, { logger: logger2 }), false)
    assert.equal(logger2.logs.length, 1)
    assert.match(logger2.logs[0], /cannot write/)
    assert.deepEqual(await readdir(dir), ['state.json'], 'no temp files remain after a failed rename')

    if (process.getuid && process.getuid() !== 0) {
      // Read-only directory on POSIX → temp creation fails, old file untouched.
      const ro = path.join(home, 'ro')
      await mkdir(ro)
      const target = path.join(ro, 'state.json')
      await writeFile(target, '{"old":true}\n')
      await chmod(ro, 0o500)
      try {
        const logger3 = captureLogger()
        assert.equal(await writeJsonAtomic(target, { new: true }, { logger: logger3 }), false)
        assert.equal(logger3.logs.length, 1)
        assert.match(logger3.logs[0], /cannot write/)
        assert.equal(await readFile(target, 'utf8'), '{"old":true}\n')
        assert.deepEqual(await readdir(ro), ['state.json'])
      } finally {
        await chmod(ro, 0o700)
      }
    }
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})

test('createStore facade round-trips state and weather documents independently', async () => {
  const home = await makeHome()
  try {
    const logger = captureLogger()
    const store = createStore({ homeDir: home, logger })
    assert.equal((await store.readState()).status, 'missing')
    assert.equal((await store.readWeather()).status, 'missing')
    assert.equal(await store.writeState({ version: 1, preferences: { follow: true } }), true)
    assert.equal(await store.writeWeather({ version: 1, weather: null }), true)
    assert.deepEqual((await store.readState()).value, { version: 1, preferences: { follow: true } })
    assert.deepEqual((await store.readWeather()).value, { version: 1, weather: null })
    const names = (await readdir(path.join(home, 'dsh-weather-canopy'))).sort()
    assert.deepEqual(names, ['state.json', 'weather-cache.json'])

    // Corrupting one document must not affect the other.
    await writeFile(store.weatherPath, '{broken')
    assert.equal((await store.readWeather()).status, 'corrupt')
    assert.equal((await store.readState()).status, 'ok')
    assert.equal(logger.logs.length, 1)
    assert.ok(logger.logs[0].includes(store.weatherPath))
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
