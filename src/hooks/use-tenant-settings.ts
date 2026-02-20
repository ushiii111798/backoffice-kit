import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { queryKeys } from '@/lib/react-query-config'

// Email Settings Types
export interface EmailSettings {
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  smtpPassword?: string
  fromEmail: string
  fromName: string
  enabled: boolean
}

export interface EmailSettingsResponse extends EmailSettings {
  configured: boolean
  lastTested?: string
  hasPassword?: boolean
}

// SAML Configuration Types
export interface SamlConfig {
  enabled: boolean
  entryPoint: string
  issuer: string
  cert: string
  signatureAlgorithm?: string
  digestAlgorithm?: string
  identifierFormat?: string
  acceptedClockSkewMs?: number
  attributeMapping?: {
    email?: string
    name?: string
    firstName?: string
    lastName?: string
  }
}

export interface SamlMetadata {
  entityID: string
  assertionConsumerService: {
    Binding: string
    Location: string
  }
  singleLogoutService?: {
    Binding: string
    Location: string
  }
}

// Email Settings Hooks
export function useTenantEmailSettings(tenantId: string) {
  return useQuery({
    queryKey: queryKeys.tenantEmail(tenantId),
    queryFn: () =>
      apiClient.get<EmailSettingsResponse | null>(`/api/admin/tenants/${tenantId}/email-settings`),
    enabled: !!tenantId,
  })
}

export function useUpdateTenantEmailSettings(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<EmailSettings>) =>
      apiClient.put<EmailSettingsResponse>(`/api/admin/tenants/${tenantId}/email-settings`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantEmail(tenantId) })
    },
  })
}

export function useTestTenantEmail(tenantId: string) {
  return useMutation({
    mutationFn: (to: string) =>
      apiClient.post<{ message: string }>(`/api/admin/tenants/${tenantId}/email-settings/test`, {
        testEmail: to,
        useExistingSettings: true,
      }),
  })
}

export function useDeleteTenantEmailSettings(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      apiClient.delete<{ message: string }>(`/api/admin/tenants/${tenantId}/email-settings`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantEmail(tenantId) })
    },
  })
}

// SAML Configuration Hooks
export function useTenantSamlConfig(tenantId: string) {
  return useQuery({
    queryKey: queryKeys.tenantSaml(tenantId),
    queryFn: () => apiClient.get<SamlConfig>(`/api/admin/tenants/${tenantId}/saml`),
    enabled: !!tenantId,
  })
}

export function useUpdateTenantSamlConfig(tenantId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<SamlConfig>) =>
      apiClient.put<SamlConfig>(`/api/admin/tenants/${tenantId}/saml`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tenantSaml(tenantId) })
    },
  })
}

export function useTenantSamlMetadata(tenantId: string) {
  return useQuery({
    queryKey: [...queryKeys.tenantSaml(tenantId), 'metadata'] as const,
    queryFn: () => apiClient.get<SamlMetadata>(`/api/admin/tenants/${tenantId}/saml/metadata`),
    enabled: !!tenantId,
  })
}
