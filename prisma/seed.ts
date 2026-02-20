import { PrismaClient, UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12
  return bcrypt.hash(password, saltRounds)
}

async function main() {
  console.log('🌱 Seeding database...')

  // Static IDs for consistent seeding
  const DEFAULT_TENANT_ID = 'clh1234567890default' // Static tenant ID
  const SYSTEM_ADMIN_ID = 'clh0987654321sysadmin' // Static system admin ID

  // Get system admin credentials from environment
  const systemAdminEmail = process.env.SYSTEM_ADMIN_EMAIL || 'admin@localhost'
  const systemAdminPassword = process.env.SYSTEM_ADMIN_PASSWORD || 'admin123'

  // Upsert default tenant
  const defaultTenant = await prisma.tenant.upsert({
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

  console.log('✅ Upserted default tenant:', defaultTenant.name)

  // Upsert system admin user
  const passwordHash = await hashPassword(systemAdminPassword)

  const adminUser = await prisma.user.upsert({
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

  console.log('✅ Upserted system admin user:', adminUser.email)

  // Upsert system settings
  const systemSettings = await prisma.systemSettings.upsert({
    where: {
      id: 'system',
    },
    update: {
      emailEnabled: false,
      smtpHost: null,
      smtpPort: 587,
      smtpSecure: false,
      smtpUsername: null,
      smtpPassword: null,
      fromEmail: null,
      fromName: null,
      notificationsEnabled: false,
      emailNotificationsEnabled: false,
      slackEnabled: false,
      slackWebhookUrl: null,
      telegramEnabled: false,
      telegramBotToken: null,
      defaultTimezone: 'Asia/Seoul',
      sessionTimeout: 86400, // 24 hours
      maxLoginAttempts: 5,
      passwordMinLength: 8,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSymbols: false,
    },
    create: {
      id: 'system',
      emailEnabled: false,
      smtpHost: null,
      smtpPort: 587,
      smtpSecure: false,
      smtpUsername: null,
      smtpPassword: null,
      fromEmail: null,
      fromName: null,
      notificationsEnabled: false,
      emailNotificationsEnabled: false,
      slackEnabled: false,
      slackWebhookUrl: null,
      telegramEnabled: false,
      telegramBotToken: null,
      defaultTimezone: 'Asia/Seoul',
      sessionTimeout: 86400, // 24 hours
      maxLoginAttempts: 5,
      passwordMinLength: 8,
      passwordRequireUppercase: true,
      passwordRequireLowercase: true,
      passwordRequireNumbers: true,
      passwordRequireSymbols: false,
    },
  })

  console.log('✅ Upserted system settings')

  console.log('🎉 Database seeded successfully!')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error('❌ Seeding failed:', e)
    await prisma.$disconnect()
    process.exit(1)
  })
