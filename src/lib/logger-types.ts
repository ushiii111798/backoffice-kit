/**
 * Logger types and interfaces
 */

// Log levels in order of severity
export enum LogLevel {
  TRACE = 0,
  DEBUG = 1,
  INFO = 2,
  WARN = 3,
  ERROR = 4,
  FATAL = 5,
  OFF = 6,
}

// Log format options
export enum LogFormat {
  SIMPLE = 'simple',
  JSON = 'json',
  JSON_PRETTY = 'json_pretty',
  STRUCTURED = 'structured',
  DEV = 'dev',
}

export interface LoggerConfig {
  level: LogLevel
  format: LogFormat
  enableColors: boolean
  enablePiiMasking: boolean
  module?: string
  includeDatetime: boolean
  includeModule: boolean
  includeLevel: boolean
  customPiiPatterns?: Array<{ pattern: RegExp; replacement: string }>
  fallbackLevel?: LogLevel
  maxObjectDepth?: number
  maxArrayLength?: number
  truncateStrings?: number
  timestampFormat?: string
  enableStackTrace?: boolean
}

export interface LogEntry {
  timestamp: string
  level: string
  module?: string
  message: string
  data?: unknown
  error?: Error
  stack?: string
}
