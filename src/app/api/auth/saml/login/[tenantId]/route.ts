import { NextRequest, NextResponse } from 'next/server'
import { createSamlInstance, getTenantSamlConfig } from '@/lib/saml'
import { authLogger } from '@/lib/logger'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  const { tenantId } = await params
  try {
    const config = await getTenantSamlConfig(tenantId)

    if (!config) {
      return NextResponse.json({ error: 'SAML not configured for this tenant' }, { status: 404 })
    }

    const samlInstance = createSamlInstance(config)

    const authUrl = await samlInstance.getAuthorizeUrlAsync('', '', {})

    // Decode the SAML request to debug
    const url = new URL(authUrl)
    const samlRequest = url.searchParams.get('SAMLRequest')
    if (samlRequest) {
      try {
        const decodedRequest = Buffer.from(samlRequest, 'base64').toString('utf-8')
        authLogger.debug('Decoded SAML Request', { decodedRequest })
      } catch (e) {
        authLogger.warn('Could not decode SAML request', e)
      }
    }

    return NextResponse.redirect(authUrl)
  } catch (error) {
    authLogger.error('SAML login error', error)
    return NextResponse.json({ error: 'SAML login failed' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  return GET(request, { params })
}
