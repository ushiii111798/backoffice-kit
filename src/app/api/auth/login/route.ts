import { NextRequest } from 'next/server'
import { authenticateUser, generateToken } from '@/lib/auth'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withApiLogging } from '@/lib/api-logger-middleware'
import { db } from '@/lib/database'
import { logger } from '@/lib/logger'

interface LoginRequest {
  email: string
  password: string
}

const loginHandler = withErrorHandler(async (request: NextRequest) => {
  const { email, password } = (await request.json()) as LoginRequest

  const validationError = validateRequiredFields({ email, password }, ['email', 'password'])
  if (validationError) return validationError

  const user = await authenticateUser(email, password)

  if (!user) {
    // Try to find tenant by email domain for failed login logging
    try {
      const domain = email.split('@')[1]
      if (domain) {
        const tenant = await db.tenant.findFirst({
          where: {
            isActive: true,
            domain: domain,
          },
          select: { id: true },
        })

        if (tenant) {
          await activityLogger.logError(
            tenant.id,
            undefined, // No user ID for failed login
            ACTIONS.LOGIN,
            RESOURCES.AUTH,
            undefined,
            `Failed login attempt for email: ${email}`,
            'Invalid credentials',
            { email, domain, timestamp: new Date().toISOString() },
            request
          )
        }
      }
    } catch (error) {
      // Silent fail for logging - don't break the login flow
      logger.warn('Failed to log failed login attempt', error)
    }

    return apiError(ERROR_CODE.INVALID_CREDENTIALS)
  }

  // Get IP address and user agent from request
  const ipAddress =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    undefined
  const userAgent = request.headers.get('user-agent') || undefined

  const token = await generateToken(user.id, ipAddress, userAgent)

  // Log successful login
  await activityLogger.logAuth(
    user.tenantId,
    user.id,
    ACTIONS.LOGIN,
    `User ${user.email} logged in successfully`,
    {
      email: user.email,
      role: user.role,
      timestamp: new Date().toISOString(),
    },
    request
  )

  // Create a proper response with cookies
  const response = apiSuccess({ user, token })
  response.cookies.set('auth-token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  })

  return response
})

export const POST = withApiLogging(loginHandler, { skipAuth: true })
