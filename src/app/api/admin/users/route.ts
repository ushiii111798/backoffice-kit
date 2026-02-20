import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { hashPassword, AuthUser } from '@/lib/auth'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole, Prisma } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withAuth } from '@/lib/api-logger-middleware'

interface CreateUserRequest {
  email: string
  firstName?: string
  lastName?: string
  role: UserRole
  password: string
  tenantId?: string
  phoneNumber?: string
}

const getUsersHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions to view users')
  }

  const whereClause: Prisma.UserWhereInput = {
    isActive: true,
  }

  // Tenant admins can only see users in their tenant
  if (user.role === UserRole.ADMIN) {
    whereClause.tenantId = user.tenantId
  }

  const usersWithTenant = await db.user.findMany({
    where: whereClause,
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
    orderBy: {
      createdAt: 'asc',
    },
  })

  // Log view action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.VIEW,
    RESOURCES.USER,
    undefined,
    `User ${user.email} viewed users list`,
    { userCount: usersWithTenant.length, role: user.role },
    request
  )

  // Transform the response to include permissions as an array
  const users = usersWithTenant.map((user) => ({
    ...user,
    permissions: user.permissions.map((p) => p.permission),
  }))

  return apiSuccess({ users })
})

const createUserHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions to create users')
  }

  const body = (await request.json()) as CreateUserRequest
  const { email, firstName, lastName, role, password, tenantId, phoneNumber } = body

  if (!email || !password) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Email and password are required')
  }

  // Validate role permissions
  if (user.role === UserRole.ADMIN && role === UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Cannot create system admin users')
  }

  // Determine target tenant
  let targetTenantId = tenantId
  if (user.role === UserRole.ADMIN) {
    // Tenant admins can only create users in their own tenant
    targetTenantId = user.tenantId
  } else if (!tenantId) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Tenant ID is required')
  }

  // Ensure targetTenantId is defined
  if (!targetTenantId) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Target tenant ID could not be determined')
  }

  // Check if user already exists and is active
  const existingUser = await db.user.findFirst({
    where: {
      email,
      isActive: true,
    },
  })

  if (existingUser) {
    return apiError(ERROR_CODE.ALREADY_EXISTS, 'User with this email already exists')
  }

  // Check if phone number is already verified by another user
  if (phoneNumber) {
    const existingUserWithPhone = await db.user.findFirst({
      where: {
        phoneNumber,
        phoneVerified: true,
        isActive: true,
      },
    })

    if (existingUserWithPhone) {
      return apiError(ERROR_CODE.ALREADY_EXISTS, 'User with this phone number already exists')
    }
  }

  // Check if there's an inactive user with this email
  const inactiveUser = await db.user.findFirst({
    where: {
      email,
      isActive: false,
      ...(user.role === UserRole.ADMIN && { tenantId: user.tenantId }),
    },
  })

  // If there's an inactive user, we'll reactivate it with new data
  if (inactiveUser) {
    const passwordHash = await hashPassword(password)

    const reactivatedUser = await db.user.update({
      where: {
        id: inactiveUser.id,
      },
      data: {
        email,
        firstName: firstName || null,
        lastName: lastName || null,
        role,
        passwordHash,
        tenantId: targetTenantId,
        isActive: true,
        timezone: 'Asia/Seoul', // Reset to default timezone
        phoneNumber: phoneNumber || null,
        phoneVerified: phoneNumber ? true : false, // Admin-set phone numbers are considered verified
        phoneVerifiedAt: phoneNumber ? new Date() : null,
      },
    })

    // Get tenant info for logging
    const targetTenant = await db.tenant.findFirst({
      where: {
        id: targetTenantId,
      },
    })

    // Log reactivation action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.CREATE,
      RESOURCES.USER,
      reactivatedUser.id,
      `User ${user.email} reactivated user ${reactivatedUser.email}`,
      {
        reactivatedUserEmail: reactivatedUser.email,
        reactivatedUserRole: reactivatedUser.role,
        targetTenantName: targetTenant?.name || targetTenantId,
      },
      request
    )

    // Remove password hash from response
    const { passwordHash: _passwordHash, ...userWithoutPassword } = reactivatedUser
    return apiSuccess(userWithoutPassword)
  }

  const passwordHash = await hashPassword(password)

  const newUser = await db.user.create({
    data: {
      email,
      firstName: firstName || null,
      lastName: lastName || null,
      role,
      passwordHash,
      tenantId: targetTenantId,
      isActive: true,
      timezone: 'Asia/Seoul', // Default to KST
      phoneNumber: phoneNumber || null,
      phoneVerified: phoneNumber ? true : false, // Admin-set phone numbers are considered verified
      phoneVerifiedAt: phoneNumber ? new Date() : null,
    },
  })

  // Get tenant info for logging
  const targetTenant = await db.tenant.findFirst({
    where: {
      id: targetTenantId,
    },
  })

  // Log creation action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.CREATE,
    RESOURCES.USER,
    newUser.id,
    `User ${user.email} created user ${newUser.email}`,
    {
      newUserEmail: newUser.email,
      newUserRole: newUser.role,
      targetTenantName: targetTenant?.name || targetTenantId,
    },
    request
  )

  // Remove password hash from response
  const { passwordHash: _passwordHash, ...userWithoutPassword } = newUser
  return apiSuccess(userWithoutPassword)
})

export const GET = withAuth(getUsersHandler)
export const POST = withAuth(createUserHandler)
