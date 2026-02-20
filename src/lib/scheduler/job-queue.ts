import { db } from '@/lib/database'
import { JobType, JobStatus, Prisma } from '@prisma/client'
import { logger } from '@/lib/logger'
import { randomUUID } from 'crypto'
import os from 'os'
// Import job handlers statically to avoid webpack warnings
import { reportGenerator } from '@/lib/reports/generator'
import { cleanupExpiredSessions } from '@/lib/auth'

// Type for custom job handlers
export type CustomJobHandler = (payload: JobPayload) => Promise<unknown>

// Registry for custom job handlers
const customJobHandlers = new Map<string, CustomJobHandler>()

export interface JobPayload {
  [key: string]: unknown
}

// Helper to safely convert JobPayload to Prisma InputJsonValue
function jobPayloadToJson(payload: JobPayload): Prisma.InputJsonValue {
  return payload as Prisma.InputJsonValue
}

export interface JobOptions {
  priority?: number
  maxRetries?: number
  retryDelay?: number
  scheduledFor?: Date
  tenantId?: string
  createdBy?: string
  metadata?: Record<string, unknown>
}

export class JobQueue {
  private instanceId: string
  private pollingInterval: NodeJS.Timeout | null = null
  private isProcessing = false
  private lockDuration = 5 * 60 * 1000 // 5 minutes
  private pollingIntervalMs = 5000 // 5 seconds
  private maxConcurrentJobs = 5
  private activeJobs = new Map<string, Promise<void>>()

  constructor() {
    // Generate unique instance ID for this worker
    this.instanceId = `${os.hostname()}-${process.pid}-${randomUUID()}`
    logger.info(`JobQueue initialized with instance ID: ${this.instanceId}`)
  }

  /**
   * Register a custom job handler
   */
  static registerHandler(name: string, handler: CustomJobHandler): void {
    customJobHandlers.set(name, handler)
    logger.info(`Registered custom job handler: ${name}`)
  }

  /**
   * Unregister a custom job handler
   */
  static unregisterHandler(name: string): void {
    customJobHandlers.delete(name)
    logger.info(`Unregistered custom job handler: ${name}`)
  }

  /**
   * Get all registered handler names
   */
  static getRegisteredHandlers(): string[] {
    return Array.from(customJobHandlers.keys())
  }

  /**
   * Create a new job in the queue
   */
  async createJob(type: JobType, payload: JobPayload, options: JobOptions = {}): Promise<string> {
    const job = await db.jobQueue.create({
      data: {
        type,
        payload: jobPayloadToJson(payload),
        priority: options.priority ?? 0,
        maxRetries: options.maxRetries ?? 3,
        retryDelay: options.retryDelay ?? 60000,
        scheduledFor: options.scheduledFor ?? new Date(),
        tenantId: options.tenantId,
        createdBy: options.createdBy,
        metadata: (options.metadata || {}) as Prisma.InputJsonValue,
      },
    })

    logger.info(`Created job ${job.id} of type ${type}`)
    return job.id
  }

  /**
   * Start processing jobs from the queue
   */
  start(): void {
    if (this.pollingInterval) {
      logger.warn('JobQueue is already started')
      return
    }

    logger.info('Starting JobQueue processor...')
    this.pollingInterval = setInterval(() => {
      this.processNextBatch().catch((error) => {
        logger.error('Error in job processing cycle:', error)
      })
    }, this.pollingIntervalMs)

    // Process immediately
    this.processNextBatch().catch((error) => {
      logger.error('Error in initial job processing:', error)
    })
  }

  /**
   * Stop processing jobs
   */
  async stop(): Promise<void> {
    logger.info('Stopping JobQueue processor...')

    if (this.pollingInterval) {
      clearInterval(this.pollingInterval)
      this.pollingInterval = null
    }

    // Wait for active jobs to complete
    if (this.activeJobs.size > 0) {
      logger.info(`Waiting for ${this.activeJobs.size} active jobs to complete...`)
      await Promise.all(this.activeJobs.values())
    }

    // Release any locks held by this instance
    await this.releaseLocks()

    logger.info('JobQueue processor stopped')
  }

  /**
   * Process the next batch of jobs
   */
  private async processNextBatch(): Promise<void> {
    if (this.isProcessing || this.activeJobs.size >= this.maxConcurrentJobs) {
      return
    }

    this.isProcessing = true

    try {
      // Clean up stale locks
      await this.cleanupStaleLocks()

      // Get next available jobs
      const availableSlots = this.maxConcurrentJobs - this.activeJobs.size
      const jobs = await this.getNextJobs(availableSlots)

      // Process each job
      for (const job of jobs) {
        if (this.activeJobs.size >= this.maxConcurrentJobs) {
          break
        }

        const jobPromise = this.processJob(job.id)
          .catch((error) => {
            logger.error(`Error processing job ${job.id}:`, error)
          })
          .finally(() => {
            this.activeJobs.delete(job.id)
          })

        this.activeJobs.set(job.id, jobPromise)
      }
    } finally {
      this.isProcessing = false
    }
  }

  /**
   * Get next jobs to process with locking
   */
  private async getNextJobs(
    limit: number
  ): Promise<Array<{ id: string; type: JobType; payload: Prisma.JsonValue }>> {
    const now = new Date()

    // Use a transaction to atomically select and lock jobs
    return await db.$transaction(async (tx) => {
      // Find available jobs
      const jobs = await tx.jobQueue.findMany({
        where: {
          status: {
            in: [JobStatus.PENDING, JobStatus.RETRYING],
          },
          scheduledFor: {
            lte: now,
          },
          OR: [{ lockedAt: null }, { lockedAt: { lt: new Date(Date.now() - this.lockDuration) } }],
        },
        orderBy: [{ priority: 'desc' }, { scheduledFor: 'asc' }],
        take: limit,
        select: {
          id: true,
          type: true,
          payload: true,
        },
      })

      if (jobs.length === 0) {
        return []
      }

      // Lock the jobs
      const jobIds = jobs.map((job) => job.id)
      await tx.jobQueue.updateMany({
        where: {
          id: { in: jobIds },
          OR: [{ lockedAt: null }, { lockedAt: { lt: new Date(Date.now() - this.lockDuration) } }],
        },
        data: {
          lockedAt: now,
          lockedBy: this.instanceId,
          status: JobStatus.RUNNING,
        },
      })

      return jobs
    })
  }

  /**
   * Process a single job
   */
  private async processJob(jobId: string): Promise<void> {
    const startTime = Date.now()
    let job

    try {
      // Get the full job details
      job = await db.jobQueue.findUnique({
        where: { id: jobId },
      })

      if (!job || job.lockedBy !== this.instanceId) {
        logger.warn(`Job ${jobId} not found or not locked by this instance`)
        return
      }

      logger.info(`Processing job ${jobId} of type ${job.type}`)

      // Create execution record
      const execution = await db.jobExecution.create({
        data: {
          jobId: job.id,
          instanceId: this.instanceId,
          status: JobStatus.RUNNING,
          startedAt: new Date(),
        },
      })

      // Update job start time
      await db.jobQueue.update({
        where: { id: job.id },
        data: { startedAt: new Date() },
      })

      // Execute the job based on type
      const result = await this.executeJob(job.type, job.payload as JobPayload, job)

      // Mark job as completed
      const duration = Date.now() - startTime
      await db.$transaction([
        db.jobQueue.update({
          where: { id: job.id },
          data: {
            status: JobStatus.COMPLETED,
            completedAt: new Date(),
            lockedAt: null,
            lockedBy: null,
            result: result as Prisma.InputJsonValue,
          },
        }),
        db.jobExecution.update({
          where: { id: execution.id },
          data: {
            status: JobStatus.COMPLETED,
            completedAt: new Date(),
            duration,
          },
        }),
      ])

      logger.info(`Job ${jobId} completed successfully in ${duration}ms`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)

      logger.error(`Job ${jobId} failed:`, error)

      if (!job) {
        return
      }

      // Check if we should retry
      const shouldRetry = job.retryCount < job.maxRetries
      const newStatus = shouldRetry ? JobStatus.RETRYING : JobStatus.FAILED
      const nextRetryTime = shouldRetry
        ? new Date(Date.now() + job.retryDelay * Math.pow(2, job.retryCount))
        : undefined

      await db.jobQueue.update({
        where: { id: job.id },
        data: {
          status: newStatus,
          retryCount: shouldRetry ? job.retryCount + 1 : job.retryCount,
          scheduledFor: nextRetryTime,
          failedAt: shouldRetry ? undefined : new Date(),
          error: errorMessage,
          lockedAt: null,
          lockedBy: null,
        },
      })

      if (shouldRetry) {
        logger.info(`Job ${jobId} will be retried at ${nextRetryTime}`)
      }
    }
  }

  /**
   * Execute a job based on its type
   */
  private async executeJob(type: JobType, payload: JobPayload, _job: unknown): Promise<unknown> {
    switch (type) {
      case JobType.SCHEDULED_REPORT:
        return await reportGenerator.generateReport(
          payload.reportId as string,
          payload.executionId as string
        )

      case JobType.SESSION_CLEANUP:
        return await cleanupExpiredSessions()

      case JobType.DATA_CLEANUP:
        return await this.cleanupOldData(payload)

      case JobType.CUSTOM:
        // Handle custom jobs using the handler registry
        const handlerName = (payload.handler as string) || (payload.handlerName as string)
        if (!handlerName) {
          throw new Error('Custom job missing handler name')
        }

        const handler = customJobHandlers.get(handlerName)
        if (!handler) {
          throw new Error(`No handler registered for: ${handlerName}`)
        }

        return await handler(payload)

      default:
        throw new Error(`Unknown job type: ${type}`)
    }
  }

  /**
   * Clean up old data
   */
  private async cleanupOldData(payload: JobPayload): Promise<Record<string, number>> {
    const daysToKeep = (payload.daysToKeep as number) ?? 30
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000)

    const results = await db.$transaction([
      db.reportExecution.deleteMany({
        where: {
          createdAt: { lte: cutoffDate },
        },
      }),
      db.activityLog.deleteMany({
        where: {
          createdAt: { lte: cutoffDate },
        },
      }),
      db.jobExecution.deleteMany({
        where: {
          createdAt: { lte: cutoffDate },
        },
      }),
    ])

    return {
      reportExecutions: results[0].count,
      activityLogs: results[1].count,
      jobExecutions: results[2].count,
    }
  }

  /**
   * Clean up stale locks
   */
  private async cleanupStaleLocks(): Promise<void> {
    const staleTime = new Date(Date.now() - this.lockDuration)

    const result = await db.jobQueue.updateMany({
      where: {
        status: JobStatus.RUNNING,
        lockedAt: { lt: staleTime },
      },
      data: {
        status: JobStatus.PENDING,
        lockedAt: null,
        lockedBy: null,
      },
    })

    if (result.count > 0) {
      logger.info(`Released ${result.count} stale job locks`)
    }
  }

  /**
   * Release all locks held by this instance
   */
  private async releaseLocks(): Promise<void> {
    const result = await db.jobQueue.updateMany({
      where: {
        lockedBy: this.instanceId,
      },
      data: {
        status: JobStatus.PENDING,
        lockedAt: null,
        lockedBy: null,
      },
    })

    if (result.count > 0) {
      logger.info(`Released ${result.count} job locks for instance ${this.instanceId}`)
    }
  }

  /**
   * Get job statistics
   */
  async getStats(): Promise<{
    pending: number
    running: number
    completed: number
    failed: number
    activeJobs: number
    instanceId: string
  }> {
    const [pending, running, completed, failed] = await Promise.all([
      db.jobQueue.count({ where: { status: JobStatus.PENDING } }),
      db.jobQueue.count({ where: { status: JobStatus.RUNNING } }),
      db.jobQueue.count({ where: { status: JobStatus.COMPLETED } }),
      db.jobQueue.count({ where: { status: JobStatus.FAILED } }),
    ])

    return {
      pending,
      running,
      completed,
      failed,
      activeJobs: this.activeJobs.size,
      instanceId: this.instanceId,
    }
  }

  /**
   * Cancel a job
   */
  async cancelJob(jobId: string): Promise<boolean> {
    const job = await db.jobQueue.findUnique({
      where: { id: jobId },
    })

    if (!job || job.status === JobStatus.COMPLETED || job.status === JobStatus.CANCELLED) {
      return false
    }

    await db.jobQueue.update({
      where: { id: jobId },
      data: {
        status: JobStatus.CANCELLED,
        cancelledAt: new Date(),
        lockedAt: null,
        lockedBy: null,
      },
    })

    return true
  }
}

export const jobQueue = new JobQueue()
