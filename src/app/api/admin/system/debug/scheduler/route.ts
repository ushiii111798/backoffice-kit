import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole, JobStatus } from '@prisma/client'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { db } from '@/lib/database'
import { distributedScheduler } from '@/lib/scheduler'
import parser from 'cron-parser'

const getSchedulerDebugHandler = withErrorHandler(async (request: NextRequest) => {
  const searchParams = request.nextUrl.searchParams
  const includeJobs = searchParams.get('includeJobs') !== 'false'
  const includeExecutions = searchParams.get('includeExecutions') === 'true'

  // Get scheduler status - handle uninitialized case
  let schedulerStatus
  let scheduledTasks
  let isInitialized = false

  try {
    schedulerStatus = distributedScheduler.getStatus()
    scheduledTasks = distributedScheduler.getScheduledTasks()
    isInitialized = schedulerStatus.isInitialized
  } catch {
    // Scheduler not initialized yet
    schedulerStatus = {
      nodeId: 'not-initialized',
      instanceId: 'not-initialized',
      isActive: false,
      isInitialized: false,
      startedAt: null,
      activeTasks: 0,
    }
    scheduledTasks = new Map()
  }

  // Get job queue statistics
  const [totalJobs, pendingJobs, runningJobs, failedJobs] = await Promise.all([
    db.jobQueue.count(),
    db.jobQueue.count({ where: { status: JobStatus.PENDING } }),
    db.jobQueue.count({ where: { status: JobStatus.RUNNING } }),
    db.jobQueue.count({ where: { status: JobStatus.FAILED } }),
  ])

  // Get recent jobs if requested
  let recentJobs: Array<{
    id: string
    type: string
    status: string
    createdAt: Date
    payload: unknown
    tenant?: {
      id: string
      name: string
    } | null
    executions?: Array<{
      id: string
      status: string
      startedAt: Date | null
      completedAt: Date | null
    }>
  }> = []
  if (includeJobs) {
    recentJobs = await db.jobQueue.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        executions: includeExecutions
          ? {
              orderBy: { startedAt: 'desc' },
              take: 5,
            }
          : false,
      },
    })
  }

  // Get scheduled reports
  const scheduledReports = await db.scheduledReport.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      frequency: true,
      schedule: true,
      lastRunAt: true,
      tenantId: true,
      tenant: {
        select: {
          name: true,
        },
      },
    },
  })

  // Calculate next run times for scheduled tasks
  const tasksWithNextRun = Array.from(scheduledTasks.entries()).map(([id, info]) => {
    let nextRun = null
    let cronDescription = info.schedule

    try {
      if (info.schedule && info.schedule !== 'manual') {
        const interval = parser.parse(info.schedule)
        nextRun = interval.next().toDate()
        cronDescription = isInitialized
          ? distributedScheduler.describeCronSchedule(info.schedule)
          : info.schedule
      }
    } catch {
      // Invalid cron expression
    }

    return {
      id,
      name: info.name,
      type: info.type,
      schedule: info.schedule,
      description: cronDescription,
      isActive: info.isActive,
      lastRun: info.lastRun,
      nextRun,
      metadata: info.metadata,
    }
  })

  // Get job types and their counts
  const jobTypeCounts = await db.jobQueue.groupBy({
    by: ['type'],
    _count: {
      type: true,
    },
  })

  // Get recent job executions
  const recentExecutions = await db.jobExecution.findMany({
    orderBy: { startedAt: 'desc' },
    take: 10,
    include: {
      job: {
        select: {
          type: true,
          tenantId: true,
          tenant: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  })

  return apiSuccess({
    scheduler: {
      status: schedulerStatus,
      uptime: isInitialized ? distributedScheduler.getUptime() : 0,
      tasksCount: scheduledTasks.size,
      isInitialized: isInitialized,
    },
    statistics: {
      totalJobs,
      pendingJobs,
      runningJobs,
      failedJobs,
      successRate: totalJobs > 0 ? ((totalJobs - failedJobs) / totalJobs) * 100 : 100,
      jobTypes: jobTypeCounts.map((item) => ({
        type: item.type,
        count: item._count.type,
      })),
    },
    scheduledTasks: tasksWithNextRun,
    scheduledReports,
    recentJobs,
    recentExecutions,
  })
})

export const GET = withAuth(getSchedulerDebugHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
