import { errorLogger, logger } from '@/lib/logger'

export interface SlackConfig {
  webhookUrl?: string
  webhook?: string // Keep for backward compatibility
  channel?: string
  username?: string
}

export interface SlackNotificationData {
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
  }>
  generatedAt: string
}

export class SlackNotificationService {
  async sendNotification(config: SlackConfig, data: SlackNotificationData): Promise<void> {
    try {
      const webhookUrl = config.webhookUrl || config.webhook

      if (!webhookUrl) {
        throw new Error('Slack webhook URL is required')
      }

      const message = this.generateSlackMessage(data)

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channel: config.channel,
          username: config.username || 'Cost Explorer',
          icon_emoji: ':chart_with_upwards_trend:',
          ...message,
        }),
      })

      if (!response.ok) {
        throw new Error(`Slack API error: ${response.status}`)
      }

      logger.info('Slack notification sent successfully')
    } catch (error) {
      errorLogger.error('Error sending Slack notification:', error)
      throw error
    }
  }

  private generateSlackMessage(data: SlackNotificationData) {
    const formatCurrency = (amount: number | undefined | null) => {
      if (amount === undefined || amount === null || isNaN(amount)) {
        return '$0.00'
      }
      return `$${amount.toFixed(2)}`
    }

    const formatDate = (date: string | undefined | null) => {
      if (!date) return 'N/A'
      try {
        return new Date(date).toLocaleDateString()
      } catch {
        return date
      }
    }

    const topServices =
      (data.services || [])
        .filter((service) => service && service.cost !== undefined)
        .sort((a, b) => (b.cost || 0) - (a.cost || 0))
        .slice(0, 5)
        .map((service) => `• ${service.name || 'Unknown'}: ${formatCurrency(service.cost)}`)
        .join('\n') || 'No services found'

    return {
      text: `📊 Cost Report: ${data.reportName}`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `📊 ${data.reportName}`,
            emoji: true,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Period:* ${formatDate(data.period?.start)} - ${formatDate(data.period?.end)}`,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Total Cost:* ${formatCurrency(data.totalCost)}`,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Top Services:*\n${topServices}`,
          },
        },
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `Generated on ${new Date(data.generatedAt).toLocaleString()}`,
            },
          ],
        },
      ],
    }
  }

  async verifyConfiguration(config: SlackConfig): Promise<boolean> {
    try {
      const webhookUrl = config.webhookUrl || config.webhook

      if (!webhookUrl) {
        return false
      }

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: 'Test message from OpsNow Platform',
          username: 'OpsNow Platform',
          icon_emoji: ':chart_with_upwards_trend:',
        }),
      })

      return response.ok
    } catch (error) {
      errorLogger.error('Slack configuration verification failed:', error)
      return false
    }
  }
}
