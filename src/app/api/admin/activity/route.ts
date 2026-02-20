import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import {
  ActivityLog,
  User,
  Prisma,
  UserRole,
  ActivityAction,
  ActivityResource,
} from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

const getActivityHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Only admin and system_admin can view activity logs
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions')
  }

  const { searchParams } = new URL(request.url)
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '50')
  const offset = (page - 1) * limit

  // Filter parameters
  const action = searchParams.get('action')
  const resource = searchParams.get('resource')
  const userId = searchParams.get('userId')
  const success = searchParams.get('success')
  const search = searchParams.get('search')
  const startDate = searchParams.get('startDate')
  const endDate = searchParams.get('endDate')
  const tenantId = searchParams.get('tenantId')

  // Build where conditions
  const whereClause: Prisma.ActivityLogWhereInput = {}

  // Tenant filtering
  if (user.role === UserRole.ADMIN) {
    whereClause.tenantId = user.tenantId
  } else if (user.role === UserRole.SYSTEM_ADMIN && tenantId) {
    whereClause.tenantId = tenantId
  }

  // Apply filters
  if (action) {
    whereClause.action = action as ActivityAction
  }
  if (resource) {
    whereClause.resource = resource as ActivityResource
  }
  if (userId) {
    whereClause.userId = userId
  }
  if (success !== null && success !== undefined) {
    whereClause.success = success === 'true'
  }
  if (search) {
    whereClause.description = {
      contains: search,
    }
  }
  if (startDate || endDate) {
    whereClause.createdAt = {}
    if (startDate) {
      whereClause.createdAt.gte = new Date(startDate)
    }
    if (endDate) {
      whereClause.createdAt.lte = new Date(endDate)
    }
  }

  // Get logs with user information
  const logs = await db.activityLog.findMany({
    where: whereClause,
    include: {
      user: {
        select: {
          email: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: limit,
    skip: offset,
  })

  // Get total count for pagination
  const total = await db.activityLog.count({
    where: whereClause,
  })

  // Parse metadata for each log
  const logsWithParsedMetadata = logs.map(
    (log: ActivityLog & { user: Pick<User, 'email' | 'firstName' | 'lastName'> | null }) => ({
      ...log,
      metadata: log.metadata || null,
    })
  )

  return apiSuccess({
    activities: logsWithParsedMetadata,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  })
})

const deleteActivityHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Only system_admin can delete activity logs
  if (user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions')
  }

  const { searchParams } = new URL(request.url)
  const days = parseInt(searchParams.get('days') || '0')

  if (days <= 0) {
    return apiError(ERROR_CODE.INVALID_INPUT, 'Invalid days parameter')
  }

  // Delete logs older than specified days
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - days)

  const result = await db.activityLog.deleteMany({
    where: {
      createdAt: {
        lte: cutoffDate,
      },
    },
  })

  return apiSuccess({
    message: `Activity logs older than ${days} days have been deleted`,
    deletedCount: result.count,
  })
})

export const GET = withAuth(getActivityHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
export const DELETE = withAuth(deleteActivityHandler, { requiredRole: UserRole.SYSTEM_ADMIN })
