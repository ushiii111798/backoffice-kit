import { BaseResponse, ERROR_CODE, isErrorResponse } from './errors'

/**
 * API Error class for frontend
 */
export class ApiError extends Error {
  constructor(
    public code: ERROR_CODE,
    public message: string,
    public details?: unknown,
    public status?: number
  ) {
    super(message)
    this.name = 'ApiError'
  }

  static fromResponse(response: BaseResponse, status?: number): ApiError {
    if (isErrorResponse(response) && response.error) {
      return new ApiError(
        response.error.code,
        response.error.message,
        response.error.details,
        status
      )
    }
    return new ApiError(ERROR_CODE.UNKNOWN_ERROR, 'Unknown error occurred', undefined, status)
  }
}

/**
 * Fetch wrapper that handles standard API responses
 */
export async function apiFetch<T = unknown>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: options?.credentials || 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  const data: BaseResponse<T> = await response.json()

  if (!response.ok || isErrorResponse(data)) {
    throw ApiError.fromResponse(data, response.status)
  }

  return data.data!
}

/**
 * API client with typed methods
 */
export const apiClient = {
  get: <T = unknown>(url: string, options?: RequestInit) =>
    apiFetch<T>(url, { ...options, method: 'GET' }),

  post: <T = unknown>(url: string, body?: unknown, options?: RequestInit) =>
    apiFetch<T>(url, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T = unknown>(url: string, body?: unknown, options?: RequestInit) =>
    apiFetch<T>(url, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    }),

  patch: <T = unknown>(url: string, body?: unknown, options?: RequestInit) =>
    apiFetch<T>(url, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T = unknown>(url: string, options?: RequestInit) =>
    apiFetch<T>(url, { ...options, method: 'DELETE' }),
}

/**
 * Check if an error is a specific error code
 */
export function isApiError(error: unknown, code: ERROR_CODE): boolean {
  return error instanceof ApiError && error.code === code
}

/**
 * Extract error message from any error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'string') {
    return error
  }
  return 'An unknown error occurred'
}

/**
 * Check if error is due to missing credentials
 */
export function isCredentialsError(error: unknown): boolean {
  return isApiError(error, ERROR_CODE.CREDENTIALS_MISSING)
}
