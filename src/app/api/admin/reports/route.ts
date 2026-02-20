import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { reportScheduler } from '@/lib/scheduler'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import {
  UserRole,
  Prisma,
  ReportFrequency,
  ReportType,
  TimeRange,
  NotificationType,
} from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, apiError, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

const getReportsHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Only admin and system_admin can view reports
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions')
  }

  // Get reports with tenant check
  const whereClause: Prisma.ScheduledReportWhereInput = {}

  if (user.role !== UserRole.SYSTEM_ADMIN) {
    whereClause.tenantId = user.tenantId
  }

  const reports = await db.scheduledReport.findMany({
    where: whereClause,
    orderBy: {
      createdAt: 'desc',
    },
  })

  // Fetch notifications for each report
  const reportsWithNotifications = await Promise.all(
    reports.map(async (report) => {
      const notifications = await db.reportNotification.findMany({
        where: {
          reportId: report.id,
        },
      })

      return {
        ...report,
        type: report.reportType,
        enabled: report.isActive,
        lastRun: report.lastRunAt,
        nextRun: report.nextRunAt,
        recipients: notifications
          .filter((n) => n.type === 'EMAIL')
          .flatMap((n) => {
            const config = n.config ? JSON.parse(n.config as string) : {}
            return config.recipients || []
          }),
        config: {
          timeRange: report.timeRange,
          customStartDate: report.customStartDate,
          customEndDate: report.customEndDate,
          notifications: notifications.map((n) => ({
            type: n.type,
            config: n.config ? JSON.parse(n.config as string) : {},
          })),
        },
      }
    })
  )

  // Log view action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.VIEW,
    RESOURCES.REPORT,
    undefined,
    `User ${user.email} viewed scheduled reports list`,
    { reportCount: reportsWithNotifications.length },
    request
  )

  return apiSuccess({ reports: reportsWithNotifications })
})

const createReportHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  // Only admin and system_admin can create reports
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
    return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions')
  }

  const body = await request.json()
  const {
    name,
    description,
    frequency,
    schedule,
    reportType,
    filters,
    timeRange,
    customStartDate,
    customEndDate,
    notifications = [],
  } = body

  // Validate required fields
  const validationError = validateRequiredFields(
    { name, frequency, schedule, reportType, timeRange },
    ['name', 'frequency', 'schedule', 'reportType', 'timeRange']
  )
  if (validationError) return validationError

  // Calculate next run time based on schedule
  const nextRunAt = calculateNextRunTime(schedule)

  // Validate frequency is a valid enum value
  const dbFrequency = frequency as ReportFrequency
  if (!Object.values(ReportFrequency).includes(dbFrequency)) {
    return apiError(ERROR_CODE.VALIDATION_ERROR, `Invalid frequency: ${frequency}`)
  }

  // Validate reportType is a valid enum value
  const dbReportType = reportType as ReportType
  if (!Object.values(ReportType).includes(dbReportType)) {
    return apiError(ERROR_CODE.VALIDATION_ERROR, `Invalid report type: ${reportType}`)
  }

  // Validate timeRange is a valid enum value
  const dbTimeRange = timeRange as TimeRange
  if (!Object.values(TimeRange).includes(dbTimeRange)) {
    return apiError(ERROR_CODE.VALIDATION_ERROR, `Invalid time range: ${timeRange}`)
  }

  const newReport = {
    tenantId: user.tenantId,
    name,
    description,
    frequency: dbFrequency,
    schedule,
    reportType: dbReportType,
    filters: filters ? JSON.stringify(filters) : undefined,
    timeRange: dbTimeRange,
    customStartDate: customStartDate || undefined,
    customEndDate: customEndDate || undefined,
    createdBy: user.id,
    nextRunAt,
  }

  const report = await db.scheduledReport.create({
    data: newReport,
  })

  // Create notifications if provided
  if (notifications.length > 0) {
    const notificationData = notifications.map(
      (notification: { type: string; config: unknown }) => {
        // Validate notification type is a valid enum value
        const notificationType = notification.type as NotificationType
        if (!Object.values(NotificationType).includes(notificationType)) {
          throw new Error(`Invalid notification type: ${notification.type}`)
        }

        return {
          reportId: report.id,
          type: notificationType,
          config: JSON.stringify(notification.config),
        }
      }
    )

    await db.reportNotification.createMany({
      data: notificationData,
    })
  }

  // Schedule the report
  reportScheduler.scheduleReport(report)

  // Log creation action
  await activityLogger.logUserAction(
    user.tenantId,
    user.id,
    ACTIONS.CREATE,
    RESOURCES.REPORT,
    report.id,
    `User ${user.email} created scheduled report "${report.name}"`,
    {
      reportName: report.name,
      frequency: report.frequency,
      reportType: report.reportType,
      notificationCount: notifications.length,
    },
    request
  )

  return apiSuccess({ report }, { statusCode: 201 })
})

function calculateNextRunTime(schedule: string): Date {
  // Simple cron parser - in production, use a proper cron library
  const now = new Date()

  // For demo purposes, add some basic scheduling logic
  if (schedule === '0 9 * * *') {
    // Daily at 9 AM
    const next = new Date(now)
    next.setHours(9, 0, 0, 0)
    if (next <= now) {
      next.setDate(next.getDate() + 1)
    }
    return next
  }

  if (schedule === '0 9 * * 1') {
    // Weekly on Monday at 9 AM
    const next = new Date(now)
    next.setHours(9, 0, 0, 0)
    const daysUntilMonday = (1 - next.getDay() + 7) % 7
    next.setDate(next.getDate() + daysUntilMonday)
    if (next <= now) {
      next.setDate(next.getDate() + 7)
    }
    return next
  }

  if (schedule === '0 9 1 * *') {
    // Monthly on 1st at 9 AM
    const next = new Date(now)
    next.setHours(9, 0, 0, 0)
    next.setDate(1)
    if (next <= now) {
      next.setMonth(next.getMonth() + 1)
    }
    return next
  }

  // Default to next hour
  const next = new Date(now)
  next.setHours(next.getHours() + 1, 0, 0, 0)
  return next
}

export const GET = withAuth(getReportsHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
export const POST = withAuth(createReportHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
