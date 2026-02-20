import { NextRequest } from 'next/server'
import { db } from '@/lib/database'
import { verifyToken } from '@/lib/auth'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import type { SamlConfig } from '@/hooks/use-tenant-settings'

export const GET = withErrorHandler(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params
    const token = request.cookies.get('auth-token')?.value

    if (!token) {
      return apiError(ERROR_CODE.UNAUTHORIZED, 'Unauthorized')
    }

    const user = await verifyToken(token)
    if (!user) {
      return apiError(ERROR_CODE.TOKEN_INVALID, 'Invalid token')
    }

    // Check if user is system admin or admin of this tenant
    if (
      user.role !== UserRole.SYSTEM_ADMIN &&
      (user.role !== UserRole.ADMIN || user.tenantId !== id)
    ) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Forbidden')
    }

    const tenant = await db.tenant.findFirst({
      where: { id },
      select: {
        id: true,
        name: true,
        domain: true,
        samlEnabled: true,
        samlEntryPoint: true,
        samlIssuer: true,
        samlCert: true,
        samlCallbackUrl: true,
        samlAcceptedClockSkewMs: true,
        samlIdentifierFormat: true,
        samlSignatureAlgorithm: true,
        samlDigestAlgorithm: true,
        samlValidateInResponseTo: true,
        samlDisableRequestedAuthnContext: true,
        samlAuthnContext: true,
        samlForceAuthn: true,
        samlSkipRequestCompression: true,
        samlPrivateCert: true,
        samlDecryptionPvk: true,
        samlAdditionalParams: true,
      },
    })

    if (!tenant) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Tenant not found')
    }

    // Transform the data to match the expected SamlConfig interface
    const samlConfig: SamlConfig = {
      enabled: tenant.samlEnabled || false,
      entryPoint: tenant.samlEntryPoint || '',
      issuer: tenant.samlIssuer || '',
      cert: tenant.samlCert || '',
      signatureAlgorithm: tenant.samlSignatureAlgorithm || 'sha256',
      digestAlgorithm: tenant.samlDigestAlgorithm || 'sha256',
      identifierFormat:
        tenant.samlIdentifierFormat || 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
      acceptedClockSkewMs: tenant.samlAcceptedClockSkewMs ?? -1,
      attributeMapping: tenant.samlAdditionalParams
        ? JSON.parse(tenant.samlAdditionalParams as string).attributeMapping || {
            email: 'email',
            name: 'name',
          }
        : {
            email: 'email',
            name: 'name',
          },
    }

    return apiSuccess(samlConfig)
  }
)

export const PUT = withErrorHandler(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params
    const token = request.cookies.get('auth-token')?.value

    if (!token) {
      return apiError(ERROR_CODE.UNAUTHORIZED, 'Unauthorized')
    }

    const user = await verifyToken(token)
    if (!user) {
      return apiError(ERROR_CODE.TOKEN_INVALID, 'Invalid token')
    }

    // Check if user is system admin or admin of this tenant
    if (
      user.role !== UserRole.SYSTEM_ADMIN &&
      (user.role !== UserRole.ADMIN || user.tenantId !== id)
    ) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Forbidden')
    }

    const body = (await request.json()) as Partial<SamlConfig>

    // Validate required fields if SAML is enabled
    if (body.enabled) {
      const requiredFields = ['entryPoint', 'issuer', 'cert'] as const
      for (const field of requiredFields) {
        if (!body[field]) {
          return apiError(ERROR_CODE.MISSING_REQUIRED_FIELD, `Missing required field: ${field}`)
        }
      }
    }

    // Generate callback URL
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${request.headers.get('origin')}`
    const callbackUrl = `${baseUrl}/api/auth/saml/callback/${id}`

    // Prepare update data - map from SamlConfig to database fields
    const updateData = {
      samlEnabled: body.enabled || false,
      samlEntryPoint: body.entryPoint || null,
      samlIssuer: body.issuer || null,
      samlCert: body.cert || null,
      samlCallbackUrl: callbackUrl,
      samlAcceptedClockSkewMs: body.acceptedClockSkewMs ?? -1,
      samlIdentifierFormat:
        body.identifierFormat || 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
      samlSignatureAlgorithm: body.signatureAlgorithm || 'sha256',
      samlDigestAlgorithm: body.digestAlgorithm || 'sha256',
      samlValidateInResponseTo: false,
      samlDisableRequestedAuthnContext: false,
      samlAuthnContext: 'urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport',
      samlForceAuthn: false,
      samlSkipRequestCompression: false,
      samlPrivateCert: null,
      samlDecryptionPvk: null,
      samlAdditionalParams: body.attributeMapping
        ? { attributeMapping: body.attributeMapping }
        : undefined,
      updatedAt: new Date(),
    }

    const updatedTenant = await db.tenant.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        domain: true,
        samlEnabled: true,
        samlEntryPoint: true,
        samlIssuer: true,
        samlCert: true,
        samlCallbackUrl: true,
        samlAcceptedClockSkewMs: true,
        samlIdentifierFormat: true,
        samlSignatureAlgorithm: true,
        samlDigestAlgorithm: true,
        samlValidateInResponseTo: true,
        samlDisableRequestedAuthnContext: true,
        samlAuthnContext: true,
        samlForceAuthn: true,
        samlSkipRequestCompression: true,
        samlPrivateCert: true,
        samlDecryptionPvk: true,
        samlAdditionalParams: true,
      },
    })

    if (!updatedTenant) {
      return apiError(ERROR_CODE.NOT_FOUND, 'Tenant not found')
    }

    // Transform the updated data to match the expected SamlConfig interface
    const updatedConfig: SamlConfig = {
      enabled: updatedTenant.samlEnabled || false,
      entryPoint: updatedTenant.samlEntryPoint || '',
      issuer: updatedTenant.samlIssuer || '',
      cert: updatedTenant.samlCert || '',
      signatureAlgorithm: updatedTenant.samlSignatureAlgorithm || 'sha256',
      digestAlgorithm: updatedTenant.samlDigestAlgorithm || 'sha256',
      identifierFormat:
        updatedTenant.samlIdentifierFormat ||
        'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
      acceptedClockSkewMs: updatedTenant.samlAcceptedClockSkewMs ?? -1,
      attributeMapping: updatedTenant.samlAdditionalParams
        ? JSON.parse(updatedTenant.samlAdditionalParams as string).attributeMapping || {
            email: 'email',
            name: 'name',
          }
        : {
            email: 'email',
            name: 'name',
          },
    }

    return apiSuccess(updatedConfig)
  }
)
