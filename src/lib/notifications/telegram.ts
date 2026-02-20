import { errorLogger, logger } from '@/lib/logger'

export interface TelegramConfig {
  botToken?: string // User-provided bot token
  token?: string // System bot token (backward compatibility)
  chatId: string
}

export interface TelegramNotificationData {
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

export class TelegramNotificationService {
  async sendNotification(config: TelegramConfig, data: TelegramNotificationData): Promise<void> {
    try {
      const message = this.generateTelegramMessage(data)
      // Use user-provided botToken if available, otherwise fall back to system token
      const token = config.botToken || config.token

      if (!token) {
        throw new Error('No Telegram bot token provided')
      }

      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: config.chatId,
          text: message,
          parse_mode: 'HTML',
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(`Telegram API error: ${errorData.description}`)
      }

      logger.info('Telegram notification sent successfully')
    } catch (error) {
      errorLogger.error('Error sending Telegram notification:', error)
      throw error
    }
  }

  private generateTelegramMessage(data: TelegramNotificationData): string {
    const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`
    const formatDate = (date: string) => new Date(date).toLocaleDateString()

    const topServices = data.services
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 5)
      .map((service) => `• ${service.name}: ${formatCurrency(service.cost)}`)
      .join('\n')

    return `
📊 <b>${data.reportName}</b>

📅 <b>Period:</b> ${formatDate(data.period.start)} - ${formatDate(data.period.end)}

💰 <b>Total Cost:</b> ${formatCurrency(data.totalCost)}

🔧 <b>Top Services:</b>
${topServices}

<i>Generated on ${new Date(data.generatedAt).toLocaleString()}</i>
    `.trim()
  }

  async verifyConfiguration(config: TelegramConfig): Promise<boolean> {
    try {
      const token = config.botToken || config.token

      if (!token) {
        return false
      }

      const response = await fetch(`https://api.telegram.org/bot${token}/getMe`)

      if (!response.ok) {
        return false
      }

      const data = await response.json()
      return data.ok === true
    } catch (error) {
      errorLogger.error('Telegram configuration verification failed:', error)
      return false
    }
  }
}
