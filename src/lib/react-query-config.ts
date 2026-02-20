import { QueryClient, DefaultOptions, useQuery } from '@tanstack/react-query'
import { ApiError } from './api-client'
import { ERROR_CODE } from './errors'
import { logger } from './logger'

/**
 * Error codes that should not trigger retries
 */
const NON_RETRYABLE_ERROR_CODES = [
  ERROR_CODE.UNAUTHORIZED,
  ERROR_CODE.FORBIDDEN,
  ERROR_CODE.CREDENTIALS_MISSING,
  ERROR_CODE.SERVICE_UNAVAILABLE,
  ERROR_CODE.INVALID_CREDENTIALS,
  ERROR_CODE.TOKEN_EXPIRED,
  ERROR_CODE.TOKEN_INVALID,
  ERROR_CODE.SESSION_EXPIRED,
  ERROR_CODE.NOT_FOUND,
  ERROR_CODE.VALIDATION_ERROR,
  ERROR_CODE.INVALID_INPUT,
  ERROR_CODE.MISSING_REQUIRED_FIELD,
  ERROR_CODE.INVALID_FORMAT,
  ERROR_CODE.ALREADY_EXISTS,
  ERROR_CODE.CONFLICT,
  ERROR_CODE.INSUFFICIENT_PERMISSIONS,
  ERROR_CODE.OPERATION_NOT_ALLOWED,
]

/**
 * Check if an error should not be retried
 */
export function shouldNotRetry(error: unknown): boolean {
  if (error instanceof ApiError) {
    return NON_RETRYABLE_ERROR_CODES.includes(error.code)
  }

  // For backwards compatibility with old error format
  if (error && typeof error === 'object' && 'code' in error) {
    const errorCode = (error as { code: string }).code
    return NON_RETRYABLE_ERROR_CODES.includes(errorCode as ERROR_CODE)
  }

  return false
}

/**
 * Default React Query options
 */
const queryConfig: DefaultOptions = {
  queries: {
    // Retry configuration
    retry: (failureCount, error) => {
      // Don't retry on certain error codes
      if (shouldNotRetry(error)) {
        return false
      }

      // Retry up to 3 times for other errors
      return failureCount < 3
    },

    // Retry delay configuration
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

    // Stale time configuration
    staleTime: 5 * 60 * 1000, // 5 minutes

    // Cache time configuration
    gcTime: 10 * 60 * 1000, // 10 minutes (previously cacheTime)

    // Refetch configuration
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    refetchOnMount: true,

    // Error handling
    throwOnError: false,
  },

  mutations: {
    // Retry configuration for mutations
    retry: (failureCount, error) => {
      // Don't retry mutations on certain error codes
      if (shouldNotRetry(error)) {
        return false
      }

      // Don't retry mutations by default for safety
      return false
    },

    // Error handling
    throwOnError: false,
  },
}

/**
 * Create a configured React Query client
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: queryConfig,
  })
}

/**
 * Global error handler for React Query
 */
export function handleQueryError(error: unknown): void {
  if (error instanceof ApiError) {
    switch (error.code) {
      case ERROR_CODE.UNAUTHORIZED:
      case ERROR_CODE.TOKEN_EXPIRED:
      case ERROR_CODE.SESSION_EXPIRED:
        // Redirect to login or show auth modal
        logger.warn('Authentication error, user may need to log in again')
        // You can dispatch a Redux action or call a function to handle logout
        break

      case ERROR_CODE.CREDENTIALS_MISSING:
        // Don't log these as errors since they're expected in certain conditions
        logger.info('Service credentials not configured')
        break

      case ERROR_CODE.SERVICE_UNAVAILABLE:
        // Show service unavailable message
        logger.warn('Service temporarily unavailable')
        break

      case ERROR_CODE.FORBIDDEN:
      case ERROR_CODE.INSUFFICIENT_PERMISSIONS:
        // Show access denied message
        logger.warn('Access denied')
        break

      default:
        logger.error('API Error', error)
    }
  } else {
    logger.error(
      'Unknown error occurred',
      error instanceof Error ? error : new Error(String(error))
    )
  }
}

/**
 * Custom hook to handle query errors globally
 */
export function useQueryErrorHandler() {
  return {
    onError: handleQueryError,
  }
}

/**
 * Query key factory for consistent cache keys
 */
export const queryKeys = {
  // Auth
  me: ['auth', 'me'] as const,
  tenantByDomain: (domain: string) => ['tenant', 'byDomain', domain] as const,
  tenantDiscover: (email: string) => ['tenant', 'discover', email] as const,

  // Admin
  users: (params?: Record<string, unknown>) => ['admin', 'users', params] as const,
  user: (id: string) => ['admin', 'user', id] as const,
  userPermissions: (id: string) => ['admin', 'user', id, 'permissions'] as const,
  tenants: (params?: Record<string, unknown>) => ['admin', 'tenants', params] as const,
  tenant: (id: string) => ['admin', 'tenant', id] as const,
  tenantEmail: (id: string) => ['admin', 'tenant', id, 'email'] as const,
  tenantSaml: (id: string) => ['admin', 'tenant', id, 'saml'] as const,
  activities: (params?: Record<string, unknown>) => ['admin', 'activities', params] as const,
  activityStats: ['admin', 'activities', 'stats'] as const,
  recentActivities: ['admin', 'activities', 'recent'] as const,
  adminStats: ['admin', 'stats'] as const,

  // System Debug
  schedulerJobs: ['admin', 'system', 'debug', 'scheduler'] as const,
  systemStatus: ['admin', 'system', 'debug', 'status'] as const,
  databaseStatus: ['admin', 'system', 'debug', 'database'] as const,
  systemConfig: ['admin', 'system', 'debug', 'config'] as const,
  reports: (params?: Record<string, unknown>) => ['admin', 'reports', params] as const,
  report: (id: string) => ['admin', 'report', id] as const,
  sessions: (params?: Record<string, unknown>) => ['admin', 'sessions', params] as const,
  systemEmail: ['admin', 'system', 'email'] as const,
  systemSecurity: ['admin', 'system', 'security'] as const,
  systemNotifications: ['admin', 'system', 'notifications'] as const,
} as const

/**
 * User interface
 */
interface User {
  id: string
  email: string
  firstName?: string
  lastName?: string
  role: string
  permissions: string[]
  isActive: boolean
  tenantId: string
}

/**
 * Fetch users
 */
const fetchUsers = async (): Promise<User[]> => {
  const response = await fetch('/api/admin/users', {
    credentials: 'include',
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to fetch users')
  }

  const data = await response.json()
  return data.data?.users || []
}

/**
 * Hook to fetch users
 */
export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users(),
    queryFn: fetchUsers,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  })
}
