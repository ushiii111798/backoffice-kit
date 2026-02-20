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

type AuthOptions = NonNullable<Parameters<typeof withAuth>[1]>
type RequiredRole = NonNullable<AuthOptions['requiredRoles']>[number]

describe('withAuth RBAC guard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns a 403-style payload when role is not allowed', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      role: 'USER',
      tenantId: 'tenant-1',
      totpEnabled: false,
    })

    const handler = withAuth(async () => NextResponse.json({ ok: true }), {
      requiredRoles: ['ADMIN' as RequiredRole],
    })

    const request = new Request('http://localhost/api/admin/users') as unknown as Parameters<
      typeof handler
    >[0]
    const response = await handler(request)
    const payload = await response.json()

    expect(response.status).toBe(403)
    expect(payload.success).toBe(false)
    expect(payload.error?.code).toBe('INSUFFICIENT_PERMISSIONS')
  })

  it('allows SYSTEM_ADMIN when requiredRoles does not include SYSTEM_ADMIN explicitly', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'sys-1',
      email: 'sys@example.com',
      role: 'SYSTEM_ADMIN',
      tenantId: 'tenant-root',
      totpEnabled: true,
    })

    const handler = withAuth(async () => NextResponse.json({ ok: true }), {
      requiredRoles: ['ADMIN' as RequiredRole],
    })

    const request = new Request('http://localhost/api/admin/users') as unknown as Parameters<
      typeof handler
    >[0]
    const response = await handler(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.ok).toBe(true)
  })

  it('blocks ADMIN requests when TOTP enrollment is missing', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      tenantId: 'tenant-1',
      totpEnabled: false,
    })

    const handler = withAuth(async () => NextResponse.json({ ok: true }), {
      requiredRoles: ['ADMIN' as RequiredRole],
    })

    const request = new Request('http://localhost/api/admin/users') as unknown as Parameters<
      typeof handler
    >[0]
    const response = await handler(request)
    const payload = await response.json()

    expect(response.status).toBe(403)
    expect(payload.success).toBe(false)
    expect(payload.error?.code).toBe('TOTP_ENROLLMENT_REQUIRED')
  })
})
