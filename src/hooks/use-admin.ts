import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { queryKeys } from '@/lib/react-query-config'
import { User, UserRole } from '@/lib/auth-context'

// Stats Types
export interface AdminStats {
  tenants: number
  users: number
  activeSessions: number
  reports: number
}

// User Management Types
export interface UserListParams extends Record<string, unknown> {
  page?: number
  limit?: number
  search?: string
  role?: UserRole
  tenantId?: string
}

export interface UserListResponse {
  users: User[]
  total: number
  page: number
  totalPages: number
}

export interface CreateUserRequest {
  email: string
  password: string
  firstName: string
  lastName?: string
  role: UserRole
  tenantId?: string
}

export interface UpdateUserRequest {
  firstName?: string
  lastName?: string
  email?: string
  role?: UserRole
  tenantId?: string
  timezone?: string
  password?: string
}

// Tenant Management Types
export interface Tenant {
  id: string
  name: string
  domain: string
  createdAt: string
  updatedAt: string
  _count?: {
    users: number
  }
}

export interface TenantListParams extends Record<string, unknown> {
  page?: number
  limit?: number
  search?: string
}

export interface TenantListResponse {
  tenants: Tenant[]
  total: number
  page: number
  totalPages: number
}

export interface CreateTenantRequest {
  name: string
  domain: string
}

export interface UpdateTenantRequest {
  name?: string
  domain?: string
}

// Activity Types
export interface Activity {
  id: string
  tenantId: string
  userId?: string
  action: string
  resource: string
  resourceId?: string
  description: string
  metadata?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  success: boolean
  errorMessage?: string
  createdAt: string
  user?: {
    firstName: string
    lastName: string
    email: string
  }
}

export interface ActivityListParams extends Record<string, unknown> {
  page?: number
  limit?: number
  userId?: string
  resource?: string
  action?: string
  startDate?: string
  endDate?: string
}

export interface ActivityListResponse {
  activities: Activity[]
  total: number
  page: number
  totalPages: number
}

export interface ActivityStats {
  totalActivities: number
  uniqueUsers: number
  topActions: Array<{ action: string; count: number }>
  activityByHour: Array<{ hour: number; count: number }>
}

// Report Types
export interface Report {
  id: string
  name: string
  description?: string
  type: string
  schedule?: string
  frequency?: string
  recipients: string[]
  enabled: boolean
  lastRun?: string
  nextRun?: string
  config?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface ReportListParams extends Record<string, unknown> {
  page?: number
  limit?: number
  type?: string
  enabled?: boolean
}

export interface ReportListResponse {
  reports: Report[]
  total: number
  page: number
  totalPages: number
}

export interface CreateReportRequest {
  name: string
  description?: string
  reportType: string
  frequency: string
  schedule: string
  recipients: string[]
  enabled: boolean
  timeRange: string
  customStartDate?: string
  customEndDate?: string
  notifications: ReportNotification[]
}

interface ReportNotification {
  type: 'email' | 'slack' | 'webhook'
  target: string
  enabled: boolean
}

export type UpdateReportRequest = Partial<CreateReportRequest>

// System Settings Types
export interface SystemEmailSettings {
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUsername: string
  fromEmail: string
  fromName: string
  emailEnabled: boolean
  hasSmtpPassword?: boolean
}

export interface SystemSecuritySettings {
  passwordMinLength: number
  passwordRequireUppercase: boolean
  passwordRequireLowercase: boolean
  passwordRequireNumbers: boolean
  passwordRequireSpecial: boolean
  sessionTimeout: number
  maxLoginAttempts: number
  lockoutDuration: number
  twoFactorRequired: boolean
}

export interface SystemNotificationSettings {
  emailEnabled: boolean
  slackEnabled: boolean
  slackWebhookUrl?: string
  telegramEnabled: boolean
  telegramBotToken?: string
  telegramChatId?: string
}

// Admin Stats
export function useAdminStats() {
  return useQuery({
    queryKey: queryKeys.adminStats,
    queryFn: () => apiClient.get<AdminStats>('/api/admin/stats'),
  })
}

// User Management Hooks
export function useUsers(params?: UserListParams) {
  return useQuery({
    queryKey: queryKeys.users(params),
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (params?.page) searchParams.append('page', params.page.toString())
      if (params?.limit) searchParams.append('limit', params.limit.toString())
      if (params?.search) searchParams.append('search', params.search)
      if (params?.role) searchParams.append('role', params.role)
      if (params?.tenantId) searchParams.append('tenantId', params.tenantId)

      return apiClient.get<UserListResponse>(`/api/admin/users?${searchParams}`)
    },
  })
}

export function useUser(id: string) {
  return useQuery({
    queryKey: queryKeys.user(id),
    queryFn: () => apiClient.get<User>(`/api/admin/users/${id}`),
    enabled: !!id,
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateUserRequest) => apiClient.post<User>('/api/admin/users', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    },
  })
}

export function useUpdateUser(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateUserRequest) => apiClient.put<User>(`/api/admin/users/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.user(id) })
    },
  })
}

export function useDeleteUser(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiClient.delete(`/api/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    },
  })
}

// Tenant Management Hooks
export function useTenants(params?: TenantListParams) {
  return useQuery({
    queryKey: queryKeys.tenants(params),
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (params?.page) searchParams.append('page', params.page.toString())
      if (params?.limit) searchParams.append('limit', params.limit.toString())
      if (params?.search) searchParams.append('search', params.search)

      return apiClient.get<TenantListResponse>(`/api/admin/tenants?${searchParams}`)
    },
  })
}

export function useTenant(id: string) {
  return useQuery({
    queryKey: queryKeys.tenant(id),
    queryFn: () => apiClient.get<Tenant>(`/api/admin/tenants/${id}`),
    enabled: !!id,
  })
}

export function useCreateTenant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateTenantRequest) => apiClient.post<Tenant>('/api/admin/tenants', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] })
    },
  })
}

export function useUpdateTenant(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateTenantRequest) =>
      apiClient.put<Tenant>(`/api/admin/tenants/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant(id) })
    },
  })
}

export function useDeleteTenant(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiClient.delete(`/api/admin/tenants/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] })
    },
  })
}

// Activity Hooks
export function useActivities(params?: ActivityListParams) {
  return useQuery({
    queryKey: queryKeys.activities(params),
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (params?.page) searchParams.append('page', params.page.toString())
      if (params?.limit) searchParams.append('limit', params.limit.toString())
      if (params?.userId) searchParams.append('userId', params.userId)
      if (params?.resource) searchParams.append('resource', params.resource)
      if (params?.action) searchParams.append('action', params.action)
      if (params?.startDate) searchParams.append('startDate', params.startDate)
      if (params?.endDate) searchParams.append('endDate', params.endDate)

      return apiClient.get<ActivityListResponse>(`/api/admin/activity?${searchParams}`)
    },
  })
}

export function useActivityStats() {
  return useQuery({
    queryKey: queryKeys.activityStats,
    queryFn: () => apiClient.get<ActivityStats>('/api/admin/activity/stats'),
  })
}

export function useRecentActivities() {
  return useQuery({
    queryKey: queryKeys.recentActivities,
    queryFn: () => apiClient.get<Activity[]>('/api/admin/activity/recent'),
  })
}

// Report Hooks
export function useReports(params?: ReportListParams) {
  return useQuery({
    queryKey: queryKeys.reports(params),
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (params?.page) searchParams.append('page', params.page.toString())
      if (params?.limit) searchParams.append('limit', params.limit.toString())
      if (params?.type) searchParams.append('type', params.type)
      if (params?.enabled !== undefined) searchParams.append('enabled', params.enabled.toString())

      return apiClient.get<ReportListResponse>(`/api/admin/reports?${searchParams}`)
    },
  })
}

export function useReport(id: string) {
  return useQuery({
    queryKey: queryKeys.report(id),
    queryFn: () => apiClient.get<Report>(`/api/admin/reports/${id}`),
    enabled: !!id,
  })
}

export function useCreateReport() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateReportRequest) => apiClient.post<Report>('/api/admin/reports', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] })
    },
  })
}

export function useUpdateReport(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateReportRequest) =>
      apiClient.put<Report>(`/api/admin/reports/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.report(id) })
    },
  })
}

export function useDeleteReport(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiClient.delete(`/api/admin/reports/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] })
    },
  })
}

export function useExecuteReport(id: string) {
  return useMutation({
    mutationFn: () => apiClient.post<{ message: string }>(`/api/admin/reports/${id}/execute`, {}),
  })
}

// System Settings Hooks
export function useSystemEmailSettings() {
  return useQuery({
    queryKey: queryKeys.systemEmail,
    queryFn: () => apiClient.get<SystemEmailSettings>('/api/admin/system/email'),
  })
}

export function useUpdateSystemEmailSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<SystemEmailSettings>) =>
      apiClient.put<SystemEmailSettings>('/api/admin/system/email', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.systemEmail })
    },
  })
}

export function useTestSystemEmail() {
  return useMutation({
    mutationFn: (to: string) =>
      apiClient.post<{ message: string }>('/api/admin/system/email/test', { testEmail: to }),
  })
}

export function useSystemSecuritySettings() {
  return useQuery({
    queryKey: queryKeys.systemSecurity,
    queryFn: () => apiClient.get<SystemSecuritySettings>('/api/admin/system/security'),
  })
}

export function useUpdateSystemSecuritySettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<SystemSecuritySettings>) =>
      apiClient.put<SystemSecuritySettings>('/api/admin/system/security', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.systemSecurity })
    },
  })
}

export function useSystemNotificationSettings() {
  return useQuery({
    queryKey: queryKeys.systemNotifications,
    queryFn: () => apiClient.get<SystemNotificationSettings>('/api/admin/system/notifications'),
  })
}

export function useUpdateSystemNotificationSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Partial<SystemNotificationSettings>) =>
      apiClient.put<SystemNotificationSettings>('/api/admin/system/notifications', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.systemNotifications })
    },
  })
}

// Scheduler
export function useRefreshScheduler() {
  return useMutation({
    mutationFn: () => apiClient.post<{ message: string }>('/api/admin/scheduler/refresh', {}),
  })
}

// System Debug Types
export interface SchedulerJob {
  id: string
  name: string
  schedule: string
  lastRun?: string
  nextRun: string
  status: 'active' | 'paused' | 'error'
  lastResult?: 'success' | 'failure'
  errorMessage?: string
}

export interface SystemStatus {
  uptime: string
  version: string
  nodeVersion: string
  memoryUsage: {
    used: number
    total: number
  }
  cpuUsage: number
  diskUsage: {
    used: number
    total: number
  }
  networkStatus: 'connected' | 'disconnected'
}

export interface DatabaseStatus {
  connectionStatus: 'connected' | 'disconnected' | 'error'
  activeConnections: number
  maxConnections: number
  databaseSize: string
  lastBackup?: string
  migrationStatus: 'up-to-date' | 'pending' | 'error'
  version?: string
  uptime?: string
  tables: {
    name: string
    rows: number
    size: string
  }[]
}

export interface Configuration {
  key: string
  value: string
  description: string
  category: 'system' | 'auth' | 'email' | 'logging' | 'unknown'
  sensitive: boolean
}

export interface SchedulerJobsResponse {
  jobs: SchedulerJob[]
}

export type SystemStatusResponse = SystemStatus

export type DatabaseStatusResponse = DatabaseStatus

export interface ConfigurationsResponse {
  configurations: Configuration[]
}

// System Debug Hooks
export function useSchedulerJobs(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.schedulerJobs,
    queryFn: () => apiClient.get<SchedulerJobsResponse>('/api/admin/system/debug/scheduler'),
    select: (data) => data.jobs || [],
    enabled: options?.enabled,
  })
}

export function useSystemStatus(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.systemStatus,
    queryFn: () => apiClient.get<SystemStatusResponse>('/api/admin/system/debug/status'),
    enabled: options?.enabled,
  })
}

export function useDatabaseStatus(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.databaseStatus,
    queryFn: () => apiClient.get<DatabaseStatusResponse>('/api/admin/system/debug/database'),
    enabled: options?.enabled,
  })
}

export function useSystemConfig(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.systemConfig,
    queryFn: () => apiClient.get<ConfigurationsResponse>('/api/admin/system/debug/config'),
    select: (data) => data.configurations || [],
    enabled: options?.enabled,
  })
}

export function useTriggerSchedulerJob() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (jobId: string) =>
      apiClient.post<{ message: string }>(`/api/admin/system/debug/scheduler/${jobId}/trigger`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedulerJobs })
    },
  })
}

export function useToggleSchedulerJob() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ jobId, action }: { jobId: string; action: 'pause' | 'resume' }) =>
      apiClient.post<{ message: string }>(
        `/api/admin/system/debug/scheduler/${jobId}/${action}`,
        {}
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedulerJobs })
    },
  })
}
