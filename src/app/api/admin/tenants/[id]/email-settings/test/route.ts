import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { db } from '@/lib/database'
import nodemailer from 'nodemailer'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole } from '@prisma/client'
import { errorLogger } from '@/lib/logger'
import { apiSuccess, apiError, handleApiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request)

    // Only admin and system_admin can test email settings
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
    const { testEmail, useExistingSettings = false } = body

    if (!testEmail) {
      return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Test email address is required')
    }

    let emailConfig

    if (useExistingSettings) {
      // Use existing email settings from database
      const emailSettings = await db.tenantEmailSettings.findFirst({
        where: { tenantId },
      })

      if (!emailSettings) {
        return apiError(ERROR_CODE.NOT_FOUND, 'Email settings not found')
      }

      emailConfig = emailSettings
    } else {
      // Use email settings from request body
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

      if (!smtpHost || !smtpPort || !fromEmail || !fromName) {
        return apiError(
          ERROR_CODE.MISSING_REQUIRED_FIELD,
          'Missing required email configuration: smtpHost, smtpPort, fromEmail, fromName'
        )
      }

      emailConfig = {
        smtpHost,
        smtpPort,
        smtpSecure,
        smtpUsername,
        smtpPassword,
        fromEmail,
        fromName,
        replyToEmail,
      }
    }

    // Create transporter with the configuration
    const transporter = nodemailer.createTransport({
      host: emailConfig.smtpHost,
      port: emailConfig.smtpPort,
      secure: emailConfig.smtpSecure,
      auth:
        emailConfig.smtpUsername && emailConfig.smtpPassword
          ? {
              user: emailConfig.smtpUsername,
              pass: emailConfig.smtpPassword,
            }
          : undefined,
    })

    // Test the connection
    try {
      await transporter.verify()
    } catch (error) {
      errorLogger.error('SMTP verification failed:', error)
      return apiError(
        ERROR_CODE.EXTERNAL_SERVICE_ERROR,
        'SMTP configuration test failed',
        error instanceof Error ? error.message : 'Unknown error'
      )
    }

    // Send test email
    try {
      await transporter.sendMail({
        from: `"${emailConfig.fromName}" <${emailConfig.fromEmail}>`,
        to: testEmail,
        replyTo: emailConfig.replyToEmail || emailConfig.fromEmail,
        subject: 'Test Email from OpsNow Platform',
        text: `This is a test email from OpsNow Platform for tenant: ${tenant.name}

The email configuration is working correctly.

Tenant: ${tenant.name}
Test performed by: ${user.email}
Test time: ${new Date().toISOString()}

If you received this email, your SMTP configuration is working properly.`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Test Email from OpsNow Platform</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
    .content { margin: 20px 0; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; color: #666; }
    .success { color: #28a745; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <h1>✅ Test Email from OpsNow Platform</h1>
    <p class="success">Email configuration is working correctly!</p>
  </div>
  
  <div class="content">
    <p>This is a test email from OpsNow Platform to verify your SMTP configuration.</p>
    
    <p><strong>Tenant:</strong> ${tenant.name}</p>
    <p><strong>Test performed by:</strong> ${user.email}</p>
    <p><strong>Test time:</strong> ${new Date().toISOString()}</p>
  </div>
  
  <div class="footer">
    <p>If you received this email, your SMTP configuration is working properly and you can now send scheduled reports via email.</p>
  </div>
</body>
</html>
        `,
      })

      // Log successful test
      await activityLogger.logUserAction(
        user.tenantId,
        user.id,
        ACTIONS.EXECUTE,
        RESOURCES.EMAIL_SETTINGS,
        tenantId,
        `User ${user.email} successfully tested email settings for tenant ${tenant.name}`,
        {
          tenantName: tenant.name,
          testEmail,
          smtpHost: emailConfig.smtpHost,
          smtpPort: emailConfig.smtpPort,
        },
        request
      )

      return apiSuccess({
        message: 'Test email sent successfully',
        testEmail,
        sentAt: new Date().toISOString(),
      })
    } catch (error) {
      errorLogger.error('Failed to send test email:', error)

      // Log failed test
      await activityLogger.logError(
        user.tenantId,
        user.id,
        ACTIONS.EXECUTE,
        RESOURCES.EMAIL_SETTINGS,
        tenantId,
        `User ${user.email} failed to test email settings for tenant ${tenant.name}`,
        error instanceof Error ? error.message : 'Unknown error',
        {
          tenantName: tenant.name,
          testEmail,
          smtpHost: emailConfig.smtpHost,
          smtpPort: emailConfig.smtpPort,
        },
        request
      )

      return apiError(
        ERROR_CODE.EXTERNAL_SERVICE_ERROR,
        'Failed to send test email',
        error instanceof Error ? error.message : 'Unknown error'
      )
    }
  } catch (error) {
    return handleApiError(error)
  }
}
