/**
 * API Logger Middleware
 * Wraps API route handlers to automatically log requests and responses
 */

import { NextRequest, NextResponse } from 'next/server'
import { logApiRequest, logApiResponse, logApiError } from './access-logger'
import { requireAuth, requireRole } from './middleware'
import { UserRole } from '@prisma/client'
import { AuthUser } from './auth'
import { AppError, ERROR_CODE } from './errors'
import { handleApiError } from './api-response'

export type { AuthUser }

export interface ApiHandlerOptions {
  skipAuth?: boolean
  skipLogging?: boolean
  requiredRole?: UserRole
  requiredRoles?: UserRole[]
}

export type ApiHandler = (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => Promise<NextResponse> | NextResponse

export type AuthenticatedApiHandler<T = Record<string, string>> = (
  request: NextRequest,
  user: AuthUser,
  context: { params: Promise<T> }
) => Promise<NextResponse> | NextResponse

export type AuthenticatedUser = AuthUser

const TOTP_REQUIRED_ROLES = new Set<UserRole>([UserRole.SYSTEM_ADMIN, UserRole.ADMIN])
const TOTP_ALLOWLIST_PREFIXES = ['/api/user/totp', '/api/auth']

function isTotpAllowlistedPath(pathname: string): boolean {
  return TOTP_ALLOWLIST_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function guardRequiredRoles(user: AuthUser, requiredRoles: UserRole[]): void {
  if (requiredRoles.length === 0) {
    return
  }

  if (user.role === UserRole.SYSTEM_ADMIN) {
    return
  }

  if (!requiredRoles.includes(user.role as UserRole)) {
    throw new AppError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Insufficient permissions')
  }
}

/**
 * Wrapper function to add access logging to API routes
 */
export function withApiLogging(handler: ApiHandler, options: ApiHandlerOptions = {}): ApiHandler {
  return async (
    request: NextRequest,
    context?: { params: Promise<Record<string, string>> }
  ): Promise<NextResponse> => {
    // Skip logging if requested
    if (options.skipLogging) {
      return handler(request, context)
    }

    const requestId = logApiRequest(request)
    let userId: string | undefined
    let tenantId: string | undefined

    try {
      // Extract user info if not skipping auth
      if (!options.skipAuth) {
        try {
          const user = await requireAuth(request)
          userId = user.id
          tenantId = user.tenantId
        } catch {
          // Auth error will be handled by the actual handler
          // Just continue without user info for logging
        }
      }

      // Call the actual handler
      const response = await handler(request, context)

      // Log the successful response
      logApiResponse(request, response, requestId, {
        userId,
        tenantId,
      })

      return response
    } catch (error) {
      // Log the error
      const apiError = error instanceof Error ? error : new Error(String(error))
      logApiError(request, requestId, apiError, {
        userId,
        tenantId,
        statusCode: 500,
      })

      // Re-throw the error so it can be handled by the route
      throw error
    }
  }
}

/**
 * Wrapper for authenticated API routes that handles auth, logging, and passes user to handler
 */
export function withAuth<T = Record<string, string>>(
  handler: AuthenticatedApiHandler<T>,
  options: Omit<ApiHandlerOptions, 'skipAuth'> = {}
): ApiHandler {
  return withApiLogging(
    async (request: NextRequest, context?: { params: Promise<Record<string, string>> }) => {
      try {
        const user = await requireAuth(request)

        // Check role requirements
        if (options.requiredRole) {
          await requireRole(user, options.requiredRole)
        }

        if (options.requiredRoles) {
          guardRequiredRoles(user, options.requiredRoles)
        }

        const pathname = request.nextUrl?.pathname ?? new URL(request.url).pathname
        if (
          TOTP_REQUIRED_ROLES.has(user.role) &&
          !user.totpEnabled &&
          !isTotpAllowlistedPath(pathname)
        ) {
          throw new AppError(
            ERROR_CODE.TOTP_ENROLLMENT_REQUIRED,
            'Two-factor authentication enrollment is required'
          )
        }

        return await handler(request, user, context as { params: Promise<T> })
      } catch (error) {
        return handleApiError(error)
      }
    },
    options
  )
}

/**
 * Wrapper for API routes that handles both logging and common error handling
 */
export function withApiHandler(handler: ApiHandler, options: ApiHandlerOptions = {}): ApiHandler {
  return withApiLogging(
    async (request: NextRequest, context?: { params: Promise<Record<string, string>> }) => {
      try {
        return await handler(request, context)
      } catch (error) {
        // Handle common errors and return appropriate responses
        const apiError = error instanceof Error ? error : new Error(String(error))

        // You can add more specific error handling here
        if (apiError.message.includes('Unauthorized')) {
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        if (apiError.message.includes('Forbidden')) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        if (apiError.message.includes('Not Found')) {
          return NextResponse.json({ error: 'Not Found' }, { status: 404 })
        }

        // Default server error
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
      }
    },
    options
  )
}

/**
 * Helper function to extract route parameters from context
 */
export async function extractRouteParams(context?: {
  params: Promise<Record<string, string>>
}): Promise<Record<string, string>> {
  if (!context?.params) return {}
  return await context.params
}

/**
 * Helper function to extract query parameters from request
 */
export function extractQueryParams(request: NextRequest): Record<string, string> {
  const url = new URL(request.url)
  const params: Record<string, string> = {}

  url.searchParams.forEach((value, key) => {
    params[key] = value
  })

  return params
}
