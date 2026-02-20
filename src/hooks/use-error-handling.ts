import { useQueryClient } from '@tanstack/react-query'
import { ApiError, isApiError } from '@/lib/api-client'
import { ERROR_CODE } from '@/lib/errors'
import { logger } from '@/lib/logger'

/**
 * Global error handler hook
 */
export function useGlobalErrorHandler() {
  const handleGlobalError = (error: unknown) => {
    if (isApiError(error, ERROR_CODE.UNAUTHORIZED)) {
      // Handle unauthorized errors - could redirect to login
      logger.warn('User is not authenticated')
      // You could dispatch a logout action here
      // store.dispatch(logout())
    } else if (isApiError(error, ERROR_CODE.CREDENTIALS_MISSING)) {
      // Handle missing credentials - already handled by components
      logger.info('Service credentials not configured')
    } else if (isApiError(error, ERROR_CODE.SERVICE_UNAVAILABLE)) {
      // Handle service unavailable
      logger.warn('Service is temporarily unavailable')
      // You could show a global toast notification here
    } else if (error instanceof ApiError) {
      // Handle other API errors
      logger.error('API Error', error)
    }
  }

  return { handleGlobalError }
}

/**
 * Hook to check if any query has specific error types
 */
export function useHasErrors(errorCodes: ERROR_CODE[]) {
  const queryClient = useQueryClient()

  const hasErrors = queryClient
    .getQueryCache()
    .getAll()
    .some((query) => {
      const error = query.state.error
      return error instanceof ApiError && errorCodes.includes(error.code)
    })

  return hasErrors
}

/**
 * Hook to check if credentials are missing across any queries
 */
export function useHasCredentialsErrors() {
  return useHasErrors([ERROR_CODE.CREDENTIALS_MISSING])
}

/**
 * Hook to check if user is unauthorized across any queries
 */
export function useHasAuthErrors() {
  return useHasErrors([
    ERROR_CODE.UNAUTHORIZED,
    ERROR_CODE.TOKEN_EXPIRED,
    ERROR_CODE.SESSION_EXPIRED,
  ])
}

/**
 * Hook to invalidate all queries with specific error types
 */
export function useInvalidateErrorQueries() {
  const queryClient = useQueryClient()

  const invalidateQueriesWithErrors = (errorCodes: ERROR_CODE[]) => {
    queryClient
      .getQueryCache()
      .getAll()
      .forEach((query) => {
        const error = query.state.error
        if (error instanceof ApiError && errorCodes.includes(error.code)) {
          queryClient.invalidateQueries({ queryKey: query.queryKey })
        }
      })
  }

  return { invalidateQueriesWithErrors }
}

/**
 * Hook to clear all error states
 */
export function useClearErrors() {
  const queryClient = useQueryClient()

  const clearAllErrors = () => {
    queryClient
      .getQueryCache()
      .getAll()
      .forEach((query) => {
        if (query.state.error) {
          queryClient.resetQueries({ queryKey: query.queryKey })
        }
      })
  }

  const clearErrorsOfType = (errorCodes: ERROR_CODE[]) => {
    queryClient
      .getQueryCache()
      .getAll()
      .forEach((query) => {
        const error = query.state.error
        if (error instanceof ApiError && errorCodes.includes(error.code)) {
          queryClient.resetQueries({ queryKey: query.queryKey })
        }
      })
  }

  return { clearAllErrors, clearErrorsOfType }
}
