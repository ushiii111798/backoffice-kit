import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuthWithRoles } from '@/lib/middleware'
import { logActivityAction, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { Prisma } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

const getEmailSettingsHandler = withErrorHandler(async (request: NextRequest) => {
  const auth = await requireAuthWithRoles(request, ['SYSTEM_ADMIN'])
  if (!auth.success) {
    return apiError(ERROR_CODE.UNAUTHORIZED, auth.error)
  }

  const systemSettings = await db.systemSettings.findUnique({
    where: { id: 'system' },
    select: {
      emailEnabled: true,
      smtpHost: true,
      smtpPort: true,
      smtpSecure: true,
      smtpUsername: true,
      fromEmail: true,
      fromName: true,
    },
  })

  // Create default settings if not exists
  if (!systemSettings) {
    const defaultSettings = await db.systemSettings.create({
      data: { id: 'system' },
      select: {
        emailEnabled: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUsername: true,
        fromEmail: true,
        fromName: true,
      },
    })
    return apiSuccess({
      ...defaultSettings,
      hasSmtpPassword: false,
    })
  }

  // Mask the password
  const response = {
    ...systemSettings,
    hasSmtpPassword: !!systemSettings.smtpUsername, // Indicate if password exists
  }

  return apiSuccess(response)
})

export const GET = getEmailSettingsHandler

const updateEmailSettingsHandler = withErrorHandler(async (request: NextRequest) => {
  const auth = await requireAuthWithRoles(request, ['SYSTEM_ADMIN'])
  if (!auth.success) {
    return apiError(ERROR_CODE.UNAUTHORIZED, auth.error)
  }

  const body = await request.json()
  const {
    emailEnabled,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUsername,
    smtpPassword,
    fromEmail,
    fromName,
  } = body

  // Validate required fields when email is enabled
  if (emailEnabled) {
    if (!smtpHost || !fromEmail || !fromName) {
      return apiError(
        ERROR_CODE.VALIDATION_ERROR,
        'SMTP host, from email, and from name are required when email is enabled'
      )
    }
  }

  // Prepare update data
  const updateData: Prisma.SystemSettingsUpdateInput = {
    emailEnabled,
    smtpHost,
    smtpPort: smtpPort || 587,
    smtpSecure: smtpSecure || false,
    smtpUsername,
    fromEmail,
    fromName,
  }

  // Only update password if provided
  if (smtpPassword) {
    updateData.smtpPassword = smtpPassword
  }

  // Update or create system settings
  const systemSettings = await db.systemSettings.upsert({
    where: { id: 'system' },
    update: updateData,
    create: {
      id: 'system',
      emailEnabled,
      smtpHost,
      smtpPort: smtpPort || 587,
      smtpSecure: smtpSecure || false,
      smtpUsername,
      smtpPassword,
      fromEmail,
      fromName,
    },
    select: {
      emailEnabled: true,
      smtpHost: true,
      smtpPort: true,
      smtpSecure: true,
      smtpUsername: true,
      fromEmail: true,
      fromName: true,
    },
  })

  // Log the activity
  await logActivityAction({
    tenantId: auth.user.tenantId,
    userId: auth.user.id,
    action: ACTIONS.UPDATE,
    resource: RESOURCES.EMAIL_SETTINGS,
    resourceId: 'system',
    description: `Updated system email configuration`,
    metadata: JSON.stringify({
      emailEnabled,
      smtpHost,
      fromEmail,
    }),
    ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
    userAgent: request.headers.get('user-agent') || 'unknown',
  })

  return apiSuccess({
    ...systemSettings,
    hasSmtpPassword: !!systemSettings.smtpUsername,
  })
})

export const PUT = updateEmailSettingsHandler
