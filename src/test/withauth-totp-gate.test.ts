import { NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { requireAuthMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
}))

vi.mock('@/lib/access-logger', () => ({
  logApiRequest: vi.fn(() => 'test-request-id'),
  logApiResponse: vi.fn(),
  logApiError: vi.fn(),
}))

vi.mock('@/lib/middleware', () => ({
  requireAuth: requireAuthMock,
  requireRole: vi.fn(),
}))

import { withAuth } from '@/lib/api-logger-middleware'

describe('withAuth TOTP gate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks non-allowlisted paths when privileged user has no TOTP', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      tenantId: 'tenant-1',
      totpEnabled: false,
    })

    const handler = withAuth(async () => NextResponse.json({ ok: true }))
    const request = {
      url: 'http://localhost/api/admin/users',
      nextUrl: {
        pathname: '/api/admin/users',
      },
    } as unknown as Parameters<typeof handler>[0]

    const response = await handler(request)
    const payload = await response.json()

    expect(response.status).toBe(403)
    expect(payload).toMatchObject({
      success: false,
      error: {
        code: 'TOTP_ENROLLMENT_REQUIRED',
      },
    })
  })

  it('allows /api/user/totp/* paths when privileged user has no TOTP', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      tenantId: 'tenant-1',
      totpEnabled: false,
    })

    const handler = withAuth(async () => NextResponse.json({ ok: true }))
    const request = {
      url: 'http://localhost/api/user/totp/enroll',
      nextUrl: {
        pathname: '/api/user/totp/enroll',
      },
    } as unknown as Parameters<typeof handler>[0]

    const response = await handler(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload).toEqual({ ok: true })
  })
})
