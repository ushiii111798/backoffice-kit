import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole, Prisma } from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

const getActivityStatsHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Only admin and system_admin can view activity statistics
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions')
  }

  const { searchParams } = new URL(request.url)
  const days = parseInt(searchParams.get('days') || '30')
  const tenantId = searchParams.get('tenantId')

  // Calculate date range
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  // Build where clause
  const whereClause: Prisma.ActivityLogWhereInput = {
    createdAt: {
      gte: startDate,
    },
  }

  // Add tenant filter if needed
  if (user.role === UserRole.ADMIN) {
    whereClause.tenantId = user.tenantId
  } else if (user.role === UserRole.SYSTEM_ADMIN && tenantId) {
    whereClause.tenantId = tenantId
  }

  const scopedTenantId = typeof whereClause.tenantId === 'string' ? whereClause.tenantId : undefined

  // Get total activity count
  const totalActivity = await db.activityLog.count({
    where: whereClause,
  })

  // Get activity by action
  const activityByAction = await db.activityLog.groupBy({
    by: ['action'],
    where: whereClause,
    _count: {
      action: true,
    },
    orderBy: {
      _count: {
        action: 'desc',
      },
    },
  })

  const formattedActionStats = activityByAction.map((item) => ({
    action: item.action,
    count: item._count.action,
  }))

  // Get activity by resource
  const activityByResource = await db.activityLog.groupBy({
    by: ['resource'],
    where: whereClause,
    _count: {
      resource: true,
    },
    orderBy: {
      _count: {
        resource: 'desc',
      },
    },
  })

  const formattedResourceStats = activityByResource.map((item) => ({
    resource: item.resource,
    count: item._count.resource,
  }))

  // Get success vs failure rate
  const successFailureResult = await db.activityLog.groupBy({
    by: ['success'],
    where: whereClause,
    _count: {
      success: true,
    },
  })

  const successFailure = {
    successful: successFailureResult.find((r) => r.success === true)?._count.success || 0,
    failed: successFailureResult.find((r) => r.success === false)?._count.success || 0,
  }

  // Get most active users
  const mostActiveUsers = await db.activityLog.groupBy({
    by: ['userId'],
    where: whereClause,
    _count: {
      userId: true,
    },
    orderBy: {
      _count: {
        userId: 'desc',
      },
    },
    take: 10,
  })

  // Get user details for the most active users
  const userIds = mostActiveUsers
    .map((item) => item.userId)
    .filter((id): id is string => Boolean(id))

  const userWhere: Prisma.UserWhereInput = {
    id: {
      in: userIds,
    },
  }

  if (scopedTenantId) {
    userWhere.tenantId = scopedTenantId
  }

  const userDetails = await db.user.findMany({
    where: userWhere,
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
    },
  })

  const formattedActiveUsers = mostActiveUsers.map((item) => {
    const user = userDetails.find((u) => u.id === item.userId)
    return {
      userId: item.userId,
      email: user?.email,
      firstName: user?.firstName,
      lastName: user?.lastName,
      count: item._count.userId,
    }
  })

  // Get recent failed actions
  const recentFailures = await db.activityLog.findMany({
    where: {
      ...whereClause,
      success: false,
    },
    select: {
      id: true,
      action: true,
      resource: true,
      description: true,
      errorMessage: true,
      createdAt: true,
      user: {
        select: {
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 10,
  })

  const formattedFailures = recentFailures.map((item) => ({
    id: item.id,
    action: item.action,
    resource: item.resource,
    description: item.description,
    errorMessage: item.errorMessage,
    createdAt: item.createdAt,
    userEmail: item.user?.email,
  }))

  // Get activity trend (daily activity for the past week)
  const weekStart = new Date()
  weekStart.setDate(weekStart.getDate() - 7)

  // Get activity trend (daily activity for the past week)
  let activityTrend: Array<{ date: Date | string; count: number }> = []

  try {
    // For PostgreSQL, use proper date truncation
    if (scopedTenantId) {
      activityTrend = await db.$queryRaw`
        SELECT DATE(created_at) as date, COUNT(*)::int as count
        FROM "activity_logs"
        WHERE created_at >= ${weekStart}
        AND tenant_id = ${scopedTenantId}
        GROUP BY DATE(created_at)
        ORDER BY DATE(created_at)
      `
    } else {
      activityTrend = await db.$queryRaw`
        SELECT DATE(created_at) as date, COUNT(*)::int as count
        FROM "activity_logs"
        WHERE created_at >= ${weekStart}
        GROUP BY DATE(created_at)
        ORDER BY DATE(created_at)
      `
    }
  } catch (error) {
    // Fallback to empty array if query fails
    console.error('Activity trend query failed:', error)
    activityTrend = []
  }

  return apiSuccess({
    totalActivities: totalActivity,
    uniqueUsers: formattedActiveUsers.length,
    topActions: formattedActionStats,
    activityByHour: activityTrend,
    period: {
      days,
      startDate: startDate.toISOString(),
      endDate: new Date().toISOString(),
    },
    activityByAction: formattedActionStats,
    activityByResource: formattedResourceStats,
    successFailure,
    mostActiveUsers: formattedActiveUsers,
    recentFailures: formattedFailures,
  })
})

export const GET = withAuth(getActivityStatsHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
