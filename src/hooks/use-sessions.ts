import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { queryKeys } from '@/lib/react-query-config'

export interface UserSession {
  id: string
  userId: string
  token: string
  ipAddress: string | null
  userAgent: string | null
  deviceName: string | null
  lastUsedAt: string
  expiresAt: string
  createdAt: string
  isActive: boolean
  isCurrentSession?: boolean
  user: {
    id: string
    email: string
    name?: string
    firstName?: string
    lastName?: string
    role?: string
    tenant?: {
      id: string
      name: string
    }
  }
}

export interface SessionListParams extends Record<string, unknown> {
  page?: number
  limit?: number
  userId?: string
  active?: boolean
}

export interface SessionListResponse {
  sessions: UserSession[]
  total: number
  page: number
  totalPages: number
}

export function useSessions(params?: SessionListParams) {
  return useQuery({
    queryKey: queryKeys.sessions(params),
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (params?.page) searchParams.append('page', params.page.toString())
      if (params?.limit) searchParams.append('limit', params.limit.toString())
      if (params?.userId) searchParams.append('userId', params.userId)
      if (params?.active !== undefined) searchParams.append('active', params.active.toString())

      return apiClient.get<SessionListResponse>(`/api/admin/sessions?${searchParams}`)
    },
  })
}

export function useRevokeSession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => apiClient.delete(`/api/admin/sessions/${sessionId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] })
    },
  })
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (userId: string) => apiClient.delete(`/api/admin/sessions/user/${userId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] })
    },
  })
}

export function useMySession() {
  return useQuery({
    queryKey: ['auth', 'session'] as const,
    queryFn: () => apiClient.get<UserSession>('/api/auth/sessions/current'),
  })
}

export function useMySessions() {
  return useQuery({
    queryKey: ['auth', 'sessions'] as const,
    queryFn: () => apiClient.get<UserSession[]>('/api/auth/sessions'),
  })
}

export function useRevokeMySession() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => apiClient.delete(`/api/auth/sessions/${sessionId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] })
    },
  })
}
