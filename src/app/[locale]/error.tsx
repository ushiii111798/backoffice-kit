'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { errorLogger } from '@/lib/logger'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    errorLogger.error('App error', error)
  }, [error])

  return (
    <div className="flex h-screen flex-col items-center justify-center">
      <h2 className="mb-4 text-2xl font-bold">Something went wrong!</h2>
      <p className="mb-4 text-gray-600">{error.message}</p>
      <Button onClick={() => reset()} variant="default">
        Try again
      </Button>
    </div>
  )
}
