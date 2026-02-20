import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuth, requireRole } from '@/lib/middleware'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export const GET = withErrorHandler(async (request: NextRequest) => {
  const user = await requireAuth(request)
  await requireRole(user, UserRole.SYSTEM_ADMIN)

  const tenantsWithUserCount = await db.tenant.findMany({
    select: {
      id: true,
      name: true,
      domain: true,
      isActive: true,
      createdAt: true,
      _count: {
        select: {
          users: true,
        },
      },
    },
  })

  // Return tenants with _count structure as expected by frontend
  const tenantsWithCount = tenantsWithUserCount.map(
    (tenant: (typeof tenantsWithUserCount)[number]) => ({
      id: tenant.id,
      name: tenant.name,
      domain: tenant.domain,
      isActive: tenant.isActive,
      createdAt: tenant.createdAt,
      updatedAt: tenant.createdAt, // Using createdAt as updatedAt is not selected
      _count: {
        users: tenant._count.users,
      },
    })
  )

  // Log view action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.VIEW,
    RESOURCES.TENANT,
    undefined,
    `System admin ${user.email} viewed tenants list`,
    { tenantCount: tenantsWithCount.length },
    request
  )

  return apiSuccess({ tenants: tenantsWithCount })
})

export const POST = withErrorHandler(async (request: NextRequest) => {
  const user = await requireAuth(request)
  await requireRole(user, UserRole.SYSTEM_ADMIN)

  const body = await request.json()
  const { name, domain } = body

  if (!name) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Name is required')
  }

  const newTenant = await db.tenant.create({
    data: {
      name,
      domain: domain || null,
      isActive: true,
    },
  })

  // Log creation action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.CREATE,
    RESOURCES.TENANT,
    newTenant.id,
    `System admin ${user.email} created tenant "${newTenant.name}"`,
    {
      tenantName: newTenant.name,
      tenantDomain: newTenant.domain,
    },
    request
  )

  return apiSuccess(newTenant)
})
