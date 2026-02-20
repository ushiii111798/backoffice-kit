import nodemailer from 'nodemailer'
import { db } from '@/lib/database'
import { logger } from '@/lib/logger'

export interface EmailConfig {
  email?: string
  recipients?: string[]
  subject?: string
}

export interface EmailNotificationData {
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

export interface TenantEmailConfig {
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUsername?: string
  smtpPassword?: string
  fromEmail: string
  fromName: string
  replyToEmail?: string
}

export class EmailNotificationService {
  private async getTenantEmailConfig(tenantId: string): Promise<TenantEmailConfig | null> {
    try {
      const emailSettings = await db.tenantEmailSettings.findFirst({
        where: {
          tenantId,
        },
      })

      if (!emailSettings || !emailSettings.isActive) {
        return null
      }

      return {
        smtpHost: emailSettings.smtpHost,
        smtpPort: emailSettings.smtpPort,
        smtpSecure: emailSettings.smtpSecure || false,
        smtpUsername: emailSettings.smtpUsername || undefined,
        smtpPassword: emailSettings.smtpPassword || undefined,
        fromEmail: emailSettings.fromEmail,
        fromName: emailSettings.fromName,
        replyToEmail: emailSettings.replyToEmail || undefined,
      }
    } catch (error) {
      logger.error('Error fetching tenant email configuration', error)
      return null
    }
  }

  private getDefaultEmailConfig(): TenantEmailConfig | null {
    // Check if default SMTP configuration is available
    if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
      return null
    }

    return {
      smtpHost: process.env.SMTP_HOST,
      smtpPort: parseInt(process.env.SMTP_PORT || '587'),
      smtpSecure: false,
      smtpUsername: process.env.SMTP_USER,
      smtpPassword: process.env.SMTP_PASS,
      fromEmail: process.env.SMTP_FROM,
      fromName: process.env.SMTP_FROM_NAME || 'OpsNow Platform',
      replyToEmail: process.env.SMTP_REPLY_TO,
    }
  }

  private createTransporter(emailConfig: TenantEmailConfig): nodemailer.Transporter {
    return nodemailer.createTransport({
      host: emailConfig.smtpHost,
      port: emailConfig.smtpPort,
      secure: emailConfig.smtpSecure,
      auth:
        emailConfig.smtpUsername && emailConfig.smtpPassword
          ? {
              user: emailConfig.smtpUsername,
              pass: emailConfig.smtpPassword,
            }
          : undefined,
    })
  }

  async sendNotification(
    config: EmailConfig,
    data: EmailNotificationData,
    tenantId: string
  ): Promise<void> {
    try {
      // Get tenant-specific email configuration or fall back to default
      const tenantEmailConfig = await this.getTenantEmailConfig(tenantId)
      const defaultEmailConfig = this.getDefaultEmailConfig()

      const emailConfig = tenantEmailConfig || defaultEmailConfig

      if (!emailConfig) {
        throw new Error(
          `Email configuration not available for tenant ${tenantId}. ` +
            'Please configure tenant-specific SMTP settings or set up default email configuration.'
        )
      }

      // Create transporter with email configuration
      const transporter = this.createTransporter(emailConfig)

      const html = this.generateEmailTemplate(data)

      // Get recipients from config
      const recipients = config.recipients || (config.email ? [config.email] : [])

      if (!recipients || recipients.length === 0) {
        throw new Error('No recipients defined')
      }

      // Send individual emails to each recipient
      const configType = tenantEmailConfig ? 'tenant-specific' : 'default'
      const subject = config.subject || `Cost Report: ${data.reportName}`
      const from = `"${emailConfig.fromName}" <${emailConfig.fromEmail}>`
      const replyTo = emailConfig.replyToEmail || emailConfig.fromEmail

      for (const recipient of recipients) {
        try {
          await transporter.sendMail({
            from,
            to: recipient,
            replyTo,
            subject,
            html,
          })

          logger.info(
            `Email notification sent to ${recipient} using ${configType} configuration for tenant ${tenantId}`
          )
        } catch (error) {
          logger.error(`Failed to send email to ${recipient}:`, error)
          // Continue sending to other recipients even if one fails
        }
      }

      logger.info(
        `Email notifications sent to ${recipients.length} recipients using ${configType} configuration for tenant ${tenantId}`
      )
    } catch (error) {
      logger.error('Error sending email notification', error)
      throw error
    }
  }

  private generateEmailTemplate(data: EmailNotificationData): string {
    const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Cost Report</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 8px 8px 0 0;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
          }
          .content {
            background: white;
            padding: 30px;
            border: 1px solid #e1e5e9;
            border-radius: 0 0 8px 8px;
          }
          .summary {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 6px;
            margin: 20px 0;
          }
          .cost-total {
            font-size: 32px;
            font-weight: bold;
            color: #2563eb;
            text-align: center;
            margin: 20px 0;
          }
          .services-table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
          }
          .services-table th,
          .services-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #e1e5e9;
          }
          .services-table th {
            background: #f8f9fa;
            font-weight: 600;
          }
          .services-table .cost {
            text-align: right;
            font-weight: 600;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #e1e5e9;
            color: #6b7280;
            font-size: 14px;
          }
          .period {
            color: #6b7280;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📊 ${data.reportName}</h1>
          <p class="period">
            ${new Date(data.period.start).toLocaleDateString()} - ${new Date(data.period.end).toLocaleDateString()}
          </p>
        </div>
        
        <div class="content">
          <div class="summary">
            <h2>💰 Total Cost</h2>
            <div class="cost-total">${formatCurrency(data.totalCost)}</div>
          </div>
          
          <h3>🔧 Service Breakdown</h3>
          <table class="services-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              ${data.services
                .map(
                  (service) => `
                <tr>
                  <td>${service.name}</td>
                  <td class="cost">${formatCurrency(service.cost)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
          
          <div class="footer">
            <p>Generated on ${new Date(data.generatedAt).toLocaleString()}</p>
            <p>This is an automated report from OpsNow Platform</p>
          </div>
        </div>
      </body>
      </html>
    `
  }

  async verifyConfiguration(tenantId: string): Promise<boolean> {
    try {
      // Get tenant-specific email configuration or fall back to default
      const tenantEmailConfig = await this.getTenantEmailConfig(tenantId)
      const defaultEmailConfig = this.getDefaultEmailConfig()

      const emailConfig = tenantEmailConfig || defaultEmailConfig

      if (!emailConfig) {
        logger.error(
          `Email configuration verification failed: No email configuration available for tenant ${tenantId}`
        )
        return false
      }

      // Create transporter with email configuration
      const transporter = this.createTransporter(emailConfig)

      await transporter.verify()
      return true
    } catch (error) {
      logger.error('Email configuration verification failed', error)
      return false
    }
  }
}
