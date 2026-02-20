import { describe, expect, it } from 'vitest'

import {
  TOTP_PERIOD_SECONDS,
  generateTotpCode,
  generateTotpSecret,
  getCurrentTimeStep,
  hashRecoveryCodes,
  verifyRecoveryCode,
  verifyTotpCode,
} from '@/lib/totp'

describe('totp utils', () => {
  it('supports secret -> code -> verify for a fixed time step', () => {
    const nowMs = Date.UTC(2026, 1, 20, 0, 0, 0)
    const secret = generateTotpSecret()
    const code = generateTotpCode(secret, nowMs)

    const result = verifyTotpCode({
      secret,
      code,
      nowMs,
      lastUsedTimeStep: null,
    })

    expect(code).toMatch(/^\d{6}$/)
    expect(result).toEqual({
      valid: true,
      timeStep: getCurrentTimeStep(nowMs),
    })
  })

  it('accepts drift window matches and rejects when window is zero', () => {
    const nowMs = Date.UTC(2026, 1, 20, 0, 0, 0)
    const secret = generateTotpSecret()
    const previousStepMs = nowMs - TOTP_PERIOD_SECONDS * 1000
    const previousStepCode = generateTotpCode(secret, previousStepMs)

    const acceptsWithDefaultWindow = verifyTotpCode({
      secret,
      code: previousStepCode,
      nowMs,
      lastUsedTimeStep: null,
    })

    const rejectsWithNoWindow = verifyTotpCode({
      secret,
      code: previousStepCode,
      nowMs,
      window: 0,
      lastUsedTimeStep: null,
    })

    expect(acceptsWithDefaultWindow.valid).toBe(true)
    expect(acceptsWithDefaultWindow.timeStep).toBe(getCurrentTimeStep(nowMs) - 1)
    expect(rejectsWithNoWindow).toEqual({
      valid: false,
      reason: 'invalid',
    })
  })

  it('rejects replayed code when last used step is already consumed', () => {
    const nowMs = Date.UTC(2026, 1, 20, 0, 0, 0)
    const secret = generateTotpSecret()
    const code = generateTotpCode(secret, nowMs)

    const firstAttempt = verifyTotpCode({
      secret,
      code,
      nowMs,
      lastUsedTimeStep: null,
    })

    expect(firstAttempt.valid).toBe(true)
    expect(firstAttempt.timeStep).toBe(getCurrentTimeStep(nowMs))

    const replayAttempt = verifyTotpCode({
      secret,
      code,
      nowMs,
      lastUsedTimeStep: firstAttempt.timeStep,
    })

    expect(replayAttempt).toEqual({
      valid: false,
      reason: 'replay',
    })
  })

  it('hashes recovery codes and verifies normalized matches', async () => {
    const recoveryCodes = ['ABCDE-FGHIJ', 'KLMNO-PQRST']
    const hashes = await hashRecoveryCodes(recoveryCodes)

    expect(hashes).toHaveLength(2)
    expect(hashes[0]).not.toBe(recoveryCodes[0])
    expect(await verifyRecoveryCode('abcde fghij', hashes)).toBe(true)
    expect(await verifyRecoveryCode('ZZZZZ-ZZZZZ', hashes)).toBe(false)
  })
})
