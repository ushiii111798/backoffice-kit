import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { requireAuth, requireRole } from '@/lib/middleware'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export const PUT = withErrorHandler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const user = await requireAuth(request)
    await requireRole(user, UserRole.SYSTEM_ADMIN)
    const params = await context.params

    const body = await request.json()
    const { name, domain } = body

    if (!name) {
      return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Name is required')
    }

    const updateData: Partial<{
      name: string
      domain: string | null
    }> = {
      name,
      domain: domain || null,
    }

    const updatedTenant = await db.tenant.update({
      where: {
        id: params.id,
      },
      data: updateData,
    })

    // Log update action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.UPDATE,
      RESOURCES.TENANT,
      updatedTenant.id,
      `System admin ${user.email} updated tenant "${updatedTenant.name}"`,
      {
        tenantName: updatedTenant.name,
        tenantDomain: updatedTenant.domain,
        updatedFields: Object.keys(updateData),
      },
      request
    )

    return apiSuccess(updatedTenant)
  }
)

export const DELETE = withErrorHandler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const user = await requireAuth(request)
    await requireRole(user, UserRole.SYSTEM_ADMIN)
    const params = await context.params

    const deletedTenant = await db.tenant.delete({
      where: {
        id: params.id,
      },
    })

    // Log delete action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.DELETE,
      RESOURCES.TENANT,
      deletedTenant.id,
      `System admin ${user.email} deleted tenant "${deletedTenant.name}"`,
      {
        tenantName: deletedTenant.name,
        tenantDomain: deletedTenant.domain,
      },
      request
    )

    return apiSuccess({ message: 'Tenant deleted successfully' })
  }
)
