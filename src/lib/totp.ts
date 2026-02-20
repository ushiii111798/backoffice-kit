import bcrypt from 'bcryptjs'
import crypto from 'crypto'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export const TOTP_ISSUER = 'backoffice-kit'
export const TOTP_DIGITS = 6
export const TOTP_PERIOD_SECONDS = 30
export const TOTP_DRIFT_WINDOW = 1

const RECOVERY_CODE_COUNT = 8
const RECOVERY_CODE_SEGMENT_LENGTH = 5

export type TotpVerificationFailureReason = 'invalid' | 'replay'

export interface TotpVerificationResult {
  valid: boolean
  timeStep?: number
  reason?: TotpVerificationFailureReason
}

function base32Encode(buffer: Buffer): string {
  let bits = 0
  let value = 0
  let output = ''

  for (let i = 0; i < buffer.length; i += 1) {
    const byte = buffer[i]
    value = (value << 8) | byte
    bits += 8

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }

  return output
}

function base32Decode(secret: string): Buffer {
  const normalized = secret.replace(/\s+/g, '').replace(/=+$/g, '').toUpperCase()
  let bits = 0
  let value = 0
  const bytes: number[] = []

  for (const char of normalized) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index === -1) {
      throw new Error('Invalid base32 secret')
    }

    value = (value << 5) | index
    bits += 5

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }

  return Buffer.from(bytes)
}

function normalizeOtpCode(code: string): string {
  return code.replace(/\s+/g, '').replace(/-/g, '')
}

function normalizeRecoveryCode(code: string): string {
  return code.replace(/\s+/g, '').replace(/-/g, '').toUpperCase()
}

function generateHmacOtp(secret: string, counter: number, digits = TOTP_DIGITS): string {
  const key = base32Decode(secret)
  const counterBuffer = Buffer.alloc(8)
  counterBuffer.writeBigUInt64BE(BigInt(counter), 0)

  const hmac = crypto.createHmac('sha1', key).update(counterBuffer).digest()
  const offset = hmac[hmac.length - 1] & 0x0f
  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)

  const otp = binaryCode % 10 ** digits
  return otp.toString().padStart(digits, '0')
}

function deltaOrder(window: number): number[] {
  const deltas = [0]
  for (let i = 1; i <= window; i += 1) {
    deltas.push(-i, i)
  }
  return deltas
}

export function getCurrentTimeStep(
  nowMs = Date.now(),
  periodSeconds = TOTP_PERIOD_SECONDS
): number {
  return Math.floor(nowMs / 1000 / periodSeconds)
}

export function generateTotpSecret(bytes = 20): string {
  return base32Encode(crypto.randomBytes(bytes))
}

export function generateTotpCode(secret: string, nowMs = Date.now()): string {
  return generateHmacOtp(secret, getCurrentTimeStep(nowMs))
}

export function createOtpAuthUri(
  secret: string,
  accountEmail: string,
  issuer = TOTP_ISSUER
): string {
  const label = encodeURIComponent(`${issuer}:${accountEmail}`)
  const issuerParam = encodeURIComponent(issuer)

  return `otpauth://totp/${label}?secret=${secret}&issuer=${issuerParam}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD_SECONDS}`
}

export function verifyTotpCode(params: {
  secret: string
  code: string
  lastUsedTimeStep?: number | null
  nowMs?: number
  window?: number
}): TotpVerificationResult {
  const normalizedCode = normalizeOtpCode(params.code)
  if (!/^\d{6}$/.test(normalizedCode)) {
    return { valid: false, reason: 'invalid' }
  }

  const currentTimeStep = getCurrentTimeStep(params.nowMs)
  const driftWindow = params.window ?? TOTP_DRIFT_WINDOW

  for (const delta of deltaOrder(driftWindow)) {
    const timeStep = currentTimeStep + delta
    if (timeStep < 0) {
      continue
    }

    const expectedCode = generateHmacOtp(params.secret, timeStep)
    if (expectedCode !== normalizedCode) {
      continue
    }

    if (params.lastUsedTimeStep != null && timeStep <= params.lastUsedTimeStep) {
      return { valid: false, reason: 'replay' }
    }

    return { valid: true, timeStep }
  }

  return { valid: false, reason: 'invalid' }
}

function randomRecoverySegment(length: number): string {
  let segment = ''
  while (segment.length < length) {
    const random = crypto.randomBytes(1)[0]
    segment += BASE32_ALPHABET[random % BASE32_ALPHABET.length]
  }
  return segment
}

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const first = randomRecoverySegment(RECOVERY_CODE_SEGMENT_LENGTH)
    const second = randomRecoverySegment(RECOVERY_CODE_SEGMENT_LENGTH)
    return `${first}-${second}`
  })
}

export async function hashRecoveryCodes(codes: string[]): Promise<string[]> {
  return Promise.all(codes.map((code) => bcrypt.hash(normalizeRecoveryCode(code), 10)))
}

export async function verifyRecoveryCode(code: string, hashes: string[]): Promise<boolean> {
  const normalizedCode = normalizeRecoveryCode(code)
  for (const hash of hashes) {
    if (await bcrypt.compare(normalizedCode, hash)) {
      return true
    }
  }
  return false
}
