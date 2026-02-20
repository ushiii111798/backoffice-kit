import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { hashPassword, AuthUser } from '@/lib/auth'
import { UserRole } from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

const registerHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Only admins can register new users
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Only admins can register new users')
  }

  const {
    email,
    password,
    firstName,
    lastName,
    role = UserRole.USER,
    tenantId,
  } = await request.json()

  const validationError = validateRequiredFields({ email, password }, ['email', 'password'])
  if (validationError) return validationError

  // Check if user already exists
  const existingUser = await db.user.findFirst({
    where: {
      email,
    },
  })

  if (existingUser) {
    return apiError(ERROR_CODE.ALREADY_EXISTS, 'User already exists')
  }

  // Verify tenant exists
  const tenant = await db.tenant.findFirst({
    where: {
      id: tenantId,
    },
  })

  if (!tenant) {
    return apiError(ERROR_CODE.NOT_FOUND, 'Invalid tenant')
  }

  const passwordHash = await hashPassword(password)

  const newUser = await db.user.create({
    data: {
      email,
      passwordHash,
      firstName,
      lastName,
      role,
      tenantId,
    },
  })

  const { passwordHash: _passwordHash, ...userWithoutPassword } = newUser

  return apiSuccess({ user: userWithoutPassword }, { statusCode: 201 })
})

export const POST = withAuth(registerHandler)
