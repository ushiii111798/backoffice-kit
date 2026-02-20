import { db } from './database'
import { hashPassword } from './auth'
import { UserRole } from '@prisma/client'
import { logger, errorLogger } from './logger'

export async function seedDatabase() {
  try {
    // Static IDs for consistent seeding
    const DEFAULT_TENANT_ID = 'clh1234567890default' // Static tenant ID
    const SYSTEM_ADMIN_ID = 'clh0987654321sysadmin' // Static system admin ID

    // Get system admin credentials from environment
    const systemAdminEmail = process.env.SYSTEM_ADMIN_EMAIL || 'admin@localhost'
    const systemAdminPassword = process.env.SYSTEM_ADMIN_PASSWORD || 'admin123'

    // Upsert default tenant
    const defaultTenant = await db.tenant.upsert({
      where: {
        id: DEFAULT_TENANT_ID,
      },
      update: {
        name: 'Default Organization',
        domain: 'localhost',
      },
      create: {
        id: DEFAULT_TENANT_ID,
        name: 'Default Organization',
        domain: 'localhost',
      },
    })

    logger.info('Upserted default tenant:', defaultTenant)

    // Upsert system admin user
    const passwordHash = await hashPassword(systemAdminPassword)

    const adminUser = await db.user.upsert({
      where: {
        id: SYSTEM_ADMIN_ID,
      },
      update: {
        email: systemAdminEmail,
        passwordHash,
        firstName: 'System',
        lastName: 'Admin',
        role: UserRole.SYSTEM_ADMIN,
        totpEnabled: false,
        totpSecretEncrypted: null,
        totpLastUsedTimeStep: null,
        totpRecoveryCodeHashes: [],
        tenantId: DEFAULT_TENANT_ID,
      },
      create: {
        id: SYSTEM_ADMIN_ID,
        email: systemAdminEmail,
        passwordHash,
        firstName: 'System',
        lastName: 'Admin',
        role: UserRole.SYSTEM_ADMIN,
        totpEnabled: false,
        totpSecretEncrypted: null,
        totpLastUsedTimeStep: null,
        totpRecoveryCodeHashes: [],
        tenantId: DEFAULT_TENANT_ID,
      },
    })

    logger.info('Upserted system admin user:', adminUser.email)

    // Initialize system settings
    await db.systemSettings.upsert({
      where: {
        id: 'system',
      },
      update: {
        // Keep existing settings
      },
      create: {
        id: 'system',
        emailEnabled: false,
        notificationsEnabled: true,
        emailNotificationsEnabled: true,
        slackEnabled: false,
        telegramEnabled: false,
        defaultTimezone: 'UTC',
        sessionTimeout: 86400, // 24 hours
        maxLoginAttempts: 5,
        passwordMinLength: 8,
        passwordRequireUppercase: true,
        passwordRequireLowercase: true,
        passwordRequireNumbers: true,
        passwordRequireSymbols: false,
      },
    })

    logger.info('Initialized system settings')

    logger.info('Database seeded successfully')
  } catch (error) {
    errorLogger.error('Seed error:', error)
  }
}
