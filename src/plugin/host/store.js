/**
 * File persistence for the weather host plugin.
 *
 * Two small JSON documents live under `<homeDir>/dsh-weather-canopy/`:
 *   - state.json          preferences + location selection + auto-location cache
 *   - weather-cache.json  last successful weather, failure counter, retry time
 *
 * Writes go through a same-directory temporary file and an atomic rename so a
 * crash or concurrent request never leaves a half-written document. Reads
 * treat a missing / unreadable / corrupt file as "no saved data" and report
 * the condition to the caller instead of throwing.
 */

import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export const DATA_DIR_NAME = 'dsh-weather-canopy'
export const STATE_FILE_NAME = 'state.json'
export const WEATHER_CACHE_FILE_NAME = 'weather-cache.json'

/** @param {unknown} logger @param {string} message */
function warn(logger, message) {
  try {
    if (logger && typeof logger.warn === 'function') logger.warn(message)
  } catch {
    // A broken logger must never break persistence.
  }
}

/** @param {unknown} error */
function messageOf(error) {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
}

/**
 * Read and parse a JSON file without throwing.
 *
 * @param {string} file
 * @param {{logger?: {warn?: Function}}} [options]
 * @returns {Promise<{value: unknown, status: 'ok'|'missing'|'corrupt'|'unreadable', error?: unknown}>}
 */
export async function readJsonFile(file, options = {}) {
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return { value: null, status: 'missing' }
    }
    warn(options.logger, `[dsh-weather-canopy] cannot read ${file}: ${messageOf(error)}`)
    return { value: null, status: 'unreadable', error }
  }
  try {
    return { value: JSON.parse(text), status: 'ok' }
  } catch (error) {
    warn(options.logger, `[dsh-weather-canopy] ignoring corrupt JSON in ${file}: ${messageOf(error)}`)
    return { value: null, status: 'corrupt', error }
  }
}

/**
 * Atomically write a JSON document: write a uniquely named sibling temp file,
 * then rename it over the destination. Returns false (and logs a warning)
 * rather than throwing when the filesystem rejects the write.
 *
 * @param {string} file
 * @param {unknown} data
 * @param {{logger?: {warn?: Function}}} [options]
 * @returns {Promise<boolean>}
 */
export async function writeJsonAtomic(file, data, options = {}) {
  let body
  try {
    body = `${JSON.stringify(data, null, 2)}\n`
  } catch (error) {
    warn(options.logger, `[dsh-weather-canopy] cannot serialize ${file}: ${messageOf(error)}`)
    return false
  }
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(tmp, body, { encoding: 'utf8', mode: 0o600 })
    await rename(tmp, file)
    return true
  } catch (error) {
    warn(options.logger, `[dsh-weather-canopy] cannot write ${file}: ${messageOf(error)}`)
    await rm(tmp, { force: true }).catch(() => {})
    return false
  }
}

/**
 * Create the persistence facade rooted at `<homeDir>/dsh-weather-canopy`.
 *
 * @param {{homeDir: string, logger?: {warn?: Function}}} options
 */
export function createStore({ homeDir, logger = console }) {
  if (typeof homeDir !== 'string' || homeDir.trim() === '') {
    throw new TypeError('createStore requires a non-empty homeDir')
  }
  const dir = join(homeDir, DATA_DIR_NAME)
  const statePath = join(dir, STATE_FILE_NAME)
  const weatherPath = join(dir, WEATHER_CACHE_FILE_NAME)
  return {
    dir,
    statePath,
    weatherPath,
    /** @returns {Promise<{value: unknown, status: string, error?: unknown}>} */
    readState: () => readJsonFile(statePath, { logger }),
    /** @returns {Promise<{value: unknown, status: string, error?: unknown}>} */
    readWeather: () => readJsonFile(weatherPath, { logger }),
    /** @param {unknown} data @returns {Promise<boolean>} */
    writeState: (data) => writeJsonAtomic(statePath, data, { logger }),
    /** @param {unknown} data @returns {Promise<boolean>} */
    writeWeather: (data) => writeJsonAtomic(weatherPath, data, { logger }),
  }
}
