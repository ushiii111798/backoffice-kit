import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { queryKeys } from '@/lib/react-query-config'
import { User, UserRole } from '@/lib/auth-context'

export interface LoginRequest {
  email: string
  password: string
  tenantId?: string
}

export interface LoginResponse {
  user: User
  token: string
}

export interface RegisterRequest {
  email: string
  password: string
  name: string
  tenantId?: string
}

export interface TenantByDomainResponse {
  id: string
  name: string
  domain: string
  settings: {
    samlEnabled: boolean
  }
}

export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiClient.get<User>('/api/auth/me'),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false, // Don't retry auth failures
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: LoginRequest) => apiClient.post<LoginResponse>('/api/auth/login', data),
    onSuccess: (data) => {
      // Update the user in the query cache
      queryClient.setQueryData(queryKeys.me, data.user)
      // Invalidate all queries to refetch with new auth state
      queryClient.invalidateQueries()
      // Redirect based on user role
      if (data.user.role === UserRole.SYSTEM_ADMIN) {
        router.replace('/admin')
      } else {
        router.replace('/')
      }
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => apiClient.post('/api/auth/logout', {}),
    onSuccess: () => {
      // Clear all cached data
      queryClient.clear()
      // Redirect to login
      router.replace('/')
    },
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: RegisterRequest) =>
      apiClient.post<LoginResponse>('/api/auth/register', data),
    onSuccess: (data) => {
      // Update the user in the query cache
      queryClient.setQueryData(queryKeys.me, data.user)
      // Invalidate all queries to refetch with new auth state
      queryClient.invalidateQueries()
      // Redirect to dashboard
      router.push('/dashboard')
    },
  })
}

export function useTenantByDomain(domain: string) {
  return useQuery({
    queryKey: queryKeys.tenantByDomain(domain),
    queryFn: () =>
      apiClient.get<TenantByDomainResponse>(`/api/auth/tenants/by-domain?domain=${domain}`),
    enabled: !!domain && domain.includes('.'),
    retry: false,
  })
}

export function useTenantDiscovery(email: string) {
  return useQuery({
    queryKey: queryKeys.tenantDiscover(email),
    queryFn: () =>
      apiClient.post<{ tenants: Array<{ id: string; name: string }> }>(
        '/api/auth/tenants/discover',
        { email }
      ),
    enabled: !!email && email.includes('@'),
    retry: false,
  })
}
