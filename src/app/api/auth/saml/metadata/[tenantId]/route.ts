import { NextRequest, NextResponse } from 'next/server'
import { getTenantSamlConfig, generateSamlMetadata } from '@/lib/saml'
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

    const metadata = generateSamlMetadata(config)

    return new NextResponse(metadata, {
      headers: {
        'Content-Type': 'application/xml',
        'Cache-Control': 'no-cache',
      },
    })
  } catch (error) {
    authLogger.error('SAML metadata error', error)
    return NextResponse.json({ error: 'Failed to generate metadata' }, { status: 500 })
  }
}
