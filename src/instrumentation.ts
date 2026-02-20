export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return
  }

  if (!process.env.DATABASE_URL) {
    console.log('Skipping scheduler initialization because DATABASE_URL is undefined')
    return
  }

  const { initializeApplication } = await import('./lib/startup')
  try {
    await initializeApplication()
    console.log('✅ Scheduler and application services initialized automatically on server startup')
  } catch (error) {
    console.error('❌ Failed to initialize application services on startup:', error)
    // Don't throw here to prevent server from failing to start
    // The application can still function without the scheduler
  }
}
