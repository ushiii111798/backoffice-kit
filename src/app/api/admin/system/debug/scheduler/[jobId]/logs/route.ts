import { NextRequest } from 'next/server'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, handleApiError } from '@/lib/api-response'
import { db } from '@/lib/database'
import { AuthUser } from '@/lib/auth'

async function getJobLogsHandler(
  request: NextRequest,
  user: AuthUser,
  context?: { params: Promise<Record<string, string>> }
) {
  try {
    if (!context?.params) {
      throw new Error('Missing job ID')
    }
    const params = await context.params
    const { jobId } = params

    if (!jobId) {
      throw new Error('Job ID not found in request')
    }

    // Get job details with executions
    const job = await db.jobQueue.findUnique({
      where: { id: jobId },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        executions: {
          orderBy: { startedAt: 'desc' },
          take: 10,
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
      throw new Error(`Job not found: ${jobId}`)
    }

    // Format execution logs
    const logs = job.executions.map((execution) => ({
      id: execution.id,
      status: execution.status,
      startedAt: execution.startedAt,
      completedAt: execution.completedAt,
      duration: execution.duration,
      error: execution.error,
      logs: execution.logs,
      instanceId: execution.instanceId,
    }))

    return apiSuccess({
      job: {
        id: job.id,
        type: job.type,
        status: job.status,
        payload: job.payload,
        priority: job.priority,
        createdAt: job.createdAt,
        scheduledFor: job.scheduledFor,
        tenant: job.tenant,
        metadata: job.metadata,
        error: job.error,
      },
      executions: logs,
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export const GET = withAuth(getJobLogsHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
