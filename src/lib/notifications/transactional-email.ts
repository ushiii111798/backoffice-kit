import nodemailer from 'nodemailer'
import { db } from '@/lib/database'
import { logger } from '@/lib/logger'

export interface SendTransactionalEmailInput {
  to: string | string[]
  subject: string
  text?: string
  html?: string
  tenantId?: string
}

export interface TransactionalEmailResult {
  success: boolean
  mode: 'smtp' | 'console'
  messageId?: string
}

interface ResolvedEmailConfig {
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUsername?: string
  smtpPassword?: string
  fromEmail: string
  fromName: string
  replyToEmail?: string
}

const transactionalEmailLogger = logger.child('TRANSACTIONAL_EMAIL')

const normalizeRecipients = (to: string | string[]): string[] => {
  const recipients = Array.isArray(to) ? to : [to]
  return recipients.map((recipient) => recipient.trim()).filter(Boolean)
}

const stripHtml = (html: string): string => {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const summarizeBody = ({ text, html }: { text?: string; html?: string }): string => {
  const content = text?.trim() || (html ? stripHtml(html) : '')

  if (!content) {
    return '(no body provided)'
  }

  return content.length > 240 ? `${content.slice(0, 240)}...` : content
}

const formatFromHeader = (emailConfig: ResolvedEmailConfig): string => {
  return `"${emailConfig.fromName}" <${emailConfig.fromEmail}>`
}

const getTenantEmailConfig = async (tenantId: string): Promise<ResolvedEmailConfig | null> => {
  try {
    const emailSettings = await db.tenantEmailSettings.findFirst({
      where: {
        tenantId,
        isActive: true,
      },
    })

    if (!emailSettings) {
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
    transactionalEmailLogger.error('Failed to load tenant SMTP configuration', error, { tenantId })
    return null
  }
}

const getEnvEmailConfig = (): ResolvedEmailConfig | null => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
    return null
  }

  const parsedPort = Number.parseInt(process.env.SMTP_PORT || '587', 10)
  const smtpPort = Number.isNaN(parsedPort) ? 587 : parsedPort

  return {
    smtpHost: process.env.SMTP_HOST,
    smtpPort,
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUsername: process.env.SMTP_USER || undefined,
    smtpPassword: process.env.SMTP_PASS || undefined,
    fromEmail: process.env.SMTP_FROM,
    fromName: process.env.SMTP_FROM_NAME || 'OpsNow Platform',
    replyToEmail: process.env.SMTP_REPLY_TO || undefined,
  }
}

const resolveEmailConfig = async (tenantId?: string): Promise<ResolvedEmailConfig | null> => {
  if (tenantId) {
    const tenantConfig = await getTenantEmailConfig(tenantId)
    if (tenantConfig) {
      return tenantConfig
    }
  }

  return getEnvEmailConfig()
}

const sendViaConsole = (input: SendTransactionalEmailInput): TransactionalEmailResult => {
  const recipients = normalizeRecipients(input.to)
  const bodySummary = summarizeBody({ text: input.text, html: input.html })

  transactionalEmailLogger.info('Transactional email sent in console fallback mode', {
    tenantId: input.tenantId,
    to: recipients,
    subject: input.subject,
    bodySummary,
  })

  return {
    success: true,
    mode: 'console',
  }
}

export const sendTransactionalEmail = async (
  input: SendTransactionalEmailInput
): Promise<TransactionalEmailResult> => {
  const recipients = normalizeRecipients(input.to)

  if (!recipients.length) {
    transactionalEmailLogger.warn(
      'Transactional email skipped because no recipients were provided',
      {
        tenantId: input.tenantId,
        subject: input.subject,
      }
    )

    return {
      success: false,
      mode: 'console',
    }
  }

  const emailConfig = await resolveEmailConfig(input.tenantId)

  if (!emailConfig) {
    return sendViaConsole(input)
  }

  try {
    const transporter = nodemailer.createTransport({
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

    const info = await transporter.sendMail({
      from: formatFromHeader(emailConfig),
      to: recipients,
      replyTo: emailConfig.replyToEmail || emailConfig.fromEmail,
      subject: input.subject,
      text: input.text,
      html: input.html,
    })

    transactionalEmailLogger.info('Transactional email sent via SMTP', {
      tenantId: input.tenantId,
      to: recipients,
      subject: input.subject,
      messageId: info.messageId,
    })

    return {
      success: true,
      mode: 'smtp',
      messageId: info.messageId,
    }
  } catch (error) {
    transactionalEmailLogger.error('Failed to send transactional email via SMTP', error, {
      tenantId: input.tenantId,
      to: recipients,
      subject: input.subject,
    })

    return {
      success: false,
      mode: 'smtp',
    }
  }
}
