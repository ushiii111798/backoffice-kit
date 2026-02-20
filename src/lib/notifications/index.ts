import { EmailNotificationService, EmailConfig, EmailNotificationData } from './email'
import { SlackNotificationService, SlackConfig, SlackNotificationData } from './slack'
import { TelegramNotificationService, TelegramConfig, TelegramNotificationData } from './telegram'

export type NotificationType = 'email' | 'slack' | 'telegram'

export type NotificationConfig = EmailConfig | SlackConfig | TelegramConfig

export interface ServiceCostData {
  name: string
  cost: number
  percentage?: number
}

export interface ReportData {
  reportName?: string
  reportType?: string
  period?: { start: string; end: string }
  totalCost?: number
  services?: ServiceCostData[]
  generatedAt?: string
}

export type NotificationData =
  | EmailNotificationData
  | SlackNotificationData
  | TelegramNotificationData
  | ReportData

export class NotificationService {
  private emailService: EmailNotificationService
  private slackService: SlackNotificationService
  private telegramService: TelegramNotificationService

  constructor() {
    this.emailService = new EmailNotificationService()
    this.slackService = new SlackNotificationService()
    this.telegramService = new TelegramNotificationService()
  }

  async sendNotification(
    type: NotificationType,
    config: NotificationConfig,
    data: NotificationData,
    tenantId?: string
  ): Promise<void> {
    switch (type) {
      case 'email':
        await this.emailService.sendNotification(
          config as EmailConfig,
          data as EmailNotificationData,
          tenantId || 'default'
        )
        break
      case 'slack':
        // Transform ReportData to SlackNotificationData
        const reportData = data as ReportData
        const slackData: SlackNotificationData = {
          reportName: reportData.reportName || 'Cost Report',
          reportType: reportData.reportType || 'COST_SUMMARY',
          period: reportData.period || { start: '', end: '' },
          totalCost: reportData.totalCost || 0,
          services: reportData.services || [],
          generatedAt: reportData.generatedAt || new Date().toISOString(),
        }
        await this.slackService.sendNotification(config as SlackConfig, slackData)
        break
      case 'telegram':
        await this.telegramService.sendNotification(
          config as TelegramConfig,
          data as TelegramNotificationData
        )
        break
      default:
        throw new Error(`Unsupported notification type: ${type}`)
    }
  }

  async verifyConfiguration(
    type: NotificationType,
    config: NotificationConfig,
    tenantId?: string
  ): Promise<boolean> {
    switch (type) {
      case 'email':
        return await this.emailService.verifyConfiguration(tenantId || 'default')
      case 'slack':
        return await this.slackService.verifyConfiguration(config as SlackConfig)
      case 'telegram':
        return await this.telegramService.verifyConfiguration(config as TelegramConfig)
      default:
        throw new Error(`Unsupported notification type: ${type}`)
    }
  }
}

export const notificationService = new NotificationService()

export { EmailNotificationService, SlackNotificationService, TelegramNotificationService }

export type {
  EmailConfig,
  SlackConfig,
  TelegramConfig,
  EmailNotificationData,
  SlackNotificationData,
  TelegramNotificationData,
}
