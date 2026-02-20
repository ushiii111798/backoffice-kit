import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { UserRole } from '@prisma/client'
import { withAuth } from '@/lib/api-logger-middleware'
import { apiSuccess, withErrorHandler, validateRequiredFields } from '@/lib/api-response'
import { AuthUser } from '@/lib/auth'

const getTenantsHandler = withErrorHandler(async (_request: NextRequest, _user: AuthUser) => {
  const allTenants = await db.tenant.findMany()
  return apiSuccess({ tenants: allTenants })
})

const createTenantHandler = withErrorHandler(async (request: NextRequest, _user: AuthUser) => {
  const { name, domain } = await request.json()

  const validationError = validateRequiredFields({ name }, ['name'])
  if (validationError) return validationError

  const newTenant = await db.tenant.create({
    data: {
      name,
      domain,
    },
  })

  return apiSuccess({ tenant: newTenant }, { statusCode: 201 })
})

export const GET = withAuth(getTenantsHandler, { requiredRole: UserRole.ADMIN })
export const POST = withAuth(createTenantHandler, { requiredRole: UserRole.ADMIN })
