import { db } from '@/lib/database'
import { notificationService, NotificationType, NotificationConfig } from '@/lib/notifications'
import { generateReportContent } from './templates'
import {
  format,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
  startOfWeek,
  endOfWeek,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  subWeeks,
  subQuarters,
  subYears,
  startOfDay,
  eachDayOfInterval,
} from 'date-fns'
import { errorLogger, logger } from '@/lib/logger'

export interface ReportData {
  reportName: string
  reportType: string
  period: {
    start: string
    end: string
  }
  totalCost: number
  services: Array<{
    name: string
    cost: number
    usage?: number
  }>
  trends?: Array<{
    date: string
    cost: number
  }>
  generatedAt: string
  tenant: {
    id: string
    name: string
  }
}

export class ReportGenerator {
  async generateReport(reportId: string, executionId: string): Promise<ReportData> {
    try {
      const report = await db.scheduledReport.findFirst({ where: { id: reportId } })
      if (!report) throw new Error('Report not found')

      const tenant = await db.tenant.findFirst({ where: { id: report.tenantId } })
      if (!tenant) throw new Error('Tenant not found')

      const period = this.calculateTimePeriod(
        report.timeRange,
        report.customStartDate?.toISOString() || undefined,
        report.customEndDate?.toISOString() || undefined
      )

      const reportData = this.buildPlaceholderReport(report, tenant, period)
      const textContent = generateReportContent(report.reportType, reportData, 'text')
      const htmlContent = generateReportContent(report.reportType, reportData, 'html')

      await db.reportExecution.update({
        where: { id: executionId },
        data: {
          reportData: JSON.stringify({ ...reportData, textContent, htmlContent }),
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      })

      await this.sendNotifications(reportId, reportData)
      return reportData
    } catch (error) {
      errorLogger.error('Error generating report:', error)
      await db.reportExecution.update({
        where: { id: executionId },
        data: {
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          completedAt: new Date(),
        },
      })
      throw error
    }
  }

  private buildPlaceholderReport(
    report: { name: string; reportType: string },
    tenant: { id: string; name: string },
    period: { start: string; end: string }
  ): ReportData {
    const interval = eachDayOfInterval({ start: new Date(period.start), end: new Date(period.end) })
    return {
      reportName: report.name,
      reportType: report.reportType,
      period,
      totalCost: 0,
      services: [],
      trends: interval.map((date) => ({ date: format(date, 'yyyy-MM-dd'), cost: 0 })),
      generatedAt: new Date().toISOString(),
      tenant: {
        id: tenant.id,
        name: tenant.name,
      },
    }
  }

  private calculateTimePeriod(timeRange: string, customStartDate?: string, customEndDate?: string) {
    const now = new Date()
    let start: Date
    let end: Date

    switch (timeRange) {
      case 'TODAY':
      case 'today':
        start = startOfDay(now)
        end = startOfDay(subDays(now, -1))
        break
      case 'YESTERDAY':
      case 'yesterday': {
        const yesterday = subDays(now, 1)
        start = startOfDay(yesterday)
        end = startOfDay(now)
        break
      }
      case 'LAST_7_DAYS':
      case 'last_7_days':
        start = startOfDay(subDays(now, 7))
        end = startOfDay(now)
        break
      case 'LAST_14_DAYS':
      case 'last_14_days':
        start = startOfDay(subDays(now, 14))
        end = startOfDay(now)
        break
      case 'LAST_30_DAYS':
      case 'last_30_days':
        start = startOfDay(subDays(now, 30))
        end = startOfDay(now)
        break
      case 'LAST_60_DAYS':
      case 'last_60_days':
        start = startOfDay(subDays(now, 60))
        end = startOfDay(now)
        break
      case 'LAST_90_DAYS':
      case 'last_90_days':
        start = startOfDay(subDays(now, 90))
        end = startOfDay(now)
        break
      case 'LAST_6_MONTHS':
      case 'last_6_months':
        start = startOfDay(subMonths(now, 6))
        end = startOfDay(now)
        break
      case 'LAST_12_MONTHS':
      case 'last_12_months':
        start = startOfDay(subMonths(now, 12))
        end = startOfDay(now)
        break
      case 'THIS_WEEK':
      case 'this_week':
        start = startOfWeek(now, { weekStartsOn: 1 })
        end = startOfDay(subDays(endOfWeek(now, { weekStartsOn: 1 }), -1))
        break
      case 'LAST_WEEK': {
        const lastWeek = subWeeks(now, 1)
        start = startOfWeek(lastWeek, { weekStartsOn: 1 })
        end = startOfWeek(now, { weekStartsOn: 1 })
        break
      }
      case 'THIS_MONTH':
      case 'this_month':
        start = startOfMonth(now)
        end = startOfDay(subDays(endOfMonth(now), -1))
        break
      case 'LAST_MONTH': {
        const lastMonth = subMonths(now, 1)
        start = startOfMonth(lastMonth)
        end = startOfMonth(now)
        break
      }
      case 'THIS_QUARTER':
      case 'this_quarter':
        start = startOfQuarter(now)
        end = startOfDay(subDays(endOfQuarter(now), -1))
        break
      case 'LAST_QUARTER': {
        const lastQuarter = subQuarters(now, 1)
        start = startOfQuarter(lastQuarter)
        end = startOfQuarter(now)
        break
      }
      case 'THIS_YEAR':
      case 'this_year':
        start = startOfYear(now)
        end = startOfDay(subDays(endOfYear(now), -1))
        break
      case 'LAST_YEAR': {
        const lastYear = subYears(now, 1)
        start = startOfYear(lastYear)
        end = startOfYear(now)
        break
      }
      case 'CUSTOM':
      case 'custom':
        if (!customStartDate || !customEndDate) {
          throw new Error('Custom date range requires start and end dates')
        }
        start = startOfDay(new Date(customStartDate))
        end = startOfDay(new Date(customEndDate))
        break
      default:
        throw new Error(`Unsupported time range: ${timeRange}`)
    }

    if (start >= end) {
      throw new Error(
        `Invalid date range: start date (${format(start, 'yyyy-MM-dd')}) must be before end date (${format(end, 'yyyy-MM-dd')})`
      )
    }

    return { start: format(start, 'yyyy-MM-dd'), end: format(end, 'yyyy-MM-dd') }
  }

  private async sendNotifications(reportId: string, reportData: ReportData) {
    try {
      const notifications = await db.reportNotification.findMany({ where: { reportId } })
      let notificationsSent = 0

      for (const notification of notifications) {
        if (!notification.isActive) continue
        try {
          const config = (
            typeof notification.config === 'string'
              ? JSON.parse(notification.config)
              : notification.config
          ) as NotificationConfig
          await notificationService.sendNotification(
            notification.type.toLowerCase() as NotificationType,
            config,
            reportData,
            reportData.tenant.id
          )
          notificationsSent++
        } catch (error) {
          errorLogger.error(`Failed to send ${notification.type} notification:`, error)
          if (notification.type === 'EMAIL' && error instanceof Error) {
            if (error.message.includes('Email configuration not available')) {
              errorLogger.error(
                `Email notification failed for tenant ${reportData.tenant.id}: SMTP not configured. ` +
                  'Please configure tenant-specific SMTP settings in Admin > Email Settings.'
              )
            }
          }
        }
      }

      await db.reportExecution.updateMany({ where: { reportId }, data: { notificationsSent } })
      logger.info(`Sent ${notificationsSent} notifications for report ${reportId}`)
    } catch (error) {
      errorLogger.error('Error sending notifications:', error)
    }
  }
}

export const reportGenerator = new ReportGenerator()
