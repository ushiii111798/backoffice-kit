/**
 * Standardized error codes for the application
 */
export enum ERROR_CODE {
  // Authentication errors (1000-1099)
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  TOKEN_INVALID = 'TOKEN_INVALID',
  SESSION_EXPIRED = 'SESSION_EXPIRED',

  // Validation errors (1100-1199)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  INVALID_FORMAT = 'INVALID_FORMAT',

  // Resource errors (1200-1299)
  NOT_FOUND = 'NOT_FOUND',
  ALREADY_EXISTS = 'ALREADY_EXISTS',
  DUPLICATE_ENTRY = 'DUPLICATE_ENTRY',
  CONFLICT = 'CONFLICT',
  GONE = 'GONE',

  // Configuration errors (1300-1399)
  CREDENTIALS_MISSING = 'CREDENTIALS_MISSING',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',

  // Business logic errors (1400-1499)
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  RATE_LIMITED = 'RATE_LIMITED',
  OPERATION_NOT_ALLOWED = 'OPERATION_NOT_ALLOWED',
  TOTP_ENROLLMENT_REQUIRED = 'TOTP_ENROLLMENT_REQUIRED',

  // External service errors (1500-1599)
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  EMAIL_SERVICE_ERROR = 'EMAIL_SERVICE_ERROR',

  // Server errors (1600-1699)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',

  // Generic errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

/**
 * HTTP status codes mapped to error codes
 */
export const ERROR_STATUS_MAP: Record<ERROR_CODE, number> = {
  // 400 Bad Request
  [ERROR_CODE.VALIDATION_ERROR]: 400,
  [ERROR_CODE.INVALID_INPUT]: 400,
  [ERROR_CODE.MISSING_REQUIRED_FIELD]: 400,
  [ERROR_CODE.INVALID_FORMAT]: 400,
  [ERROR_CODE.CREDENTIALS_MISSING]: 400,

  // 401 Unauthorized
  [ERROR_CODE.UNAUTHORIZED]: 401,
  [ERROR_CODE.INVALID_CREDENTIALS]: 401,
  [ERROR_CODE.TOKEN_EXPIRED]: 401,
  [ERROR_CODE.TOKEN_INVALID]: 401,
  [ERROR_CODE.SESSION_EXPIRED]: 401,

  // 403 Forbidden
  [ERROR_CODE.FORBIDDEN]: 403,
  [ERROR_CODE.INSUFFICIENT_PERMISSIONS]: 403,
  [ERROR_CODE.OPERATION_NOT_ALLOWED]: 403,
  [ERROR_CODE.TOTP_ENROLLMENT_REQUIRED]: 403,

  // 404 Not Found
  [ERROR_CODE.NOT_FOUND]: 404,

  // 409 Conflict
  [ERROR_CODE.CONFLICT]: 409,
  [ERROR_CODE.ALREADY_EXISTS]: 409,
  [ERROR_CODE.DUPLICATE_ENTRY]: 409,

  // 410 Gone
  [ERROR_CODE.GONE]: 410,

  // 429 Too Many Requests
  [ERROR_CODE.RATE_LIMITED]: 429,
  [ERROR_CODE.QUOTA_EXCEEDED]: 429,

  // 500 Internal Server Error
  [ERROR_CODE.INTERNAL_ERROR]: 500,
  [ERROR_CODE.DATABASE_ERROR]: 500,
  [ERROR_CODE.CONFIGURATION_ERROR]: 500,
  [ERROR_CODE.UNKNOWN_ERROR]: 500,

  // 502 Bad Gateway
  [ERROR_CODE.EXTERNAL_SERVICE_ERROR]: 502,
  [ERROR_CODE.EMAIL_SERVICE_ERROR]: 502,

  // 503 Service Unavailable
  [ERROR_CODE.SERVICE_UNAVAILABLE]: 503,

  // 504 Gateway Timeout
  [ERROR_CODE.NETWORK_ERROR]: 504,
  [ERROR_CODE.TIMEOUT]: 504,
}

/**
 * Base response interface for all API responses
 */
export interface BaseResponse<T = unknown> {
  success: boolean
  data?: T
  error?: {
    code: ERROR_CODE
    message: string
    details?: unknown
  }
  meta?: {
    timestamp: string
    requestId?: string
    [key: string]: unknown
  }
}

/**
 * Error response type
 */
export type ErrorResponse = BaseResponse<never>

/**
 * Success response type
 */
export type SuccessResponse<T> = BaseResponse<T> & {
  success: true
  data: T
}

/**
 * Paginated response interface
 */
export interface PaginatedResponse<T> extends BaseResponse<T[]> {
  data: T[]
  meta: {
    timestamp: string
    requestId?: string
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
      hasNext: boolean
      hasPrevious: boolean
    }
  }
}

/**
 * Application error class
 */
export class AppError extends Error {
  constructor(
    public code: ERROR_CODE,
    public message: string,
    public details?: unknown
  ) {
    super(message)
    this.name = 'AppError'
  }

  get statusCode(): number {
    return ERROR_STATUS_MAP[this.code] || 500
  }

  toJSON(): ErrorResponse {
    return {
      success: false,
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    }
  }
}

/**
 * Create a success response
 */
export function successResponse<T>(data: T, meta?: Record<string, unknown>): SuccessResponse<T> {
  return {
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  }
}

/**
 * Create an error response
 */
export function errorResponse(
  code: ERROR_CODE,
  message: string,
  details?: unknown,
  meta?: Record<string, unknown>
): ErrorResponse {
  return {
    success: false,
    error: {
      code,
      message,
      details,
    },
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  }
}

/**
 * Check if a response is an error
 */
export function isErrorResponse(response: BaseResponse): response is ErrorResponse {
  return !response.success && response.error !== undefined
}

/**
 * Check if a response is successful
 */
export function isSuccessResponse<T>(response: BaseResponse<T>): response is SuccessResponse<T> {
  return response.success && response.data !== undefined
}

/**
 * Standard error messages
 */
export const ERROR_MESSAGES: Record<ERROR_CODE, string> = {
  [ERROR_CODE.UNAUTHORIZED]: 'Authentication required',
  [ERROR_CODE.FORBIDDEN]: 'Access denied',
  [ERROR_CODE.INVALID_CREDENTIALS]: 'Invalid credentials provided',
  [ERROR_CODE.TOKEN_EXPIRED]: 'Authentication token has expired',
  [ERROR_CODE.TOKEN_INVALID]: 'Invalid authentication token',
  [ERROR_CODE.SESSION_EXPIRED]: 'Session has expired',
  [ERROR_CODE.VALIDATION_ERROR]: 'Validation error',
  [ERROR_CODE.INVALID_INPUT]: 'Invalid input provided',
  [ERROR_CODE.MISSING_REQUIRED_FIELD]: 'Required field is missing',
  [ERROR_CODE.INVALID_FORMAT]: 'Invalid format',
  [ERROR_CODE.NOT_FOUND]: 'Resource not found',
  [ERROR_CODE.ALREADY_EXISTS]: 'Resource already exists',
  [ERROR_CODE.DUPLICATE_ENTRY]: 'Duplicate entry',
  [ERROR_CODE.CONFLICT]: 'Resource conflict',
  [ERROR_CODE.GONE]: 'Resource no longer available',
  [ERROR_CODE.CREDENTIALS_MISSING]: 'Service credentials not configured',
  [ERROR_CODE.CONFIGURATION_ERROR]: 'Configuration error',
  [ERROR_CODE.SERVICE_UNAVAILABLE]: 'Service temporarily unavailable',
  [ERROR_CODE.INSUFFICIENT_PERMISSIONS]: 'Insufficient permissions',
  [ERROR_CODE.QUOTA_EXCEEDED]: 'Quota exceeded',
  [ERROR_CODE.RATE_LIMITED]: 'Rate limit exceeded',
  [ERROR_CODE.OPERATION_NOT_ALLOWED]: 'Operation not allowed',
  [ERROR_CODE.TOTP_ENROLLMENT_REQUIRED]:
    'Two-factor authentication enrollment is required for this action',
  [ERROR_CODE.EXTERNAL_SERVICE_ERROR]: 'External service error',
  [ERROR_CODE.EMAIL_SERVICE_ERROR]: 'Email service error',
  [ERROR_CODE.INTERNAL_ERROR]: 'Internal server error',
  [ERROR_CODE.DATABASE_ERROR]: 'Database error',
  [ERROR_CODE.NETWORK_ERROR]: 'Network error',
  [ERROR_CODE.TIMEOUT]: 'Request timeout',
  [ERROR_CODE.UNKNOWN_ERROR]: 'An unknown error occurred',
}
