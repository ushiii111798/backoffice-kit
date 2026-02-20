import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole, JobStatus } from '@prisma/client'
import { jobQueue } from '@/lib/scheduler'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { AuthUser } from '@/lib/auth'

const getJobHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      throw new Error('Missing job ID')
    }
    const params = await context.params
    const job = await db.jobQueue.findUnique({
      where: { id: params.id },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        executions: {
          orderBy: { startedAt: 'desc' },
          include: {
            job: {
              select: {
                type: true,
                payload: true,
              },
            },
          },
        },
      },
    })

    if (!job) {
      throw new Error('Job not found')
    }

    return apiSuccess({ job })
  }
)

const updateJobHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      throw new Error('Missing job ID')
    }
    const params = await context.params
    const body = await request.json()
    const { action } = body

    if (action === 'cancel') {
      const success = await jobQueue.cancelJob(params.id)
      if (!success) {
        throw new Error('Failed to cancel job')
      }
      return apiSuccess({ message: 'Job cancelled successfully' })
    }

    if (action === 'retry') {
      // Reset failed job to pending for retry
      const job = await db.jobQueue.findUnique({
        where: { id: params.id },
      })

      if (!job || (job.status !== JobStatus.FAILED && job.status !== JobStatus.CANCELLED)) {
        throw new Error('Job cannot be retried')
      }

      await db.jobQueue.update({
        where: { id: params.id },
        data: {
          status: JobStatus.PENDING,
          scheduledFor: new Date(),
          lockedAt: null,
          lockedBy: null,
          error: null,
          failedAt: null,
          cancelledAt: null,
        },
      })

      return apiSuccess({ message: 'Job queued for retry' })
    }

    throw new Error('Invalid action')
  }
)

const deleteJobHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      throw new Error('Missing job ID')
    }
    const params = await context.params
    const job = await db.jobQueue.findUnique({
      where: { id: params.id },
    })

    if (!job) {
      throw new Error('Job not found')
    }

    // Only allow deletion of completed, failed, or cancelled jobs
    const deletableStatuses = [JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED] as const
    if (!deletableStatuses.includes(job.status as (typeof deletableStatuses)[number])) {
      throw new Error('Cannot delete active job')
    }

    await db.jobQueue.delete({
      where: { id: params.id },
    })

    return apiSuccess({ message: 'Job deleted successfully' })
  }
)

export const GET = withAuth(getJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})

export const PATCH = withAuth(updateJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})

export const DELETE = withAuth(deleteJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
