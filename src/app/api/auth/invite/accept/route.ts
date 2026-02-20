import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { hashPassword } from '@/lib/auth'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withApiLogging } from '@/lib/api-logger-middleware'

interface AcceptInviteRequestBody {
  email: string
  code: string
  password: string
  firstName?: string
  lastName?: string
}

const INVALID_INVITE_CODE_MESSAGE = 'Invalid or expired invite code'

const acceptInviteHandler = withErrorHandler(async (request: NextRequest) => {
  const { email, code, password, firstName, lastName } =
    (await request.json()) as AcceptInviteRequestBody

  const normalizedEmail = email?.trim().toLowerCase()
  const normalizedCode = code?.trim()

  const validationError = validateRequiredFields(
    {
      email: normalizedEmail,
      code: normalizedCode,
      password,
    },
    ['email', 'code', 'password']
  )
  if (validationError) return validationError

  if (!normalizedEmail.includes('@')) {
    return apiError(ERROR_CODE.INVALID_FORMAT, 'Invalid email format')
  }

  const otpRecord = await db.oTPVerification.findFirst({
    where: {
      email: normalizedEmail,
      purpose: 'TENANT_INVITE',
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
    return apiError(ERROR_CODE.INVALID_CREDENTIALS, INVALID_INVITE_CODE_MESSAGE)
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

    return apiError(ERROR_CODE.INVALID_CREDENTIALS, INVALID_INVITE_CODE_MESSAGE)
  }

  const passwordHash = await hashPassword(password)
  const firstNameValue = firstName?.trim()
  const lastNameValue = lastName?.trim()

  const updateData: {
    passwordHash: string
    isActive: boolean
    firstName?: string | null
    lastName?: string | null
  } = {
    passwordHash,
    isActive: true,
  }

  if (firstName !== undefined) {
    updateData.firstName = firstNameValue || null
  }

  if (lastName !== undefined) {
    updateData.lastName = lastNameValue || null
  }

  const updatedUsers = await db.user.updateMany({
    where: {
      id: otpRecord.userId || undefined,
      email: normalizedEmail,
      tenantId: otpRecord.tenantId || undefined,
    },
    data: updateData,
  })

  if (updatedUsers.count === 0) {
    return apiError(ERROR_CODE.NOT_FOUND, 'Invited user not found')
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
    message: 'Invitation accepted successfully',
  })
})

export const POST = withApiLogging(acceptInviteHandler, { skipAuth: true })
