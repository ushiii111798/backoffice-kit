-- CreateEnum
CREATE TYPE "public"."user_role" AS ENUM ('system_admin', 'admin', 'user');

-- CreateEnum
CREATE TYPE "public"."report_frequency" AS ENUM ('daily', 'weekly', 'monthly', 'custom');

-- CreateEnum
CREATE TYPE "public"."report_type" AS ENUM ('cost_summary', 'service_breakdown', 'forecast');

-- CreateEnum
CREATE TYPE "public"."time_range" AS ENUM ('today', 'yesterday', 'last_7_days', 'last_14_days', 'last_30_days', 'last_60_days', 'last_90_days', 'last_6_months', 'last_12_months', 'this_week', 'last_week', 'this_month', 'last_month', 'this_quarter', 'last_quarter', 'this_year', 'last_year', 'custom');

-- CreateEnum
CREATE TYPE "public"."notification_type" AS ENUM ('email', 'slack', 'telegram');

-- CreateEnum
CREATE TYPE "public"."execution_status" AS ENUM ('running', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "public"."job_status" AS ENUM ('pending', 'running', 'completed', 'failed', 'cancelled', 'retrying');

-- CreateEnum
CREATE TYPE "public"."job_type" AS ENUM ('scheduled_report', 'session_cleanup', 'data_cleanup', 'custom');

-- CreateEnum
CREATE TYPE "public"."activity_action" AS ENUM ('create', 'update', 'delete', 'login', 'logout', 'view', 'execute', 'export');

-- CreateEnum
CREATE TYPE "public"."activity_resource" AS ENUM ('user', 'tenant', 'report', 'email_settings', 'auth', 'system', 'saml_config', 'permission', 'user_session');

-- CreateEnum
CREATE TYPE "public"."user_permission" AS ENUM ('access_dashboard');

-- CreateEnum
CREATE TYPE "public"."otp_purpose" AS ENUM ('email_verification', 'password_reset', 'account_recovery', 'two_factor_auth', 'login_verification', 'profile_update', 'sensitive_action', 'tenant_invite');

-- CreateEnum
CREATE TYPE "public"."otp_delivery_method" AS ENUM ('email');

-- CreateTable
CREATE TABLE "public"."tenants" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "domain" VARCHAR(255),
    "saml_enabled" BOOLEAN NOT NULL DEFAULT false,
    "saml_entry_point" VARCHAR(500),
    "saml_issuer" VARCHAR(255),
    "saml_cert" TEXT,
    "saml_callback_url" VARCHAR(500),
    "saml_accepted_clock_skew_ms" INTEGER DEFAULT -1,
    "saml_identifier_format" VARCHAR(255) DEFAULT 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
    "saml_signature_algorithm" VARCHAR(50) DEFAULT 'sha256',
    "saml_digest_algorithm" VARCHAR(50) DEFAULT 'sha256',
    "saml_validate_in_response_to" BOOLEAN NOT NULL DEFAULT false,
    "saml_disable_requested_authn_context" BOOLEAN NOT NULL DEFAULT false,
    "saml_authn_context" VARCHAR(255) DEFAULT 'urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport',
    "saml_force_authn" BOOLEAN NOT NULL DEFAULT false,
    "saml_skip_request_compression" BOOLEAN NOT NULL DEFAULT false,
    "saml_private_cert" TEXT,
    "saml_decryption_pvk" TEXT,
    "saml_additional_params" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" VARCHAR(100),
    "last_name" VARCHAR(100),
    "role" "public"."user_role" NOT NULL DEFAULT 'user',
    "timezone" VARCHAR(50) DEFAULT 'Asia/Seoul',
    "phone_number" VARCHAR(20),
    "phone_verified" BOOLEAN NOT NULL DEFAULT false,
    "phone_verified_at" TIMESTAMPTZ(6),
    "totp_enabled" BOOLEAN NOT NULL DEFAULT false,
    "totp_secret_encrypted" TEXT,
    "totp_last_used_time_step" INTEGER,
    "totp_recovery_code_hashes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tenant_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" VARCHAR(500) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" INET,
    "user_agent" TEXT,
    "device_name" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."scheduled_reports" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "frequency" "public"."report_frequency" NOT NULL,
    "schedule" VARCHAR(100) NOT NULL,
    "report_type" "public"."report_type" NOT NULL,
    "filters" JSONB,
    "time_range" "public"."time_range" NOT NULL,
    "custom_start_date" DATE,
    "custom_end_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "last_run_at" TIMESTAMPTZ(6),
    "next_run_at" TIMESTAMPTZ(6),

    CONSTRAINT "scheduled_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."report_notifications" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "type" "public"."notification_type" NOT NULL,
    "config" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "report_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."report_executions" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "status" "public"."execution_status" NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "report_data" JSONB,
    "notifications_sent" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tenant_email_settings" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "smtp_host" VARCHAR(255) NOT NULL,
    "smtp_port" INTEGER NOT NULL DEFAULT 587,
    "smtp_secure" BOOLEAN NOT NULL DEFAULT false,
    "smtp_username" VARCHAR(255),
    "smtp_password" TEXT,
    "from_email" VARCHAR(255) NOT NULL,
    "from_name" VARCHAR(255) NOT NULL,
    "reply_to_email" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tenant_email_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."activity_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" "public"."activity_action" NOT NULL,
    "resource" "public"."activity_resource" NOT NULL,
    "resource_id" VARCHAR(255),
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "ip_address" INET,
    "user_agent" TEXT,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."system_settings" (
    "id" TEXT NOT NULL DEFAULT 'system',
    "email_enabled" BOOLEAN NOT NULL DEFAULT false,
    "smtp_host" VARCHAR(255),
    "smtp_port" INTEGER NOT NULL DEFAULT 587,
    "smtp_secure" BOOLEAN NOT NULL DEFAULT false,
    "smtp_username" VARCHAR(255),
    "smtp_password" TEXT,
    "from_email" VARCHAR(255),
    "from_name" VARCHAR(255),
    "notifications_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_notifications_enabled" BOOLEAN NOT NULL DEFAULT true,
    "slack_enabled" BOOLEAN NOT NULL DEFAULT false,
    "slack_webhook_url" TEXT,
    "telegram_enabled" BOOLEAN NOT NULL DEFAULT false,
    "telegram_bot_token" TEXT,
    "default_timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Seoul',
    "session_timeout" INTEGER NOT NULL DEFAULT 86400,
    "max_login_attempts" INTEGER NOT NULL DEFAULT 5,
    "password_min_length" INTEGER NOT NULL DEFAULT 8,
    "password_require_uppercase" BOOLEAN NOT NULL DEFAULT true,
    "password_require_lowercase" BOOLEAN NOT NULL DEFAULT true,
    "password_require_numbers" BOOLEAN NOT NULL DEFAULT true,
    "password_require_symbols" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user_permissions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "permission" "public"."user_permission" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."otp_verifications" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(255),
    "code" VARCHAR(10) NOT NULL,
    "purpose" "public"."otp_purpose" NOT NULL,
    "delivery_method" "public"."otp_delivery_method" NOT NULL DEFAULT 'email',
    "tenant_id" TEXT,
    "user_id" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" INET,
    "user_agent" TEXT,
    "metadata" JSONB,
    "invalidated_at" TIMESTAMPTZ(6),
    "invalidated_by" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "otp_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."job_queue" (
    "id" TEXT NOT NULL,
    "type" "public"."job_type" NOT NULL,
    "status" "public"."job_status" NOT NULL DEFAULT 'pending',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "payload" JSONB NOT NULL,
    "max_retries" INTEGER NOT NULL DEFAULT 3,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "retry_delay" INTEGER NOT NULL DEFAULT 60000,
    "scheduled_for" TIMESTAMPTZ(6) NOT NULL,
    "locked_at" TIMESTAMPTZ(6),
    "locked_by" VARCHAR(255),
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "failed_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "error" TEXT,
    "result" JSONB,
    "tenant_id" TEXT,
    "created_by" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "job_queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."job_executions" (
    "id" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,
    "instance_id" VARCHAR(255) NOT NULL,
    "status" "public"."job_status" NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),
    "duration" INTEGER,
    "error" TEXT,
    "logs" JSONB,
    "metrics" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_executions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_domain_key" ON "public"."tenants"("domain");

-- CreateIndex
CREATE INDEX "tenants_domain_idx" ON "public"."tenants"("domain");

-- CreateIndex
CREATE INDEX "tenants_is_active_idx" ON "public"."tenants"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "public"."users"("email");

-- CreateIndex
CREATE INDEX "users_phone_number_idx" ON "public"."users"("phone_number");

-- CreateIndex
CREATE INDEX "users_tenant_id_idx" ON "public"."users"("tenant_id");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "public"."users"("role");

-- CreateIndex
CREATE INDEX "users_is_active_idx" ON "public"."users"("is_active");

-- CreateIndex
CREATE INDEX "users_phone_verified_idx" ON "public"."users"("phone_verified");

-- CreateIndex
CREATE INDEX "users_totp_enabled_idx" ON "public"."users"("totp_enabled");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_token_key" ON "public"."user_sessions"("token");

-- CreateIndex
CREATE INDEX "user_sessions_token_idx" ON "public"."user_sessions"("token");

-- CreateIndex
CREATE INDEX "user_sessions_user_id_idx" ON "public"."user_sessions"("user_id");

-- CreateIndex
CREATE INDEX "user_sessions_expires_at_idx" ON "public"."user_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "user_sessions_is_active_idx" ON "public"."user_sessions"("is_active");

-- CreateIndex
CREATE INDEX "scheduled_reports_tenant_id_idx" ON "public"."scheduled_reports"("tenant_id");

-- CreateIndex
CREATE INDEX "scheduled_reports_is_active_idx" ON "public"."scheduled_reports"("is_active");

-- CreateIndex
CREATE INDEX "scheduled_reports_next_run_at_idx" ON "public"."scheduled_reports"("next_run_at");

-- CreateIndex
CREATE INDEX "scheduled_reports_report_type_idx" ON "public"."scheduled_reports"("report_type");

-- CreateIndex
CREATE INDEX "report_notifications_report_id_idx" ON "public"."report_notifications"("report_id");

-- CreateIndex
CREATE INDEX "report_notifications_type_idx" ON "public"."report_notifications"("type");

-- CreateIndex
CREATE INDEX "report_executions_report_id_idx" ON "public"."report_executions"("report_id");

-- CreateIndex
CREATE INDEX "report_executions_status_idx" ON "public"."report_executions"("status");

-- CreateIndex
CREATE INDEX "report_executions_started_at_idx" ON "public"."report_executions"("started_at");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_email_settings_tenant_id_key" ON "public"."tenant_email_settings"("tenant_id");

-- CreateIndex
CREATE INDEX "tenant_email_settings_tenant_id_idx" ON "public"."tenant_email_settings"("tenant_id");

-- CreateIndex
CREATE INDEX "activity_logs_tenant_id_idx" ON "public"."activity_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "activity_logs_user_id_idx" ON "public"."activity_logs"("user_id");

-- CreateIndex
CREATE INDEX "activity_logs_action_idx" ON "public"."activity_logs"("action");

-- CreateIndex
CREATE INDEX "activity_logs_resource_idx" ON "public"."activity_logs"("resource");

-- CreateIndex
CREATE INDEX "activity_logs_created_at_idx" ON "public"."activity_logs"("created_at");

-- CreateIndex
CREATE INDEX "activity_logs_tenant_id_created_at_idx" ON "public"."activity_logs"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "user_permissions_user_id_idx" ON "public"."user_permissions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_permissions_user_id_permission_key" ON "public"."user_permissions"("user_id", "permission");

-- CreateIndex
CREATE INDEX "otp_verifications_email_idx" ON "public"."otp_verifications"("email");

-- CreateIndex
CREATE INDEX "otp_verifications_purpose_idx" ON "public"."otp_verifications"("purpose");

-- CreateIndex
CREATE INDEX "otp_verifications_tenant_id_idx" ON "public"."otp_verifications"("tenant_id");

-- CreateIndex
CREATE INDEX "otp_verifications_user_id_idx" ON "public"."otp_verifications"("user_id");

-- CreateIndex
CREATE INDEX "otp_verifications_expires_at_idx" ON "public"."otp_verifications"("expires_at");

-- CreateIndex
CREATE INDEX "otp_verifications_verified_idx" ON "public"."otp_verifications"("verified");

-- CreateIndex
CREATE INDEX "otp_verifications_email_purpose_idx" ON "public"."otp_verifications"("email", "purpose");

-- CreateIndex
CREATE INDEX "otp_verifications_created_at_idx" ON "public"."otp_verifications"("created_at");

-- CreateIndex
CREATE INDEX "job_queue_status_scheduled_for_idx" ON "public"."job_queue"("status", "scheduled_for");

-- CreateIndex
CREATE INDEX "job_queue_type_idx" ON "public"."job_queue"("type");

-- CreateIndex
CREATE INDEX "job_queue_tenant_id_idx" ON "public"."job_queue"("tenant_id");

-- CreateIndex
CREATE INDEX "job_queue_locked_at_idx" ON "public"."job_queue"("locked_at");

-- CreateIndex
CREATE INDEX "job_queue_priority_idx" ON "public"."job_queue"("priority");

-- CreateIndex
CREATE INDEX "job_queue_created_at_idx" ON "public"."job_queue"("created_at");

-- CreateIndex
CREATE INDEX "job_executions_job_id_idx" ON "public"."job_executions"("job_id");

-- CreateIndex
CREATE INDEX "job_executions_instance_id_idx" ON "public"."job_executions"("instance_id");

-- CreateIndex
CREATE INDEX "job_executions_status_idx" ON "public"."job_executions"("status");

-- CreateIndex
CREATE INDEX "job_executions_started_at_idx" ON "public"."job_executions"("started_at");

-- AddForeignKey
ALTER TABLE "public"."users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."scheduled_reports" ADD CONSTRAINT "scheduled_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."scheduled_reports" ADD CONSTRAINT "scheduled_reports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."report_notifications" ADD CONSTRAINT "report_notifications_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "public"."scheduled_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."report_executions" ADD CONSTRAINT "report_executions_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "public"."scheduled_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tenant_email_settings" ADD CONSTRAINT "tenant_email_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."activity_logs" ADD CONSTRAINT "activity_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."activity_logs" ADD CONSTRAINT "activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_permissions" ADD CONSTRAINT "user_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."otp_verifications" ADD CONSTRAINT "otp_verifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."otp_verifications" ADD CONSTRAINT "otp_verifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."job_queue" ADD CONSTRAINT "job_queue_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."job_executions" ADD CONSTRAINT "job_executions_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "public"."job_queue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
