import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withApiLogging } from '@/lib/api-logger-middleware'

const getTenantByDomainHandler = withErrorHandler(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url)
  const domain = searchParams.get('domain')

  if (!domain) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Domain parameter is required')
  }

  // Find tenants with matching domain and SAML enabled
  const matchingTenant = await db.tenant.findFirst({
    where: {
      isActive: true,
      samlEnabled: true,
      domain: domain,
    },
    select: {
      id: true,
      name: true,
      domain: true,
      samlEnabled: true,
    },
  })

  if (!matchingTenant) {
    return apiError(ERROR_CODE.NOT_FOUND, 'No SSO configuration found for this domain')
  }

  return apiSuccess({
    id: matchingTenant.id,
    name: matchingTenant.name,
    domain: matchingTenant.domain,
    settings: {
      samlEnabled: matchingTenant.samlEnabled,
    },
  })
})

export const GET = withApiLogging(getTenantByDomainHandler, { skipAuth: true })
