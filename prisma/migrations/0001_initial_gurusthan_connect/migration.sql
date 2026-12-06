-- Extension for cryptographic utilities & UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- CreateEnum
CREATE TYPE "ProfileStatus" AS ENUM ('ACTIVE', 'UNVERIFIED', 'MERGED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AccountAccessType" AS ENUM ('PRIMARY_OWNER', 'FAMILY_MANAGER', 'GUARDIAN', 'READ_ONLY');

-- CreateEnum
CREATE TYPE "FamilyRelationshipType" AS ENUM ('SPOUSE', 'PARENT', 'CHILD', 'SIBLING', 'OTHER_FAMILY', 'GUARDIAN');

-- CreateEnum
CREATE TYPE "FamilyLinkStatus" AS ENUM ('ACTIVE', 'DISSOLVED');

-- CreateEnum
CREATE TYPE "LeadershipLevel" AS ENUM ('SANCTUARY_LEAD', 'AREA_COORDINATOR', 'SUB_LEADER');

-- CreateEnum
CREATE TYPE "LeadershipStatus" AS ENUM ('PROPOSED', 'UNDER_REVIEW', 'ACTIVE', 'SUSPENDED', 'RETIRED');

-- CreateEnum
CREATE TYPE "SupporterLeaderRelationType" AS ENUM ('SPIRITUAL_MENTOR', 'SEVA_COORDINATOR', 'REGIONAL_CONTACT');

-- CreateEnum
CREATE TYPE "RelationStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'TRANSFERRED');

-- CreateEnum
CREATE TYPE "InterestStatus" AS ENUM ('ACTIVE', 'WITHDRAWN', 'REACTIVATED');

-- CreateEnum
CREATE TYPE "DonorType" AS ENUM ('INDIVIDUAL', 'ORGANISATION', 'TRUST');

-- CreateEnum
CREATE TYPE "ClaimVerificationMethod" AS ENUM ('AUTOMATIC_PAN_OTP_MATCH', 'RECEIPT_PROOF', 'FINANCE_MANUAL_REVIEW');

-- CreateEnum
CREATE TYPE "ClaimStatus" AS ENUM ('PENDING_VERIFICATION', 'PENDING_FINANCE_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('PENDING', 'SETTLED', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('CHARGE', 'REFUND_OFFSET');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('INITIATED', 'SUCCESS', 'FAILED', 'USER_DROPPED');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WebhookProcessingStatus" AS ENUM ('RECEIVED', 'PROCESSING', 'PROCESSED', 'FAILED');

-- CreateEnum
CREATE TYPE "ReceiptApprovalStatus" AS ENUM ('PENDING_REVIEW', 'ISSUED', 'VOID');

-- CreateTable
CREATE TABLE "user_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255),
    "email_normalized" VARCHAR(255),
    "password_hash" VARCHAR(255),
    "security_pin_hash" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "failed_auth_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ,
    "last_login_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "user_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_phone_associations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_account_id" UUID NOT NULL,
    "phone_e164" VARCHAR(20) NOT NULL,
    "country_code" VARCHAR(8) NOT NULL DEFAULT '+91',
    "national_number" VARCHAR(15) NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "verified_at" TIMESTAMPTZ NOT NULL,
    "unlinked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_phone_associations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_supporter_access" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_account_id" UUID NOT NULL,
    "supporter_id" UUID NOT NULL,
    "access_type" "AccountAccessType" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "granted_by_user_id" UUID,
    "revoked_by_user_id" UUID,
    "revocation_reason" TEXT,
    "granted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ,

    CONSTRAINT "account_supporter_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" VARCHAR(100) NOT NULL,
    "module" VARCHAR(50) NOT NULL,
    "description" TEXT,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" VARCHAR(50) NOT NULL,
    "permission_id" VARCHAR(100) NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "role_id" VARCHAR(50) NOT NULL,
    "assigned_by" UUID,
    "assigned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supporters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100),
    "display_name" VARCHAR(200) NOT NULL,
    "contact_phone_e164" VARCHAR(20) NOT NULL,
    "is_phone_verified" BOOLEAN NOT NULL DEFAULT false,
    "phone_verified_at" TIMESTAMPTZ,
    "phone_verified_by_user_id" UUID,
    "is_identity_verified" BOOLEAN NOT NULL DEFAULT false,
    "identity_verified_at" TIMESTAMPTZ,
    "contact_email" VARCHAR(255),
    "city" VARCHAR(100),
    "state_province" VARCHAR(100),
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "postal_code" VARCHAR(20),
    "preferred_language" VARCHAR(20) NOT NULL DEFAULT 'en',
    "profile_status" "ProfileStatus" NOT NULL DEFAULT 'ACTIVE',
    "merged_into_id" UUID,
    "source_channel" VARCHAR(50) NOT NULL DEFAULT 'SELF_WEB',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "supporters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supporter_family_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "primary_supporter_id" UUID NOT NULL,
    "member_supporter_id" UUID NOT NULL,
    "relationship_type" "FamilyRelationshipType" NOT NULL,
    "status" "FamilyLinkStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ,

    CONSTRAINT "supporter_family_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supporter_consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "supporter_id" UUID NOT NULL,
    "consent_type" VARCHAR(50) NOT NULL,
    "purpose" VARCHAR(60) NOT NULL,
    "channel" VARCHAR(30) NOT NULL,
    "consent_version" VARCHAR(20) NOT NULL,
    "is_granted" BOOLEAN NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" TEXT,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supporter_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interest_categories" (
    "id" VARCHAR(60) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interest_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supporter_interests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "supporter_id" UUID NOT NULL,
    "interest_id" VARCHAR(60) NOT NULL,
    "status" "InterestStatus" NOT NULL DEFAULT 'ACTIVE',
    "source" VARCHAR(50) NOT NULL DEFAULT 'SELF_SELECTION',
    "recorded_by_user_id" UUID,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ,
    "reactivated_at" TIMESTAMPTZ,
    "notes" TEXT,

    CONSTRAINT "supporter_interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leader_network_nodes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "supporter_id" UUID NOT NULL,
    "leadership_level" "LeadershipLevel" NOT NULL,
    "status" "LeadershipStatus" NOT NULL DEFAULT 'PROPOSED',
    "parent_leader_id" UUID,
    "proposed_by_id" UUID,
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ,
    "retired_at" TIMESTAMPTZ,
    "approval_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "leader_network_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leader_hierarchy_history" (
    "id" BIGSERIAL NOT NULL,
    "leader_node_id" UUID NOT NULL,
    "previous_parent_id" UUID,
    "new_parent_id" UUID,
    "previous_status" VARCHAR(30),
    "new_status" VARCHAR(30) NOT NULL,
    "changed_by_user_id" UUID,
    "reason" TEXT,
    "effective_from" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMPTZ,

    CONSTRAINT "leader_hierarchy_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supporter_leader_relationships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "supporter_id" UUID NOT NULL,
    "leader_node_id" UUID NOT NULL,
    "relationship_type" "SupporterLeaderRelationType" NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "status" "RelationStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "established_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluded_at" TIMESTAMPTZ,

    CONSTRAINT "supporter_leader_relationships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "supporter_id" UUID,
    "donor_type" "DonorType" NOT NULL DEFAULT 'INDIVIDUAL',
    "legal_name" VARCHAR(200) NOT NULL,
    "pan_encrypted" TEXT,
    "pan_blind_index" VARCHAR(128),
    "pan_last_four" VARCHAR(4),
    "pan_key_version" VARCHAR(20) NOT NULL DEFAULT 'kms_v1',
    "contact_email" VARCHAR(255),
    "contact_phone" VARCHAR(25),
    "address_street" TEXT,
    "city" VARCHAR(100),
    "state_code" VARCHAR(10),
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "donors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donor_claim_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "donor_id" UUID NOT NULL,
    "supporter_id" UUID NOT NULL,
    "verification_method" "ClaimVerificationMethod" NOT NULL,
    "status" "ClaimStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "evidence_payload" JSONB NOT NULL,
    "reviewed_by_user_id" UUID,
    "reviewed_at" TIMESTAMPTZ,
    "rejection_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donor_claim_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donation_referral_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(40) NOT NULL,
    "leader_node_id" UUID,
    "campaign_id" VARCHAR(50),
    "description" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donation_referral_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "donor_id" UUID NOT NULL,
    "referral_code_id" UUID,
    "amount_paisa" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "purpose" VARCHAR(50) NOT NULL DEFAULT 'ANNADANAM',
    "is_80g_requested" BOOLEAN NOT NULL DEFAULT false,
    "settlement_status" "SettlementStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "donation_id" UUID NOT NULL,
    "transaction_type" "TransactionType" NOT NULL DEFAULT 'CHARGE',
    "amount_paisa" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "gateway_name" VARCHAR(50) NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "gateway_order_id" VARCHAR(120),
    "gateway_payment_id" VARCHAR(120),
    "status" "TransactionStatus" NOT NULL DEFAULT 'INITIATED',
    "failure_reason" TEXT,
    "settled_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_refunds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "payment_transaction_id" UUID NOT NULL,
    "amount_paisa" BIGINT NOT NULL,
    "gateway_refund_id" VARCHAR(120),
    "reason" TEXT NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "approved_by_user_id" UUID NOT NULL,
    "processed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_webhook_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "gateway_name" VARCHAR(50) NOT NULL,
    "gateway_event_id" VARCHAR(120) NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "payload_jsonb" JSONB NOT NULL,
    "status" "WebhookProcessingStatus" NOT NULL DEFAULT 'RECEIVED',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "processed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donation_receipts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "donation_id" UUID NOT NULL,
    "receipt_number" VARCHAR(60) NOT NULL,
    "is_80g_compliant" BOOLEAN NOT NULL DEFAULT false,
    "approval_status" "ReceiptApprovalStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "approved_by_id" UUID,
    "storage_path" VARCHAR(512) NOT NULL,
    "issued_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donation_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_flow_id" UUID NOT NULL,
    "phone_e164" VARCHAR(20) NOT NULL,
    "otp_hmac" VARCHAR(128) NOT NULL,
    "salt" VARCHAR(64) NOT NULL,
    "pepper_key_id" VARCHAR(20) NOT NULL DEFAULT 'v1',
    "purpose" VARCHAR(40) NOT NULL,
    "attempts_count" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 5,
    "ip_address" VARCHAR(45) NOT NULL,
    "client_fingerprint" VARCHAR(128) NOT NULL,
    "is_consumed" BOOLEAN NOT NULL DEFAULT false,
    "consumed_at" TIMESTAMPTZ,
    "invalidation_reason" VARCHAR(50),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_limit_buckets" (
    "bucket_key" VARCHAR(120) NOT NULL,
    "hit_count" INTEGER NOT NULL DEFAULT 1,
    "window_expires_at" TIMESTAMPTZ NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rate_limit_buckets_pkey" PRIMARY KEY ("bucket_key")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_user_id" UUID,
    "action" VARCHAR(80) NOT NULL,
    "target_entity" VARCHAR(60) NOT NULL,
    "target_id" VARCHAR(64) NOT NULL,
    "client_ip" VARCHAR(45),
    "sanitized_diff" JSONB NOT NULL,
    "record_hash" VARCHAR(64) NOT NULL,
    "prev_record_hash" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_accounts_email_normalized_key" ON "user_accounts"("email_normalized");

-- CreateIndex
CREATE INDEX "user_phone_associations_phone_e164_is_active_idx" ON "user_phone_associations"("phone_e164", "is_active");

-- CreateIndex
CREATE INDEX "account_supporter_access_user_account_id_is_active_idx" ON "account_supporter_access"("user_account_id", "is_active");

-- CreateIndex
CREATE INDEX "account_supporter_access_supporter_id_is_active_idx" ON "account_supporter_access"("supporter_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_user_id_role_id_key" ON "user_roles"("user_id", "role_id");

-- CreateIndex
CREATE INDEX "supporters_contact_phone_e164_idx" ON "supporters"("contact_phone_e164");

-- CreateIndex
CREATE INDEX "supporters_contact_email_idx" ON "supporters"("contact_email");

-- CreateIndex
CREATE INDEX "supporters_profile_status_idx" ON "supporters"("profile_status");

-- CreateIndex
CREATE INDEX "supporter_family_links_primary_supporter_id_status_idx" ON "supporter_family_links"("primary_supporter_id", "status");

-- CreateIndex
CREATE INDEX "supporter_family_links_member_supporter_id_status_idx" ON "supporter_family_links"("member_supporter_id", "status");

-- CreateIndex
CREATE INDEX "supporter_consents_supporter_id_purpose_is_granted_idx" ON "supporter_consents"("supporter_id", "purpose", "is_granted");

-- CreateIndex
CREATE INDEX "supporter_interests_supporter_id_status_idx" ON "supporter_interests"("supporter_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "leader_network_nodes_supporter_id_key" ON "leader_network_nodes"("supporter_id");

-- CreateIndex
CREATE INDEX "leader_network_nodes_parent_leader_id_idx" ON "leader_network_nodes"("parent_leader_id");

-- CreateIndex
CREATE INDEX "leader_network_nodes_status_idx" ON "leader_network_nodes"("status");

-- CreateIndex
CREATE INDEX "leader_hierarchy_history_leader_node_id_idx" ON "leader_hierarchy_history"("leader_node_id");

-- CreateIndex
CREATE INDEX "supporter_leader_relationships_supporter_id_status_idx" ON "supporter_leader_relationships"("supporter_id", "status");

-- CreateIndex
CREATE INDEX "supporter_leader_relationships_leader_node_id_idx" ON "supporter_leader_relationships"("leader_node_id");

-- CreateIndex
CREATE INDEX "donors_pan_blind_index_idx" ON "donors"("pan_blind_index");

-- CreateIndex
CREATE INDEX "donors_contact_phone_idx" ON "donors"("contact_phone");

-- CreateIndex
CREATE INDEX "donor_claim_requests_donor_id_idx" ON "donor_claim_requests"("donor_id");

-- CreateIndex
CREATE INDEX "donor_claim_requests_supporter_id_idx" ON "donor_claim_requests"("supporter_id");

-- CreateIndex
CREATE UNIQUE INDEX "donation_referral_codes_code_key" ON "donation_referral_codes"("code");

-- CreateIndex
CREATE INDEX "donations_donor_id_idx" ON "donations"("donor_id");

-- CreateIndex
CREATE INDEX "donations_settlement_status_idx" ON "donations"("settlement_status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_idempotency_key_key" ON "payment_transactions"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_gateway_payment_id_key" ON "payment_transactions"("gateway_payment_id");

-- CreateIndex
CREATE INDEX "payment_transactions_donation_id_idx" ON "payment_transactions"("donation_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_refunds_gateway_refund_id_key" ON "payment_refunds"("gateway_refund_id");

-- CreateIndex
CREATE INDEX "payment_refunds_payment_transaction_id_idx" ON "payment_refunds"("payment_transaction_id");

-- CreateIndex
CREATE INDEX "payment_webhook_events_gateway_name_status_idx" ON "payment_webhook_events"("gateway_name", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_webhook_events_gateway_name_gateway_event_id_key" ON "payment_webhook_events"("gateway_name", "gateway_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "donation_receipts_donation_id_key" ON "donation_receipts"("donation_id");

-- CreateIndex
CREATE UNIQUE INDEX "donation_receipts_receipt_number_key" ON "donation_receipts"("receipt_number");

-- CreateIndex
CREATE INDEX "otp_challenges_phone_e164_is_consumed_expires_at_idx" ON "otp_challenges"("phone_e164", "is_consumed", "expires_at");

-- CreateIndex
CREATE INDEX "otp_challenges_session_flow_id_idx" ON "otp_challenges"("session_flow_id");

-- CreateIndex
CREATE INDEX "audit_logs_target_entity_target_id_idx" ON "audit_logs"("target_entity", "target_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_idx" ON "audit_logs"("actor_user_id");

-- CreateIndex
CREATE INDEX "audit_logs_record_hash_idx" ON "audit_logs"("record_hash");

-- AddForeignKey
ALTER TABLE "user_phone_associations" ADD CONSTRAINT "user_phone_associations_user_account_id_fkey" FOREIGN KEY ("user_account_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_supporter_access" ADD CONSTRAINT "account_supporter_access_user_account_id_fkey" FOREIGN KEY ("user_account_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_supporter_access" ADD CONSTRAINT "account_supporter_access_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_supporter_access" ADD CONSTRAINT "account_supporter_access_granted_by_user_id_fkey" FOREIGN KEY ("granted_by_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_supporter_access" ADD CONSTRAINT "account_supporter_access_revoked_by_user_id_fkey" FOREIGN KEY ("revoked_by_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporters" ADD CONSTRAINT "supporters_phone_verified_by_user_id_fkey" FOREIGN KEY ("phone_verified_by_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporters" ADD CONSTRAINT "supporters_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_family_links" ADD CONSTRAINT "supporter_family_links_primary_supporter_id_fkey" FOREIGN KEY ("primary_supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_family_links" ADD CONSTRAINT "supporter_family_links_member_supporter_id_fkey" FOREIGN KEY ("member_supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_consents" ADD CONSTRAINT "supporter_consents_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_interests" ADD CONSTRAINT "supporter_interests_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_interests" ADD CONSTRAINT "supporter_interests_interest_id_fkey" FOREIGN KEY ("interest_id") REFERENCES "interest_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_interests" ADD CONSTRAINT "supporter_interests_recorded_by_user_id_fkey" FOREIGN KEY ("recorded_by_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_network_nodes" ADD CONSTRAINT "leader_network_nodes_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_network_nodes" ADD CONSTRAINT "leader_network_nodes_parent_leader_id_fkey" FOREIGN KEY ("parent_leader_id") REFERENCES "leader_network_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_network_nodes" ADD CONSTRAINT "leader_network_nodes_proposed_by_id_fkey" FOREIGN KEY ("proposed_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_network_nodes" ADD CONSTRAINT "leader_network_nodes_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_hierarchy_history" ADD CONSTRAINT "leader_hierarchy_history_leader_node_id_fkey" FOREIGN KEY ("leader_node_id") REFERENCES "leader_network_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_hierarchy_history" ADD CONSTRAINT "leader_hierarchy_history_previous_parent_id_fkey" FOREIGN KEY ("previous_parent_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_hierarchy_history" ADD CONSTRAINT "leader_hierarchy_history_new_parent_id_fkey" FOREIGN KEY ("new_parent_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leader_hierarchy_history" ADD CONSTRAINT "leader_hierarchy_history_changed_by_user_id_fkey" FOREIGN KEY ("changed_by_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_leader_relationships" ADD CONSTRAINT "supporter_leader_relationships_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supporter_leader_relationships" ADD CONSTRAINT "supporter_leader_relationships_leader_node_id_fkey" FOREIGN KEY ("leader_node_id") REFERENCES "leader_network_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donors" ADD CONSTRAINT "donors_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_claim_requests" ADD CONSTRAINT "donor_claim_requests_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "donors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_claim_requests" ADD CONSTRAINT "donor_claim_requests_supporter_id_fkey" FOREIGN KEY ("supporter_id") REFERENCES "supporters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_claim_requests" ADD CONSTRAINT "donor_claim_requests_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_referral_codes" ADD CONSTRAINT "donation_referral_codes_leader_node_id_fkey" FOREIGN KEY ("leader_node_id") REFERENCES "leader_network_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "donors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_referral_code_id_fkey" FOREIGN KEY ("referral_code_id") REFERENCES "donation_referral_codes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_payment_transaction_id_fkey" FOREIGN KEY ("payment_transaction_id") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_approved_by_user_id_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_donation_id_fkey" FOREIGN KEY ("donation_id") REFERENCES "donations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donation_receipts" ADD CONSTRAINT "donation_receipts_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;



-- ============================================================================
-- GURUSTHAN CONNECT — ARCHITECTURAL EXTENSIONS, TRIGGERS & SECURITY POLICIES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Check Constraints & Domain Integrity
-- ----------------------------------------------------------------------------
ALTER TABLE "payment_transactions" ADD CONSTRAINT "chk_payment_transactions_positive_amount" CHECK ("amount_paisa" > 0);
ALTER TABLE "donations" ADD CONSTRAINT "chk_donations_positive_amount" CHECK ("amount_paisa" > 0);
ALTER TABLE "payment_refunds" ADD CONSTRAINT "chk_payment_refunds_positive_amount" CHECK ("amount_paisa" > 0);
ALTER TABLE "otp_challenges" ADD CONSTRAINT "chk_otp_challenges_attempts" CHECK ("attempts_count" >= 0 AND "max_attempts" > 0);

-- ----------------------------------------------------------------------------
-- 2. Partial Unique Indexes (Active-Only Concurrency Control)
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX "idx_account_supporter_access_active_unique" 
ON "account_supporter_access"("user_account_id", "supporter_id") 
WHERE "is_active" = true;

CREATE UNIQUE INDEX "idx_supporter_leader_active_primary" 
ON "supporter_leader_relationships"("supporter_id", "relationship_type") 
WHERE "is_primary" = true AND "status" = 'ACTIVE';

CREATE UNIQUE INDEX "idx_user_phone_primary_active" 
ON "user_phone_associations"("user_account_id") 
WHERE "is_primary" = true AND "is_active" = true;

-- ----------------------------------------------------------------------------
-- 3. Leadership Hierarchy Acyclic Integrity Trigger (Advisory-Locked)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_prevent_leader_cycle()
RETURNS TRIGGER AS $$
DECLARE
  v_ancestor_id UUID;
BEGIN
  IF NEW.parent_leader_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS NOT NULL AND NEW.id = NEW.parent_leader_id THEN
    RAISE EXCEPTION 'Leadership cycle error: node % cannot be its own parent.', NEW.id;
  END IF;

  -- Global transaction-level advisory lock serializes concurrent hierarchy updates
  -- across the entire reporting tree, preventing reciprocal race conditions
  PERFORM pg_advisory_xact_lock(hashtext('leader_network_nodes_hierarchy_lock'));

  WITH RECURSIVE ancestor_tree AS (
    SELECT id, parent_leader_id
    FROM "leader_network_nodes"
    WHERE id = NEW.parent_leader_id

    UNION ALL

    SELECT n.id, n.parent_leader_id
    FROM "leader_network_nodes" n
    JOIN ancestor_tree a ON n.id = a.parent_leader_id
  )
  SELECT id INTO v_ancestor_id
  FROM ancestor_tree
  WHERE id = NEW.id
  LIMIT 1;

  IF v_ancestor_id IS NOT NULL THEN
    RAISE EXCEPTION 'Leadership cycle error: assigning parent % to leader % creates a cyclic relationship in the tree.',
      NEW.parent_leader_id, NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_leader_cycle
BEFORE INSERT OR UPDATE OF parent_leader_id
ON "leader_network_nodes"
FOR EACH ROW
EXECUTE FUNCTION trg_prevent_leader_cycle();

-- ----------------------------------------------------------------------------
-- 4. Payment Transaction Immutability Trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_guard_payment_transaction_immutability()
RETURNS TRIGGER AS $$
BEGIN
  -- If transaction was already in terminal SUCCESS state:
  IF OLD.status = 'SUCCESS' THEN
    IF (NEW.amount_paisa IS DISTINCT FROM OLD.amount_paisa OR
        NEW.currency IS DISTINCT FROM OLD.currency OR
        NEW.gateway_name IS DISTINCT FROM OLD.gateway_name OR
        NEW.gateway_payment_id IS DISTINCT FROM OLD.gateway_payment_id OR
        NEW.gateway_order_id IS DISTINCT FROM OLD.gateway_order_id OR
        NEW.donation_id IS DISTINCT FROM OLD.donation_id OR
        NEW.status IS DISTINCT FROM OLD.status OR
        NEW.transaction_type IS DISTINCT FROM OLD.transaction_type OR
        NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key) THEN
      RAISE EXCEPTION 'Financial immutability violation: settled payment transaction % cannot be modified. Adjustments must use payment_refunds.', OLD.id;
    END IF;
  END IF;

  -- Block illegitimate regressions from terminal failed states
  IF OLD.status IN ('FAILED', 'USER_DROPPED') AND NEW.status != OLD.status THEN
    RAISE EXCEPTION 'Invalid status transition: terminal state % cannot be reopened.', OLD.status;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_payment_immutability
BEFORE UPDATE ON "payment_transactions"
FOR EACH ROW
EXECUTE FUNCTION trg_guard_payment_transaction_immutability();

-- ----------------------------------------------------------------------------
-- 5. Settled Donation Immutability Trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_guard_settled_donation_immutability()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.settlement_status = 'SETTLED' THEN
    IF (NEW.amount_paisa IS DISTINCT FROM OLD.amount_paisa OR
        NEW.currency IS DISTINCT FROM OLD.currency OR
        NEW.purpose IS DISTINCT FROM OLD.purpose OR
        NEW.donor_id IS DISTINCT FROM OLD.donor_id OR
        NEW.referral_code_id IS DISTINCT FROM OLD.referral_code_id OR
        NEW.settlement_status NOT IN ('SETTLED', 'PARTIALLY_REFUNDED', 'REFUNDED')) THEN
      RAISE EXCEPTION 'Donation immutability violation: settled donation % cannot be modified except via automated refund reconciliation.', OLD.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_donation_immutability
BEFORE UPDATE ON "donations"
FOR EACH ROW
EXECUTE FUNCTION trg_guard_settled_donation_immutability();

-- ----------------------------------------------------------------------------
-- 6. Refund Concurrency & Cumulative Limit Trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_enforce_cumulative_refund_limit()
RETURNS TRIGGER AS $$
DECLARE
  v_charge_amount BIGINT;
  v_active_reserved_and_processed BIGINT;
BEGIN
  -- 1. If updating an existing refund, guard immutability and prevent reparenting
  IF TG_OP = 'UPDATE' THEN
    -- Prevent changing the parent payment transaction of an existing refund
    IF NEW.payment_transaction_id IS DISTINCT FROM OLD.payment_transaction_id THEN
      RAISE EXCEPTION 'Reparenting violation: payment_transaction_id of refund % cannot be altered from % to %.',
        OLD.id, OLD.payment_transaction_id, NEW.payment_transaction_id;
    END IF;

    -- Terminal states cannot be altered, reopened, or mutated
    IF OLD.status IN ('PROCESSED', 'FAILED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Refund record % is in terminal state % and cannot be modified.', OLD.id, OLD.status;
    END IF;

    -- If transitioning from PENDING to FAILED or CANCELLED, allow without ceiling check (releases reservation)
    IF NEW.status IN ('FAILED', 'CANCELLED') THEN
      RETURN NEW;
    END IF;
  END IF;

  -- 2. If inserting a FAILED or CANCELLED refund, allow without reservation
  IF TG_OP = 'INSERT' AND NEW.status IN ('FAILED', 'CANCELLED') THEN
    RETURN NEW;
  END IF;

  -- 3. Validate positive refund amount
  IF NEW.amount_paisa <= 0 THEN
    RAISE EXCEPTION 'Refund amount must be strictly positive (got % paise).', NEW.amount_paisa;
  END IF;

  -- 4. At this point, NEW.status is PENDING or PROCESSED.
  -- Exclusively lock the parent transaction row to serialize all concurrent refund operations.
  SELECT amount_paisa INTO v_charge_amount
  FROM "payment_transactions"
  WHERE id = NEW.payment_transaction_id AND status = 'SUCCESS'
  FOR UPDATE;

  IF v_charge_amount IS NULL THEN
    RAISE EXCEPTION 'Refunds can only be applied to settled, successful payment transactions.';
  END IF;

  -- 5. Calculate cumulative active reservations (PENDING) and processed refunds (PROCESSED).
  -- Exclude current record if this is an update to an existing row.
  SELECT COALESCE(SUM(amount_paisa), 0) INTO v_active_reserved_and_processed
  FROM "payment_refunds"
  WHERE payment_transaction_id = NEW.payment_transaction_id
    AND status IN ('PENDING', 'PROCESSED')
    AND id IS DISTINCT FROM NEW.id;

  -- 6. Enforce cumulative ceiling
  IF (v_active_reserved_and_processed + NEW.amount_paisa) > v_charge_amount THEN
    RAISE EXCEPTION 'Cumulative refund amount (% paise) exceeds original transaction amount (% paise). Remaining refundable: % paise.',
      (v_active_reserved_and_processed + NEW.amount_paisa),
      v_charge_amount,
      (v_charge_amount - v_active_reserved_and_processed);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_refund_limit
BEFORE INSERT OR UPDATE OF amount_paisa, status, payment_transaction_id
ON "payment_refunds"
FOR EACH ROW
EXECUTE FUNCTION trg_enforce_cumulative_refund_limit();

-- ----------------------------------------------------------------------------
-- 7. Audit Append-Only Protection Trigger (Covering UPDATE, DELETE & TRUNCATE)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_block_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit log entries are immutable and append-only. Mutation strictly prohibited.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE OR TRUNCATE ON "audit_logs"
FOR EACH STATEMENT
EXECUTE FUNCTION trg_block_audit_mutation();

-- Ensure trigger executes even during session_replication_role = replica
ALTER TABLE "audit_logs" ENABLE ALWAYS TRIGGER trg_audit_logs_immutable;

-- ----------------------------------------------------------------------------
-- 8. OTP Atomic Verification State Transition Procedure (Fully Schema-Qualified)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION record_otp_challenge_result(
  p_challenge_id UUID,
  p_session_flow_id UUID,
  p_purpose VARCHAR(40),
  p_is_match BOOLEAN
)
RETURNS TABLE (
  success BOOLEAN,
  error_code VARCHAR(40),
  phone_e164 VARCHAR(20),
  attempts_remaining INT
) 
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_challenge RECORD;
  v_new_attempts INT;
BEGIN
  -- 1. Exclusively lock the challenge row. Serializes concurrent verification requests.
  SELECT * INTO v_challenge
  FROM public."otp_challenges"
  WHERE id = p_challenge_id
    AND session_flow_id = p_session_flow_id
    AND purpose = p_purpose
  FOR UPDATE;

  -- 2. Validate existence and flow binding
  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'CHALLENGE_NOT_FOUND_OR_FLOW_MISMATCH'::VARCHAR(40), NULL::VARCHAR(20), 0;
    RETURN;
  END IF;

  -- 3. Check consumption state
  IF v_challenge.is_consumed THEN
    RETURN QUERY SELECT FALSE, 'CHALLENGE_ALREADY_CONSUMED'::VARCHAR(40), v_challenge.phone_e164, 0;
    RETURN;
  END IF;

  -- 4. Check expiration
  IF v_challenge.expires_at <= clock_timestamp() THEN
    UPDATE public."otp_challenges" 
    SET is_consumed = TRUE, invalidation_reason = 'EXPIRED'
    WHERE id = p_challenge_id;
    
    RETURN QUERY SELECT FALSE, 'CHALLENGE_EXPIRED'::VARCHAR(40), v_challenge.phone_e164, 0;
    RETURN;
  END IF;

  -- 5. Check attempt limit
  IF v_challenge.attempts_count >= v_challenge.max_attempts THEN
    UPDATE public."otp_challenges" 
    SET is_consumed = TRUE, invalidation_reason = 'MAX_ATTEMPTS_EXCEEDED'
    WHERE id = p_challenge_id;

    RETURN QUERY SELECT FALSE, 'MAX_ATTEMPTS_EXCEEDED'::VARCHAR(40), v_challenge.phone_e164, 0;
    RETURN;
  END IF;

  -- 6. Evaluate verified match outcome
  IF p_is_match THEN
    -- Application successfully verified HMAC via crypto.timingSafeEqual: consume challenge
    UPDATE public."otp_challenges"
    SET is_consumed = TRUE,
        consumed_at = clock_timestamp(),
        invalidation_reason = 'MATCH_SUCCESS'
    WHERE id = p_challenge_id;

    RETURN QUERY SELECT TRUE, 'SUCCESS'::VARCHAR(40), v_challenge.phone_e164, (v_challenge.max_attempts - v_challenge.attempts_count);
    RETURN;
  ELSE
    -- Verification failed: atomically increment attempt counter and lock out if threshold reached
    v_new_attempts := v_challenge.attempts_count + 1;

    UPDATE public."otp_challenges"
    SET attempts_count = v_new_attempts,
        is_consumed = CASE WHEN v_new_attempts >= v_challenge.max_attempts THEN TRUE ELSE FALSE END,
        invalidation_reason = CASE WHEN v_new_attempts >= v_challenge.max_attempts THEN 'MAX_ATTEMPTS_EXCEEDED' ELSE invalidation_reason END
    WHERE id = p_challenge_id;

    IF v_new_attempts >= v_challenge.max_attempts THEN
      RETURN QUERY SELECT FALSE, 'MAX_ATTEMPTS_EXCEEDED'::VARCHAR(40), v_challenge.phone_e164, 0;
    ELSE
      RETURN QUERY SELECT FALSE, 'INVALID_OTP_CODE'::VARCHAR(40), v_challenge.phone_e164, (v_challenge.max_attempts - v_new_attempts);
    END IF;
    RETURN;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 9. Runtime Role (gurusthan_app) Hardened Least-Privilege Grants
-- ----------------------------------------------------------------------------

-- Schema & Sequences
GRANT USAGE ON SCHEMA public TO gurusthan_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gurusthan_app;

-- Domain 1: Identity & Access Management (IAM)
-- DELETE strictly revoked: Soft-delete for user_accounts; deactivation for account_supporter_access, user_phone_associations, user_roles
GRANT SELECT, INSERT, UPDATE ON "user_accounts", "user_phone_associations", "account_supporter_access", "user_roles" TO gurusthan_app;
GRANT SELECT ON "roles", "permissions", "role_permissions" TO gurusthan_app;

-- Domain 2: Supporter & Community
-- DELETE strictly revoked: Soft-delete for supporters; deactivation for supporter_family_links
GRANT SELECT, INSERT, UPDATE ON "supporters", "supporter_family_links" TO gurusthan_app;
-- Append-only compliance ledger: UPDATE and DELETE strictly revoked on supporter_consents
GRANT SELECT, INSERT ON "supporter_consents" TO gurusthan_app;

-- Domain 3: Interests & Disciplines
GRANT SELECT ON "interest_categories" TO gurusthan_app;
-- DELETE strictly revoked: Lifecycle state transitions only (ACTIVE/WITHDRAWN/REACTIVATED)
GRANT SELECT, INSERT, UPDATE ON "supporter_interests" TO gurusthan_app;

-- Domain 4: Leadership Hierarchy
-- UPDATE and DELETE strictly revoked on leader_hierarchy_history (immutable event audit ledger)
GRANT SELECT, INSERT, UPDATE ON "leader_network_nodes", "supporter_leader_relationships" TO gurusthan_app;
GRANT SELECT, INSERT ON "leader_hierarchy_history" TO gurusthan_app;

-- Domain 5: Financial Contributions, Transactions & Reconciliation
-- Financial ledgers: DELETE strictly withheld; mutation guarded by immutability & refund triggers
GRANT SELECT, INSERT, UPDATE ON "donors", "donor_claim_requests", "donation_referral_codes", "donations", "payment_transactions", "payment_refunds", "payment_webhook_events", "donation_receipts" TO gurusthan_app;

-- Domain 6: Rate Limiting, Audit & OTP Security
-- DELETE allowed solely on ephemeral rate_limit_buckets for expired window cleanup
GRANT SELECT, INSERT, UPDATE, DELETE ON "rate_limit_buckets" TO gurusthan_app;
-- Append-only audit logs: UPDATE, DELETE, TRUNCATE strictly revoked
GRANT SELECT, INSERT ON "audit_logs" TO gurusthan_app;
-- Direct mutation withheld on otp_challenges: State transitions execute exclusively via record_otp_challenge_result
GRANT SELECT, INSERT ON "otp_challenges" TO gurusthan_app;

-- Stored Procedure Execution Privilege
REVOKE ALL ON FUNCTION record_otp_challenge_result(UUID, UUID, VARCHAR, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_otp_challenge_result(UUID, UUID, VARCHAR, BOOLEAN) TO gurusthan_app;
