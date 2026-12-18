/**
 * DeepSeek Harness host plugin entry for the weather maple plugin.
 *
 * Registers one DSH web-server prefix route at `/dsh-weather-canopy` serving
 * both the JSON API (`/dsh-weather-canopy/api/...`) and the plugin artwork
 * (`/dsh-weather-canopy/assets/...`). The route keeps DSH's default
 * authentication (omitted `auth`), so the existing Web UI can call it
 * same-origin with its normal session.
 *
 * Contract:
 *   export const inject = ['webServer']
 *   export function apply(ctx)
 *   export function registerRoutes(ctx, options) -> disposer
 *
 * The service is created lazily inside apply (never at module evaluation),
 * and nothing here performs a network request at import time.
 */

import os from 'node:os'
import path from 'node:path'

import { createWeatherService } from './service.js'
import { DEFAULT_ASSETS_DIR, createRequestHandler, normalizeBase } from './http.js'

export { createWeatherService } from './service.js'
export {
  ASSET_CACHE_CONTROL,
  DEFAULT_ASSETS_DIR,
  DEFAULT_BASE_PATH,
  MAX_BODY_BYTES,
  createRequestHandler,
  normalizeBase,
} from './http.js'

/** DSH Cordis service injection: the web server is the only dependency. */
export const inject = ['webServer']

/** Prefix mounted under the DSH web server. */
export const BASE_PATH = '/dsh-weather-canopy'

/**
 * Resolve the DSH home directory used for persistence: `DSH_HOME` when set
 * (the caller may pass it explicitly via registerRoutes), otherwise
 * `~/.dsh`. The weather data lives in `<homeDir>/dsh-weather-canopy`.
 */
export function resolveHomeDir(env = process.env) {
  const fromEnv = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  return fromEnv || path.join(os.homedir(), '.dsh')
}

/**
 * Register the plugin's web route and return the disposer.
 *
 * @param {{webServer: {register: (route: {kind: 'prefix', path: string, handler: Function}) => () => void}}} ctx
 * @param {{
 *   base?: string,
 *   homeDir?: string,
 *   assetsDir?: string,
 *   service?: ReturnType<typeof createWeatherService>,
 *   fetchImpl?: typeof fetch,
 *   now?: () => number,
 *   logger?: {warn?: Function, error?: Function},
 * }} [options]
 * @returns {() => void} disposer that unregisters the route
 */
export function registerRoutes(ctx, options = {}) {
  const { base = BASE_PATH, homeDir, assetsDir = DEFAULT_ASSETS_DIR, service, fetchImpl, now, logger = console } = options
  const mount = normalizeBase(base)
  const resolvedHomeDir = typeof homeDir === 'string' && homeDir.trim() !== '' ? homeDir : resolveHomeDir()
  const weatherService =
    service ??
    createWeatherService({
      homeDir: resolvedHomeDir,
      fetchImpl,
      now,
      logger,
    })
  const handler = createRequestHandler({ service: weatherService, base: mount, assetsDir, logger })
  return ctx.webServer.register({ kind: 'prefix', path: mount, handler })
}

/**
 * DSH host plugin entry.
 * @param {any} ctx
 */
export function apply(ctx) {
  ctx.effect(() => registerRoutes(ctx), 'dsh-weather-canopy: routes')
}
