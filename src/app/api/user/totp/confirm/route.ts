import { NextRequest } from 'next/server'
import { z } from 'zod'
import { withAuth } from '@/lib/api-logger-middleware'
import { withErrorHandler, apiSuccess } from '@/lib/api-response'
import { db } from '@/lib/database'
import { decrypt } from '@/lib/encryption'
import { AppError, ERROR_CODE } from '@/lib/errors'
import { verifyTotpCode } from '@/lib/totp'
import { AuthUser } from '@/lib/auth'

const confirmTotpSchema = z.object({
  code: z.string().min(6).max(16),
})

const confirmTotpHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  const { code } = confirmTotpSchema.parse(await request.json())

  const userRecord = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      totpSecretEncrypted: true,
      totpLastUsedTimeStep: true,
    },
  })

  if (!userRecord?.totpSecretEncrypted) {
    throw new AppError(ERROR_CODE.INVALID_INPUT, 'TOTP enrollment has not been started')
  }

  const secret = decrypt(userRecord.totpSecretEncrypted)
  const verification = verifyTotpCode({
    secret,
    code,
    lastUsedTimeStep: userRecord.totpLastUsedTimeStep,
  })

  if (!verification.valid || verification.timeStep == null) {
    if (verification.reason === 'replay') {
      throw new AppError(ERROR_CODE.OPERATION_NOT_ALLOWED, 'TOTP code has already been used')
    }
    throw new AppError(ERROR_CODE.INVALID_CREDENTIALS, 'Invalid TOTP code')
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: true,
      totpLastUsedTimeStep: verification.timeStep,
    },
  })

  return apiSuccess({
    totpEnabled: true,
  })
})

export const POST = withAuth(confirmTotpHandler)
