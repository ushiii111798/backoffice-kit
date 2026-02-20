import { reportScheduler } from './scheduler'
import { logger } from './logger'
import { registerCustomHandlers } from './scheduler/custom-handlers'

export async function initializeApplication() {
  const status = reportScheduler.getStatus()
  if (status.isInitialized) {
    logger.info('Application already initialized, skipping...')
    return
  }

  logger.info('Initializing application...')

  try {
    // Register custom job handlers
    registerCustomHandlers()

    // Initialize the report scheduler
    await reportScheduler.initialize()

    logger.info('Application initialized successfully')
  } catch (error) {
    logger.error('Failed to initialize application', error)
    throw error
  }
}

export async function shutdownApplication() {
  const status = reportScheduler.getStatus()
  if (!status.isInitialized) {
    logger.info('Scheduler is not initialized; skipping shutdown')
    return
  }

  logger.info('Shutting down application...')

  try {
    // Cleanup scheduler - now async for job queue cleanup
    await reportScheduler.destroy()

    logger.info('Application shutdown complete')
  } catch (error) {
    logger.error('Error during shutdown', error)
  }
}

// Handle graceful shutdown
const shouldHandleSignals = Boolean(process.env.DATABASE_URL)
if (shouldHandleSignals) {
  const gracefulShutdown = async () => {
    await shutdownApplication()
    process.exit(0)
  }

  process.on('SIGTERM', gracefulShutdown)
  process.on('SIGINT', gracefulShutdown)
}
