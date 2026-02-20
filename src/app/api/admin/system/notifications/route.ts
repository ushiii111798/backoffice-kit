import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuthWithRoles } from '@/lib/middleware'
import { logActivityAction, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { Prisma } from '@prisma/client'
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
      notificationsEnabled: true,
      emailNotificationsEnabled: true,
      slackEnabled: true,
      slackWebhookUrl: true,
      telegramEnabled: true,
      telegramBotToken: true,
    },
  })

  // Create default settings if not exists
  if (!systemSettings) {
    const defaultSettings = await db.systemSettings.create({
      data: { id: 'system' },
      select: {
        notificationsEnabled: true,
        emailNotificationsEnabled: true,
        slackEnabled: true,
        slackWebhookUrl: true,
        telegramEnabled: true,
        telegramBotToken: true,
      },
    })
    return apiSuccess({
      ...defaultSettings,
      hasSlackWebhook: false,
      hasTelegramToken: false,
    })
  }

  // Mask sensitive data
  const response = {
    ...systemSettings,
    hasSlackWebhook: !!systemSettings.slackWebhookUrl,
    slackWebhookUrl: systemSettings.slackWebhookUrl ? '***CONFIGURED***' : null,
    hasTelegramToken: !!systemSettings.telegramBotToken,
    telegramBotToken: systemSettings.telegramBotToken ? '***CONFIGURED***' : null,
  }

  return apiSuccess(response)
})

export const PUT = withErrorHandler(async (request: NextRequest) => {
  const auth = await requireAuthWithRoles(request, ['SYSTEM_ADMIN'])
  if (!auth.success) {
    return apiError(ERROR_CODE.UNAUTHORIZED, auth.error)
  }

  const body = await request.json()
  const {
    notificationsEnabled,
    emailNotificationsEnabled,
    slackEnabled,
    slackWebhookUrl,
    telegramEnabled,
    telegramBotToken,
  } = body

  // Validate Slack settings
  if (slackEnabled && !slackWebhookUrl && slackWebhookUrl !== '***CONFIGURED***') {
    return apiError(
      ERROR_CODE.VALIDATION_ERROR,
      'Slack webhook URL is required when Slack is enabled'
    )
  }

  // Validate Telegram settings
  if (telegramEnabled && !telegramBotToken && telegramBotToken !== '***CONFIGURED***') {
    return apiError(
      ERROR_CODE.VALIDATION_ERROR,
      'Telegram bot token is required when Telegram is enabled'
    )
  }

  // Prepare update data
  const updateData: Prisma.SystemSettingsUpdateInput = {
    notificationsEnabled,
    emailNotificationsEnabled,
    slackEnabled,
    telegramEnabled,
  }

  // Only update webhook/token if provided and not masked
  if (slackWebhookUrl && slackWebhookUrl !== '***CONFIGURED***') {
    updateData.slackWebhookUrl = slackWebhookUrl
  }
  if (telegramBotToken && telegramBotToken !== '***CONFIGURED***') {
    updateData.telegramBotToken = telegramBotToken
  }

  // Update or create system settings
  const systemSettings = await db.systemSettings.upsert({
    where: { id: 'system' },
    update: updateData,
    create: {
      id: 'system',
      notificationsEnabled,
      emailNotificationsEnabled,
      slackEnabled,
      slackWebhookUrl,
      telegramEnabled,
      telegramBotToken,
    },
    select: {
      notificationsEnabled: true,
      emailNotificationsEnabled: true,
      slackEnabled: true,
      telegramEnabled: true,
    },
  })

  // Log the activity
  await logActivityAction({
    tenantId: auth.user.tenantId,
    userId: auth.user.id,
    action: ACTIONS.UPDATE,
    resource: RESOURCES.SYSTEM,
    resourceId: 'system',
    description: `Updated system notification configuration`,
    metadata: JSON.stringify({
      notificationsEnabled,
      emailNotificationsEnabled,
      slackEnabled,
      telegramEnabled,
    }),
    ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
    userAgent: request.headers.get('user-agent') || 'unknown',
  })

  // Check if webhook/token exist for response
  const fullSettings = await db.systemSettings.findUnique({
    where: { id: 'system' },
    select: {
      slackWebhookUrl: true,
      telegramBotToken: true,
    },
  })

  return apiSuccess({
    ...systemSettings,
    hasSlackWebhook: !!fullSettings?.slackWebhookUrl,
    hasTelegramToken: !!fullSettings?.telegramBotToken,
  })
})
