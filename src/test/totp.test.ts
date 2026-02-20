import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  requireAuthMock,
  userFindUniqueMock,
  userUpdateMock,
  logApiRequestMock,
  logApiResponseMock,
  logApiErrorMock,
} = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  userFindUniqueMock: vi.fn(),
  userUpdateMock: vi.fn(),
  logApiRequestMock: vi.fn(() => 'test-request-id'),
  logApiResponseMock: vi.fn(),
  logApiErrorMock: vi.fn(),
}))

vi.mock('@/lib/access-logger', () => ({
  logApiRequest: logApiRequestMock,
  logApiResponse: logApiResponseMock,
  logApiError: logApiErrorMock,
}))

vi.mock('@/lib/middleware', () => ({
  requireAuth: requireAuthMock,
  requireRole: vi.fn(),
}))

vi.mock('@/lib/database', () => ({
  db: {
    user: {
      findUnique: userFindUniqueMock,
      update: userUpdateMock,
    },
  },
}))

import { POST as enrollPost } from '@/app/api/user/totp/enroll/route'
import { POST as confirmPost } from '@/app/api/user/totp/confirm/route'
import { decrypt } from '@/lib/encryption'
import { generateTotpCode, generateTotpSecret, verifyTotpCode } from '@/lib/totp'

describe('TOTP APIs and validation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('supports enroll -> confirm happy path', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-02-20T00:00:00.000Z'))

    requireAuthMock.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'ADMIN',
      tenantId: 'tenant-1',
      totpEnabled: false,
    })

    userUpdateMock.mockResolvedValue({ id: 'admin-1' })

    const enrollRequest = new Request('http://localhost/api/user/totp/enroll', {
      method: 'POST',
    }) as unknown as Parameters<typeof enrollPost>[0]

    const enrollResponse = await enrollPost(enrollRequest)
    const enrollPayload = await enrollResponse.json()

    expect(enrollResponse.status).toBe(200)
    expect(enrollPayload.success).toBe(true)
    expect(enrollPayload.data.secret).toMatch(/^[A-Z2-7]+$/)
    expect(enrollPayload.data.otpauthUri).toContain('otpauth://totp/')
    expect(enrollPayload.data.recoveryCodes).toHaveLength(8)

    const enrollUpdateCall = userUpdateMock.mock.calls[0][0]
    expect(enrollUpdateCall.data.totpEnabled).toBe(false)
    expect(enrollUpdateCall.data.totpRecoveryCodeHashes).toHaveLength(8)

    const encryptedSecret = enrollUpdateCall.data.totpSecretEncrypted as string
    const decryptedSecret = decrypt(encryptedSecret)
    const confirmCode = generateTotpCode(decryptedSecret, Date.now())

    userFindUniqueMock.mockResolvedValue({
      id: 'admin-1',
      totpSecretEncrypted: encryptedSecret,
      totpLastUsedTimeStep: null,
    })

    const confirmRequest = new Request('http://localhost/api/user/totp/confirm', {
      method: 'POST',
      body: JSON.stringify({ code: confirmCode }),
      headers: {
        'Content-Type': 'application/json',
      },
    }) as unknown as Parameters<typeof confirmPost>[0]

    const confirmResponse = await confirmPost(confirmRequest)
    const confirmPayload = await confirmResponse.json()

    expect(confirmResponse.status).toBe(200)
    expect(confirmPayload.success).toBe(true)
    expect(confirmPayload.data.totpEnabled).toBe(true)

    const confirmUpdateCall = userUpdateMock.mock.calls[1][0]
    expect(confirmUpdateCall.data.totpEnabled).toBe(true)
    expect(typeof confirmUpdateCall.data.totpLastUsedTimeStep).toBe('number')
  })

  it('rejects replayed TOTP code in same time step', () => {
    const secret = generateTotpSecret()
    const nowMs = Date.UTC(2026, 1, 20, 0, 0, 0)
    const code = generateTotpCode(secret, nowMs)

    const first = verifyTotpCode({
      secret,
      code,
      nowMs,
      lastUsedTimeStep: null,
    })

    expect(first.valid).toBe(true)
    expect(typeof first.timeStep).toBe('number')

    const replay = verifyTotpCode({
      secret,
      code,
      nowMs,
      lastUsedTimeStep: first.timeStep,
    })

    expect(replay.valid).toBe(false)
    expect(replay.reason).toBe('replay')
  })
})
