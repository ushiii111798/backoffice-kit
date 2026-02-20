import { NextRequest } from 'next/server'
import { apiError } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'

export async function GET(_request: NextRequest) {
  // This endpoint is deprecated - SAML metadata should be retrieved per tenant
  return apiError(
    ERROR_CODE.GONE,
    'Global SAML metadata is no longer supported. Please use /api/auth/saml/metadata/[tenantId] for tenant-specific metadata.',
    410
  )
}
