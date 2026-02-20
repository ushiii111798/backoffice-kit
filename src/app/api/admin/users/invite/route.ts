import { randomBytes } from 'crypto'
import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { hashPassword, AuthUser } from '@/lib/auth'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withAuth } from '@/lib/api-logger-middleware'
import { sendTransactionalEmail } from '@/lib/notifications/transactional-email'
import { logger } from '@/lib/logger'

interface InviteUserRequestBody {
  email: string
  tenantId?: string
  firstName?: string
  lastName?: string
}

const TENANT_INVITE_TTL_MS = 48 * 60 * 60 * 1000

function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

const inviteUserHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  const { email, tenantId, firstName, lastName } = (await request.json()) as InviteUserRequestBody

  const normalizedEmail = email?.trim().toLowerCase()
  const validationError = validateRequiredFields({ email: normalizedEmail }, ['email'])
  if (validationError) return validationError

  if (!normalizedEmail.includes('@')) {
    return apiError(ERROR_CODE.INVALID_FORMAT, 'Invalid email format')
  }

  let targetTenantId: string | undefined

  if (user.role === 'ADMIN') {
    targetTenantId = user.tenantId
    if (tenantId && tenantId !== user.tenantId) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Tenant admins can only invite into their own tenant')
    }
  } else {
    targetTenantId = tenantId
  }

  if (!targetTenantId) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Tenant ID is required')
  }

  const tenant = await db.tenant.findFirst({
    where: {
      id: targetTenantId,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
  })

  if (!tenant) {
    return apiError(ERROR_CODE.NOT_FOUND, 'Tenant not found')
  }

  let invitedUser = await db.user.findFirst({
    where: {
      email: normalizedEmail,
    },
    select: {
      id: true,
      email: true,
      tenantId: true,
      isActive: true,
    },
  })

  if (invitedUser && invitedUser.tenantId !== targetTenantId) {
    return apiError(ERROR_CODE.CONFLICT, 'User already belongs to another tenant')
  }

  if (!invitedUser) {
    const randomPassword = randomBytes(32).toString('hex')
    const passwordHash = await hashPassword(randomPassword)

    invitedUser = await db.user.create({
      data: {
        email: normalizedEmail,
        firstName: firstName?.trim() || null,
        lastName: lastName?.trim() || null,
        passwordHash,
        role: 'USER',
        tenantId: targetTenantId,
        isActive: false,
      },
      select: {
        id: true,
        email: true,
        tenantId: true,
        isActive: true,
      },
    })
  }

  const code = generateOtpCode()
  const expiresAt = new Date(Date.now() + TENANT_INVITE_TTL_MS)

  const invite = await db.oTPVerification.create({
    data: {
      purpose: 'TENANT_INVITE',
      deliveryMethod: 'EMAIL',
      email: normalizedEmail,
      code,
      userId: invitedUser.id,
      tenantId: targetTenantId,
      attempts: 0,
      expiresAt,
    },
    select: {
      id: true,
    },
  })

  try {
    await sendTransactionalEmail({
      to: normalizedEmail,
      tenantId: targetTenantId,
      subject: `${tenant.name} invitation code`,
      text: `You have been invited to join ${tenant.name}. Your invitation code is ${code}. It expires in 48 hours.`,
    })
  } catch (error) {
    logger.warn('Failed to send tenant invite email', error)
  }

  return apiSuccess({
    message: 'If the account can be invited, an invitation has been sent.',
    inviteId: invite.id,
  })
})

export const POST = withAuth(inviteUserHandler, {
  requiredRoles: ['ADMIN', 'SYSTEM_ADMIN'],
})
