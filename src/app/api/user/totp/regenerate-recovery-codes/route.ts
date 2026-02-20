import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { withErrorHandler, apiSuccess } from '@/lib/api-response'
import { db } from '@/lib/database'
import { AppError, ERROR_CODE } from '@/lib/errors'
import { generateRecoveryCodes, hashRecoveryCodes } from '@/lib/totp'
import { AuthUser } from '@/lib/auth'

const regenerateRecoveryCodesHandler = withErrorHandler(
  async (_request: NextRequest, user: AuthUser) => {
    const userRecord = await db.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        totpEnabled: true,
      },
    })

    if (!userRecord?.totpEnabled) {
      throw new AppError(ERROR_CODE.OPERATION_NOT_ALLOWED, 'TOTP must be enabled first')
    }

    const recoveryCodes = generateRecoveryCodes()
    const recoveryCodeHashes = await hashRecoveryCodes(recoveryCodes)

    await db.user.update({
      where: { id: user.id },
      data: {
        totpRecoveryCodeHashes: recoveryCodeHashes,
      },
    })

    return apiSuccess({ recoveryCodes })
  }
)

export const POST = withAuth(regenerateRecoveryCodesHandler)
