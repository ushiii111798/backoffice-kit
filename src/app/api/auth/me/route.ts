import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

const getUserHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Fetch complete user data with permissions
  const fullUser = await db.user.findUnique({
    where: { id: user.id },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          domain: true,
        },
      },
      permissions: {
        select: {
          permission: true,
        },
      },
    },
  })

  if (!fullUser) {
    return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
  }

  const userWithPermissions = {
    id: fullUser.id,
    email: fullUser.email,
    firstName: fullUser.firstName,
    lastName: fullUser.lastName,
    role: fullUser.role,
    timezone: fullUser.timezone || 'UTC',
    tenantId: fullUser.tenantId,
    tenant: fullUser.tenant,
    permissions: fullUser.permissions.map((p) => p.permission),
    phoneNumber: fullUser.phoneNumber,
    phoneVerified: fullUser.phoneVerified,
    phoneVerifiedAt: fullUser.phoneVerifiedAt,
    totpEnabled: fullUser.totpEnabled,
  }

  return apiSuccess(userWithPermissions)
})

const updateUserHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  const { timezone } = await request.json()

  if (!timezone) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Timezone is required')
  }

  // Update user timezone
  await db.user.update({
    where: {
      id: user.id,
    },
    data: {
      timezone,
    },
  })

  return apiSuccess({ message: 'Timezone updated successfully' })
})

export const GET = withAuth(getUserHandler)
export const PATCH = withAuth(updateUserHandler)
