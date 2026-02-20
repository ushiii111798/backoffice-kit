import { NextRequest } from 'next/server'
import { requireAuth } from '@/lib/middleware'
import { db } from '@/lib/database'
import { reportGenerator } from '@/lib/reports/generator'
import { activityLogger, ACTIONS, RESOURCES } from '@/lib/activity-logger'
import { UserRole, ExecutionStatus, Prisma } from '@prisma/client'
import { errorLogger, logger } from '@/lib/logger'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export const POST = withErrorHandler(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await requireAuth(request)

    // Only admin and system_admin can execute reports
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.SYSTEM_ADMIN) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Insufficient permissions')
    }

    const { id: reportId } = await params

    // Check if report exists and user has access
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

    if (!report.isActive) {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Report is not active')
    }

    // Create execution record
    const execution = await db.reportExecution.create({
      data: {
        reportId: reportId,
        status: ExecutionStatus.RUNNING,
      },
    })

    // Execute the report asynchronously
    executeReport(report.id, execution.id).catch((error) => {
      errorLogger.error('Error executing report:', error)
    })

    // Log execution action
    await activityLogger.logUserAction(
      user.tenantId,
      user.id,
      ACTIONS.EXECUTE,
      RESOURCES.REPORT,
      report.id,
      `User ${user.email} executed scheduled report "${report.name}"`,
      {
        reportName: report.name,
        reportType: report.reportType,
        executionId: execution.id,
      },
      request
    )

    return apiSuccess({
      message: 'Report execution started',
      executionId: execution.id,
    })
  }
)

async function executeReport(reportId: string, executionId: string) {
  try {
    // Generate the report using the report generator
    const reportData = await reportGenerator.generateReport(reportId, executionId)

    // Update report's last run time
    await db.scheduledReport.update({
      where: {
        id: reportId,
      },
      data: {
        lastRunAt: new Date(),
        updatedAt: new Date(),
      },
    })

    logger.info(`Report ${reportId} executed successfully`)
    return reportData
  } catch (error) {
    errorLogger.error('Error executing report:', error)
    throw error
  }
}
