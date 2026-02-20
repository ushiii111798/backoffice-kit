import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { hashPassword } from '@/lib/auth'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withApiLogging } from '@/lib/api-logger-middleware'

interface PasswordResetConfirmBody {
  email: string
  code: string
  newPassword: string
}

const INVALID_RESET_CODE_MESSAGE = 'Invalid or expired reset code'

const passwordResetConfirmHandler = withErrorHandler(async (request: NextRequest) => {
  const { email, code, newPassword } = (await request.json()) as PasswordResetConfirmBody

  const normalizedEmail = email?.trim().toLowerCase()
  const normalizedCode = code?.trim()

  const validationError = validateRequiredFields(
    {
      email: normalizedEmail,
      code: normalizedCode,
      newPassword,
    },
    ['email', 'code', 'newPassword']
  )
  if (validationError) return validationError

  if (!normalizedEmail.includes('@')) {
    return apiError(ERROR_CODE.INVALID_FORMAT, 'Invalid email format')
  }

  const otpRecord = await db.oTPVerification.findFirst({
    where: {
      email: normalizedEmail,
      purpose: 'PASSWORD_RESET',
      verified: false,
      invalidatedAt: null,
      expiresAt: {
        gt: new Date(),
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  if (!otpRecord || otpRecord.attempts >= otpRecord.maxAttempts) {
    return apiError(ERROR_CODE.INVALID_CREDENTIALS, INVALID_RESET_CODE_MESSAGE)
  }

  if (otpRecord.code !== normalizedCode) {
    const updatedAttempts = otpRecord.attempts + 1
    await db.oTPVerification.update({
      where: { id: otpRecord.id },
      data: {
        attempts: updatedAttempts,
        invalidatedAt: updatedAttempts >= otpRecord.maxAttempts ? new Date() : null,
        invalidatedBy: updatedAttempts >= otpRecord.maxAttempts ? 'system' : null,
      },
    })

    return apiError(ERROR_CODE.INVALID_CREDENTIALS, INVALID_RESET_CODE_MESSAGE)
  }

  const passwordHash = await hashPassword(newPassword)

  const updatedUsers = await db.user.updateMany({
    where: {
      id: otpRecord.userId || undefined,
      email: normalizedEmail,
      isActive: true,
    },
    data: {
      passwordHash,
    },
  })

  if (updatedUsers.count === 0) {
    return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
  }

  await db.oTPVerification.update({
    where: {
      id: otpRecord.id,
    },
    data: {
      verified: true,
      verifiedAt: new Date(),
    },
  })

  return apiSuccess({
    message: 'Password reset successful',
  })
})

export const POST = withApiLogging(passwordResetConfirmHandler, { skipAuth: true })
