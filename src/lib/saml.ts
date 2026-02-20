import { SAML, ValidateInResponseTo, SignatureAlgorithm } from '@node-saml/passport-saml'
import { db } from './database'
import { AuthUser } from './auth'
import { UserRole } from '@prisma/client'

export interface SamlConfig {
  entryPoint: string
  issuer: string
  callbackUrl: string
  cert: string
  acceptedClockSkewMs?: number
  identifierFormat?: string
  signatureAlgorithm?: string
  digestAlgorithm?: string
  decryptionPvk?: string
  privateCert?: string
  validateInResponseTo?: boolean
  disableRequestedAuthnContext?: boolean
  authnContext?: string[]
  forceAuthn?: boolean
  skipRequestCompression?: boolean
  additionalParams?: Record<string, string>
}

export interface SamlProfile {
  nameID: string
  nameIDFormat: string
  sessionIndex: string
  email: string
  firstName?: string
  lastName?: string
  groups?: string[]
  tenantDomain?: string
  [key: string]: string | string[] | undefined
}

export function createSamlInstance(config: SamlConfig): SAML {
  return new SAML({
    entryPoint: config.entryPoint,
    issuer: config.issuer,
    callbackUrl: config.callbackUrl,
    idpCert: config.cert,
    acceptedClockSkewMs: config.acceptedClockSkewMs || -1,
    identifierFormat:
      config.identifierFormat || 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
    signatureAlgorithm: (config.signatureAlgorithm as SignatureAlgorithm) || 'sha256',
    digestAlgorithm: (config.digestAlgorithm as string) || 'sha256',
    decryptionPvk: config.decryptionPvk,
    // privateCert: config.privateCert,
    validateInResponseTo: config.validateInResponseTo
      ? ValidateInResponseTo.ifPresent
      : ValidateInResponseTo.never,
    disableRequestedAuthnContext: config.disableRequestedAuthnContext ?? false,
    authnContext: config.authnContext || [
      'urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport',
    ],
    forceAuthn: config.forceAuthn ?? false,
    skipRequestCompression: config.skipRequestCompression ?? false,
    additionalParams: config.additionalParams || {},
    wantAssertionsSigned: false,
    wantAuthnResponseSigned: false,
  })
}

export async function findOrCreateSamlUser(profile: SamlProfile): Promise<AuthUser | null> {
  if (!profile.email) {
    throw new Error('Email is required for SAML authentication')
  }

  // Try to find existing user
  const existingUser = await db.user.findFirst({
    where: {
      email: profile.email,
      isActive: true,
    },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          domain: true,
        },
      },
    },
  })

  if (existingUser) {
    // Update user info from SAML profile
    await db.user.update({
      where: {
        id: existingUser.id,
      },
      data: {
        firstName: profile.firstName || existingUser.firstName,
        lastName: profile.lastName || existingUser.lastName,
        updatedAt: new Date(),
      },
    })

    // Fetch user permissions
    const userWithPermissions = await db.user.findFirst({
      where: { id: existingUser.id },
      include: {
        permissions: {
          select: { permission: true },
        },
      },
    })

    return {
      id: existingUser.id,
      email: existingUser.email,
      firstName: existingUser.firstName,
      lastName: existingUser.lastName,
      role: existingUser.role,
      timezone: existingUser.timezone || 'Asia/Seoul',
      tenantId: existingUser.tenantId,
      tenant: existingUser.tenant,
      permissions: userWithPermissions?.permissions.map((p) => p.permission) || [],
      phoneNumber: existingUser.phoneNumber,
      phoneVerified: existingUser.phoneVerified,
      phoneVerifiedAt: existingUser.phoneVerifiedAt,
      totpEnabled: existingUser.totpEnabled,
    }
  }

  // Find tenant by domain mapping
  let tenantId: string | null = null

  if (profile.tenantDomain) {
    const tenant = await db.tenant.findFirst({
      where: {
        domain: profile.tenantDomain,
        isActive: true,
      },
      select: {
        id: true,
      },
    })

    if (tenant) {
      tenantId = tenant.id
    }
  }

  // If no tenant found by domain, try to extract domain from email
  if (!tenantId) {
    const emailDomain = profile.email.split('@')[1]
    const tenant = await db.tenant.findFirst({
      where: {
        domain: emailDomain,
        isActive: true,
      },
      select: {
        id: true,
      },
    })

    if (tenant) {
      tenantId = tenant.id
    }
  }

  if (!tenantId) {
    throw new Error(`No tenant found for email domain: ${profile.email}`)
  }

  // Create new user with SAML profile
  const newUser = await db.user.create({
    data: {
      email: profile.email,
      passwordHash: '', // SAML users don't have passwords
      firstName: profile.firstName || null,
      lastName: profile.lastName || null,
      role: UserRole.USER, // Default role, can be customized based on groups
      tenantId,
      isActive: true,
    },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
          domain: true,
        },
      },
    },
  })

  return {
    id: newUser.id,
    email: newUser.email,
    firstName: newUser.firstName,
    lastName: newUser.lastName,
    role: newUser.role,
    timezone: newUser.timezone || 'Asia/Seoul',
    tenantId: newUser.tenantId,
    tenant: newUser.tenant!,
    permissions: [], // New users have no permissions by default
    phoneNumber: newUser.phoneNumber,
    phoneVerified: newUser.phoneVerified,
    phoneVerifiedAt: newUser.phoneVerifiedAt,
    totpEnabled: newUser.totpEnabled,
  }
}

export function generateSamlMetadata(config: SamlConfig): string {
  const metadata = `<?xml version="1.0"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" 
                     xmlns:ds="http://www.w3.org/2000/09/xmldsig#" 
                     entityID="${config.issuer}">
  <md:SPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:KeyDescriptor use="signing">
      <ds:KeyInfo>
        <ds:X509Data>
          <ds:X509Certificate>${config.cert}</ds:X509Certificate>
        </ds:X509Data>
      </ds:KeyInfo>
    </md:KeyDescriptor>
    <md:KeyDescriptor use="encryption">
      <ds:KeyInfo>
        <ds:X509Data>
          <ds:X509Certificate>${config.cert}</ds:X509Certificate>
        </ds:X509Data>
      </ds:KeyInfo>
    </md:KeyDescriptor>
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:AssertionConsumerService index="1" 
                                 isDefault="true" 
                                 Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" 
                                 Location="${config.callbackUrl}" />
  </md:SPSSODescriptor>
</md:EntityDescriptor>`

  return metadata
}

// Deprecated: Use getTenantSamlConfig instead
// This function is kept for backward compatibility but should not be used
export function getSamlConfig(): SamlConfig {
  throw new Error(
    'Global SAML configuration is no longer supported. Please use tenant-specific SAML configuration.'
  )
}

export async function getTenantSamlConfig(tenantId: string): Promise<SamlConfig | null> {
  const tenant = await db.tenant.findFirst({
    where: {
      id: tenantId,
      isActive: true,
    },
    select: {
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

  if (!tenant || !tenant.samlEnabled) {
    return null
  }

  // Validate required fields
  if (!tenant.samlEntryPoint || !tenant.samlIssuer || !tenant.samlCert || !tenant.samlCallbackUrl) {
    return null
  }

  return {
    entryPoint: tenant.samlEntryPoint,
    issuer: tenant.samlIssuer,
    callbackUrl: tenant.samlCallbackUrl,
    cert: tenant.samlCert,
    acceptedClockSkewMs: tenant.samlAcceptedClockSkewMs || -1,
    identifierFormat:
      tenant.samlIdentifierFormat || 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
    signatureAlgorithm: tenant.samlSignatureAlgorithm || 'sha256',
    digestAlgorithm: tenant.samlDigestAlgorithm || 'sha256',
    decryptionPvk: tenant.samlDecryptionPvk || undefined,
    privateCert: tenant.samlPrivateCert || undefined,
    validateInResponseTo: tenant.samlValidateInResponseTo || false,
    disableRequestedAuthnContext: tenant.samlDisableRequestedAuthnContext || false,
    authnContext: tenant.samlAuthnContext
      ? [tenant.samlAuthnContext]
      : ['urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport'],
    forceAuthn: tenant.samlForceAuthn || false,
    skipRequestCompression: tenant.samlSkipRequestCompression || false,
    additionalParams: tenant.samlAdditionalParams
      ? JSON.parse(tenant.samlAdditionalParams as string)
      : {},
  }
}

export async function getTenantByDomain(domain: string): Promise<string | null> {
  const tenant = await db.tenant.findFirst({
    where: {
      domain,
      isActive: true,
    },
    select: {
      id: true,
    },
  })

  return tenant ? tenant.id : null
}
