import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  requireAuthMock,
  hashPasswordMock,
  sendTransactionalEmailMock,
  tenantFindFirstMock,
  userFindFirstMock,
  userCreateMock,
  userUpdateManyMock,
  otpCreateMock,
  otpFindFirstMock,
  otpUpdateMock,
} = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  hashPasswordMock: vi.fn(),
  sendTransactionalEmailMock: vi.fn(),
  tenantFindFirstMock: vi.fn(),
  userFindFirstMock: vi.fn(),
  userCreateMock: vi.fn(),
  userUpdateManyMock: vi.fn(),
  otpCreateMock: vi.fn(),
  otpFindFirstMock: vi.fn(),
  otpUpdateMock: vi.fn(),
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

vi.mock('@/lib/database', () => ({
  db: {
    tenant: {
      findFirst: tenantFindFirstMock,
    },
    user: {
      findFirst: userFindFirstMock,
      create: userCreateMock,
      updateMany: userUpdateManyMock,
    },
    oTPVerification: {
      create: otpCreateMock,
      findFirst: otpFindFirstMock,
      update: otpUpdateMock,
    },
  },
}))

vi.mock('@/lib/auth', async () => {
  const actual = await vi.importActual<typeof import('@/lib/auth')>('@/lib/auth')
  return {
    ...actual,
    hashPassword: hashPasswordMock,
  }
})

vi.mock('@/lib/notifications/transactional-email', () => ({
  sendTransactionalEmail: sendTransactionalEmailMock,
}))

import { POST as invitePost } from '@/app/api/admin/users/invite/route'
import { POST as acceptInvitePost } from '@/app/api/auth/invite/accept/route'

describe('tenant invite API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks tenant admin from inviting into a different tenant', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      tenantId: 'tenant-1',
      totpEnabled: true,
    })

    const request = new Request('http://localhost/api/admin/users/invite', {
      method: 'POST',
      body: JSON.stringify({
        email: 'invited@example.com',
        tenantId: 'tenant-2',
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof invitePost>[0]

    const response = await invitePost(request)
    const payload = await response.json()

    expect(response.status).toBe(403)
    expect(payload.success).toBe(false)
    expect(otpCreateMock).not.toHaveBeenCalled()
    expect(sendTransactionalEmailMock).not.toHaveBeenCalled()
  })

  it('creates inactive invited user, OTP, and sends email', async () => {
    requireAuthMock.mockResolvedValue({
      id: 'sysadmin-1',
      email: 'sysadmin@example.com',
      role: 'SYSTEM_ADMIN',
      tenantId: 'platform-tenant',
      totpEnabled: true,
    })
    tenantFindFirstMock.mockResolvedValue({ id: 'tenant-9', name: 'Acme Corp' })
    userFindFirstMock.mockResolvedValue(null)
    hashPasswordMock.mockResolvedValue('hashed-random')
    userCreateMock.mockResolvedValue({
      id: 'user-9',
      email: 'invited@example.com',
      tenantId: 'tenant-9',
      isActive: false,
    })
    otpCreateMock.mockResolvedValue({ id: 'otp-invite-1' })
    sendTransactionalEmailMock.mockResolvedValue({ success: true, mode: 'console' })

    const request = new Request('http://localhost/api/admin/users/invite', {
      method: 'POST',
      body: JSON.stringify({
        email: 'Invited@Example.com',
        tenantId: 'tenant-9',
        firstName: 'Ivy',
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof invitePost>[0]

    const response = await invitePost(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.success).toBe(true)
    expect(payload.data.inviteId).toBe('otp-invite-1')
    expect(userCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'invited@example.com',
          tenantId: 'tenant-9',
          isActive: false,
        }),
      })
    )

    const otpCreateCall = otpCreateMock.mock.calls[0][0]
    expect(otpCreateCall.data).toMatchObject({
      purpose: 'TENANT_INVITE',
      deliveryMethod: 'EMAIL',
      email: 'invited@example.com',
      userId: 'user-9',
      tenantId: 'tenant-9',
      attempts: 0,
    })
    expect(otpCreateCall.data.code).toMatch(/^\d{6}$/)

    expect(sendTransactionalEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'invited@example.com',
        tenantId: 'tenant-9',
      })
    )
  })

  it('increments attempts on wrong invite code and invalidates at max attempts', async () => {
    otpFindFirstMock.mockResolvedValue({
      id: 'otp-2',
      email: 'invited@example.com',
      code: '111222',
      attempts: 2,
      maxAttempts: 3,
      userId: 'user-9',
      tenantId: 'tenant-9',
    })

    const request = new Request('http://localhost/api/auth/invite/accept', {
      method: 'POST',
      body: JSON.stringify({
        email: 'invited@example.com',
        code: '999999',
        password: 'new-password-1',
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof acceptInvitePost>[0]

    const response = await acceptInvitePost(request)
    const payload = await response.json()

    expect(response.status).toBe(401)
    expect(payload.success).toBe(false)
    expect(otpUpdateMock).toHaveBeenCalledWith({
      where: { id: 'otp-2' },
      data: {
        attempts: 3,
        invalidatedAt: expect.any(Date),
        invalidatedBy: 'system',
      },
    })
    expect(userUpdateManyMock).not.toHaveBeenCalled()
  })

  it('accepts invite, updates password, activates user, and verifies OTP', async () => {
    otpFindFirstMock.mockResolvedValue({
      id: 'otp-3',
      email: 'invited@example.com',
      code: '456789',
      attempts: 0,
      maxAttempts: 3,
      userId: 'user-9',
      tenantId: 'tenant-9',
    })
    hashPasswordMock.mockResolvedValue('hashed-password')
    userUpdateManyMock.mockResolvedValue({ count: 1 })
    otpUpdateMock.mockResolvedValue({ id: 'otp-3' })

    const request = new Request('http://localhost/api/auth/invite/accept', {
      method: 'POST',
      body: JSON.stringify({
        email: 'invited@example.com',
        code: '456789',
        password: 'my-password',
        firstName: 'Ivy',
        lastName: 'Park',
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof acceptInvitePost>[0]

    const response = await acceptInvitePost(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.success).toBe(true)
    expect(hashPasswordMock).toHaveBeenCalledWith('my-password')
    expect(userUpdateManyMock).toHaveBeenCalledWith({
      where: {
        id: 'user-9',
        email: 'invited@example.com',
        tenantId: 'tenant-9',
      },
      data: {
        passwordHash: 'hashed-password',
        isActive: true,
        firstName: 'Ivy',
        lastName: 'Park',
      },
    })
    expect(otpUpdateMock).toHaveBeenLastCalledWith({
      where: { id: 'otp-3' },
      data: {
        verified: true,
        verifiedAt: expect.any(Date),
      },
    })
  })
})
