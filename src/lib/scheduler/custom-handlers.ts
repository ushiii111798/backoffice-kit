import { JobQueue, JobPayload } from './job-queue'
import { logger } from '@/lib/logger'

/**
 * Example custom job handlers
 * Register these handlers at application startup
 */

// Example: Email notification handler
export const emailNotificationHandler = async (payload: JobPayload) => {
  logger.info('Processing email notification job', payload)

  // Your email sending logic here
  // const { to, subject, body } = payload
  // await sendEmail(to, subject, body)

  return { success: true, message: 'Email sent' }
}

// Example: Data export handler
export const dataExportHandler = async (payload: JobPayload) => {
  logger.info('Processing data export job', payload)

  // Your data export logic here
  // const { format, filters } = payload
  // const data = await fetchData(filters)
  // const file = await exportData(data, format)

  return { success: true, exportedRecords: 100 }
}

// Example: Webhook handler
export const webhookHandler = async (payload: JobPayload) => {
  logger.info('Processing webhook job', payload)

  // Your webhook logic here
  // const { url, method, data } = payload
  // await sendWebhook(url, method, data)

  return { success: true, statusCode: 200 }
}

/**
 * Register all custom job handlers
 * Call this function during application initialization
 */
export function registerCustomHandlers() {
  JobQueue.registerHandler('email-notification', emailNotificationHandler)
  JobQueue.registerHandler('data-export', dataExportHandler)
  JobQueue.registerHandler('webhook', webhookHandler)

  logger.info('Custom job handlers registered')
}

/**
 * Example of creating a custom job
 *
 * await jobQueue.createJob(JobType.CUSTOM, {
 *   handlerName: 'email-notification',
 *   to: 'user@example.com',
 *   subject: 'Welcome!',
 *   body: 'Thank you for signing up!'
 * })
 */
