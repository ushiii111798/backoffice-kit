import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withApiLogging } from '@/lib/api-logger-middleware'
import { sendTransactionalEmail } from '@/lib/notifications/transactional-email'
import { logger } from '@/lib/logger'

interface PasswordResetRequestBody {
  email: string
}

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000

function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

const passwordResetRequestHandler = withErrorHandler(async (request: NextRequest) => {
  const { email } = (await request.json()) as PasswordResetRequestBody

  const normalizedEmail = email?.trim().toLowerCase()
  const validationError = validateRequiredFields({ email: normalizedEmail }, ['email'])
  if (validationError) return validationError

  if (!normalizedEmail.includes('@')) {
    return apiError(ERROR_CODE.INVALID_FORMAT, 'Invalid email format')
  }

  const user = await db.user.findFirst({
    where: {
      email: normalizedEmail,
      isActive: true,
    },
    select: {
      id: true,
      tenantId: true,
      email: true,
    },
  })

  if (user) {
    const code = generateOtpCode()
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS)

    await db.oTPVerification.create({
      data: {
        purpose: 'PASSWORD_RESET',
        deliveryMethod: 'EMAIL',
        email: user.email,
        code,
        userId: user.id,
        tenantId: user.tenantId,
        attempts: 0,
        expiresAt,
      },
    })

    try {
      await sendTransactionalEmail({
        to: user.email,
        tenantId: user.tenantId,
        subject: 'Password reset code',
        text: `Your password reset code is ${code}. It expires in 15 minutes.`,
      })
    } catch (error) {
      logger.warn('Failed to send password reset email', error)
    }
  }

  return apiSuccess({
    message: 'If an account with that email exists, a password reset code has been sent.',
  })
})

export const POST = withApiLogging(passwordResetRequestHandler, { skipAuth: true })
