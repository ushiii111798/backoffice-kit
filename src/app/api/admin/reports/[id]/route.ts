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
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

const getReportHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      return apiError(ERROR_CODE.INVALID_INPUT, 'Missing report ID')
    }
    const params = await context.params
    // Only admin and system_admin can view reports
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Insufficient permissions')
    }

    const { id: reportId } = await params

    // Get report with tenant check
    const whereClause: Prisma.ScheduledReportWhereInput = {
      id: reportId,
    }

    if (user.role !== UserRole.SYSTEM_ADMIN) {
      whereClause.tenantId = user.tenantId
    }

    const report = await db.scheduledReport.findFirst({
      where: whereClause,
    })

    if (!report) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Report not found')
    }

    // Get notifications for this report
    const notifications = await db.reportNotification.findMany({
      where: {
        reportId,
      },
    })

    // Parse notification configs
    const parsedNotifications = notifications.map((n) => ({
      ...n,
      config: n.config ? JSON.parse(n.config as string) : {},
    }))

    // Get recent executions
    const executions = await db.reportExecution.findMany({
      where: {
        reportId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10,
    })

    return apiSuccess({
      ...report,
      notifications: parsedNotifications,
      executions,
    })
  }
)

const updateReportHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      return apiError(ERROR_CODE.INVALID_INPUT, 'Missing report ID')
    }
    const params = await context.params
    // Only admin and system_admin can update reports
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Insufficient permissions')
    }

    const { id: reportId } = await params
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
      isActive,
      notifications,
    } = body

    // Check if report exists and user has access
    const whereClause: Prisma.ScheduledReportWhereInput = {
      id: reportId,
    }

    if (user.role !== UserRole.SYSTEM_ADMIN) {
      whereClause.tenantId = user.tenantId
    }

    const existingReport = await db.scheduledReport.findFirst({
      where: whereClause,
    })

    if (!existingReport) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Report not found')
    }

    // Build update data object with only provided fields
    const updateData: Prisma.ScheduledReportUpdateInput = {
      updatedAt: new Date(),
    }

    // Only update fields that are provided
    if (name !== undefined) updateData.name = name
    if (description !== undefined) updateData.description = description
    if (isActive !== undefined) updateData.isActive = isActive
    if (filters !== undefined) updateData.filters = JSON.stringify(filters)

    // Handle date fields - convert empty strings to null
    if (customStartDate !== undefined) {
      updateData.customStartDate = customStartDate === '' ? null : customStartDate
    }
    if (customEndDate !== undefined) {
      updateData.customEndDate = customEndDate === '' ? null : customEndDate
    }

    // Handle frequency validation and update
    if (frequency !== undefined) {
      const dbFrequency = frequency as ReportFrequency
      if (!Object.values(ReportFrequency).includes(dbFrequency)) {
        return apiError(ERROR_CODE.VALIDATION_ERROR, `Invalid frequency: ${frequency}`)
      }
      updateData.frequency = dbFrequency
    }

    // Handle reportType validation and update
    if (reportType !== undefined) {
      const dbReportType = reportType as ReportType
      if (!Object.values(ReportType).includes(dbReportType)) {
        return apiError(ERROR_CODE.VALIDATION_ERROR, `Invalid report type: ${reportType}`)
      }
      updateData.reportType = dbReportType
    }

    // Handle timeRange validation and update
    if (timeRange !== undefined) {
      const dbTimeRange = timeRange as TimeRange
      if (!Object.values(TimeRange).includes(dbTimeRange)) {
        return apiError(ERROR_CODE.VALIDATION_ERROR, `Invalid time range: ${timeRange}`)
      }
      updateData.timeRange = dbTimeRange
    }

    // Handle schedule update and recalculate next run time if needed
    if (schedule !== undefined) {
      updateData.schedule = schedule
      updateData.nextRunAt = calculateNextRunTime(schedule)
    }

    // Update report
    const updatedReport = await db.scheduledReport.update({
      where: {
        id: reportId,
      },
      data: updateData,
    })

    // Update notifications only if provided
    if (notifications !== undefined) {
      // Delete existing notifications
      await db.reportNotification.deleteMany({
        where: {
          reportId,
        },
      })

      // Create new notifications if any
      if (notifications.length > 0) {
        const notificationData = notifications.map(
          (notification: { type: string; config: unknown }) => {
            // Validate notification type is a valid enum value
            const notificationType = notification.type as NotificationType
            if (!Object.values(NotificationType).includes(notificationType)) {
              throw new Error(`Invalid notification type: ${notification.type}`)
            }

            return {
              reportId: reportId,
              type: notificationType,
              config: JSON.stringify(notification.config),
            }
          }
        )

        await db.reportNotification.createMany({
          data: notificationData,
        })
      }
    }

    // Reschedule the report only if it's active
    if (updatedReport.isActive) {
      reportScheduler.scheduleReport(updatedReport)
    } else {
      // Unschedule if it's inactive
      reportScheduler.unscheduleReport(updatedReport.id)
    }

    return apiSuccess(updatedReport)
  }
)

const deleteReportHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      return apiError(ERROR_CODE.INVALID_INPUT, 'Missing report ID')
    }
    const params = await context.params
    // Only admin and system_admin can delete reports
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.INSUFFICIENT_PERMISSIONS, 'Insufficient permissions')
    }

    const { id: reportId } = await params

    // Check if report exists and user has access
    const whereClause: Prisma.ScheduledReportWhereInput = {
      id: reportId,
    }

    if (user.role !== UserRole.SYSTEM_ADMIN) {
      whereClause.tenantId = user.tenantId
    }

    const existingReport = await db.scheduledReport.findFirst({
      where: whereClause,
    })

    if (!existingReport) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Report not found')
    }

    // Delete related notifications first (due to foreign key constraints)
    await db.reportNotification.deleteMany({
      where: {
        reportId,
      },
    })

    // Delete related executions
    await db.reportExecution.deleteMany({
      where: {
        reportId,
      },
    })

    // Delete the report itself
    await db.scheduledReport.delete({
      where: {
        id: reportId,
      },
    })

    // Unschedule the report
    reportScheduler.unscheduleReport(reportId)

    // Log deletion action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.DELETE,
      RESOURCES.REPORT,
      reportId,
      `User ${user.email} deleted scheduled report "${existingReport.name}"`,
      {
        reportName: existingReport.name,
        reportType: existingReport.reportType,
      },
      request
    )

    return apiSuccess({ message: 'Report deleted successfully' })
  }
)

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

export const GET = withAuth(getReportHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})

export const PUT = withAuth(updateReportHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})

export const DELETE = withAuth(deleteReportHandler, {
  requiredRoles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN],
})
