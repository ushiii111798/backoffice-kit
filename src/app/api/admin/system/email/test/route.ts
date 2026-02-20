import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuthWithRoles } from '@/lib/middleware'
import { errorLogger } from '@/lib/logger'
import nodemailer from 'nodemailer'
import { apiSuccess, apiError, handleApiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthWithRoles(request, ['SYSTEM_ADMIN'])
    if (!auth.success) {
      return apiError(ERROR_CODE.UNAUTHORIZED, auth.error)
    }

    const body = await request.json()
    const { testEmail } = body

    if (!testEmail) {
      return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Test email address is required')
    }

    // Get system email settings
    const systemSettings = await db.systemSettings.findUnique({
      where: { id: 'system' },
    })

    if (!systemSettings || !systemSettings.emailEnabled) {
      return apiError(ERROR_CODE.CONFIGURATION_ERROR, 'Email is not configured or enabled')
    }

    if (!systemSettings.smtpHost || !systemSettings.fromEmail) {
      return apiError(ERROR_CODE.CONFIGURATION_ERROR, 'Email configuration is incomplete')
    }

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: systemSettings.smtpHost,
      port: systemSettings.smtpPort,
      secure: systemSettings.smtpSecure,
      auth: systemSettings.smtpUsername
        ? {
            user: systemSettings.smtpUsername,
            pass: systemSettings.smtpPassword || '',
          }
        : undefined,
    })

    // Send test email
    try {
      await transporter.sendMail({
        from: `"${systemSettings.fromName}" <${systemSettings.fromEmail}>`,
        to: testEmail,
        subject: 'Test Email from OpsNow Platform',
        text: 'This is a test email to verify your email configuration is working correctly.',
        html: `
          <h2>Test Email</h2>
          <p>This is a test email from OpsNow Platform.</p>
          <p>If you received this email, your email configuration is working correctly!</p>
          <hr>
          <p style="color: #666; font-size: 12px;">
            Sent from OpsNow Platform System
          </p>
        `,
      })

      return apiSuccess({
        success: true,
        message: `Test email sent successfully to ${testEmail}`,
      })
    } catch (error) {
      errorLogger.error('Failed to send test email:', error)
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
