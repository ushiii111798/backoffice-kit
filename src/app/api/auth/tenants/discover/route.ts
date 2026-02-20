import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { withApiLogging } from '@/lib/api-logger-middleware'

const discoverTenantsHandler = withErrorHandler(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url)
  const email = searchParams.get('email')

  if (!email) {
    return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, 'Email parameter is required')
  }

  const domain = email.split('@')[1]
  if (!domain) {
    return apiError(ERROR_CODE.INVALID_FORMAT, 'Invalid email format')
  }

  // Find tenants with matching domain and SAML enabled
  const matchingTenants = await db.tenant.findMany({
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

  // If no exact match, look for similar domains (common variations)
  let suggestedTenants: typeof matchingTenants = []
  if (matchingTenants.length === 0) {
    // Look for partial matches or common domain patterns
    const domainParts = domain.split('.')
    const baseDomain = domainParts.slice(-2).join('.') // Get main domain (e.g., "example.com" from "mail.example.com")

    suggestedTenants = await db.tenant.findMany({
      where: {
        isActive: true,
        samlEnabled: true,
        domain: {
          contains: baseDomain,
        },
      },
      select: {
        id: true,
        name: true,
        domain: true,
        samlEnabled: true,
      },
      take: 3,
    })
  }

  return apiSuccess({
    exact: matchingTenants,
    suggested: suggestedTenants,
    domain: domain,
  })
})

export const GET = withApiLogging(discoverTenantsHandler, { skipAuth: true })
