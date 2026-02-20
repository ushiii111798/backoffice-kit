import { NextRequest, NextResponse } from 'next/server'
import { createSamlInstance, getTenantSamlConfig, findOrCreateSamlUser } from '@/lib/saml'
import { generateToken } from '@/lib/auth'
import { authLogger } from '@/lib/logger'

export async function POST(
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

    let samlResponse: string | null = null

    // Try to extract SAML response from form data
    try {
      const contentType = request.headers.get('content-type') || ''

      if (contentType.includes('application/x-www-form-urlencoded')) {
        // Standard form POST
        const body = await request.text()

        const params = new URLSearchParams(body)
        samlResponse = params.get('SAMLResponse')
      } else if (contentType.includes('multipart/form-data')) {
        // Multipart form data
        const formData = await request.formData()

        samlResponse = formData.get('SAMLResponse') as string
      } else {
        // Try text parsing as fallback
        const body = await request.text()

        if (body.length > 0) {
          const params = new URLSearchParams(body)
          samlResponse = params.get('SAMLResponse')
        }
      }
    } catch {
      return NextResponse.json({ error: 'Failed to parse SAML request' }, { status: 400 })
    }

    if (!samlResponse) {
      return NextResponse.json({ error: 'No SAML response provided' }, { status: 400 })
    }

    let profile: { profile: import('@/lib/saml').SamlProfile }
    try {
      // The validatePostResponseAsync method expects a body object with SAMLResponse
      const body = { SAMLResponse: samlResponse }
      profile = (await samlInstance.validatePostResponseAsync(body)) as {
        profile: import('@/lib/saml').SamlProfile
      }
    } catch (error) {
      authLogger.error('SAML validation failed', error)

      return NextResponse.json(
        {
          error: 'SAML validation failed',
          details: error instanceof Error ? error.message : String(error),
        },
        { status: 400 }
      )
    }

    // Create SAML profile object
    // const samlProfile = {
    //   nameID: profile.nameID || '',
    //   nameIDFormat: profile.nameIDFormat || '',
    //   sessionIndex: profile.sessionIndex || '',
    //   email:
    //     profile.email ||
    //     profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ||
    //     '',
    //   firstName:
    //     profile.firstName ||
    //     profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname'] ||
    //     '',
    //   lastName:
    //     profile.lastName ||
    //     profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname'] ||
    //     '',
    //   groups: (profile.groups ||
    //     profile['http://schemas.microsoft.com/ws/2008/06/identity/claims/groups'] ||
    //     []) as string[],
    //   tenantDomain:
    //     profile.tenantDomain ||
    //     profile['http://schemas.microsoft.com/identity/claims/tenantdomain'] ||
    //     '',
    // }

    // Find or create user
    const user = await findOrCreateSamlUser(profile.profile)

    if (!user) {
      return NextResponse.json({ error: 'Authentication failed' }, { status: 401 })
    }

    // Generate JWT token and save to database
    const token = await generateToken(user.id)

    // Create a response that redirects to a client-side page
    // We'll use an HTML response with a meta refresh to handle the redirect properly
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Redirecting...</title>
          <meta http-equiv="refresh" content="0; url=/">
        </head>
        <body>
          <p>Authentication successful. Redirecting...</p>
          <script>window.location.href = '/';</script>
        </body>
      </html>
    `

    const response = new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html',
      },
    })

    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax', // Must be 'lax' for SAML callbacks from external domains
      maxAge: 24 * 60 * 60 * 1000, // 24 hours (in milliseconds)
      path: '/',
    })

    authLogger.info('Setting auth-token cookie', {
      token: token.substring(0, 20) + '...',
      secure: process.env.NODE_ENV === 'production',
      nodeEnv: process.env.NODE_ENV,
    })

    return response
  } catch (error) {
    authLogger.error('SAML callback error', error)
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 })
  }
}
