/**
 * PII-aware logger utility with environment-based log levels and color formatting
 * Supports both frontend and backend environments
 */

import { LogLevel, LogFormat, type LoggerConfig, type LogEntry } from './logger-types'
import { getLoggerConfig } from './logger-config'

// Environment detection
const isServer = typeof window === 'undefined'
const isBrowser = typeof window !== 'undefined'

// ANSI color codes for terminal output
const Colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  underline: '\x1b[4m',

  // Text colors
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',

  // Bright colors
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
  brightWhite: '\x1b[97m',

  // Background colors
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
  bgGray: '\x1b[100m',

  // Bright background colors
  bgBrightRed: '\x1b[101m',
  bgBrightGreen: '\x1b[102m',
  bgBrightYellow: '\x1b[103m',
  bgBrightBlue: '\x1b[104m',
  bgBrightMagenta: '\x1b[105m',
  bgBrightCyan: '\x1b[106m',
  bgBrightWhite: '\x1b[107m',
} as const

// Browser console color styles
const BrowserColors = {
  trace: 'color: #6b7280; font-weight: normal;',
  debug: 'color: #3b82f6; font-weight: normal;',
  info: 'color: #059669; font-weight: normal;',
  warn: 'color: #d97706; font-weight: bold;',
  error: 'color: #dc2626; font-weight: bold;',
  fatal: 'color: #ffffff; background-color: #dc2626; font-weight: bold; padding: 2px 4px;',
  timestamp: 'color: #6b7280; font-weight: normal;',
  module: 'color: #7c3aed; font-weight: bold;',
} as const

// PII patterns to detect and mask
const PII_PATTERNS = [
  // Email addresses
  { pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, replacement: '[EMAIL]' },
  // Phone numbers (various formats)
  { pattern: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, replacement: '[PHONE]' },
  {
    pattern: /\b\+\d{1,3}[-.\s]?\(?\d{1,3}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,4}\b/g,
    replacement: '[PHONE]',
  },
  // Credit card numbers
  { pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, replacement: '[CARD]' },
  // Social Security Numbers
  { pattern: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: '[SSN]' },
  // IP addresses
  { pattern: /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g, replacement: '[IP]' },
  // JWT tokens (rough pattern)
  { pattern: /eyJ[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+/g, replacement: '[JWT]' },
  // API keys (common patterns)
  { pattern: /\b[A-Za-z0-9]{32,}\b/g, replacement: '[API_KEY]' },
  // Passwords in common formats
  { pattern: /"?password"?\s*[:=]\s*"?[^"\s,}]+/gi, replacement: '"password": "[REDACTED]"' },
  { pattern: /"?pwd"?\s*[:=]\s*"?[^"\s,}]+/gi, replacement: '"pwd": "[REDACTED]"' },
  { pattern: /"?secret"?\s*[:=]\s*"?[^"\s,}]+/gi, replacement: '"secret": "[REDACTED]"' },
  { pattern: /"?token"?\s*[:=]\s*"?[^"\s,}]+/gi, replacement: '"token": "[REDACTED]"' },
]

// Sensitive field names that should be masked
const SENSITIVE_FIELDS = [
  'password',
  'pwd',
  'passwd',
  'secret',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'privateKey',
  'secretKey',
  'authorization',
  'auth',
  'credentials',
  'ssn',
  'socialSecurityNumber',
  'creditCard',
  'cardNumber',
  'cvv',
  'pin',
  'email',
  'phone',
  'phoneNumber',
  'address',
  'ipAddress',
]

// Color utility functions
const ColorUtils = {
  // Colorize text with ANSI colors
  colorize: (text: string, color: string, reset = true): string => {
    if (!color) return text
    return `${color}${text}${reset ? Colors.reset : ''}`
  },

  // Colorize JSON with syntax highlighting
  colorizeJson: (jsonString: string): string => {
    return jsonString
      .replace(/"([^"]+)":/g, `${Colors.brightCyan}"$1"${Colors.reset}:`) // Keys in cyan
      .replace(/: "([^"]+)"/g, (match, value) => {
        // Check if the value is a log level and color it accordingly
        const logLevelKeys = Object.keys(LogLevel).filter((key) => isNaN(Number(key)))
        if (logLevelKeys.includes(value)) {
          const level = LogLevel[value as keyof typeof LogLevel]
          const levelColor = ColorUtils.getLevelColor(level)
          return `: ${levelColor}"${value}"${Colors.reset}`
        }
        // Check if the value is a timestamp (ISO format or similar)
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
          return `: ${Colors.brightYellow}"${value}"${Colors.reset}`
        }
        // Default string value color
        return `: ${Colors.brightGreen}"${value}"${Colors.reset}`
      })
      .replace(/: (\d+)/g, `: ${Colors.brightYellow}$1${Colors.reset}`) // Numbers in yellow
      .replace(/: (true|false)/g, `: ${Colors.brightMagenta}$1${Colors.reset}`) // Booleans in magenta
      .replace(/: (null)/g, `: ${Colors.gray}$1${Colors.reset}`) // null in gray
  },

  // Get color for different log levels
  getLevelColor: (level: LogLevel): string => {
    switch (level) {
      case LogLevel.TRACE:
        return Colors.gray
      case LogLevel.DEBUG:
        return Colors.brightBlue
      case LogLevel.INFO:
        return Colors.brightGreen
      case LogLevel.WARN:
        return Colors.brightYellow
      case LogLevel.ERROR:
        return Colors.brightRed
      case LogLevel.FATAL:
        return Colors.bgBrightRed + Colors.brightWhite
      default:
        return Colors.reset
    }
  },

  // Get color for different components
  getComponentColor: (component: string): string => {
    switch (component.toLowerCase()) {
      case 'timestamp':
        return Colors.gray
      case 'level':
        return Colors.bright
      case 'module':
        return Colors.brightMagenta
      case 'message':
        return Colors.white
      case 'data':
        return Colors.cyan
      case 'error':
        return Colors.brightRed
      case 'stack':
        return Colors.dim + Colors.red
      default:
        return Colors.reset
    }
  },

  // Format brackets and separators
  formatBrackets: (text: string, color: string = Colors.gray): string => {
    return `${color}[${Colors.reset}${text}${color}]${Colors.reset}`
  },

  // Format key-value pairs
  formatKeyValue: (
    key: string,
    value: string,
    keyColor: string = Colors.cyan,
    valueColor: string = Colors.white
  ): string => {
    return `${keyColor}${key}${Colors.reset}=${valueColor}${value}${Colors.reset}`
  },
}

class Logger {
  private config: LoggerConfig
  private currentLevel: LogLevel

  constructor(config: Partial<LoggerConfig> = {}) {
    // Get configuration from environment
    const envConfig = getLoggerConfig()

    this.config = {
      ...envConfig,
      ...config, // Override with any provided config
    }

    this.currentLevel = this.config.level
  }

  private getEnvLogLevel(): LogLevel {
    const envLevel = isServer
      ? process.env.LOG_LEVEL
      : typeof window !== 'undefined'
        ? (window as Window & { __LOG_LEVEL__?: string }).__LOG_LEVEL__ ||
          localStorage.getItem('LOG_LEVEL')
        : undefined

    if (!envLevel) return LogLevel.INFO

    const normalizedLevel = envLevel.toUpperCase()
    return LogLevel[normalizedLevel as keyof typeof LogLevel] ?? LogLevel.INFO
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.currentLevel
  }

  private maskPii(data: unknown, depth = 0): unknown {
    if (!this.config.enablePiiMasking) return data

    // Check max depth to prevent infinite recursion
    if (this.config.maxObjectDepth && depth > this.config.maxObjectDepth) {
      return '[MAX_DEPTH_EXCEEDED]'
    }

    if (typeof data === 'string') {
      let maskedData = data

      // Truncate strings if configured
      if (this.config.truncateStrings && maskedData.length > this.config.truncateStrings) {
        maskedData = maskedData.substring(0, this.config.truncateStrings) + '...[TRUNCATED]'
      }

      // Apply PII patterns
      for (const { pattern, replacement } of PII_PATTERNS) {
        maskedData = maskedData.replace(pattern, replacement)
      }

      // Apply custom patterns if provided
      if (this.config.customPiiPatterns) {
        for (const { pattern, replacement } of this.config.customPiiPatterns) {
          maskedData = maskedData.replace(pattern, replacement)
        }
      }

      return maskedData
    }

    if (typeof data === 'object' && data !== null) {
      if (Array.isArray(data)) {
        let processedArray: unknown[] = data

        // Truncate arrays if configured
        if (this.config.maxArrayLength && data.length > this.config.maxArrayLength) {
          processedArray = data.slice(0, this.config.maxArrayLength)
          processedArray.push(`...[${data.length - this.config.maxArrayLength} more items]`)
        }

        return processedArray.map((item) => this.maskPii(item, depth + 1))
      }

      const maskedObj: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(data)) {
        if (SENSITIVE_FIELDS.includes(key.toLowerCase())) {
          maskedObj[key] = '[REDACTED]'
        } else {
          maskedObj[key] = this.maskPii(value, depth + 1)
        }
      }
      return maskedObj
    }

    return data
  }

  private formatTimestamp(): string {
    const now = new Date()

    if (this.config.timestampFormat) {
      switch (this.config.timestampFormat.toLowerCase()) {
        case 'iso':
          return now.toISOString()
        case 'local':
          return now.toLocaleString()
        case 'time':
          return now.toLocaleTimeString()
        case 'date':
          return now.toLocaleDateString()
        case 'epoch':
          return now.getTime().toString()
        case 'utc':
          return now.toUTCString()
        default:
          // Try to use as custom format pattern
          try {
            return new Intl.DateTimeFormat('en-US', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              fractionalSecondDigits: 3,
            }).format(now)
          } catch {
            return now.toISOString()
          }
      }
    }

    return now.toISOString()
  }

  private formatMessage(level: LogLevel, message: string, data?: unknown, error?: Error): string {
    const timestamp = this.formatTimestamp()
    const levelName = LogLevel[level]
    const loggerModule = this.config.module || 'APP'

    const logEntry: LogEntry = {
      timestamp,
      level: levelName,
      module: loggerModule,
      message: this.maskPii(message) as string,
      ...(data ? { data: this.maskPii(data) } : {}),
      ...(error
        ? {
            error: {
              name: error.name,
              message: error.message,
            },
            ...(this.config.enableStackTrace !== false && error.stack
              ? { stack: error.stack }
              : {}),
          }
        : {}),
    }

    switch (this.config.format) {
      case LogFormat.JSON:
        return this.formatJson(logEntry)

      case LogFormat.JSON_PRETTY:
        return this.formatJsonPretty(logEntry)

      case LogFormat.STRUCTURED:
        return this.formatStructured(logEntry)

      case LogFormat.SIMPLE:
        return this.formatSimple(logEntry)

      case LogFormat.DEV:
      default:
        return this.formatDev(logEntry)
    }
  }

  private formatJson(entry: LogEntry): string {
    const enableColors = this.config.enableColors && isServer
    const jsonStr = JSON.stringify(entry)

    if (enableColors) {
      return ColorUtils.colorizeJson(jsonStr)
    }

    return jsonStr
  }

  private formatJsonPretty(entry: LogEntry): string {
    const enableColors = this.config.enableColors && isServer
    const jsonStr = JSON.stringify(entry, null, 2)

    if (enableColors) {
      return ColorUtils.colorizeJson(jsonStr)
    }

    return jsonStr
  }

  private formatSimple(entry: LogEntry): string {
    const parts = []
    const enableColors = this.config.enableColors && isServer

    if (this.config.includeDatetime) {
      const timestamp = enableColors
        ? ColorUtils.colorize(entry.timestamp, ColorUtils.getComponentColor('timestamp'))
        : entry.timestamp
      parts.push(timestamp)
    }

    if (this.config.includeLevel) {
      const level = enableColors
        ? ColorUtils.formatBrackets(
            ColorUtils.colorize(
              entry.level,
              ColorUtils.getLevelColor(LogLevel[entry.level as keyof typeof LogLevel])
            ),
            Colors.gray
          )
        : `[${entry.level}]`
      parts.push(level)
    }

    if (this.config.includeModule && entry.module) {
      const moduleStr = enableColors
        ? ColorUtils.formatBrackets(
            ColorUtils.colorize(entry.module, ColorUtils.getComponentColor('module')),
            Colors.gray
          )
        : `[${entry.module}]`
      parts.push(moduleStr)
    }

    const message = enableColors
      ? ColorUtils.colorize(entry.message, ColorUtils.getComponentColor('message'))
      : entry.message
    parts.push(message)

    if (entry.data) {
      const dataStr = JSON.stringify(entry.data)
      const data = enableColors
        ? ColorUtils.colorize(dataStr, ColorUtils.getComponentColor('data'))
        : dataStr
      parts.push(data)
    }

    if (entry.error) {
      const errorStr = `Error: ${entry.error.message}`
      const error = enableColors
        ? ColorUtils.colorize(errorStr, ColorUtils.getComponentColor('error'))
        : errorStr
      parts.push(error)
    }

    return parts.join(' ')
  }

  private formatStructured(entry: LogEntry): string {
    const parts = []
    const enableColors = this.config.enableColors && isServer

    if (this.config.includeDatetime) {
      const kvPair = enableColors
        ? ColorUtils.formatKeyValue(
            'timestamp',
            entry.timestamp,
            Colors.cyan,
            ColorUtils.getComponentColor('timestamp')
          )
        : `timestamp=${entry.timestamp}`
      parts.push(kvPair)
    }

    if (this.config.includeLevel) {
      const levelColor = enableColors
        ? ColorUtils.getLevelColor(LogLevel[entry.level as keyof typeof LogLevel])
        : Colors.reset
      const kvPair = enableColors
        ? ColorUtils.formatKeyValue('level', entry.level, Colors.cyan, levelColor)
        : `level=${entry.level}`
      parts.push(kvPair)
    }

    if (this.config.includeModule && entry.module) {
      const kvPair = enableColors
        ? ColorUtils.formatKeyValue(
            'module',
            entry.module,
            Colors.cyan,
            ColorUtils.getComponentColor('module')
          )
        : `module=${entry.module}`
      parts.push(kvPair)
    }

    const messageValue = `"${entry.message}"`
    const messagePair = enableColors
      ? ColorUtils.formatKeyValue(
          'message',
          messageValue,
          Colors.cyan,
          ColorUtils.getComponentColor('message')
        )
      : `message=${messageValue}`
    parts.push(messagePair)

    if (entry.data) {
      const dataValue = JSON.stringify(entry.data)
      const dataPair = enableColors
        ? ColorUtils.formatKeyValue(
            'data',
            dataValue,
            Colors.cyan,
            ColorUtils.getComponentColor('data')
          )
        : `data=${dataValue}`
      parts.push(dataPair)
    }

    if (entry.error) {
      const errorValue = `"${entry.error.message}"`
      const errorPair = enableColors
        ? ColorUtils.formatKeyValue(
            'error',
            errorValue,
            Colors.cyan,
            ColorUtils.getComponentColor('error')
          )
        : `error=${errorValue}`
      parts.push(errorPair)
    }

    return parts.join(' ')
  }

  private formatDev(entry: LogEntry): string {
    const parts = []
    const enableColors = this.config.enableColors && isServer

    if (this.config.includeDatetime) {
      const timestamp = enableColors
        ? ColorUtils.colorize(entry.timestamp, ColorUtils.getComponentColor('timestamp'))
        : entry.timestamp
      parts.push(timestamp)
    }

    if (this.config.includeLevel) {
      const levelColor = enableColors
        ? ColorUtils.getLevelColor(LogLevel[entry.level as keyof typeof LogLevel])
        : Colors.reset
      const level = enableColors
        ? ColorUtils.formatBrackets(ColorUtils.colorize(entry.level, levelColor), Colors.gray)
        : `[${entry.level}]`
      parts.push(level)
    }

    if (this.config.includeModule && entry.module) {
      const moduleStr = enableColors
        ? ColorUtils.formatBrackets(
            ColorUtils.colorize(entry.module, ColorUtils.getComponentColor('module')),
            Colors.gray
          )
        : `[${entry.module}]`
      parts.push(moduleStr)
    }

    const message = enableColors
      ? ColorUtils.colorize(entry.message, ColorUtils.getComponentColor('message'))
      : entry.message
    parts.push(message)

    let formatted = parts.join(' ')

    if (entry.data) {
      const dataHeader = enableColors
        ? ColorUtils.colorize('Data:', Colors.cyan + Colors.bright)
        : 'Data:'
      const dataContent = JSON.stringify(entry.data, null, 2)
      const coloredDataContent = enableColors ? ColorUtils.colorizeJson(dataContent) : dataContent
      formatted += `\n  ${dataHeader} ${coloredDataContent}`
    }

    if (entry.error) {
      const errorHeader = enableColors
        ? ColorUtils.colorize('Error:', ColorUtils.getComponentColor('error') + Colors.bright)
        : 'Error:'
      const errorMessage = enableColors
        ? ColorUtils.colorize(entry.error.message, ColorUtils.getComponentColor('error'))
        : entry.error.message
      formatted += `\n  ${errorHeader} ${errorMessage}`

      if (entry.stack) {
        const stackHeader = enableColors
          ? ColorUtils.colorize('Stack:', ColorUtils.getComponentColor('stack') + Colors.bright)
          : 'Stack:'
        const stackContent = enableColors
          ? ColorUtils.colorize(entry.stack, ColorUtils.getComponentColor('stack'))
          : entry.stack
        formatted += `\n  ${stackHeader} ${stackContent}`
      }
    }

    return formatted
  }

  private getColorForLevel(level: LogLevel): string {
    if (!this.config.enableColors) return ''
    return ColorUtils.getLevelColor(level)
  }

  private getBrowserColorForLevel(level: LogLevel): string {
    if (!this.config.enableColors) return ''

    switch (level) {
      case LogLevel.TRACE:
        return BrowserColors.trace
      case LogLevel.DEBUG:
        return BrowserColors.debug
      case LogLevel.INFO:
        return BrowserColors.info
      case LogLevel.WARN:
        return BrowserColors.warn
      case LogLevel.ERROR:
        return BrowserColors.error
      case LogLevel.FATAL:
        return BrowserColors.fatal
      default:
        return ''
    }
  }

  private log(level: LogLevel, message: string, data?: unknown, error?: Error): void {
    if (!this.shouldLog(level)) return

    try {
      const formattedMessage = this.formatMessage(level, message, data, error)

      if (isServer) {
        // Server-side logging with level-based colors
        if (this.config.enableColors) {
          const levelColor = ColorUtils.getLevelColor(level)
          const coloredMessage = ColorUtils.colorize(formattedMessage, levelColor)
          console.log(coloredMessage)
        } else {
          console.log(formattedMessage)
        }
      } else {
        // Browser-side logging with styles
        if (this.config.enableColors && this.config.format === LogFormat.DEV) {
          const style = this.getBrowserColorForLevel(level)
          console.log(`%c${formattedMessage}`, style)
        } else {
          console.log(formattedMessage)
        }
      }
    } catch (logError) {
      // Fallback logging if main logger fails
      this.fallbackLog(level, message, logError)
    }
  }

  private fallbackLog(level: LogLevel, message: string, logError?: unknown): void {
    const fallbackLevel = this.config.fallbackLevel || LogLevel.ERROR
    const levelName = LogLevel[level]
    const timestamp = new Date().toISOString()

    const fallbackMessage = `[LOGGER_ERROR] ${timestamp} [${levelName}] ${message}`

    try {
      if (level >= fallbackLevel) {
        console.error(fallbackMessage)
        if (logError) {
          if (logError instanceof Error) {
            console.error('Logger Error:', logError.message)
          } else {
            console.error('Logger Error:', String(logError))
          }
        }
      }
    } catch {
      // If even fallback logging fails, there's nothing more we can do
      // This prevents infinite loops in case of console issues
    }
  }

  // Public logging methods
  trace(message: string, data?: unknown): void {
    this.log(LogLevel.TRACE, message, data)
  }

  debug(message: string, data?: unknown): void {
    this.log(LogLevel.DEBUG, message, data)
  }

  info(message: string, data?: unknown): void {
    this.log(LogLevel.INFO, message, data)
  }

  warn(message: string, data?: unknown): void {
    this.log(LogLevel.WARN, message, data)
  }

  error(message: string, error?: Error | unknown, data?: unknown): void {
    if (error instanceof Error) {
      this.log(LogLevel.ERROR, message, data, error)
    } else {
      this.log(LogLevel.ERROR, message, error)
    }
  }

  fatal(message: string, error?: Error | unknown, data?: unknown): void {
    if (error instanceof Error) {
      this.log(LogLevel.FATAL, message, data, error)
    } else {
      this.log(LogLevel.FATAL, message, error)
    }
  }

  // Utility methods
  setLevel(level: LogLevel): void {
    this.currentLevel = level
    this.config.level = level
  }

  setModule(module: string): Logger {
    return new Logger({ ...this.config, module })
  }

  setFormat(format: LogFormat): void {
    this.config.format = format
  }

  enablePiiMasking(enable: boolean): void {
    this.config.enablePiiMasking = enable
  }

  enableColors(enable: boolean): void {
    this.config.enableColors = enable
  }

  // Get current configuration
  getConfig(): Readonly<LoggerConfig> {
    return { ...this.config }
  }

  // Update configuration
  updateConfig(newConfig: Partial<LoggerConfig>): void {
    this.config = { ...this.config, ...newConfig }
    this.currentLevel = this.config.level
  }

  // Reset configuration to environment defaults
  resetConfig(): void {
    const envConfig = getLoggerConfig()
    this.config = { ...envConfig }
    this.currentLevel = this.config.level
  }

  // Create child logger with module name
  child(module: string): Logger {
    return new Logger({ ...this.config, module })
  }

  // Create child logger with custom configuration
  childWithConfig(module: string, config: Partial<LoggerConfig>): Logger {
    return new Logger({ ...this.config, ...config, module })
  }
}

// Create default logger instance
export const logger = new Logger()

// Export factory function for custom loggers
export const createLogger = (config: Partial<LoggerConfig> = {}): Logger => {
  return new Logger(config)
}

// Module-specific loggers
export const authLogger = logger.child('AUTH')
export const apiLogger = logger.child('API')
export const dbLogger = logger.child('DB')
export const costLogger = logger.child('COST')
export const adminLogger = logger.child('ADMIN')
export const errorLogger = logger.child('ERROR')
export const accessLogger = logger.child('ACCESS')

// Development helper
if (isBrowser && process.env.NODE_ENV === 'development') {
  // Create a typed interface for our development tools
  interface LoggerDevTools {
    __setLogLevel__?: (level: string) => void
    __setLogFormat__?: (format: string) => void
    __togglePiiMasking__?: () => void
    __toggleColors__?: () => void
    __showLoggerConfig__?: () => void
    __resetLoggerConfig__?: () => void
    __logLevels__?: string[]
    __logFormats__?: string[]
    __loggerHelp__?: () => void
  }

  const devWindow = window as Window & LoggerDevTools

  // Allow runtime log level changes in development
  devWindow.__setLogLevel__ = (level: string) => {
    const logLevel = LogLevel[level.toUpperCase() as keyof typeof LogLevel]
    if (logLevel !== undefined) {
      logger.setLevel(logLevel)
      localStorage.setItem('LOG_LEVEL', level.toUpperCase())
      logger.info(`Log level changed to ${level.toUpperCase()}`)
    } else {
      logger.error(
        `Invalid log level: ${level}. Valid levels: ${Object.keys(LogLevel)
          .filter((k) => isNaN(Number(k)))
          .join(', ')}`
      )
    }
  }

  // Set log format
  devWindow.__setLogFormat__ = (format: string) => {
    if (Object.values(LogFormat).includes(format.toLowerCase() as LogFormat)) {
      logger.setFormat(format.toLowerCase() as LogFormat)
      logger.info(`Log format changed to ${format.toLowerCase()}`)
    } else {
      logger.error(
        `Invalid log format: ${format}. Valid formats: ${Object.values(LogFormat).join(', ')}`
      )
    }
  }

  // Toggle PII masking
  devWindow.__togglePiiMasking__ = () => {
    const currentConfig = logger.getConfig()
    logger.enablePiiMasking(!currentConfig.enablePiiMasking)
    logger.info(`PII masking ${currentConfig.enablePiiMasking ? 'disabled' : 'enabled'}`)
  }

  // Toggle colors
  devWindow.__toggleColors__ = () => {
    const currentConfig = logger.getConfig()
    logger.enableColors(!currentConfig.enableColors)
    logger.info(`Colors ${currentConfig.enableColors ? 'disabled' : 'enabled'}`)
  }

  // Show current configuration
  devWindow.__showLoggerConfig__ = () => {
    const config = logger.getConfig()
    console.table({
      'Log Level': LogLevel[config.level],
      Format: config.format,
      Colors: config.enableColors,
      'PII Masking': config.enablePiiMasking,
      'Include DateTime': config.includeDatetime,
      'Include Module': config.includeModule,
      'Include Level': config.includeLevel,
      Module: config.module || 'Default',
      'Max Object Depth': config.maxObjectDepth || 'Unlimited',
      'Max Array Length': config.maxArrayLength || 'Unlimited',
      'Truncate Strings': config.truncateStrings || 'No',
      'Timestamp Format': config.timestampFormat || 'ISO',
      'Stack Traces': config.enableStackTrace !== false,
      'Fallback Level': config.fallbackLevel ? LogLevel[config.fallbackLevel] : 'None',
    })
  }

  // Reset to environment defaults
  devWindow.__resetLoggerConfig__ = () => {
    logger.resetConfig()
    logger.info('Logger configuration reset to environment defaults')
  }

  // Show available log levels
  devWindow.__logLevels__ = Object.keys(LogLevel).filter((key) => isNaN(Number(key)))

  // Show available log formats
  devWindow.__logFormats__ = Object.values(LogFormat)

  // Show help
  devWindow.__loggerHelp__ = () => {
    console.log(`
🔧 Logger Development Tools:
- __setLogLevel__(level): Set log level (${Object.keys(LogLevel)
      .filter((k) => isNaN(Number(k)))
      .join(', ')})
- __setLogFormat__(format): Set log format (${Object.values(LogFormat).join(', ')})
- __togglePiiMasking__(): Toggle PII masking on/off
- __toggleColors__(): Toggle colors on/off
- __showLoggerConfig__(): Show current configuration
- __resetLoggerConfig__(): Reset to environment defaults
- __logLevels__: Array of available log levels
- __logFormats__: Array of available log formats
- __loggerHelp__(): Show this help message

📝 Usage Examples:
- __setLogLevel__('debug')
- __setLogFormat__('json')
- __showLoggerConfig__()
    `)
  }
}
