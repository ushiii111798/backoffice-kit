import * as cron from 'node-cron'
import parser from 'cron-parser'
import { db } from '@/lib/database'
import { logger } from '@/lib/logger'
import { jobQueue } from './job-queue'

const JOB_TYPE = {
  SCHEDULED_REPORT: 'SCHEDULED_REPORT',
} as const

interface ScheduledTaskInfo {
  name: string
  type: 'system' | 'report' | 'custom'
  schedule: string
  isActive: boolean
  lastRun?: Date
  metadata?: Record<string, unknown>
}

export class DistributedScheduler {
  private scheduledTasks: Map<string, cron.ScheduledTask> = new Map()
  private taskInfo: Map<string, ScheduledTaskInfo> = new Map()
  private isInitialized = false
  private startTime: Date | null = null
  private nodeId = `scheduler-${process.pid}-${Math.random().toString(36).substring(7)}`

  async initialize() {
    if (this.isInitialized) return

    logger.info('Initializing distributed scheduler...')

    // Set start time
    this.startTime = new Date()

    // Start the job queue processor
    jobQueue.start()

    // Load and schedule report jobs
    await this.scheduleReportJobs()

    this.isInitialized = true
    logger.info('Distributed scheduler initialized')
  }

  private async scheduleReportJobs() {
    // Load all active scheduled reports
    const reports = await db.scheduledReport.findMany({
      where: { isActive: true },
    })

    for (const report of reports) {
      this.scheduleReport(report)
    }

    logger.info(`Scheduled ${reports.length} report jobs`)
  }

  scheduleReport(report: {
    id: string
    name?: string
    frequency: string
    schedule: string
    isActive: boolean
    tenantId: string
  }) {
    try {
      const taskId = `report-${report.id}`

      // Remove existing schedule if exists
      if (this.scheduledTasks.has(taskId)) {
        const existingTask = this.scheduledTasks.get(taskId)
        if (existingTask) {
          existingTask.stop()
          logger.info(`Stopped existing schedule for report ${report.id}`)
        }
        this.scheduledTasks.delete(taskId)
      }

      // Don't schedule if report is not active
      if (!report.isActive) {
        logger.info(`Report ${report.id} is not active, skipping scheduling`)
        return
      }

      // Validate cron expression
      if (!this.isValidCronExpression(report.schedule)) {
        logger.error(`Invalid cron expression for report ${report.id}: ${report.schedule}`)
        // Still register in taskInfo for UI display
        this.taskInfo.set(taskId, {
          name: report.name || `Report ${report.id}`,
          type: 'report',
          schedule: report.schedule || 'manual',
          isActive: false,
          metadata: {
            reportId: report.id,
            tenantId: report.tenantId,
            frequency: report.frequency,
            error: 'Invalid schedule',
          },
        })
        return
      }

      // Create scheduled task that adds job to queue
      const task = cron.schedule(
        report.schedule,
        async () => {
          try {
            // Check if report is still active
            const currentReport = await db.scheduledReport.findFirst({
              where: {
                id: report.id,
                isActive: true,
              },
            })

            if (!currentReport) {
              logger.info(`Report ${report.id} is no longer active`)
              this.unscheduleReport(report.id)
              return
            }

            // Create execution record
            const execution = await db.reportExecution.create({
              data: {
                reportId: report.id,
                status: 'RUNNING',
              },
            })

            // Add job to queue
            await jobQueue.createJob(
              JOB_TYPE.SCHEDULED_REPORT as never,
              {
                reportId: report.id,
                executionId: execution.id,
              },
              {
                priority: 5,
                tenantId: report.tenantId,
                metadata: {
                  reportName: report.name,
                  scheduled: true,
                },
              }
            )

            // Update next run time
            const nextRunAt = this.calculateNextRunTime(report.schedule)
            await db.scheduledReport.update({
              where: { id: report.id },
              data: {
                lastRunAt: new Date(),
                nextRunAt,
              },
            })

            logger.info(`Queued scheduled report ${report.id} for execution`)
          } catch (error) {
            logger.error(`Error queueing scheduled report ${report.id}:`, error)
          }
        },
        {
          timezone: 'UTC',
        }
      )

      task.start() // Start explicitly
      this.scheduledTasks.set(taskId, task)
      this.taskInfo.set(taskId, {
        name: report.name || `Report ${report.id}`,
        type: 'report',
        schedule: report.schedule,
        isActive: true,
        metadata: {
          reportId: report.id,
          tenantId: report.tenantId,
          frequency: report.frequency,
        },
      })
      logger.info(`Scheduled report ${report.id} (${report.name}) with cron: ${report.schedule}`)
    } catch (error) {
      logger.error(`Error scheduling report ${report.id}:`, error)
    }
  }

  unscheduleReport(reportId: string) {
    const taskId = `report-${reportId}`
    if (this.scheduledTasks.has(taskId)) {
      this.scheduledTasks.get(taskId)?.stop()
      this.scheduledTasks.delete(taskId)
      this.taskInfo.delete(taskId)
      logger.info(`Unscheduled report ${reportId}`)
    }
  }

  async refreshSchedule() {
    logger.info('Refreshing schedules...')

    // Clear all report schedules
    for (const [taskId, task] of Array.from(this.scheduledTasks.entries())) {
      if (taskId.startsWith('report-')) {
        task.stop()
        this.scheduledTasks.delete(taskId)
      }
    }

    // Reload all active reports
    await this.scheduleReportJobs()

    logger.info('Schedules refreshed')
  }

  private isValidCronExpression(expression: string): boolean {
    try {
      parser.parse(expression)
      return true
    } catch {
      return false
    }
  }

  private calculateNextRunTime(schedule: string): Date {
    try {
      // Use cron-parser for accurate calculation
      const interval = parser.parse(schedule, {
        currentDate: new Date(),
        tz: 'UTC',
      })

      return interval.next().toDate()
    } catch (error) {
      logger.error(`Error parsing cron expression '${schedule}':`, error)

      // Fallback to simple calculation for common patterns
      const now = new Date()

      // Daily at 9 AM
      if (schedule === '0 9 * * *') {
        const next = new Date(now)
        next.setUTCHours(9, 0, 0, 0)
        if (next <= now) {
          next.setDate(next.getDate() + 1)
        }
        return next
      }

      // Weekly on Monday at 9 AM
      if (schedule === '0 9 * * 1') {
        const next = new Date(now)
        next.setUTCHours(9, 0, 0, 0)
        const daysUntilMonday = (1 - next.getUTCDay() + 7) % 7
        next.setDate(next.getDate() + daysUntilMonday)
        if (next <= now) {
          next.setDate(next.getDate() + 7)
        }
        return next
      }

      // Monthly on 1st at 9 AM
      if (schedule === '0 9 1 * *') {
        const next = new Date(now)
        next.setUTCHours(9, 0, 0, 0)
        next.setUTCDate(1)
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
  }

  async getSchedulerStats() {
    const jobStats = await jobQueue.getStats()
    const activeSchedules = Array.from(this.scheduledTasks.keys())

    return {
      ...jobStats,
      activeSchedules,
      isInitialized: this.isInitialized,
    }
  }

  getScheduledJobs() {
    // For backward compatibility - returns task IDs
    return Array.from(this.scheduledTasks.keys())
  }

  getScheduleDescription(schedule: string): string {
    // Common patterns
    const patterns: Record<string, string> = {
      '* * * * *': 'Every minute',
      '0 * * * *': 'Every hour',
      '0 0 * * *': 'Daily at midnight',
      '0 9 * * *': 'Daily at 9:00 AM',
      '0 9 * * 1': 'Weekly on Monday at 9:00 AM',
      '0 9 1 * *': 'Monthly on the 1st at 9:00 AM',
      '0 0 * * 0': 'Weekly on Sunday at midnight',
      '0 0 1 * *': 'Monthly on the 1st at midnight',
      '0 0 1 1 *': 'Yearly on January 1st at midnight',
    }

    if (patterns[schedule]) {
      return patterns[schedule]
    }

    // Try to parse and describe
    try {
      const interval = parser.parse(schedule)
      const next = interval.next().toDate()
      return `Next run: ${next.toLocaleString('en-US', { timeZone: 'UTC' })} UTC`
    } catch {
      return 'Custom schedule'
    }
  }

  async destroy() {
    logger.info('Destroying distributed scheduler...')

    // Stop all scheduled tasks
    for await (const task of Array.from(this.scheduledTasks.values())) {
      await task.stop()
    }
    this.scheduledTasks.clear()
    this.taskInfo.clear()

    // Stop job queue processor
    await jobQueue.stop()

    this.isInitialized = false
    logger.info('Distributed scheduler destroyed')
  }

  // Public methods for debugging and monitoring
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      tasksCount: this.scheduledTasks.size,
      startTime: this.startTime,
      nodeId: this.nodeId,
      instanceId: process.env.INSTANCE_ID || 'unknown',
      isActive: this.isInitialized,
      activeTasks: this.scheduledTasks.size,
      startedAt: this.startTime,
    }
  }

  getUptime() {
    if (!this.startTime || !this.isInitialized) return 0
    return Date.now() - this.startTime.getTime()
  }

  getScheduledTasks(): Map<string, ScheduledTaskInfo> {
    return new Map(this.taskInfo)
  }

  describeCronSchedule(schedule: string): string {
    try {
      // Simple descriptions for common cron patterns
      const descriptions: Record<string, string> = {
        '0 * * * *': 'Every hour',
        '0 0 * * *': 'Daily at midnight',
        '0 9 * * *': 'Daily at 9:00 AM',
        '0 0 * * 0': 'Weekly on Sunday',
        '0 0 1 * *': 'Monthly on the 1st',
        '*/5 * * * *': 'Every 5 minutes',
        '*/15 * * * *': 'Every 15 minutes',
        '*/30 * * * *': 'Every 30 minutes',
      }

      return descriptions[schedule] || schedule
    } catch {
      return schedule
    }
  }

  private updateTaskLastRun(taskId: string) {
    const info = this.taskInfo.get(taskId)
    if (info) {
      info.lastRun = new Date()
    }
  }

  // Pause a scheduled task
  pauseTask(taskId: string): boolean {
    logger.info(`Attempting to pause task: ${taskId}`)
    logger.info(`Available tasks: ${Array.from(this.scheduledTasks.keys()).join(', ')}`)
    logger.info(`Available task info: ${Array.from(this.taskInfo.keys()).join(', ')}`)

    const task = this.scheduledTasks.get(taskId)
    const info = this.taskInfo.get(taskId)

    if (!task) {
      logger.warn(`Task not found in scheduledTasks: ${taskId}`)
    }
    if (!info) {
      logger.warn(`Task info not found in taskInfo: ${taskId}`)
    }

    // For tasks with only taskInfo (e.g., invalid cron), just update the status
    if (!task && info) {
      info.isActive = false
      logger.info(`Paused task (info only): ${taskId}`)
      return true
    }

    if (task && info) {
      task.stop()
      info.isActive = false
      logger.info(`Paused task: ${taskId}`)
      return true
    }
    return false
  }

  // Resume a paused task
  resumeTask(taskId: string): boolean {
    const task = this.scheduledTasks.get(taskId)
    const info = this.taskInfo.get(taskId)

    // For tasks with only taskInfo (e.g., invalid cron), just update the status
    if (!task && info) {
      info.isActive = true
      logger.info(`Resumed task (info only): ${taskId}`)
      return true
    }

    if (task && info) {
      task.start()
      info.isActive = true
      logger.info(`Resumed task: ${taskId}`)
      return true
    }
    return false
  }

  // Manually trigger a scheduled task
  async triggerTask(taskId: string): Promise<boolean> {
    try {
      const info = this.taskInfo.get(taskId)
      if (!info) {
        logger.warn(`Task not found: ${taskId}`)
        return false
      }

      this.updateTaskLastRun(taskId)

      if (taskId.startsWith('report-')) {
        const reportId = taskId.substring(7)
        const report = await db.scheduledReport.findUnique({
          where: { id: reportId },
        })

        if (report) {
          const execution = await db.reportExecution.create({
            data: {
              reportId: report.id,
              status: 'RUNNING',
            },
          })

          await jobQueue.createJob(
            JOB_TYPE.SCHEDULED_REPORT as never,
            {
              reportId: report.id,
              executionId: execution.id,
            },
            {
              priority: 5,
              tenantId: report.tenantId,
              metadata: {
                reportName: report.name,
                scheduled: false,
                manual: true,
              },
            }
          )
        }
      }

      logger.info(`Manually triggered task: ${taskId}`)
      return true
    } catch (error) {
      logger.error(`Error triggering task ${taskId}:`, error)
      return false
    }
  }
}

// Singleton instance with proper handling for HMR
let globalSchedulerInstance: DistributedScheduler | undefined

// Use global to persist across HMR in development
if (process.env.NODE_ENV === 'development') {
  // @ts-expect-error - global augmentation for HMR persistence
  if (!global.__distributedScheduler) {
    // @ts-expect-error - global augmentation for HMR persistence
    global.__distributedScheduler = new DistributedScheduler()
  }
  // @ts-expect-error - global augmentation for HMR persistence
  globalSchedulerInstance = global.__distributedScheduler
} else {
  globalSchedulerInstance = new DistributedScheduler()
}

export const distributedScheduler = globalSchedulerInstance!
