import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { withErrorHandler, apiSuccess } from '@/lib/api-response'
import { db } from '@/lib/database'
import { encrypt } from '@/lib/encryption'
import {
  createOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCodes,
} from '@/lib/totp'
import { AuthUser } from '@/lib/auth'

const enrollTotpHandler = withErrorHandler(async (_request: NextRequest, user: AuthUser) => {
  const secret = generateTotpSecret()
  const recoveryCodes = generateRecoveryCodes()
  const recoveryCodeHashes = await hashRecoveryCodes(recoveryCodes)

  await db.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: false,
      totpSecretEncrypted: encrypt(secret),
      totpLastUsedTimeStep: null,
      totpRecoveryCodeHashes: recoveryCodeHashes,
    },
  })

  return apiSuccess({
    secret,
    otpauthUri: createOtpAuthUri(secret, user.email),
    recoveryCodes,
  })
})

export const POST = withAuth(enrollTotpHandler)
