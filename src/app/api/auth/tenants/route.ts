import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { apiSuccess, withErrorHandler } from '@/lib/api-response'
import { withApiLogging } from '@/lib/api-logger-middleware'

const getTenantsHandler = withErrorHandler(async (_request: NextRequest) => {
  const availableTenants = await db.tenant.findMany({
    where: {
      isActive: true,
      samlEnabled: true,
    },
    select: {
      id: true,
      name: true,
      domain: true,
      samlEnabled: true,
    },
    orderBy: {
      name: 'asc',
    },
  })

  return apiSuccess({ tenants: availableTenants })
})

export const GET = withApiLogging(getTenantsHandler, { skipAuth: true })
