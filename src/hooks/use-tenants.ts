import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'

export interface PublicTenant {
  id: string
  name: string
}

export function useTenantsList() {
  return useQuery({
    queryKey: ['tenants', 'list'] as const,
    queryFn: () => apiClient.get<PublicTenant[]>('/api/tenants'),
  })
}
