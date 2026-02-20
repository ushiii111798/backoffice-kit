import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'

describe('smoke test', () => {
  it('passes', () => {
    expect(cn('a', 'b')).toBe('a b')
  })
})
