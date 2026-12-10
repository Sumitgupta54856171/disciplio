-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- Required PostgreSQL extensions. CITEXT provides case-insensitive identity fields.
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "LinkVisibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateEnum
CREATE TYPE "Theme" AS ENUM ('LIGHT', 'DARK');

-- CreateEnum
CREATE TYPE "TaskSource" AS ENUM ('PLATFORM', 'AI', 'PERSONAL');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'COMPLETED', 'FAILED', 'MISSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskDifficulty" AS ENUM ('GENTLE', 'STEADY', 'DEEP');

-- CreateEnum
CREATE TYPE "TaskLogEvent" AS ENUM ('OFFER_CREATED', 'ACCEPTED', 'DECLINED', 'OUTCOME_COMPLETED', 'OUTCOME_FAILED', 'MARKED_MISSED', 'CANCELLED', 'STATUS_CORRECTED');

-- CreateEnum
CREATE TYPE "HonestyReason" AS ENUM ('MISSION_COMPLETED', 'MISSION_FAILED', 'MISSION_MISSED', 'CONFIRMED_FRAUD', 'ADMIN_ADJUSTMENT', 'REVERSAL');

-- CreateEnum
CREATE TYPE "BadgeKind" AS ENUM ('WEEKLY_PLACEMENT', 'ACHIEVEMENT');

-- CreateEnum
CREATE TYPE "FocusMode" AS ENUM ('POMODORO', 'DEEP', 'CUSTOM');

-- CreateEnum
CREATE TYPE "FocusStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "FocusVerification" AS ENUM ('SELF_REPORTED', 'REVIEWED');

-- CreateEnum
CREATE TYPE "PostVisibility" AS ENUM ('PUBLIC', 'FOLLOWERS');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('PUBLISHED', 'HIDDEN', 'DELETED');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChallengeMemberStatus" AS ENUM ('JOINED', 'COMPLETED', 'LEFT');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('DEADLINE', 'REMINDER', 'OUTCOME', 'STREAK', 'WEEKLY_ROLLOVER', 'RANK_FINALIZED', 'BADGE_AWARD', 'CHALLENGE', 'REVIEW', 'BILLING', 'SYSTEM');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('INCOMPLETE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'UNPAID');

-- CreateEnum
CREATE TYPE "PaymentType" AS ENUM ('PENALTY', 'SUBSCRIPTION', 'REFUND');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING_REVIEW', 'REQUIRES_ACTION', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELED', 'REFUNDED', 'PARTIALLY_REFUNDED');

-- CreateEnum
CREATE TYPE "AiReportKind" AS ENUM ('WEEK', 'MONTH');

-- CreateEnum
CREATE TYPE "AiReportStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" CITEXT NOT NULL,
    "password_hash" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'EMAIL',
    "provider_subject" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "username" CITEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatar_key" TEXT,
    "bio" TEXT,
    "country" CHAR(2),
    "timezone" TEXT NOT NULL,
    "honesty_score" INTEGER NOT NULL DEFAULT 1000,
    "discipline_score" INTEGER NOT NULL DEFAULT 0,
    "consistency_score" DECIMAL(5,2),
    "xp" BIGINT NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_social_links" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "platform" TEXT NOT NULL,
    "username" TEXT,
    "profile_url" TEXT NOT NULL,
    "visibility" "LinkVisibility" NOT NULL DEFAULT 'PRIVATE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_social_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_settings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "theme" "Theme" NOT NULL DEFAULT 'LIGHT',
    "language" TEXT NOT NULL DEFAULT 'en',
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "notification_prefs" JSONB NOT NULL DEFAULT '{}',
    "privacy_prefs" JSONB NOT NULL DEFAULT '{}',
    "financial_consent" BOOLEAN NOT NULL DEFAULT false,
    "penalty_consent_at" TIMESTAMPTZ(6),
    "consent_version" TEXT,
    "consent_revoked_at" TIMESTAMPTZ(6),
    "stripe_customer_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_categories" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "expected_outcome" TEXT,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "source" "TaskSource" NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'OFFERED',
    "difficulty" "TaskDifficulty" NOT NULL DEFAULT 'STEADY',
    "planned_minutes" INTEGER NOT NULL,
    "due_at" TIMESTAMPTZ(6) NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "finished_at" TIMESTAMPTZ(6),
    "reflection" TEXT,
    "ranking_eligible" BOOLEAN NOT NULL DEFAULT false,
    "local_date" DATE,
    "timezone_snapshot" TEXT,
    "week_start" DATE,
    "ranking_slot" SMALLINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_logs" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "actor_id" UUID,
    "event" "TaskLogEvent" NOT NULL,
    "from_status" "TaskStatus",
    "to_status" "TaskStatus" NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "evidence_key" TEXT,
    "note" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "honesty_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "task_log_id" UUID,
    "delta" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "reason" "HonestyReason" NOT NULL,
    "event_key" TEXT NOT NULL,
    "actor_id" UUID,
    "policy_version" TEXT NOT NULL,
    "reversal_of" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "honesty_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "streaks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "current_days" INTEGER NOT NULL DEFAULT 0,
    "longest_days" INTEGER NOT NULL DEFAULT 0,
    "last_eligible_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "streaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_leaderboard" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "score" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "accepted_count" INTEGER NOT NULL DEFAULT 0,
    "completed_count" INTEGER NOT NULL DEFAULT 0,
    "focus_minutes" INTEGER NOT NULL DEFAULT 0,
    "weekly_xp" BIGINT NOT NULL DEFAULT 0,
    "rank" SMALLINT,
    "finalized_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "weekly_leaderboard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "yearly_hall_of_fame" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "rank" SMALLINT NOT NULL,
    "badge_count" INTEGER NOT NULL,
    "rank_one_count" INTEGER NOT NULL DEFAULT 0,
    "finalized_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "yearly_hall_of_fame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badges" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "artwork_key" TEXT,
    "kind" "BadgeKind" NOT NULL,
    "placement_rank" SMALLINT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_badges" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "badge_id" UUID NOT NULL,
    "earned_at" TIMESTAMPTZ(6) NOT NULL,
    "week_start" DATE,
    "award_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "xp_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "task_log_id" UUID,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "event_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "focus_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "task_id" UUID,
    "mode" "FocusMode" NOT NULL,
    "status" "FocusStatus" NOT NULL DEFAULT 'ACTIVE',
    "planned_minutes" INTEGER NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "ended_at" TIMESTAMPTZ(6),
    "active_seconds" INTEGER NOT NULL DEFAULT 0,
    "segment_started_at" TIMESTAMPTZ(6),
    "verification" "FocusVerification" NOT NULL DEFAULT 'SELF_REPORTED',
    "local_date" DATE NOT NULL,
    "timezone_snapshot" TEXT NOT NULL,
    "week_start" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "focus_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "media_keys" JSONB NOT NULL DEFAULT '[]',
    "visibility" "PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "parent_id" UUID,
    "body" TEXT NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "likes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "followers" (
    "id" UUID NOT NULL,
    "follower_id" UUID NOT NULL,
    "following_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "followers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenges" (
    "id" UUID NOT NULL,
    "creator_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT,
    "rules" JSONB NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_members" (
    "id" UUID NOT NULL,
    "challenge_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "ChallengeMemberStatus" NOT NULL DEFAULT 'JOINED',
    "progress" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "challenge_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "read_at" TIMESTAMPTZ(6),
    "delivery_status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "event_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "stripe_subscription_id" TEXT NOT NULL,
    "plan_code" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "period_end" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "honesty_log_id" UUID,
    "type" "PaymentType" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "amount_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "event_key" TEXT NOT NULL,
    "stripe_intent_id" TEXT,
    "consent_version" TEXT,
    "eligible_after" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_reports" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "kind" "AiReportKind" NOT NULL,
    "status" "AiReportStatus" NOT NULL DEFAULT 'QUEUED',
    "model" TEXT,
    "report" JSONB,
    "error_code" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ai_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "target_user_id" UUID,
    "post_id" UUID,
    "task_id" UUID,
    "honesty_log_id" UUID,
    "payment_id" UUID,
    "reason" TEXT NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "reviewer_id" UUID,
    "resolution" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID,
    "request_id" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_provider_provider_subject_key" ON "users"("provider", "provider_subject");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_user_id_key" ON "user_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_username_key" ON "user_profiles"("username");

-- CreateIndex
CREATE INDEX "user_social_links_user_id_idx" ON "user_social_links"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_social_links_user_id_platform_key" ON "user_social_links"("user_id", "platform");

-- CreateIndex
CREATE UNIQUE INDEX "user_settings_user_id_key" ON "user_settings"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_settings_stripe_customer_id_key" ON "user_settings"("stripe_customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "task_categories_slug_key" ON "task_categories"("slug");

-- CreateIndex
CREATE INDEX "tasks_user_id_status_due_at_idx" ON "tasks"("user_id", "status", "due_at");

-- CreateIndex
CREATE INDEX "tasks_category_id_idx" ON "tasks"("category_id");

-- CreateIndex
CREATE INDEX "tasks_user_id_local_date_idx" ON "tasks"("user_id", "local_date");

-- CreateIndex
CREATE UNIQUE INDEX "tasks_user_id_local_date_ranking_slot_key" ON "tasks"("user_id", "local_date", "ranking_slot");

-- CreateIndex
CREATE UNIQUE INDEX "task_logs_idempotency_key_key" ON "task_logs"("idempotency_key");

-- CreateIndex
CREATE INDEX "task_logs_task_id_created_at_idx" ON "task_logs"("task_id", "created_at");

-- CreateIndex
CREATE INDEX "task_logs_actor_id_idx" ON "task_logs"("actor_id");

-- CreateIndex
CREATE UNIQUE INDEX "honesty_logs_event_key_key" ON "honesty_logs"("event_key");

-- CreateIndex
CREATE INDEX "honesty_logs_user_id_created_at_idx" ON "honesty_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "honesty_logs_task_log_id_idx" ON "honesty_logs"("task_log_id");

-- CreateIndex
CREATE INDEX "honesty_logs_actor_id_idx" ON "honesty_logs"("actor_id");

-- CreateIndex
CREATE UNIQUE INDEX "streaks_user_id_key" ON "streaks"("user_id");

-- CreateIndex
CREATE INDEX "weekly_leaderboard_week_start_rank_idx" ON "weekly_leaderboard"("week_start", "rank");

-- CreateIndex
CREATE INDEX "weekly_leaderboard_week_start_score_idx" ON "weekly_leaderboard"("week_start", "score" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "weekly_leaderboard_user_id_week_start_key" ON "weekly_leaderboard"("user_id", "week_start");

-- CreateIndex
CREATE INDEX "yearly_hall_of_fame_user_id_year_idx" ON "yearly_hall_of_fame"("user_id", "year");

-- CreateIndex
CREATE UNIQUE INDEX "yearly_hall_of_fame_year_user_id_key" ON "yearly_hall_of_fame"("year", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "yearly_hall_of_fame_year_rank_key" ON "yearly_hall_of_fame"("year", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "badges_code_key" ON "badges"("code");

-- CreateIndex
CREATE UNIQUE INDEX "badges_kind_placement_rank_key" ON "badges"("kind", "placement_rank");

-- CreateIndex
CREATE UNIQUE INDEX "user_badges_award_key_key" ON "user_badges"("award_key");

-- CreateIndex
CREATE INDEX "user_badges_user_id_week_start_idx" ON "user_badges"("user_id", "week_start");

-- CreateIndex
CREATE INDEX "user_badges_user_id_earned_at_idx" ON "user_badges"("user_id", "earned_at");

-- CreateIndex
CREATE INDEX "user_badges_badge_id_idx" ON "user_badges"("badge_id");

-- CreateIndex
CREATE UNIQUE INDEX "xp_logs_event_key_key" ON "xp_logs"("event_key");

-- CreateIndex
CREATE INDEX "xp_logs_user_id_created_at_idx" ON "xp_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "xp_logs_task_log_id_idx" ON "xp_logs"("task_log_id");

-- CreateIndex
CREATE INDEX "focus_sessions_user_id_started_at_idx" ON "focus_sessions"("user_id", "started_at");

-- CreateIndex
CREATE INDEX "focus_sessions_user_id_status_idx" ON "focus_sessions"("user_id", "status");

-- CreateIndex
CREATE INDEX "focus_sessions_task_id_idx" ON "focus_sessions"("task_id");

-- CreateIndex
CREATE INDEX "posts_user_id_created_at_idx" ON "posts"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "posts_status_created_at_idx" ON "posts"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "comments_post_id_created_at_idx" ON "comments"("post_id", "created_at");

-- CreateIndex
CREATE INDEX "comments_user_id_idx" ON "comments"("user_id");

-- CreateIndex
CREATE INDEX "comments_parent_id_idx" ON "comments"("parent_id");

-- CreateIndex
CREATE INDEX "likes_post_id_idx" ON "likes"("post_id");

-- CreateIndex
CREATE UNIQUE INDEX "likes_user_id_post_id_key" ON "likes"("user_id", "post_id");

-- CreateIndex
CREATE INDEX "followers_following_id_idx" ON "followers"("following_id");

-- CreateIndex
CREATE UNIQUE INDEX "followers_follower_id_following_id_key" ON "followers"("follower_id", "following_id");

-- CreateIndex
CREATE INDEX "challenges_status_starts_at_idx" ON "challenges"("status", "starts_at");

-- CreateIndex
CREATE INDEX "challenges_creator_id_idx" ON "challenges"("creator_id");

-- CreateIndex
CREATE INDEX "challenge_members_user_id_status_idx" ON "challenge_members"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_members_challenge_id_user_id_key" ON "challenge_members"("challenge_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_event_key_key" ON "notifications"("event_key");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripe_subscription_id_key" ON "subscriptions"("stripe_subscription_id");

-- CreateIndex
CREATE INDEX "subscriptions_user_id_status_idx" ON "subscriptions"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payments_event_key_key" ON "payments"("event_key");

-- CreateIndex
CREATE UNIQUE INDEX "payments_stripe_intent_id_key" ON "payments"("stripe_intent_id");

-- CreateIndex
CREATE INDEX "payments_user_id_created_at_idx" ON "payments"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "payments_honesty_log_id_idx" ON "payments"("honesty_log_id");

-- CreateIndex
CREATE INDEX "ai_reports_user_id_status_idx" ON "ai_reports"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ai_reports_user_id_period_start_period_end_kind_key" ON "ai_reports"("user_id", "period_start", "period_end", "kind");

-- CreateIndex
CREATE INDEX "reports_status_created_at_idx" ON "reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "reports_reporter_id_idx" ON "reports"("reporter_id");

-- CreateIndex
CREATE INDEX "reports_target_user_id_idx" ON "reports"("target_user_id");

-- CreateIndex
CREATE INDEX "reports_reviewer_id_idx" ON "reports"("reviewer_id");

-- CreateIndex
CREATE INDEX "admin_logs_entity_type_entity_id_idx" ON "admin_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "admin_logs_actor_id_created_at_idx" ON "admin_logs"("actor_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "app_settings_key_key" ON "app_settings"("key");

-- CreateIndex
CREATE INDEX "app_settings_updated_by_idx" ON "app_settings"("updated_by");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_social_links" ADD CONSTRAINT "user_social_links_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "task_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_logs" ADD CONSTRAINT "task_logs_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_logs" ADD CONSTRAINT "task_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honesty_logs" ADD CONSTRAINT "honesty_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honesty_logs" ADD CONSTRAINT "honesty_logs_task_log_id_fkey" FOREIGN KEY ("task_log_id") REFERENCES "task_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honesty_logs" ADD CONSTRAINT "honesty_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honesty_logs" ADD CONSTRAINT "honesty_logs_reversal_of_fkey" FOREIGN KEY ("reversal_of") REFERENCES "honesty_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leaderboard" ADD CONSTRAINT "weekly_leaderboard_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "yearly_hall_of_fame" ADD CONSTRAINT "yearly_hall_of_fame_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_logs" ADD CONSTRAINT "xp_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_logs" ADD CONSTRAINT "xp_logs_task_log_id_fkey" FOREIGN KEY ("task_log_id") REFERENCES "task_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "likes" ADD CONSTRAINT "likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "likes" ADD CONSTRAINT "likes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "followers" ADD CONSTRAINT "followers_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "followers" ADD CONSTRAINT "followers_following_id_fkey" FOREIGN KEY ("following_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_members" ADD CONSTRAINT "challenge_members_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_members" ADD CONSTRAINT "challenge_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_honesty_log_id_fkey" FOREIGN KEY ("honesty_log_id") REFERENCES "honesty_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_reports" ADD CONSTRAINT "ai_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_honesty_log_id_fkey" FOREIGN KEY ("honesty_log_id") REFERENCES "honesty_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_logs" ADD CONSTRAINT "admin_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_settings" ADD CONSTRAINT "app_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Database-enforced invariants from Honora_Database_Design.docx.
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_scores_check"
  CHECK ("discipline_score" >= 0 AND "xp" >= 0 AND "level" >= 1
    AND ("consistency_score" IS NULL OR ("consistency_score" >= 0 AND "consistency_score" <= 100))
    AND ("country" IS NULL OR "country" ~ '^[A-Z]{2}$'));
ALTER TABLE "user_social_links" ADD CONSTRAINT "user_social_links_https_check"
  CHECK ("profile_url" ~ '^https://');
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_consent_check"
  CHECK (NOT "financial_consent" OR ("penalty_consent_at" IS NOT NULL AND "consent_version" IS NOT NULL AND "consent_revoked_at" IS NULL));
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_planned_minutes_check" CHECK ("planned_minutes" > 0);
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_ranking_slot_check"
  CHECK ("ranking_slot" IS NULL OR ("ranking_slot" BETWEEN 1 AND 5
    AND "ranking_eligible" = true AND "source" IN ('PLATFORM', 'AI') AND "planned_minutes" > 60
    AND "local_date" IS NOT NULL AND "timezone_snapshot" IS NOT NULL AND "week_start" IS NOT NULL AND "accepted_at" IS NOT NULL));
ALTER TABLE "task_logs" ADD CONSTRAINT "task_logs_idempotency_key_check" CHECK (length("idempotency_key") BETWEEN 1 AND 256);
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_days_check"
  CHECK ("current_days" >= 0 AND "longest_days" >= "current_days");
ALTER TABLE "weekly_leaderboard" ADD CONSTRAINT "weekly_leaderboard_counters_check"
  CHECK ("score" >= 0 AND "accepted_count" >= 0 AND "completed_count" >= 0 AND "focus_minutes" >= 0 AND "weekly_xp" >= 0
    AND ("rank" IS NULL OR ("rank" >= 1 AND "finalized_at" IS NOT NULL)));
ALTER TABLE "yearly_hall_of_fame" ADD CONSTRAINT "yearly_hall_of_fame_rank_check"
  CHECK ("rank" BETWEEN 1 AND 10 AND "badge_count" > 0 AND "rank_one_count" >= 0 AND "rank_one_count" <= "badge_count");
ALTER TABLE "badges" ADD CONSTRAINT "badges_placement_check"
  CHECK (("kind" = 'WEEKLY_PLACEMENT' AND "placement_rank" BETWEEN 1 AND 10)
    OR ("kind" = 'ACHIEVEMENT' AND "placement_rank" IS NULL));
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_bounds_check"
  CHECK ("planned_minutes" BETWEEN 5 AND 180 AND "active_seconds" BETWEEN 0 AND "planned_minutes" * 60);
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_state_check"
  CHECK (("status" = 'ACTIVE' AND "segment_started_at" IS NOT NULL AND "ended_at" IS NULL)
    OR ("status" = 'PAUSED' AND "segment_started_at" IS NULL AND "ended_at" IS NULL)
    OR ("status" = 'COMPLETED' AND "segment_started_at" IS NULL AND "ended_at" IS NOT NULL));
ALTER TABLE "posts" ADD CONSTRAINT "posts_body_check" CHECK (length(btrim("body")) BETWEEN 1 AND 2000);
ALTER TABLE "comments" ADD CONSTRAINT "comments_body_check" CHECK (length(btrim("body")) BETWEEN 1 AND 1000);
ALTER TABLE "followers" ADD CONSTRAINT "followers_no_self_check" CHECK ("follower_id" <> "following_id");
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_dates_check" CHECK ("ends_at" > "starts_at");
ALTER TABLE "challenge_members" ADD CONSTRAINT "challenge_members_progress_check" CHECK ("progress" BETWEEN 0 AND 100);
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_check" CHECK ("amount_minor" >= 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_penalty_policy_check"
  CHECK ("type" <> 'PENALTY' OR ("amount_minor" = 300 AND "currency" = 'USD' AND "consent_version" IS NOT NULL AND "eligible_after" IS NOT NULL));
ALTER TABLE "ai_reports" ADD CONSTRAINT "ai_reports_period_check" CHECK ("period_end" >= "period_start");
ALTER TABLE "reports" ADD CONSTRAINT "reports_exactly_one_target_check"
  CHECK (("target_user_id" IS NOT NULL)::integer + ("post_id" IS NOT NULL)::integer + ("task_id" IS NOT NULL)::integer
    + ("honesty_log_id" IS NOT NULL)::integer + ("payment_id" IS NOT NULL)::integer = 1);
ALTER TABLE "app_settings" ADD CONSTRAINT "app_settings_version_check" CHECK ("version" > 0);

-- Partial uniqueness and additional FK/unread access paths.
CREATE UNIQUE INDEX "weekly_leaderboard_finalized_rank_key" ON "weekly_leaderboard"("week_start", "rank")
  WHERE "rank" IS NOT NULL AND "finalized_at" IS NOT NULL;
CREATE UNIQUE INDEX "user_badges_weekly_award_key" ON "user_badges"("user_id", "week_start")
  WHERE "week_start" IS NOT NULL;
CREATE UNIQUE INDEX "focus_sessions_one_unfinished_key" ON "focus_sessions"("user_id")
  WHERE "status" IN ('ACTIVE', 'PAUSED');
CREATE INDEX "notifications_unread_idx" ON "notifications"("user_id", "created_at" DESC) WHERE "read_at" IS NULL;
CREATE INDEX "reports_post_id_idx" ON "reports"("post_id");
CREATE INDEX "reports_task_id_idx" ON "reports"("task_id");
CREATE INDEX "reports_honesty_log_id_idx" ON "reports"("honesty_log_id");
CREATE INDEX "reports_payment_id_idx" ON "reports"("payment_id");

-- A reply must always belong to the same post as its parent.
CREATE OR REPLACE FUNCTION "enforce_comment_parent_post"() RETURNS TRIGGER AS $honora$
BEGIN
  IF NEW."parent_id" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "comments" WHERE "id" = NEW."parent_id" AND "post_id" = NEW."post_id"
  ) THEN
    RAISE EXCEPTION 'parent comment must belong to the same post' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$honora$ LANGUAGE plpgsql;
CREATE TRIGGER "comments_parent_post_trigger" BEFORE INSERT OR UPDATE OF "post_id", "parent_id" ON "comments"
  FOR EACH ROW EXECUTE FUNCTION "enforce_comment_parent_post"();

-- Ledgers, awards, archives and audit records are append-only. Corrections are new rows.
CREATE OR REPLACE FUNCTION "reject_append_only_mutation"() RETURNS TRIGGER AS $honora$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '55006';
END;
$honora$ LANGUAGE plpgsql;
CREATE TRIGGER "task_logs_append_only" BEFORE UPDATE OR DELETE ON "task_logs" FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();
CREATE TRIGGER "honesty_logs_append_only" BEFORE UPDATE OR DELETE ON "honesty_logs" FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();
CREATE TRIGGER "xp_logs_append_only" BEFORE UPDATE OR DELETE ON "xp_logs" FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();
CREATE TRIGGER "admin_logs_append_only" BEFORE UPDATE OR DELETE ON "admin_logs" FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();
CREATE TRIGGER "user_badges_append_only" BEFORE UPDATE OR DELETE ON "user_badges" FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();
CREATE TRIGGER "yearly_hall_of_fame_append_only" BEFORE UPDATE OR DELETE ON "yearly_hall_of_fame" FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();

-- Finalized weekly rows are immutable; new periods use separate rows.
CREATE OR REPLACE FUNCTION "protect_finalized_week"() RETURNS TRIGGER AS $honora$
BEGIN
  IF OLD."finalized_at" IS NOT NULL THEN
    RAISE EXCEPTION 'finalized weekly rows are immutable' USING ERRCODE = '55006';
  END IF;
  RETURN NEW;
END;
$honora$ LANGUAGE plpgsql;
CREATE TRIGGER "weekly_leaderboard_finalized_immutable" BEFORE UPDATE OR DELETE ON "weekly_leaderboard"
  FOR EACH ROW EXECUTE FUNCTION "protect_finalized_week"();
