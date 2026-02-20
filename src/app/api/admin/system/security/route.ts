import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuthWithRoles } from '@/lib/middleware'
import { logActivityAction, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export const GET = withErrorHandler(async (request: NextRequest) => {
  const auth = await requireAuthWithRoles(request, ['SYSTEM_ADMIN'])
  if (!auth.success) {
    return apiError(ERROR_CODE.UNAUTHORIZED, auth.error)
  }

  const systemSettings = await db.systemSettings.findUnique({
    where: { id: 'system' },
    select: {
      defaultTimezone: true,
      sessionTimeout: true,
      maxLoginAttempts: true,
      passwordMinLength: true,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSymbols: true,
    },
  })

  // Create default settings if not exists
  if (!systemSettings) {
    const defaultSettings = await db.systemSettings.create({
      data: { id: 'system' },
      select: {
        defaultTimezone: true,
        sessionTimeout: true,
        maxLoginAttempts: true,
        passwordMinLength: true,
        passwordRequireUppercase: true,
        passwordRequireLowercase: true,
        passwordRequireNumbers: true,
        passwordRequireSymbols: true,
      },
    })
    return apiSuccess(defaultSettings)
  }

  return apiSuccess(systemSettings)
})

export const PUT = withErrorHandler(async (request: NextRequest) => {
  const auth = await requireAuthWithRoles(request, ['SYSTEM_ADMIN'])
  if (!auth.success) {
    return apiError(ERROR_CODE.UNAUTHORIZED, auth.error)
  }

  const body = await request.json()
  const {
    defaultTimezone,
    sessionTimeout,
    maxLoginAttempts,
    passwordMinLength,
    passwordRequireUppercase,
    passwordRequireLowercase,
    passwordRequireNumbers,
    passwordRequireSymbols,
  } = body

  // Validate inputs
  if (sessionTimeout && sessionTimeout < 300) {
    return apiError(
      ERROR_CODE.VALIDATION_ERROR,
      'Session timeout must be at least 5 minutes (300 seconds)'
    )
  }

  if (maxLoginAttempts && maxLoginAttempts < 1) {
    return apiError(ERROR_CODE.VALIDATION_ERROR, 'Max login attempts must be at least 1')
  }

  if (passwordMinLength && passwordMinLength < 6) {
    return apiError(ERROR_CODE.VALIDATION_ERROR, 'Password minimum length must be at least 6')
  }

  // Update or create system settings
  const systemSettings = await db.systemSettings.upsert({
    where: { id: 'system' },
    update: {
      defaultTimezone,
      sessionTimeout,
      maxLoginAttempts,
      passwordMinLength,
      passwordRequireUppercase,
      passwordRequireLowercase,
      passwordRequireNumbers,
      passwordRequireSymbols,
    },
    create: {
      id: 'system',
      defaultTimezone,
      sessionTimeout,
      maxLoginAttempts,
      passwordMinLength,
      passwordRequireUppercase,
      passwordRequireLowercase,
      passwordRequireNumbers,
      passwordRequireSymbols,
    },
    select: {
      defaultTimezone: true,
      sessionTimeout: true,
      maxLoginAttempts: true,
      passwordMinLength: true,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSymbols: true,
    },
  })

  // Log the activity
  await logActivityAction({
    tenantId: auth.user.tenantId,
    userId: auth.user.id,
    action: ACTIONS.UPDATE,
    resource: RESOURCES.SYSTEM,
    resourceId: 'system',
    description: `Updated system security configuration`,
    metadata: JSON.stringify({
      sessionTimeout,
      maxLoginAttempts,
      passwordMinLength,
    }),
    ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
    userAgent: request.headers.get('user-agent') || 'unknown',
  })

  return apiSuccess(systemSettings)
})
