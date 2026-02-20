import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  userFindFirstMock,
  userUpdateManyMock,
  otpCreateMock,
  otpFindFirstMock,
  otpUpdateMock,
  sendTransactionalEmailMock,
  hashPasswordMock,
  logApiRequestMock,
  logApiResponseMock,
  logApiErrorMock,
} = vi.hoisted(() => ({
  userFindFirstMock: vi.fn(),
  userUpdateManyMock: vi.fn(),
  otpCreateMock: vi.fn(),
  otpFindFirstMock: vi.fn(),
  otpUpdateMock: vi.fn(),
  sendTransactionalEmailMock: vi.fn(),
  hashPasswordMock: vi.fn(),
  logApiRequestMock: vi.fn(() => 'test-request-id'),
  logApiResponseMock: vi.fn(),
  logApiErrorMock: vi.fn(),
}))

vi.mock('@/lib/access-logger', () => ({
  logApiRequest: logApiRequestMock,
  logApiResponse: logApiResponseMock,
  logApiError: logApiErrorMock,
}))

vi.mock('@/lib/database', () => ({
  db: {
    user: {
      findFirst: userFindFirstMock,
      updateMany: userUpdateManyMock,
    },
    oTPVerification: {
      create: otpCreateMock,
      findFirst: otpFindFirstMock,
      update: otpUpdateMock,
    },
  },
}))

vi.mock('@/lib/notifications/transactional-email', () => ({
  sendTransactionalEmail: sendTransactionalEmailMock,
}))

vi.mock('@/lib/auth', () => ({
  hashPassword: hashPasswordMock,
}))

import { POST as requestPasswordResetPost } from '@/app/api/auth/password-reset/request/route'
import { POST as confirmPasswordResetPost } from '@/app/api/auth/password-reset/confirm/route'

describe('password reset API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('request endpoint returns success even when user does not exist', async () => {
    userFindFirstMock.mockResolvedValue(null)

    const request = new Request('http://localhost/api/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email: 'missing@example.com' }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof requestPasswordResetPost>[0]

    const response = await requestPasswordResetPost(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.success).toBe(true)
    expect(otpCreateMock).not.toHaveBeenCalled()
    expect(sendTransactionalEmailMock).not.toHaveBeenCalled()
  })

  it('request endpoint creates OTP and sends email for active user', async () => {
    userFindFirstMock.mockResolvedValue({
      id: 'user-1',
      tenantId: 'tenant-1',
      email: 'active@example.com',
    })
    otpCreateMock.mockResolvedValue({ id: 'otp-1' })
    sendTransactionalEmailMock.mockResolvedValue({ success: true, mode: 'console' })

    const request = new Request('http://localhost/api/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email: 'active@example.com' }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof requestPasswordResetPost>[0]

    const response = await requestPasswordResetPost(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.success).toBe(true)
    expect(otpCreateMock).toHaveBeenCalledTimes(1)
    const otpCreateCall = otpCreateMock.mock.calls[0][0]
    expect(otpCreateCall.data).toMatchObject({
      email: 'active@example.com',
      userId: 'user-1',
      tenantId: 'tenant-1',
      attempts: 0,
      purpose: 'PASSWORD_RESET',
      deliveryMethod: 'EMAIL',
    })
    expect(otpCreateCall.data.code).toMatch(/^\d{6}$/)

    expect(sendTransactionalEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'active@example.com',
        tenantId: 'tenant-1',
        subject: 'Password reset code',
      })
    )
  })

  it('confirm endpoint increments attempts for wrong code', async () => {
    otpFindFirstMock.mockResolvedValue({
      id: 'otp-1',
      email: 'active@example.com',
      code: '123456',
      attempts: 1,
      maxAttempts: 3,
      userId: 'user-1',
    })

    const request = new Request('http://localhost/api/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({
        email: 'active@example.com',
        code: '999999',
        newPassword: 'new-password-1',
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof confirmPasswordResetPost>[0]

    const response = await confirmPasswordResetPost(request)
    const payload = await response.json()

    expect(response.status).toBe(401)
    expect(payload.success).toBe(false)
    expect(otpUpdateMock).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: {
        attempts: 2,
        invalidatedAt: null,
        invalidatedBy: null,
      },
    })
    expect(userUpdateManyMock).not.toHaveBeenCalled()
  })

  it('confirm endpoint updates password and verifies OTP on correct code', async () => {
    otpFindFirstMock.mockResolvedValue({
      id: 'otp-2',
      email: 'active@example.com',
      code: '654321',
      attempts: 0,
      maxAttempts: 3,
      userId: 'user-1',
    })
    hashPasswordMock.mockResolvedValue('hashed-password')
    userUpdateManyMock.mockResolvedValue({ count: 1 })
    otpUpdateMock.mockResolvedValue({ id: 'otp-2' })

    const request = new Request('http://localhost/api/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({
        email: 'active@example.com',
        code: '654321',
        newPassword: 'my-new-password',
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof confirmPasswordResetPost>[0]

    const response = await confirmPasswordResetPost(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.success).toBe(true)
    expect(hashPasswordMock).toHaveBeenCalledWith('my-new-password')
    expect(userUpdateManyMock).toHaveBeenCalledWith({
      where: {
        id: 'user-1',
        email: 'active@example.com',
        isActive: true,
      },
      data: {
        passwordHash: 'hashed-password',
      },
    })

    expect(otpUpdateMock).toHaveBeenLastCalledWith({
      where: { id: 'otp-2' },
      data: {
        verified: true,
        verifiedAt: expect.any(Date),
      },
    })
  })
})
