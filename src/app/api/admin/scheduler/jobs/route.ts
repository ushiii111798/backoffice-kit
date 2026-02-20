import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole, JobStatus, JobType, Prisma } from '@prisma/client'
import { jobQueue } from '@/lib/scheduler'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { AuthUser } from '@/lib/auth'

const getJobsHandler = withErrorHandler(async (request: NextRequest) => {
  const searchParams = request.nextUrl.searchParams
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '20')
  const status = searchParams.get('status') as JobStatus | null
  const type = searchParams.get('type')
  const tenantId = searchParams.get('tenantId')

  const skip = (page - 1) * limit

  // Build where clause
  const where: Prisma.JobQueueWhereInput = {}
  if (status) {
    where.status = status as JobStatus
  }
  if (type) {
    where.type = type as JobType
  }
  if (tenantId) {
    where.tenantId = tenantId
  }

  // Get jobs with pagination
  const [jobs, total] = await Promise.all([
    db.jobQueue.findMany({
      where,
      orderBy: [{ status: 'asc' }, { priority: 'desc' }, { scheduledFor: 'asc' }],
      skip,
      take: limit,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
        executions: {
          orderBy: { startedAt: 'desc' },
          take: 1,
        },
      },
    }),
    db.jobQueue.count({ where }),
  ])

  // Get queue stats
  const stats = await jobQueue.getStats()

  return apiSuccess({
    jobs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    stats,
  })
})

const createJobHandler = withErrorHandler(async (request: NextRequest, user: AuthUser) => {
  const body = await request.json()
  const { type, payload, priority, scheduledFor, tenantId, metadata } = body

  if (!type || !payload) {
    throw new Error('Type and payload are required')
  }

  const jobId = await jobQueue.createJob(type, payload, {
    priority,
    scheduledFor: scheduledFor ? new Date(scheduledFor) : undefined,
    tenantId,
    createdBy: user.id,
    metadata,
  })

  const job = await db.jobQueue.findUnique({
    where: { id: jobId },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  })

  return apiSuccess({ job }, { status: 201 })
})

export const GET = withAuth(getJobsHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})

export const POST = withAuth(createJobHandler, {
  requiredRoles: [UserRole.SYSTEM_ADMIN],
})
