import { NextRequest } from 'next/server'
import { z } from 'zod'
import { withAuth } from '@/lib/api-logger-middleware'
import { withErrorHandler, apiSuccess } from '@/lib/api-response'
import { db } from '@/lib/database'
import { decrypt } from '@/lib/encryption'
import { AppError, ERROR_CODE } from '@/lib/errors'
import { verifyRecoveryCode, verifyTotpCode } from '@/lib/totp'
import { AuthUser } from '@/lib/auth'

const disableTotpSchema = z
  .object({
    code: z.string().min(6).max(16).optional(),
    recoveryCode: z.string().min(4).max(32).optional(),
  })
  .refine((value) => !!value.code || !!value.recoveryCode, {
    message: 'Either code or recovery code is required',
  })

const disableTotpHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  const { code, recoveryCode } = disableTotpSchema.parse(await request.json())

  const userRecord = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      totpEnabled: true,
      totpSecretEncrypted: true,
      totpLastUsedTimeStep: true,
      totpRecoveryCodeHashes: true,
    },
  })

  if (!userRecord?.totpEnabled) {
    throw new AppError(ERROR_CODE.OPERATION_NOT_ALLOWED, 'TOTP is not enabled')
  }

  let isVerified = false

  if (code && userRecord.totpSecretEncrypted) {
    const secret = decrypt(userRecord.totpSecretEncrypted)
    const verification = verifyTotpCode({
      secret,
      code,
      lastUsedTimeStep: userRecord.totpLastUsedTimeStep,
    })

    if (verification.valid) {
      isVerified = true
    }
  }

  if (!isVerified && recoveryCode) {
    isVerified = await verifyRecoveryCode(recoveryCode, userRecord.totpRecoveryCodeHashes)
  }

  if (!isVerified) {
    throw new AppError(ERROR_CODE.INVALID_CREDENTIALS, 'Invalid TOTP or recovery code')
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: false,
      totpSecretEncrypted: null,
      totpLastUsedTimeStep: null,
      totpRecoveryCodeHashes: [],
    },
  })

  return apiSuccess({
    totpEnabled: false,
  })
})

export const POST = withAuth(disableTotpHandler)
