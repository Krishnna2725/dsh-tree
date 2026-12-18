/**
 * Error type carrying an HTTP status for the weather service's public
 * methods. Anything else thrown by the service is an unexpected failure.
 */
export class WeatherServiceError extends Error {
  /**
   * @param {string} message
   * @param {{status?: number, code?: string, cause?: unknown}} [options]
   */
  constructor(message, options = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'WeatherServiceError'
    this.status = Number.isInteger(options.status) ? options.status : 400
    this.code = typeof options.code === 'string' ? options.code : 'bad_request'
  }
}

/**
 * Whether a value is a non-null, non-array object.
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
