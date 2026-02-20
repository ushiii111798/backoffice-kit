// Export Prisma types for use throughout the application
export type {
  Tenant,
  User,
  UserSession,
  ScheduledReport,
  ReportNotification,
  ReportExecution,
  TenantEmailSettings,
  ActivityLog,
} from '@prisma/client'

// Export Prisma input types for creating new records
export type { Prisma } from '@prisma/client'

import type { Prisma } from '@prisma/client'

// Create types for input operations
export type NewTenant = Prisma.TenantCreateInput
export type NewUser = Prisma.UserCreateInput
export type NewUserSession = Prisma.UserSessionCreateInput
export type NewScheduledReport = Prisma.ScheduledReportCreateInput
export type NewReportNotification = Prisma.ReportNotificationCreateInput
export type NewReportExecution = Prisma.ReportExecutionCreateInput
export type NewTenantEmailSettings = Prisma.TenantEmailSettingsCreateInput
export type NewActivityLog = Prisma.ActivityLogCreateInput

// Common where input types
export type TenantWhere = Prisma.TenantWhereInput
export type UserWhere = Prisma.UserWhereInput
export type UserSessionWhere = Prisma.UserSessionWhereInput
export type ScheduledReportWhere = Prisma.ScheduledReportWhereInput
export type ReportNotificationWhere = Prisma.ReportNotificationWhereInput
export type ReportExecutionWhere = Prisma.ReportExecutionWhereInput
export type TenantEmailSettingsWhere = Prisma.TenantEmailSettingsWhereInput
export type ActivityLogWhere = Prisma.ActivityLogWhereInput

// Update input types
export type TenantUpdate = Prisma.TenantUpdateInput
export type UserUpdate = Prisma.UserUpdateInput
export type UserSessionUpdate = Prisma.UserSessionUpdateInput
export type ScheduledReportUpdate = Prisma.ScheduledReportUpdateInput
export type ReportNotificationUpdate = Prisma.ReportNotificationUpdateInput
export type ReportExecutionUpdate = Prisma.ReportExecutionUpdateInput
export type TenantEmailSettingsUpdate = Prisma.TenantEmailSettingsUpdateInput
export type ActivityLogUpdate = Prisma.ActivityLogUpdateInput
