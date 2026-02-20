/**
 * Logger configuration and environment setup
 */

import { LogLevel, LogFormat, type LoggerConfig } from './logger-types'

/**
 * Get logger configuration from environment variables
 */
export function getLoggerConfig(): LoggerConfig {
  const isProduction = process.env.NODE_ENV === 'production'
  const isTest = process.env.NODE_ENV === 'test'

  // Default configurations based on environment
  const defaultConfig: LoggerConfig = {
    level: isProduction ? LogLevel.INFO : isTest ? LogLevel.WARN : LogLevel.DEBUG,
    format: isProduction ? LogFormat.JSON : isTest ? LogFormat.SIMPLE : LogFormat.DEV,
    enableColors: !isProduction && !isTest,
    enablePiiMasking: true,
    includeDatetime: !isTest,
    includeModule: true,
    includeLevel: true,
  }

  // Override with environment variables if available
  const envConfig: Partial<LoggerConfig> = {}

  // LOG_LEVEL - Primary logger level control
  if (process.env.LOG_LEVEL) {
    const levelStr = process.env.LOG_LEVEL.toUpperCase()
    const level = LogLevel[levelStr as keyof typeof LogLevel]
    if (level !== undefined) {
      envConfig.level = level
    } else {
      console.warn(
        `Invalid LOG_LEVEL: ${process.env.LOG_LEVEL}. Valid values: ${Object.keys(LogLevel)
          .filter((k) => isNaN(Number(k)))
          .join(', ')}`
      )
    }
  }

  // LOG_FORMAT - Output format control
  if (process.env.LOG_FORMAT) {
    const formatStr = process.env.LOG_FORMAT.toLowerCase()
    if (Object.values(LogFormat).includes(formatStr as LogFormat)) {
      envConfig.format = formatStr as LogFormat
    } else {
      console.warn(
        `Invalid LOG_FORMAT: ${process.env.LOG_FORMAT}. Valid values: ${Object.values(LogFormat).join(', ')}`
      )
    }
  }

  // LOG_COLORS - Color output control
  if (process.env.LOG_COLORS !== undefined) {
    envConfig.enableColors = parseBooleanEnv(process.env.LOG_COLORS, 'LOG_COLORS')
  }

  // LOG_PII_MASKING - PII masking control
  if (process.env.LOG_PII_MASKING !== undefined) {
    envConfig.enablePiiMasking = parseBooleanEnv(process.env.LOG_PII_MASKING, 'LOG_PII_MASKING')
  }

  // LOG_INCLUDE_DATETIME - Timestamp inclusion control
  if (process.env.LOG_INCLUDE_DATETIME !== undefined) {
    envConfig.includeDatetime = parseBooleanEnv(
      process.env.LOG_INCLUDE_DATETIME,
      'LOG_INCLUDE_DATETIME'
    )
  }

  // LOG_INCLUDE_MODULE - Module name inclusion control
  if (process.env.LOG_INCLUDE_MODULE !== undefined) {
    envConfig.includeModule = parseBooleanEnv(process.env.LOG_INCLUDE_MODULE, 'LOG_INCLUDE_MODULE')
  }

  // LOG_INCLUDE_LEVEL - Log level inclusion control
  if (process.env.LOG_INCLUDE_LEVEL !== undefined) {
    envConfig.includeLevel = parseBooleanEnv(process.env.LOG_INCLUDE_LEVEL, 'LOG_INCLUDE_LEVEL')
  }

  // LOG_MODULE - Default module name
  if (process.env.LOG_MODULE) {
    envConfig.module = process.env.LOG_MODULE
  }

  // LOG_CUSTOM_PII_PATTERNS - Custom PII patterns (JSON format)
  if (process.env.LOG_CUSTOM_PII_PATTERNS) {
    try {
      const patterns = JSON.parse(process.env.LOG_CUSTOM_PII_PATTERNS)
      if (Array.isArray(patterns)) {
        envConfig.customPiiPatterns = patterns.map((p) => ({
          pattern: new RegExp(p.pattern, p.flags || 'g'),
          replacement: p.replacement || '[REDACTED]',
        }))
      }
    } catch (error) {
      console.warn('Invalid LOG_CUSTOM_PII_PATTERNS JSON:', error)
    }
  }

  // LOG_FALLBACK_LEVEL - Fallback when main logger fails
  if (process.env.LOG_FALLBACK_LEVEL) {
    const levelStr = process.env.LOG_FALLBACK_LEVEL.toUpperCase()
    const level = LogLevel[levelStr as keyof typeof LogLevel]
    if (level !== undefined) {
      envConfig.fallbackLevel = level
    }
  }

  // LOG_MAX_OBJECT_DEPTH - Maximum depth for object logging
  if (process.env.LOG_MAX_OBJECT_DEPTH) {
    const depth = parseInt(process.env.LOG_MAX_OBJECT_DEPTH, 10)
    if (!isNaN(depth) && depth >= 0) {
      envConfig.maxObjectDepth = depth
    }
  }

  // LOG_MAX_ARRAY_LENGTH - Maximum length for array logging
  if (process.env.LOG_MAX_ARRAY_LENGTH) {
    const length = parseInt(process.env.LOG_MAX_ARRAY_LENGTH, 10)
    if (!isNaN(length) && length >= 0) {
      envConfig.maxArrayLength = length
    }
  }

  // LOG_TRUNCATE_STRINGS - Maximum string length
  if (process.env.LOG_TRUNCATE_STRINGS) {
    const length = parseInt(process.env.LOG_TRUNCATE_STRINGS, 10)
    if (!isNaN(length) && length >= 0) {
      envConfig.truncateStrings = length
    }
  }

  // LOG_TIMESTAMP_FORMAT - Custom timestamp format
  if (process.env.LOG_TIMESTAMP_FORMAT) {
    envConfig.timestampFormat = process.env.LOG_TIMESTAMP_FORMAT
  }

  // LOG_ENABLE_STACK_TRACE - Enable stack traces for errors
  if (process.env.LOG_ENABLE_STACK_TRACE !== undefined) {
    envConfig.enableStackTrace = parseBooleanEnv(
      process.env.LOG_ENABLE_STACK_TRACE,
      'LOG_ENABLE_STACK_TRACE'
    )
  }

  const finalConfig = { ...defaultConfig, ...envConfig }

  // Validate the final configuration
  if (!validateLoggerConfig(finalConfig)) {
    console.warn('Invalid logger configuration detected, using defaults')
    return defaultConfig
  }

  return finalConfig
}

/**
 * Parse boolean environment variables with validation
 */
function parseBooleanEnv(value: string, envName: string): boolean {
  const normalized = value.toLowerCase()
  if (['true', '1', 'yes', 'on'].includes(normalized)) {
    return true
  } else if (['false', '0', 'no', 'off'].includes(normalized)) {
    return false
  } else {
    console.warn(`Invalid boolean value for ${envName}: ${value}. Using default.`)
    return false
  }
}

/**
 * Environment-specific logger configurations
 */
export const loggerConfigs = {
  development: {
    level: LogLevel.DEBUG,
    format: LogFormat.DEV,
    enableColors: true,
    enablePiiMasking: true,
    includeDatetime: true,
    includeModule: true,
    includeLevel: true,
    module: 'DEV',
    enableStackTrace: true,
    maxObjectDepth: 3,
    maxArrayLength: 10,
    truncateStrings: 1000,
  } as LoggerConfig,

  production: {
    level: LogLevel.INFO,
    format: LogFormat.JSON,
    enableColors: false,
    enablePiiMasking: true,
    includeDatetime: true,
    includeModule: true,
    includeLevel: true,
    module: 'PROD',
    fallbackLevel: LogLevel.ERROR,
    enableStackTrace: false,
    maxObjectDepth: 2,
    maxArrayLength: 5,
    truncateStrings: 500,
    timestampFormat: 'ISO',
  } as LoggerConfig,

  test: {
    level: LogLevel.WARN,
    format: LogFormat.SIMPLE,
    enableColors: false,
    enablePiiMasking: true,
    includeDatetime: false,
    includeModule: true,
    includeLevel: true,
    module: 'TEST',
    enableStackTrace: false,
    maxObjectDepth: 1,
    maxArrayLength: 3,
    truncateStrings: 100,
  } as LoggerConfig,

  staging: {
    level: LogLevel.DEBUG,
    format: LogFormat.JSON_PRETTY,
    enableColors: true,
    enablePiiMasking: true,
    includeDatetime: true,
    includeModule: true,
    includeLevel: true,
    module: 'STAGING',
    fallbackLevel: LogLevel.WARN,
    enableStackTrace: true,
    maxObjectDepth: 3,
    maxArrayLength: 10,
    truncateStrings: 750,
  } as LoggerConfig,
}

/**
 * Get configuration for specific environment
 */
export function getConfigForEnvironment(env: string): LoggerConfig {
  switch (env) {
    case 'development':
      return loggerConfigs.development
    case 'production':
      return loggerConfigs.production
    case 'test':
      return loggerConfigs.test
    case 'staging':
      return loggerConfigs.staging
    default:
      return loggerConfigs.development
  }
}

/**
 * Validate logger configuration
 */
export function validateLoggerConfig(config: Partial<LoggerConfig>): boolean {
  try {
    // Check if level is valid
    if (config.level !== undefined && !Object.values(LogLevel).includes(config.level)) {
      console.error('Invalid log level:', config.level)
      return false
    }

    // Check if format is valid
    if (config.format !== undefined && !Object.values(LogFormat).includes(config.format)) {
      console.error('Invalid log format:', config.format)
      return false
    }

    // Check if fallback level is valid
    if (
      config.fallbackLevel !== undefined &&
      !Object.values(LogLevel).includes(config.fallbackLevel)
    ) {
      console.error('Invalid fallback log level:', config.fallbackLevel)
      return false
    }

    // Check numeric values
    if (
      config.maxObjectDepth !== undefined &&
      (config.maxObjectDepth < 0 || !Number.isInteger(config.maxObjectDepth))
    ) {
      console.error('Invalid maxObjectDepth:', config.maxObjectDepth)
      return false
    }

    if (
      config.maxArrayLength !== undefined &&
      (config.maxArrayLength < 0 || !Number.isInteger(config.maxArrayLength))
    ) {
      console.error('Invalid maxArrayLength:', config.maxArrayLength)
      return false
    }

    if (
      config.truncateStrings !== undefined &&
      (config.truncateStrings < 0 || !Number.isInteger(config.truncateStrings))
    ) {
      console.error('Invalid truncateStrings:', config.truncateStrings)
      return false
    }

    return true
  } catch (error) {
    console.error('Error validating logger config:', error)
    return false
  }
}

/**
 * Logger environment setup utility
 */
export function setupLoggerEnvironment(): LoggerConfig {
  const config = getLoggerConfig()

  // Set up client-side logger level for dynamic changes
  if (typeof window !== 'undefined') {
    interface LoggerWindow {
      __LOG_LEVEL__?: string
      __LOG_CONFIG__?: LoggerConfig
    }
    const loggerWindow = window as Window & LoggerWindow
    loggerWindow.__LOG_LEVEL__ = LogLevel[config.level]
    loggerWindow.__LOG_CONFIG__ = config
  }

  // Log configuration in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Logger configuration loaded:', {
      level: LogLevel[config.level],
      format: config.format,
      enableColors: config.enableColors,
      enablePiiMasking: config.enablePiiMasking,
      includeDatetime: config.includeDatetime,
      includeModule: config.includeModule,
      includeLevel: config.includeLevel,
      module: config.module,
      customPiiPatterns: config.customPiiPatterns?.length || 0,
      fallbackLevel: config.fallbackLevel ? LogLevel[config.fallbackLevel] : 'none',
      maxObjectDepth: config.maxObjectDepth,
      maxArrayLength: config.maxArrayLength,
      truncateStrings: config.truncateStrings,
      timestampFormat: config.timestampFormat,
      enableStackTrace: config.enableStackTrace,
    })
  }

  return config
}

/**
 * Runtime logger configuration helpers
 */
export const loggerUtils = {
  /**
   * Get current log level as string
   */
  getCurrentLevel(): string {
    const config = getLoggerConfig()
    return LogLevel[config.level]
  },

  /**
   * Get available log levels
   */
  getAvailableLevels(): string[] {
    return Object.keys(LogLevel).filter((key) => isNaN(Number(key)))
  },

  /**
   * Get available log formats
   */
  getAvailableFormats(): string[] {
    return Object.values(LogFormat)
  },

  /**
   * Check if PII masking is enabled
   */
  isPiiMaskingEnabled(): boolean {
    const config = getLoggerConfig()
    return config.enablePiiMasking
  },

  /**
   * Check if colors are enabled
   */
  areColorsEnabled(): boolean {
    const config = getLoggerConfig()
    return config.enableColors
  },

  /**
   * Get full configuration
   */
  getFullConfig(): LoggerConfig {
    return getLoggerConfig()
  },

  /**
   * Get environment-specific configuration
   */
  getEnvConfig(env?: string): LoggerConfig {
    const environment = env || process.env.NODE_ENV || 'development'
    const baseConfig = getConfigForEnvironment(environment)
    const envConfig = getLoggerConfig()
    return { ...baseConfig, ...envConfig }
  },

  /**
   * Print configuration summary
   */
  printConfigSummary(): void {
    const config = getLoggerConfig()
    console.log('=== Logger Configuration Summary ===')
    console.log(`Level: ${LogLevel[config.level]}`)
    console.log(`Format: ${config.format}`)
    console.log(`Colors: ${config.enableColors}`)
    console.log(`PII Masking: ${config.enablePiiMasking}`)
    console.log(`Include Datetime: ${config.includeDatetime}`)
    console.log(`Include Module: ${config.includeModule}`)
    console.log(`Include Level: ${config.includeLevel}`)
    if (config.module) console.log(`Module: ${config.module}`)
    if (config.fallbackLevel) console.log(`Fallback Level: ${LogLevel[config.fallbackLevel]}`)
    if (config.maxObjectDepth) console.log(`Max Object Depth: ${config.maxObjectDepth}`)
    if (config.maxArrayLength) console.log(`Max Array Length: ${config.maxArrayLength}`)
    if (config.truncateStrings) console.log(`Truncate Strings: ${config.truncateStrings}`)
    if (config.timestampFormat) console.log(`Timestamp Format: ${config.timestampFormat}`)
    if (config.enableStackTrace !== undefined)
      console.log(`Stack Trace: ${config.enableStackTrace}`)
    console.log('=====================================')
  },

  /**
   * Generate .env configuration for current settings
   */
  generateEnvConfig(): string {
    const config = getLoggerConfig()
    const lines = [
      '# Logger Configuration',
      `LOG_LEVEL=${LogLevel[config.level]}`,
      `LOG_FORMAT=${config.format}`,
      `LOG_COLORS=${config.enableColors}`,
      `LOG_PII_MASKING=${config.enablePiiMasking}`,
      `LOG_INCLUDE_DATETIME=${config.includeDatetime}`,
      `LOG_INCLUDE_MODULE=${config.includeModule}`,
      `LOG_INCLUDE_LEVEL=${config.includeLevel}`,
    ]

    if (config.module) lines.push(`LOG_MODULE=${config.module}`)
    if (config.fallbackLevel) lines.push(`LOG_FALLBACK_LEVEL=${LogLevel[config.fallbackLevel]}`)
    if (config.maxObjectDepth) lines.push(`LOG_MAX_OBJECT_DEPTH=${config.maxObjectDepth}`)
    if (config.maxArrayLength) lines.push(`LOG_MAX_ARRAY_LENGTH=${config.maxArrayLength}`)
    if (config.truncateStrings) lines.push(`LOG_TRUNCATE_STRINGS=${config.truncateStrings}`)
    if (config.timestampFormat) lines.push(`LOG_TIMESTAMP_FORMAT=${config.timestampFormat}`)
    if (config.enableStackTrace !== undefined)
      lines.push(`LOG_ENABLE_STACK_TRACE=${config.enableStackTrace}`)

    return lines.join('\n')
  },
}

/**
 * Example environment configurations
 */
export const exampleEnvConfigs = {
  development: `
# Logger Configuration for Development
LOG_LEVEL=DEBUG
LOG_FORMAT=dev
LOG_COLORS=true
LOG_PII_MASKING=true
LOG_INCLUDE_DATETIME=true
LOG_INCLUDE_MODULE=true
LOG_INCLUDE_LEVEL=true
LOG_MODULE=DEV
LOG_ENABLE_STACK_TRACE=true
LOG_MAX_OBJECT_DEPTH=3
LOG_MAX_ARRAY_LENGTH=10
LOG_TRUNCATE_STRINGS=1000
`,

  production: `
# Logger Configuration for Production
LOG_LEVEL=INFO
LOG_FORMAT=json
LOG_COLORS=false
LOG_PII_MASKING=true
LOG_INCLUDE_DATETIME=true
LOG_INCLUDE_MODULE=true
LOG_INCLUDE_LEVEL=true
LOG_MODULE=PROD
LOG_FALLBACK_LEVEL=ERROR
LOG_ENABLE_STACK_TRACE=false
LOG_MAX_OBJECT_DEPTH=2
LOG_MAX_ARRAY_LENGTH=5
LOG_TRUNCATE_STRINGS=500
LOG_TIMESTAMP_FORMAT=ISO
`,

  staging: `
# Logger Configuration for Staging
LOG_LEVEL=DEBUG
LOG_FORMAT=json_pretty
LOG_COLORS=true
LOG_PII_MASKING=true
LOG_INCLUDE_DATETIME=true
LOG_INCLUDE_MODULE=true
LOG_INCLUDE_LEVEL=true
LOG_MODULE=STAGING
LOG_FALLBACK_LEVEL=WARN
LOG_ENABLE_STACK_TRACE=true
LOG_MAX_OBJECT_DEPTH=3
LOG_MAX_ARRAY_LENGTH=10
LOG_TRUNCATE_STRINGS=750
`,

  testing: `
# Logger Configuration for Testing
LOG_LEVEL=WARN
LOG_FORMAT=simple
LOG_COLORS=false
LOG_PII_MASKING=true
LOG_INCLUDE_DATETIME=false
LOG_INCLUDE_MODULE=true
LOG_INCLUDE_LEVEL=true
LOG_MODULE=TEST
LOG_ENABLE_STACK_TRACE=false
LOG_MAX_OBJECT_DEPTH=1
LOG_MAX_ARRAY_LENGTH=3
LOG_TRUNCATE_STRINGS=100
`,

  debug: `
# Logger Configuration for Debug Mode
LOG_LEVEL=TRACE
LOG_FORMAT=dev
LOG_COLORS=true
LOG_PII_MASKING=false
LOG_INCLUDE_DATETIME=true
LOG_INCLUDE_MODULE=true
LOG_INCLUDE_LEVEL=true
LOG_MODULE=DEBUG
LOG_ENABLE_STACK_TRACE=true
LOG_MAX_OBJECT_DEPTH=5
LOG_MAX_ARRAY_LENGTH=20
LOG_TRUNCATE_STRINGS=2000
# Custom PII patterns (JSON format)
# LOG_CUSTOM_PII_PATTERNS='[{"pattern":"custom-pattern","replacement":"[CUSTOM]"}]'
`,

  json_pretty: `
# Logger Configuration for Pretty JSON Format
LOG_LEVEL=DEBUG
LOG_FORMAT=json_pretty
LOG_COLORS=true
LOG_PII_MASKING=true
LOG_INCLUDE_DATETIME=true
LOG_INCLUDE_MODULE=true
LOG_INCLUDE_LEVEL=true
LOG_MODULE=APP
LOG_ENABLE_STACK_TRACE=true
LOG_MAX_OBJECT_DEPTH=4
LOG_MAX_ARRAY_LENGTH=15
LOG_TRUNCATE_STRINGS=1000
LOG_TIMESTAMP_FORMAT=ISO
`,
}
