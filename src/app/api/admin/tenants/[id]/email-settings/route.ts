import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { db } from '@/lib/database'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, handleApiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request)

    // Only admin and system_admin can view email settings
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Access denied')
    }

    const { id: tenantId } = await params

    // System admin can access any tenant, admin can only access their own
    if (user.role === UserRole.ADMIN && user.tenantId !== tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Access denied')
    }

    // Check if tenant exists
    const tenant = await db.tenant.findFirst({
      where: { id: tenantId },
    })
    if (!tenant) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Tenant not found')
    }

    // Get email settings for the tenant
    const emailSettings = await db.tenantEmailSettings.findFirst({
      where: { tenantId },
    })

    if (!emailSettings) {
      // Return null to indicate no configuration exists
      return apiSuccess(null)
    }

    // Remove sensitive data from response
    const { smtpPassword, ...safeEmailSettings } = emailSettings

    // Log view action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.VIEW,
      RESOURCES.EMAIL_SETTINGS,
      tenantId,
      `User ${user.email} viewed email settings for tenant ${tenant.name}`,
      { tenantName: tenant.name },
      request
    )

    return apiSuccess({
      ...safeEmailSettings,
      hasPassword: !!smtpPassword,
      configured: true,
      enabled: safeEmailSettings.isActive,
      smtpUser: safeEmailSettings.smtpUsername,
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requireAuth(request)

    // Only admin and system_admin can create email settings
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Access denied')
    }

    const { id: tenantId } = await params

    // System admin can access any tenant, admin can only access their own
    if (user.role === UserRole.ADMIN && user.tenantId !== tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Access denied')
    }

    // Check if tenant exists
    const tenant = await db.tenant.findFirst({
      where: { id: tenantId },
    })
    if (!tenant) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Tenant not found')
    }

    const body = await request.json()
    const {
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUsername,
      smtpPassword,
      fromEmail,
      fromName,
      replyToEmail,
    } = body

    // Validate required fields
    if (!smtpHost || !smtpPort || !fromEmail || !fromName) {
      return apiError(
        ERROR_CODE.MISSING_REQUIRED_FIELD,
        'Missing required fields: smtpHost, smtpPort, fromEmail, fromName'
      )
    }

    // Check if email settings already exist for this tenant
    const existingSettings = await db.tenantEmailSettings.findFirst({
      where: { tenantId },
    })

    if (existingSettings) {
      return apiError(ERROR_CODE.ALREADY_EXISTS, 'Email settings already exist for this tenant')
    }

    // Create new email settings
    const newEmailSettings = await db.tenantEmailSettings.create({
      data: {
        tenantId,
        smtpHost,
        smtpPort,
        smtpSecure: smtpSecure ?? false,
        smtpUsername,
        smtpPassword,
        fromEmail,
        fromName,
        replyToEmail,
      },
    })

    // Remove sensitive data from response
    const { smtpPassword: _password, ...safeEmailSettings } = newEmailSettings

    // Log creation action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.CREATE,
      RESOURCES.EMAIL_SETTINGS,
      tenantId,
      `User ${user.email} created email settings for tenant ${tenant.name}`,
      {
        tenantName: tenant.name,
        smtpHost: newEmailSettings.smtpHost,
        smtpPort: newEmailSettings.smtpPort,
        fromEmail: newEmailSettings.fromEmail,
      },
      request
    )

    return apiSuccess({
      ...safeEmailSettings,
      hasPassword: !!smtpPassword,
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request)

    // Only admin and system_admin can update email settings
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Access denied')
    }

    const { id: tenantId } = await params

    // System admin can access any tenant, admin can only access their own
    if (user.role === UserRole.ADMIN && user.tenantId !== tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Access denied')
    }

    const body = await request.json()
    const {
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPassword,
      fromEmail,
      fromName,
      replyToEmail,
      enabled,
    } = body

    // Check if email settings exist for this tenant
    const existingSettings = await db.tenantEmailSettings.findFirst({
      where: { tenantId },
    })

    let emailSettings

    if (existingSettings) {
      // Prepare update data
      const updateData: Record<string, unknown> = {
        updatedAt: new Date(),
      }

      if (smtpHost !== undefined) updateData.smtpHost = smtpHost
      if (smtpPort !== undefined) updateData.smtpPort = smtpPort
      if (smtpSecure !== undefined) updateData.smtpSecure = smtpSecure
      if (smtpUser !== undefined) updateData.smtpUsername = smtpUser
      if (smtpPassword) updateData.smtpPassword = smtpPassword
      if (fromEmail !== undefined) updateData.fromEmail = fromEmail
      if (fromName !== undefined) updateData.fromName = fromName
      if (replyToEmail !== undefined) updateData.replyToEmail = replyToEmail
      if (enabled !== undefined) updateData.isActive = enabled

      // Update email settings
      emailSettings = await db.tenantEmailSettings.update({
        where: { tenantId },
        data: updateData,
      })
    } else {
      // Create new email settings
      emailSettings = await db.tenantEmailSettings.create({
        data: {
          tenantId,
          smtpHost: smtpHost || '',
          smtpPort: smtpPort || 587,
          smtpSecure: smtpSecure || false,
          smtpUsername: smtpUser || '',
          smtpPassword: smtpPassword || '',
          fromEmail: fromEmail || '',
          fromName: fromName || '',
          replyToEmail: replyToEmail || null,
          isActive: enabled || false,
        },
      })
    }

    // Remove sensitive data from response
    const { smtpPassword: _password2, ...safeEmailSettings } = emailSettings

    // Get tenant info for logging
    const tenant = await db.tenant.findFirst({
      where: { id: tenantId },
    })

    // Log update action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.UPDATE,
      RESOURCES.EMAIL_SETTINGS,
      tenantId,
      `User ${user.email} ${existingSettings ? 'updated' : 'created'} email settings for tenant ${tenant?.name || tenantId}`,
      {
        tenantName: tenant?.name || tenantId,
        action: existingSettings ? 'update' : 'create',
      },
      request
    )

    return apiSuccess({
      ...safeEmailSettings,
      hasPassword: !!emailSettings.smtpPassword,
      configured: true,
      enabled: emailSettings.isActive,
      smtpUser: emailSettings.smtpUsername,
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request)

    // Only admin and system_admin can delete email settings
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Access denied')
    }

    const { id: tenantId } = await params

    // System admin can access any tenant, admin can only access their own
    if (user.role === UserRole.ADMIN && user.tenantId !== tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Access denied')
    }

    // Check if email settings exist for this tenant
    const existingSettings = await db.tenantEmailSettings.findFirst({
      where: { tenantId },
    })

    if (!existingSettings) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Email settings not found')
    }

    // Get tenant info for logging
    const tenant = await db.tenant.findFirst({
      where: { id: tenantId },
    })

    // Delete email settings
    await db.tenantEmailSettings.delete({
      where: { tenantId },
    })

    // Log delete action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.DELETE,
      RESOURCES.EMAIL_SETTINGS,
      tenantId,
      `User ${user.email} deleted email settings for tenant ${tenant?.name || tenantId}`,
      {
        tenantName: tenant?.name || tenantId,
        smtpHost: existingSettings.smtpHost,
        fromEmail: existingSettings.fromEmail,
      },
      request
    )

    return apiSuccess({ message: 'Email settings deleted successfully' })
  } catch (error) {
    return handleApiError(error)
  }
}
