import { NextResponse } from 'next/server'
import {
  BaseResponse,
  ERROR_CODE,
  ERROR_STATUS_MAP,
  AppError,
  successResponse,
  errorResponse,
  ERROR_MESSAGES,
} from './errors'
import { errorLogger } from './logger'

/**
 * Create a NextResponse with standardized success format
 */
export function apiSuccess<T>(
  data: T,
  meta?: Record<string, unknown>
): NextResponse<BaseResponse<T>> {
  return NextResponse.json(successResponse(data, meta))
}

/**
 * Create a NextResponse with standardized error format
 */
export function apiError(
  code: ERROR_CODE,
  message?: string,
  details?: unknown,
  meta?: Record<string, unknown>
): NextResponse<BaseResponse> {
  const status = ERROR_STATUS_MAP[code] || 500
  const errorMessage = message || ERROR_MESSAGES[code] || 'An error occurred'

  return NextResponse.json(errorResponse(code, errorMessage, details, meta), { status })
}

/**
 * Handle errors in API routes
 */
export function handleApiError(error: unknown): NextResponse<BaseResponse> {
  errorLogger.error('API Error occurred', error instanceof Error ? error : new Error(String(error)))

  // Handle AppError instances
  if (error instanceof AppError) {
    return NextResponse.json(error.toJSON(), { status: error.statusCode })
  }

  // Handle Prisma errors
  if (error && typeof error === 'object' && 'code' in error) {
    const prismaError = error as { code: string; meta?: { target?: string[]; field_name?: string } }

    // Unique constraint violation
    if (prismaError.code === 'P2002') {
      return apiError(ERROR_CODE.ALREADY_EXISTS, 'Resource already exists', {
        field: prismaError.meta?.target,
      })
    }

    // Record not found
    if (prismaError.code === 'P2025') {
      return apiError(ERROR_CODE.NOT_FOUND, 'Resource not found')
    }

    // Foreign key constraint violation
    if (prismaError.code === 'P2003') {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Invalid reference', {
        field: prismaError.meta?.field_name,
      })
    }
  }

  // Handle standard Error instances
  if (error instanceof Error) {
    // Check for specific error messages
    if (error.message.includes('credentials') && error.message.includes('not configured')) {
      return apiError(ERROR_CODE.CREDENTIALS_MISSING, 'Service credentials not configured')
    }

    if (error.message.includes('Authentication required')) {
      return apiError(ERROR_CODE.UNAUTHORIZED)
    }

    if (error.message.includes('Forbidden') || error.message.includes('Access denied')) {
      return apiError(ERROR_CODE.FORBIDDEN)
    }

    if (error.message.includes('not found')) {
      return apiError(ERROR_CODE.NOT_FOUND, error.message)
    }

    // Generic error with message
    return apiError(ERROR_CODE.INTERNAL_ERROR, error.message)
  }

  // Unknown error
  return apiError(ERROR_CODE.UNKNOWN_ERROR)
}

/**
 * Validate required fields and return error response if any are missing
 */
export function validateRequiredFields(
  data: Record<string, unknown>,
  requiredFields: string[]
): NextResponse<BaseResponse> | null {
  const missingFields = requiredFields.filter((field) => !data[field])

  if (missingFields.length > 0) {
    return apiError(
      ERROR_CODE.MISSING_REQUIRED_FIELD,
      `Missing required fields: ${missingFields.join(', ')}`,
      { fields: missingFields }
    )
  }

  return null
}

/**
 * Check authentication and return error if not authenticated
 */
export function requireAuthResponse(user: unknown): NextResponse<BaseResponse> | null {
  if (!user) {
    return apiError(ERROR_CODE.UNAUTHORIZED)
  }
  return null
}

/**
 * Check role and return error if insufficient permissions
 */
export function requireRoleResponse(
  user: { role?: string } | null,
  allowedRoles: string[]
): NextResponse<BaseResponse> | null {
  if (!user) {
    return apiError(ERROR_CODE.UNAUTHORIZED)
  }

  if (!allowedRoles.includes(user.role || '')) {
    return apiError(
      ERROR_CODE.INSUFFICIENT_PERMISSIONS,
      'You do not have permission to perform this action'
    )
  }

  return null
}

/**
 * Wrap an async API handler with error handling
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withErrorHandler<T extends (...args: any[]) => Promise<NextResponse>>(
  handler: T
): T {
  return (async (...args: Parameters<T>) => {
    try {
      return await handler(...args)
    } catch (error) {
      return handleApiError(error)
    }
  }) as T
}
