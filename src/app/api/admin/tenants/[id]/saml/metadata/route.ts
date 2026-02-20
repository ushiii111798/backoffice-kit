import { NextRequest } from 'next/server'
import { XMLParser } from 'fast-xml-parser'
import { withAuth } from '@/lib/api-logger-middleware'
import { UserRole } from '@prisma/client'
import { apiSuccess, apiError, withErrorHandler } from '@/lib/api-response'
import { ERROR_CODE } from '@/lib/errors'
import { AuthUser } from '@/lib/auth'

interface ParsedSamlMetadata {
  entryPoint?: string
  issuer?: string
  cert?: string
  logoutUrl?: string
  signatureAlgorithm?: string
  digestAlgorithm?: string
  wantAssertionsSigned?: boolean
  wantAuthnResponseSigned?: boolean
}

interface SamlService {
  '@_Binding'?: string
  '@_Location'?: string
}

interface SamlKeyDescriptor {
  '@_use'?: string
  KeyInfo?: {
    X509Data?: {
      X509Certificate?: string | { '#text': string }
    }
  }
  'ds:KeyInfo'?: {
    'ds:X509Data'?: {
      'ds:X509Certificate'?: string | { '#text': string }
    }
  }
}

interface SamlDescriptor {
  '@_WantAuthnRequestsSigned'?: boolean
  '@_WantAssertionsSigned'?: boolean
  SingleSignOnService?: SamlService | SamlService[]
  'md:SingleSignOnService'?: SamlService | SamlService[]
  SingleLogoutService?: SamlService | SamlService[]
  'md:SingleLogoutService'?: SamlService | SamlService[]
  KeyDescriptor?: SamlKeyDescriptor | SamlKeyDescriptor[]
  'md:KeyDescriptor'?: SamlKeyDescriptor | SamlKeyDescriptor[]
}

interface SamlEntityDescriptor {
  '@_entityID'?: string
  IDPSSODescriptor?: SamlDescriptor
  'md:IDPSSODescriptor'?: SamlDescriptor
  SPSSODescriptor?: SamlDescriptor
  'md:SPSSODescriptor'?: SamlDescriptor
  Signature?: {
    SignedInfo?: {
      SignatureMethod?: {
        '@_Algorithm'?: string
      }
    }
  }
  'ds:Signature'?: {
    'ds:SignedInfo'?: {
      'ds:SignatureMethod'?: {
        '@_Algorithm'?: string
      }
    }
  }
}

const postHandler = withErrorHandler(
  async (
    request: NextRequest,
    user: AuthUser,
    context?: { params: Promise<Record<string, string>> }
  ) => {
    if (!context?.params) {
      throw new Error('Missing tenant ID')
    }
    const params = await context.params
    const { id } = params

    // Check if user is system admin or admin of this tenant
    if (
      user.role !== UserRole.SYSTEM_ADMIN &&
      (user.role !== UserRole.ADMIN || user.tenantId !== id)
    ) {
      return apiError(ERROR_CODE.FORBIDDEN, 'Forbidden')
    }

    const body = await request.json()
    const { metadataUrl, metadataXml } = body

    let xmlContent: string

    if (metadataUrl) {
      // Fetch metadata from URL
      try {
        const response = await fetch(metadataUrl, {
          method: 'GET',
          headers: {
            'User-Agent': 'OpsNow SAML Client',
            Accept: 'application/xml, text/xml, application/samlmetadata+xml',
          },
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }

        xmlContent = await response.text()

        // Validate that we got XML content
        if (!xmlContent || !xmlContent.trim()) {
          throw new Error('Empty response from metadata URL')
        }
      } catch (error) {
        return apiError(
          ERROR_CODE.EXTERNAL_SERVICE_ERROR,
          `Failed to fetch metadata: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      }
    } else if (metadataXml) {
      // Use provided XML content
      xmlContent = metadataXml
    } else {
      return apiError(
        ERROR_CODE.MISSING_REQUIRED_FIELD,
        'Either metadataUrl or metadataXml must be provided'
      )
    }

    // Parse the XML metadata
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      textNodeName: '#text',
      parseAttributeValue: true,
      trimValues: true,
    })

    let metadata: Record<string, unknown>
    try {
      metadata = parser.parse(xmlContent) as Record<string, unknown>
    } catch {
      return apiError(ERROR_CODE.INVALID_FORMAT, 'Invalid XML format')
    }

    // Extract SAML configuration from metadata
    const parsed = parseSamlMetadata(metadata)

    if (!parsed.entryPoint) {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Could not find SSO service URL in metadata')
    }

    if (!parsed.cert) {
      return apiError(ERROR_CODE.VALIDATION_ERROR, 'Could not find X.509 certificate in metadata')
    }

    // Generate callback URL for this tenant
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${request.headers.get('origin')}`
    const callbackUrl = `${baseUrl}/api/auth/saml/callback/${id}`

    return apiSuccess({
      entryPoint: parsed.entryPoint,
      issuer: parsed.issuer || baseUrl,
      cert: parsed.cert,
      callbackUrl,
      logoutUrl: parsed.logoutUrl,
      signatureAlgorithm: parsed.signatureAlgorithm || 'sha256',
      digestAlgorithm: parsed.digestAlgorithm || 'sha256',
      wantAssertionsSigned: parsed.wantAssertionsSigned ?? false,
      wantAuthnResponseSigned: parsed.wantAuthnResponseSigned ?? false,
    })
  }
)

function parseSamlMetadata(metadata: Record<string, unknown>): ParsedSamlMetadata {
  const result: ParsedSamlMetadata = {}

  // Handle different metadata structures
  const entityDescriptor = (metadata.EntityDescriptor ||
    metadata['md:EntityDescriptor'] ||
    metadata) as SamlEntityDescriptor

  // Extract entity ID (issuer)
  if (entityDescriptor['@_entityID']) {
    result.issuer = entityDescriptor['@_entityID']
  }

  // Find IDPSSODescriptor
  const idpDescriptor =
    entityDescriptor.IDPSSODescriptor ||
    entityDescriptor['md:IDPSSODescriptor'] ||
    entityDescriptor.SPSSODescriptor ||
    entityDescriptor['md:SPSSODescriptor']

  if (idpDescriptor) {
    // Extract SSO service URL (entry point)
    const ssoServices = Array.isArray(idpDescriptor.SingleSignOnService)
      ? idpDescriptor.SingleSignOnService
      : idpDescriptor['md:SingleSignOnService']
        ? Array.isArray(idpDescriptor['md:SingleSignOnService'])
          ? idpDescriptor['md:SingleSignOnService']
          : [idpDescriptor['md:SingleSignOnService']]
        : [idpDescriptor.SingleSignOnService]

    if (ssoServices && ssoServices.length > 0) {
      // Prefer HTTP-POST binding, fallback to HTTP-Redirect
      const postBinding = ssoServices.find(
        (svc) => svc && svc['@_Binding'] === 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST'
      )
      const redirectBinding = ssoServices.find(
        (svc) => svc && svc['@_Binding'] === 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect'
      )

      const selectedBinding = postBinding || redirectBinding || ssoServices[0]
      if (selectedBinding && selectedBinding['@_Location']) {
        result.entryPoint = selectedBinding['@_Location']
      }
    }

    // Extract logout URL
    const sloServices = Array.isArray(idpDescriptor.SingleLogoutService)
      ? idpDescriptor.SingleLogoutService
      : idpDescriptor['md:SingleLogoutService']
        ? Array.isArray(idpDescriptor['md:SingleLogoutService'])
          ? idpDescriptor['md:SingleLogoutService']
          : [idpDescriptor['md:SingleLogoutService']]
        : [idpDescriptor.SingleLogoutService]

    if (sloServices && sloServices.length > 0 && sloServices[0] && sloServices[0]['@_Location']) {
      result.logoutUrl = sloServices[0]['@_Location']
    }

    // Extract signing requirements
    if (idpDescriptor['@_WantAuthnRequestsSigned'] !== undefined) {
      result.wantAuthnResponseSigned = idpDescriptor['@_WantAuthnRequestsSigned']
    }
    if (idpDescriptor['@_WantAssertionsSigned'] !== undefined) {
      result.wantAssertionsSigned = idpDescriptor['@_WantAssertionsSigned']
    }

    // Extract X.509 certificate
    const keyDescriptors = Array.isArray(idpDescriptor.KeyDescriptor)
      ? idpDescriptor.KeyDescriptor
      : idpDescriptor['md:KeyDescriptor']
        ? Array.isArray(idpDescriptor['md:KeyDescriptor'])
          ? idpDescriptor['md:KeyDescriptor']
          : [idpDescriptor['md:KeyDescriptor']]
        : [idpDescriptor.KeyDescriptor]

    if (keyDescriptors) {
      // Look for signing certificate
      const signingKey =
        keyDescriptors.find((kd) => kd && kd['@_use'] === 'signing') || keyDescriptors[0]

      if (signingKey) {
        const keyInfo = signingKey.KeyInfo || signingKey['ds:KeyInfo']
        if (keyInfo) {
          const x509Data =
            'X509Data' in keyInfo
              ? keyInfo.X509Data
              : 'ds:X509Data' in keyInfo
                ? keyInfo['ds:X509Data']
                : undefined
          if (x509Data) {
            const x509Cert =
              'X509Certificate' in x509Data
                ? x509Data.X509Certificate
                : 'ds:X509Certificate' in x509Data
                  ? x509Data['ds:X509Certificate']
                  : undefined
            if (x509Cert) {
              // Extract certificate text
              let certText =
                typeof x509Cert === 'object' && '#text' in x509Cert
                  ? x509Cert['#text']
                  : (x509Cert as string)

              // Clean up the certificate - remove whitespace but preserve the structure
              certText = certText.replace(/\s+/g, '')

              result.cert = certText
            }
          }
        }
      }
    }
  }

  // Extract signature algorithms if specified
  const signature = entityDescriptor.Signature || entityDescriptor['ds:Signature']
  if (signature) {
    const signedInfo =
      'SignedInfo' in signature
        ? signature.SignedInfo
        : 'ds:SignedInfo' in signature
          ? signature['ds:SignedInfo']
          : undefined
    if (signedInfo) {
      const signatureMethod =
        'SignatureMethod' in signedInfo
          ? signedInfo.SignatureMethod
          : 'ds:SignatureMethod' in signedInfo
            ? signedInfo['ds:SignatureMethod']
            : undefined
      if (signatureMethod && signatureMethod['@_Algorithm']) {
        const algo = signatureMethod['@_Algorithm']
        if (algo.includes('sha256')) result.signatureAlgorithm = 'sha256'
        else if (algo.includes('sha1')) result.signatureAlgorithm = 'sha1'
        else if (algo.includes('sha512')) result.signatureAlgorithm = 'sha512'
      }
    }
  }

  return result
}

export const POST = withAuth(postHandler)
