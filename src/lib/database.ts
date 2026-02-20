import { PrismaClient } from '@prisma/client'
import { seedDatabase as prismaSeeding } from './seed'
import { dbLogger } from './logger'

// Initialize Prisma Client
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

// Database connection management
export async function connectDatabase() {
  try {
    await db.$connect()
    dbLogger.info('Database connected successfully')
  } catch (error) {
    dbLogger.error('Database connection error', error)
    throw error
  }
}

export async function disconnectDatabase() {
  try {
    await db.$disconnect()
    dbLogger.info('Database disconnected successfully')
  } catch (error) {
    dbLogger.error('Database disconnection error', error)
  }
}

// Run migrations and seed on startup
export async function runMigrations() {
  try {
    dbLogger.info('Running database migrations...')

    // Prisma migrations are handled by prisma migrate
    // This function now just ensures connection and runs seeding
    await connectDatabase()

    dbLogger.info('Database migrations completed successfully')

    // Seed the database after migrations
    await seedDatabase()
  } catch (error) {
    dbLogger.error('Database migration error', error)
    throw error
  }
}

// Seed function using Prisma
async function seedDatabase() {
  try {
    dbLogger.info('Seeding database...')
    await prismaSeeding()
    dbLogger.info('Database seeding completed')
  } catch (error) {
    dbLogger.error('Database seeding error', error)
    throw error
  }
}
