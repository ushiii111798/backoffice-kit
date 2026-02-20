import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { db } from '@/lib/database'
import { logActivity } from '@/lib/activity-logger'
import { apiSuccess, apiError, handleApiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

type DbUserPermission = Parameters<typeof db.userPermissions.create>[0]['data']['permission']

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const authUser = await requireAuth(request)

    // Only admins can manage permissions
    if (authUser.role !== 'ADMIN' && authUser.role !== 'SYSTEM_ADMIN') {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Access denied')
    }

    const body = (await request.json()) as { permission?: unknown }
    const requestedPermission = body.permission

    if (requestedPermission !== 'ACCESS_DASHBOARD') {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Invalid permission')
    }

    const userPermission = 'ACCESS_DASHBOARD' as DbUserPermission

    // Check if user exists and belongs to the same tenant (or system admin)
    const targetUser = await db.user.findFirst({
      where: {
        id,
        ...(authUser.role !== 'SYSTEM_ADMIN' && { tenantId: authUser.tenantId }),
      },
    })

    if (!targetUser) {
      return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
    }

    // Don't add permissions to system admins
    if (targetUser.role === 'SYSTEM_ADMIN') {
      return apiError(ERROR_CODE.OPERATION_NOT_ALLOWED, 'Cannot modify system admin permissions')
    }

    // Check if permission already exists
    const existingPermission = await db.userPermissions.findFirst({
      where: {
        userId: id,
        permission: userPermission,
      },
    })

    if (existingPermission) {
      return apiError(ERROR_CODE.ALREADY_EXISTS, 'Permission already granted')
    }

    // Add permission
    await db.userPermissions.create({
      data: {
        userId: id,
        permission: userPermission,
      },
    })

    // Log activity
    await logActivity({
      tenantId: authUser.tenantId,
      userId: authUser.id,
      action: 'UPDATE',
      resource: 'PERMISSION',
      resourceId: id,
      description: `Granted ${userPermission} permission to user ${targetUser.email}`,
      metadata: {
        targetUserId: id,
        permission: userPermission,
      },
      ipAddress:
        request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    })

    return apiSuccess({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const authUser = await requireAuth(request)

    // Only admins can manage permissions
    if (authUser.role !== 'ADMIN' && authUser.role !== 'SYSTEM_ADMIN') {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Access denied')
    }

    const body = (await request.json()) as { permission?: unknown }
    const requestedPermission = body.permission

    if (requestedPermission !== 'ACCESS_DASHBOARD') {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Invalid permission')
    }

    const userPermission = 'ACCESS_DASHBOARD' as DbUserPermission

    // Check if user exists and belongs to the same tenant (or system admin)
    const targetUser = await db.user.findFirst({
      where: {
        id,
        ...(authUser.role !== 'SYSTEM_ADMIN' && { tenantId: authUser.tenantId }),
      },
    })

    if (!targetUser) {
      return apiError(ERROR_CODE.NOT_FOUND, 'User not found')
    }

    // Delete permission
    await db.userPermissions.deleteMany({
      where: {
        userId: id,
        permission: userPermission,
      },
    })

    // Log activity
    await logActivity({
      tenantId: authUser.tenantId,
      userId: authUser.id,
      action: 'UPDATE',
      resource: 'PERMISSION',
      resourceId: id,
      description: `Revoked ${userPermission} permission from user ${targetUser.email}`,
      metadata: {
        targetUserId: id,
        permission: userPermission,
      },
      ipAddress:
        request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined,
      userAgent: request.headers.get('user-agent') || undefined,
    })

    return apiSuccess({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}
