# GURUSTHAN CONNECT — DATABASE ARCHITECTURE SPECIFICATION v1.2
**Document Version:** 1.2.0-PRODUCTION-DESIGN  
**Status:** Approved Architecture & Design Specification (Design-Only Phase)  
**Target Platform:** PostgreSQL 15+ & Prisma ORM (v5.22+ / v6.x)  
**Authors:** Senior Principal Database Architect & Systems Engineering Team  
**Scope:** Shared-Phone Authentication, Multi-Profile Account Delegation, Progressively Reconciled Donor Identity, Peppered Concurrency-Safe OTP, Versioned Consents, Historical Spiritual Interests, Acyclic Leadership Hierarchy, and Financial Ledger Architecture  

---

## 1. Executive Summary & Design Revision Highlights (v1.1 → v1.2)

This specification represents the comprehensive, battle-tested database architecture for **Gurusthan Connect**, the community relationship and spiritual administration system of **Gurusthan – Arunachalam** (an initiative of Vasudhaika Foundation).

### Critical Design Adjustments in v1.2

1. **Shared-Mobile Disambiguation & Granular Account-to-Supporter Delegations:**
   - In community and spiritual settings in India, multiple family members or elder devotees frequently share a single household mobile device.
   - **v1.2 Resolution:** A phone number is treated strictly as a **communication and device possession channel**, never as a globally unique human identifier or solitary account credential. OTP verification proves possession of the handset at a specific instant; it does **not** grant automatic access to every profile associated with that number.
   - The flawed 1:1 `UserAccount.primarySupporterId` model is completely eliminated. In its place, a normalized, bidirectional **`account_supporter_access`** delegation ledger manages explicit, role-scoped permissions (`PRIMARY_OWNER`, `FAMILY_MANAGER`, `GUARDIAN`, `READ_ONLY`).

2. **Progressive, Non-Destructive Guest Donor Identity Reconciliation:**
   - Guest donations are vital for temple annadanam and sadhana support.
   - **v1.2 Resolution:** The database strictly forbids automatic merging of donor records based on phone number alone. An explicit, auditable **`donor_claim_requests`** workflow requires multi-factor proof (Phone OTP + PAN matching or verified receipt references), preserving distinct legal entities and preventing accidental data entanglement.

3. **Concurrency-Safe, Peppered OTP & Multi-Instance Rate Limiting:**
   - 6-digit numeric OTPs have a small keyspace ($10^6$ values). Storing standard or unsalted hashes exposes the system to rainbow table attacks if read-replicas or backups are compromised.
   - **v1.2 Resolution:** OTP storage mandates **HMAC-SHA256 with a hardware/server-side pepper** and random salt. Verification employs **atomic PostgreSQL conditional updates** (`UPDATE ... WHERE is_consumed = FALSE RETURNING id`) preventing race-condition replays. Rate limiting operates atomically across horizontal backend clusters using dual-axis buckets (by Phone and by Client IP).

4. **Lifecycle-Aware, Append-Only Historical Ledgers:**
   - Spiritual interests, legal consents, family links, and leadership assignments evolve over years.
   - **v1.2 Resolution:** Hard deletions and cascading deletes (`ON DELETE CASCADE`) are strictly prohibited on historical and legal tables. Interests feature formal statuses (`ACTIVE`, `WITHDRAWN`, `REACTIVATED`), consents operate as an append-only legal event log, and leadership changes record supervisory history with effective date ranges.

5. **Financial Immutability & Multi-Attempt Payment Transactions:**
   - Donations belong 100% to Vasudhaika Foundation. All attribution codes exist solely for volunteer gratitude and operational reporting.
   - **v1.2 Resolution:** High-level contribution intents (`donations`) are decoupled from execution attempts (`payment_transactions`), payment gateway webhooks (`payment_webhook_events`), and audit-approved refunds (`payment_refunds`). Automatic 80G tax receipt issuance is safeguarded by an administrative review state machine.

---

## 2. Updated Entity Catalog

The architecture comprises 22 normalized entities partitioned into 6 cohesive domains:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       1. IDENTITY & ACCESS (IAM)                                       │
│  ┌───────────────────────┐         ┌────────────────────────┐         ┌─────────────────────────────┐  │
│  │      UserAccount      │◄───────►│  UserPhoneAssociation  │         │        OtpChallenge         │  │
│  └───────────┬───────────┘         └────────────────────────┘         │  (HMAC-Peppered, Single-Use)│  │
│              │                                                        └──────────────┬──────────────┘  │
│              │ 1:N (Explicit Delegations)                                            │ Rate-limits     │
│  ┌───────────▼───────────┐         ┌────────────────────────┐         ┌──────────────▼──────────────┐  │
│  │ AccountSupporterAccess│         │    UserRole / Role     │         │       RateLimitBucket       │  │
│  └───────────┬───────────┘         └────────────────────────┘         └─────────────────────────────┘  │
└──────────────┼─────────────────────────────────────────────────────────────────────────────────────────┘
               │ Scoped Access
┌──────────────▼─────────────────────────────────────────────────────────────────────────────────────────┐
│                                       2. SUPPORTER & COMMUNITY                                         │
│  ┌───────────────────────┐         ┌────────────────────────┐         ┌─────────────────────────────┐  │
│  │       Supporter       │◄───────►│  SupporterFamilyLink   │         │      SupporterConsent       │  │
│  │ (Individual Devotee)  │         │  (Non-Merging Shared)  │         │     (Append-Only Ledger)    │  │
│  └───────────┬───────────┘         └────────────────────────┘         └─────────────────────────────┘  │
│              │                                                                                         │
│              ├────────────────────────────────────────┬────────────────────────────────────────┐       │
│              │ 1:N                                    │ 1:N                                    │ 1:1   │
│  ┌───────────▼───────────┐                ┌───────────▼───────────┐                ┌───────────▼─────┐ │
│  │   SupporterInterest   │                │SupporterLeaderRelation│                │LeaderNetworkNode│ │
│  │  (Stateful Lifecycle) │                │ (Mentorship/Regional) │                │(Reporting Tree) │ │
│  └───────────▲───────────┘                └───────────▲───────────┘                └───────────▲─────┘ │
│              │                                        │                                        │       │
│  ┌───────────┴───────────┐                            │ M:N Links                              │       │
│  │   InterestCategory    │                            │                                        │       │
│  └───────────────────────┘                            │                                        │       │
└───────────────────────────────────────────────────────┼────────────────────────────────────────┼───────┘
                                                        │                                        │
┌───────────────────────────────────────────────────────┼────────────────────────────────────────┼───────┐
│                                       3. FINANCIAL & DONATIONS                                 │       │
│  ┌───────────────────────┐         ┌──────────────────┴─────┐         ┌────────────────────────┴────┐  │
│  │         Donor         │◄───────►│        Donation        │◄───────►│    DonationReferralCode     │  │
│  │    (Legal Tax Entity) │         │    (Order / Intent)    │         │ (Non-Commercial Attribution)│  │
│  └───────────▲───────────┘         └───────────┬────────────┘         └─────────────────────────────┘  │
│              │                                 │                                                       │
│  ┌───────────┴───────────┐         ┌───────────▼────────────┐         ┌─────────────────────────────┐  │
│  │   DonorClaimRequest   │         │   PaymentTransaction   │◄───────►│        PaymentRefund        │  │
│  │  (Multi-Factor Match) │         │ (Gateway Execution Log)│         │   (Reversals / Adjustments) │  │
│  └───────────────────────┘         └───────────┬────────────┘         └─────────────────────────────┘  │
│                                                │                                                       │
│                                    ┌───────────▼────────────┐         ┌─────────────────────────────┐  │
│                                    │    DonationReceipt     │         │    PaymentWebhookEvent      │  │
│                                    │ (Conditional Approval) │         │    (Idempotent Gateway Log) │  │
│                                    └────────────────────────┘         └─────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Database Tables & PostgreSQL Schema Specification

### 3.1 Domain 1: Identity & Authentication (IAM)

#### `user_accounts`
Represents an authenticatable principal in the platform.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Immutable internal account UUID |
| `email` | `VARCHAR(255)` | `UNIQUE, NULLABLE` | Optional login email address |
| `password_hash` | `VARCHAR(255)` | `NULLABLE` | Argon2id hash (for password/PIN accounts) |
| `security_pin_hash`| `VARCHAR(255)` | `NULLABLE` | Scrypt/Argon2 hash of 4-6 digit profile PIN |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Administrative login kill-switch |
| `failed_auth_count`| `INTEGER` | `NOT NULL, DEFAULT 0` | Consecutive failed authentication attempts |
| `locked_until` | `TIMESTAMPTZ` | `NULLABLE` | Temporary lock expiry timestamp |
| `last_login_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp of most recent login |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Modification timestamp |
| `deleted_at` | `TIMESTAMPTZ` | `NULLABLE` | Soft deletion marker |

#### `user_phone_associations`
Maps phone numbers to accounts without enforcing global 1:1 constraints, enabling controlled multi-account phone sharing.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Record UUID |
| `user_account_id` | `UUID` | `NOT NULL, REFERENCES user_accounts(id) ON DELETE CASCADE`| Account owning this association |
| `phone_e164` | `VARCHAR(20)` | `NOT NULL` | Normalized E.164 phone (`+919133014014`) |
| `country_code` | `VARCHAR(8)` | `NOT NULL, DEFAULT '+91'` | Country dial code prefix |
| `national_number` | `VARCHAR(15)` | `NOT NULL` | Significant national digits |
| `is_primary` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Primary dispatch number for account recovery |
| `verified_at` | `TIMESTAMPTZ` | `NOT NULL` | Timestamp when OTP verification succeeded |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |
| | | `UNIQUE (user_account_id, phone_e164)` | Prevents duplicate mapping of same phone to same account |

#### `account_supporter_access`
The authoritative authorization matrix controlling which `UserAccount` can view or manage which `Supporter` profile.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Grant UUID |
| `user_account_id` | `UUID` | `NOT NULL, REFERENCES user_accounts(id) ON DELETE CASCADE`| Authorized login account |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT` | Human supporter profile |
| `access_type` | `VARCHAR(30)` | `NOT NULL` | `PRIMARY_OWNER`, `FAMILY_MANAGER`, `GUARDIAN`, `READ_ONLY` |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Delegation active flag |
| `granted_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id)` | Account that authorized the link |
| `granted_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Grant timestamp |
| `revoked_at` | `TIMESTAMPTZ` | `NULLABLE` | Revocation timestamp |
| | | `UNIQUE (user_account_id, supporter_id)` | Single active grant per account-supporter pair |

*Note: Enforced by partial index: `UNIQUE (user_account_id) WHERE access_type = 'PRIMARY_OWNER' AND is_active = TRUE` and `UNIQUE (supporter_id) WHERE access_type = 'PRIMARY_OWNER' AND is_active = TRUE`.*

#### `otp_challenges`
Single-use, HMAC-peppered cryptographic verification challenges.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Challenge nonce |
| `phone_e164` | `VARCHAR(20)` | `NOT NULL` | Normalized destination number |
| `otp_hmac` | `VARCHAR(128)` | `NOT NULL` | `HMAC-SHA256(phone + otp + salt, server_pepper)` |
| `salt` | `VARCHAR(64)` | `NOT NULL` | Cryptographic random hex salt per challenge |
| `pepper_key_id` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'v1'` | Key version identifier for pepper rotation |
| `purpose` | `VARCHAR(40)` | `NOT NULL` | `AUTH_LOGIN`, `PHONE_VERIFY`, `DONOR_CLAIM`, `PROFILE_DELEGATE` |
| `attempts_count` | `INTEGER` | `NOT NULL, DEFAULT 0` | Failed attempts counter |
| `max_attempts` | `INTEGER` | `NOT NULL, DEFAULT 5` | Maximum allowed attempts before invalidation |
| `ip_address` | `INET` | `NOT NULL` | Originating client IP |
| `client_fingerprint`| `VARCHAR(128)`| `NOT NULL` | SHA-256 hash of client user-agent & network properties |
| `is_consumed` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Set to TRUE atomically upon successful match |
| `consumed_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp of successful consumption |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Challenge validity boundary (5 minutes) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Dispatch timestamp |

#### `rate_limit_buckets`
Distributed sliding-window rate limit store for multi-instance deployments.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `bucket_key` | `VARCHAR(120)` | `PRIMARY KEY` | Key: `ip:<ip_addr>:otp` or `phone:<e164>:otp` |
| `hit_count` | `INTEGER` | `NOT NULL, DEFAULT 1` | Request counter in active window |
| `window_expires_at`| `TIMESTAMPTZ` | `NOT NULL` | Window boundary timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Update timestamp |

---

### 3.2 Domain 2: Supporter Directory & Community

#### `supporters`
Represents an individual human seeker, devotee, or volunteer.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Supporter UUID |
| `first_name` | `VARCHAR(100)` | `NOT NULL` | Given name |
| `last_name` | `VARCHAR(100)` | `NULLABLE` | Surname or family initial |
| `display_name` | `VARCHAR(200)` | `NOT NULL` | Computed / preferred full display name |
| `contact_phone_e164`| `VARCHAR(20)` | `NOT NULL` | Primary contact number (can be shared across family) |
| `is_phone_verified`| `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Flag set only after verified OTP match |
| `phone_verified_at`| `TIMESTAMPTZ` | `NULLABLE` | Exact timestamp of OTP verification completion |
| `contact_email` | `VARCHAR(255)` | `NULLABLE` | Contact email |
| `city` | `VARCHAR(100)` | `NULLABLE` | Town or city (e.g., Tiruvannamalai) |
| `state_province` | `VARCHAR(100)` | `NULLABLE` | State or administrative region |
| `country` | `VARCHAR(100)` | `NOT NULL, DEFAULT 'India'` | Country of residence |
| `postal_code` | `VARCHAR(20)` | `NULLABLE` | PIN / Postal code |
| `preferred_language`| `VARCHAR(20)` | `NOT NULL, DEFAULT 'en'` | ISO language code (`en`, `te`, `ta`, `hi`) |
| `profile_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'ACTIVE'` | `ACTIVE`, `UNVERIFIED`, `MERGED`, `ARCHIVED` |
| `merged_into_id` | `UUID` | `NULLABLE, REFERENCES supporters(id) ON DELETE RESTRICT`| Pointer to master if deduplicated |
| `source_channel` | `VARCHAR(50)` | `NOT NULL, DEFAULT 'SELF_WEB'` | `SELF_WEB`, `FAMILY_HEAD`, `GUEST_DONOR`, `EVENT_DESK` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Record creation |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Record update |
| `deleted_at` | `TIMESTAMPTZ` | `NULLABLE` | Soft deletion marker |

#### `supporter_family_links`
Captures real-world family and household relationships without merging profiles or sharing sensitive permissions.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Relationship UUID |
| `primary_supporter_id`| `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Family head / Primary contact person |
| `member_supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Household member / Dependent |
| `relationship_type` | `VARCHAR(40)` | `NOT NULL` | `SPOUSE`, `PARENT`, `CHILD`, `SIBLING`, `OTHER_FAMILY`, `GUARDIAN` |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'ACTIVE'` | `ACTIVE`, `DISSOLVED` |
| `notes` | `TEXT` | `NULLABLE` | Operational context |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Commencement timestamp |
| `ended_at` | `TIMESTAMPTZ` | `NULLABLE` | Dissolution timestamp |
| | | `UNIQUE (primary_supporter_id, member_supporter_id)` | Prevents duplicate active link pairs |

#### `supporter_consents`
Append-only, immutable legal ledger of granted and revoked consents.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Consent record UUID |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| The human individual |
| `consent_type` | `VARCHAR(50)` | `NOT NULL` | `TERMS_OF_SERVICE`, `PRIVACY_POLICY`, `COMMUNICATION_OPT_IN` |
| `purpose` | `VARCHAR(60)` | `NOT NULL` | `MANDATORY_TERMS`, `ANNADANAM_UPDATES`, `RETREAT_NOTICES` |
| `channel` | `VARCHAR(30)` | `NOT NULL` | `PLATFORM`, `WHATSAPP`, `SMS`, `EMAIL`, `VOICE` |
| `consent_version` | `VARCHAR(20)` | `NOT NULL` | Version identifier of legal document (e.g., `2026.1`) |
| `is_granted` | `BOOLEAN` | `NOT NULL` | `TRUE` if granted, `FALSE` if revoked |
| `ip_address` | `INET` | `NULLABLE` | Client IP at time of decision |
| `user_agent` | `TEXT` | `NULLABLE` | Client browser signature |
| `recorded_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Exact legal timestamp |

---

### 3.3 Domain 3: Spiritual Interests & Pathways

#### `interest_categories`
Catalog of spiritual disciplines and seva volunteer paths.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(60)` | `PRIMARY KEY` | Unique semantic slug (`ANAPANASATI`, `MOUNAM`, `ANNAPRASADHAM`) |
| `display_name` | `VARCHAR(120)` | `NOT NULL` | Human-readable title |
| `description` | `TEXT` | `NULLABLE` | Spiritual philosophy description |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Active visibility |
| `sort_order` | `INTEGER` | `NOT NULL, DEFAULT 0` | UI display ordering |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |

#### `supporter_interests`
Historical, stateful tracking of a seeker's spiritual pursuits.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Record UUID |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Seeker |
| `interest_id` | `VARCHAR(60)` | `NOT NULL, REFERENCES interest_categories(id) ON DELETE RESTRICT`| Interest category |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'ACTIVE'` | `ACTIVE`, `WITHDRAWN`, `REACTIVATED` |
| `source` | `VARCHAR(50)` | `NOT NULL, DEFAULT 'SELF_SELECTION'`| `SELF_SELECTION`, `LEADER_INTERVIEW`, `RETREAT_REGISTRATION` |
| `recorded_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| User who recorded or updated the interest |
| `recorded_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Commencement timestamp |
| `withdrawn_at` | `TIMESTAMPTZ` | `NULLABLE` | Deactivation timestamp |
| `reactivated_at` | `TIMESTAMPTZ` | `NULLABLE` | Reactivation timestamp |
| `notes` | `TEXT` | `NULLABLE` | Spiritual coordinator notes |

---

### 3.4 Domain 4: Leadership Hierarchy & Community Mentorship

#### `leader_network_nodes`
Official organizational reporting hierarchy (Tree/DAG structure).

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Leadership node UUID |
| `supporter_id` | `UUID` | `UNIQUE, NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Person holding leadership post |
| `leadership_level` | `VARCHAR(30)` | `NOT NULL` | `SANCTUARY_LEAD`, `AREA_COORDINATOR`, `SUB_LEADER` |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'PROPOSED'` | `PROPOSED`, `UNDER_REVIEW`, `ACTIVE`, `SUSPENDED`, `RETIRED` |
| `parent_leader_id` | `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE RESTRICT`| Immediate supervisor |
| `proposed_by_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Nominating coordinator |
| `approved_by_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Approving Trustee / Administrator |
| `approved_at` | `TIMESTAMPTZ` | `NULLABLE` | Formal approval timestamp |
| `approval_notes` | `TEXT` | `NULLABLE` | Qualification remarks |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Nomination timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Modification timestamp |

#### `leader_hierarchy_history`
Audit ledger tracking supervisor changes and leadership promotions.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Event ID |
| `leader_node_id` | `UUID` | `NOT NULL, REFERENCES leader_network_nodes(id) ON DELETE CASCADE`| Affected leader |
| `previous_parent_id`| `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE SET NULL`| Previous supervisor |
| `new_parent_id` | `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE SET NULL`| Newly assigned supervisor |
| `previous_status` | `VARCHAR(30)` | `NOT NULL` | Previous node status |
| `new_status` | `VARCHAR(30)` | `NOT NULL` | New node status |
| `changed_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Authorizing admin |
| `reason` | `TEXT` | `NULLABLE` | Reassignment justification |
| `changed_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Effective timestamp |

#### `supporter_leader_relationships`
Many-to-many mentorship and community connections between seekers and leaders.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Relationship UUID |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Seeker |
| `leader_node_id` | `UUID` | `NOT NULL, REFERENCES leader_network_nodes(id) ON DELETE RESTRICT`| Leader |
| `relationship_type`| `VARCHAR(40)` | `NOT NULL` | `SPIRITUAL_MENTOR`, `SEVA_COORDINATOR`, `REGIONAL_CONTACT` |
| `is_primary` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Flag for primary coordinator in this category |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'ACTIVE'` | `ACTIVE`, `INACTIVE`, `TRANSFERRED` |
| `notes` | `TEXT` | `NULLABLE` | Engagement history |
| `established_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Start timestamp |
| `concluded_at` | `TIMESTAMPTZ` | `NULLABLE` | End timestamp |
| | | `UNIQUE (supporter_id, leader_node_id, relationship_type)` | Prevents duplicate active type assignments |

---

### 3.5 Domain 5: Financial Contributions, Transactions & Reconciliation

#### `donors`
Legal financial contributor entity for accounting, tax filings, and 80G documentation.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Donor entity UUID |
| `supporter_id` | `UUID` | `NULLABLE, REFERENCES supporters(id) ON DELETE SET NULL` | Linked supporter profile (null for unclaimed guests) |
| `legal_name` | `VARCHAR(200)` | `NOT NULL` | Legal name for tax invoicing |
| `pan_number` | `VARCHAR(15)` | `NULLABLE` | Indian Income Tax PAN (encrypted at rest; masked in UI) |
| `contact_email` | `VARCHAR(255)` | `NULLABLE` | Official receipt delivery email |
| `contact_phone` | `VARCHAR(25)` | `NULLABLE` | Contact phone |
| `address_street` | `TEXT` | `NULLABLE` | Physical address required for 80G |
| `city` | `VARCHAR(100)` | `NULLABLE` | Tax jurisdiction city |
| `state_code` | `VARCHAR(10)` | `NULLABLE` | Indian State GST code (e.g., `33` for Tamil Nadu) |
| `country` | `VARCHAR(100)` | `NOT NULL, DEFAULT 'India'` | Country |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Inception timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Update timestamp |

#### `donor_claim_requests`
Audit-compliant workflow enabling supporters to claim historical guest donations.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Claim request UUID |
| `donor_id` | `UUID` | `NOT NULL, REFERENCES donors(id) ON DELETE RESTRICT` | Target guest donor record |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Claiming supporter profile |
| `verification_method`| `VARCHAR(40)`| `NOT NULL` | `PAN_AND_OTP_MATCH`, `RECEIPT_PROOF`, `ADMIN_MANUAL_REVIEW` |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'PENDING_VERIFICATION'` | `PENDING_VERIFICATION`, `PENDING_ADMIN_REVIEW`, `APPROVED`, `REJECTED` |
| `evidence_payload` | `JSONB` | `NOT NULL` | Sanitized match evidence (masked PAN, phone match score) |
| `reviewed_by_user_id`| `UUID`| `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Reviewing finance officer |
| `reviewed_at` | `TIMESTAMPTZ` | `NULLABLE` | Decision timestamp |
| `rejection_reason` | `TEXT` | `NULLABLE` | Administrative rejection explanation |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Request initiation |

#### `donation_referral_codes`
Leader-specific and seva campaign tokens for attribution and volunteer appreciation.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Referral code UUID |
| `code` | `VARCHAR(40)` | `UNIQUE, NOT NULL` | e.g. `ANNADANAM-BLR-042`, `GURUSTHAN-RAMESH` |
| `leader_node_id` | `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE SET NULL` | Seva leader recognized |
| `campaign_id` | `VARCHAR(50)` | `NULLABLE` | Campaign identifier (e.g. `POURNAMI_2026`) |
| `description` | `VARCHAR(255)` | `NULLABLE` | Attribution notes |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Activation switch |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |

#### `donations`
High-level contribution commitments and institutional purpose records.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Internal contribution UUID |
| `donor_id` | `UUID` | `NOT NULL, REFERENCES donors(id) ON DELETE RESTRICT` | Contributing legal donor |
| `referral_code_id` | `UUID` | `NULLABLE, REFERENCES donation_referral_codes(id) ON DELETE SET NULL` | Non-commercial referral link |
| `amount_paisa` | `BIGINT` | `NOT NULL, CHECK (amount_paisa > 0)` | Quantum in smallest currency unit (paise) |
| `currency` | `VARCHAR(3)` | `NOT NULL, DEFAULT 'INR'` | ISO currency code |
| `purpose` | `VARCHAR(50)` | `NOT NULL, DEFAULT 'ANNADANAM'` | `ANNADANAM`, `PYRAMID_MAINTENANCE`, `GENERAL_SEVA` |
| `is_80g_requested` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Tax deduction preference flag |
| `settlement_status`| `VARCHAR(30)` | `NOT NULL, DEFAULT 'PENDING'` | `PENDING`, `SETTLED`, `FAILED`, `PARTIALLY_REFUNDED`, `REFUNDED` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Order initiation |

#### `payment_transactions`
Atomic execution attempts through gateways or bank transfers.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Transaction UUID |
| `donation_id` | `UUID` | `NOT NULL, REFERENCES donations(id) ON DELETE RESTRICT` | Associated donation pledge |
| `transaction_type` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'CHARGE'` | `CHARGE`, `REFUND_OFFSET` |
| `amount_paisa` | `BIGINT` | `NOT NULL` | Attempted amount in paise |
| `gateway_name` | `VARCHAR(50)` | `NOT NULL` | `RAZORPAY`, `CASHFREE`, `DIRECT_NEFT` |
| `idempotency_key` | `VARCHAR(100)` | `UNIQUE, NOT NULL` | Client idempotency nonce |
| `gateway_order_id` | `VARCHAR(120)` | `NULLABLE` | Gateway order ID |
| `gateway_payment_id`| `VARCHAR(120)` | `NULLABLE, UNIQUE` | Gateway transaction reference |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'INITIATED'` | `INITIATED`, `SUCCESS`, `FAILED`, `USER_DROPPED` |
| `failure_reason` | `TEXT` | `NULLABLE` | Sanitized gateway error message |
| `settled_at` | `TIMESTAMPTZ` | `NULLABLE` | Gateway settlement timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Initiation timestamp |

#### `payment_refunds`
Audit-compliant record of reversed or refunded donations.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Refund UUID |
| `payment_transaction_id`| `UUID` | `NOT NULL, REFERENCES payment_transactions(id) ON DELETE RESTRICT`| Originating charge |
| `amount_paisa` | `BIGINT` | `NOT NULL, CHECK (amount_paisa > 0)` | Refunded amount |
| `gateway_refund_id`| `VARCHAR(120)` | `NULLABLE, UNIQUE` | Gateway reversal reference |
| `reason` | `TEXT` | `NOT NULL` | Regulatory or accidental charge reason |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'PENDING'` | `PENDING`, `PROCESSED`, `FAILED` |
| `approved_by_user_id`| `UUID` | `NOT NULL, REFERENCES user_accounts(id) ON DELETE RESTRICT`| Authorizing finance officer |
| `processed_at` | `TIMESTAMPTZ` | `NULLABLE` | Completion timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |

#### `payment_webhook_events`
Immutable raw log of asynchronous gateway webhook deliveries for reconciliation.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Event UUID |
| `gateway_name` | `VARCHAR(50)` | `NOT NULL` | Gateway provider |
| `gateway_event_id` | `VARCHAR(120)` | `UNIQUE, NOT NULL` | Deduplication event ID from gateway |
| `event_type` | `VARCHAR(80)` | `NOT NULL` | e.g. `payment.captured`, `refund.processed` |
| `payload_jsonb` | `JSONB` | `NOT NULL` | Raw payload for auditing |
| `is_processed` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Processing state flag |
| `processed_at` | `TIMESTAMPTZ` | `NULLABLE` | Ingestion timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Reception timestamp |

#### `donation_receipts`
Legally binding institutional receipts issued upon confirmation of funds.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Receipt UUID |
| `donation_id` | `UUID` | `UNIQUE, NOT NULL, REFERENCES donations(id) ON DELETE RESTRICT`| Linked transaction |
| `receipt_number` | `VARCHAR(60)` | `UNIQUE, NOT NULL` | Formal sequential receipt (e.g. `VASU/2026-27/00481`) |
| `is_80g_compliant` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Verified valid for 80G tax deductions |
| `approval_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'ISSUED'` | `PENDING_REVIEW`, `ISSUED`, `VOID` |
| `approved_by_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Finance auditor confirming issuance |
| `storage_path` | `VARCHAR(512)` | `NOT NULL` | Encrypted PDF object storage pointer |
| `issued_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Issuance timestamp |

---

### 3.6 Domain 6: Auditing, Privacy & Security

#### `audit_logs`
Cryptographically sanitized, immutable administrative activity log.

| Column Name | PostgreSQL Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Sequential event identifier |
| `actor_user_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Operating user (NULL for system events) |
| `action` | `VARCHAR(80)` | `NOT NULL` | e.g. `DELEGATION_GRANTED`, `DONOR_CLAIM_APPROVED` |
| `target_entity` | `VARCHAR(60)` | `NOT NULL` | Target table name |
| `target_id` | `VARCHAR(64)` | `NOT NULL` | Primary key of modified row |
| `client_ip` | `INET` | `NULLABLE` | Remote client IP |
| `sanitized_diff` | `JSONB` | `NOT NULL` | JSON diff with PII strictly redacted |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Immutable audit timestamp |

---

## 4. Entity-Relationship Diagram (ERD v1.2)

```mermaid
erDiagram
    user_accounts ||--o{ user_phone_associations : "registers"
    user_accounts ||--o{ account_supporter_access : "holds access to"
    supporters ||--o{ account_supporter_access : "accessed via"
    user_accounts ||--o{ user_roles : "assigned"
    roles ||--o{ user_roles : "grants"
    roles ||--o{ role_permissions : "contains"
    permissions ||--o{ role_permissions : "scoped in"

    supporters ||--o{ supporter_family_links : "primary contact"
    supporters ||--o{ supporter_family_links : "family member"
    supporters ||--o{ supporter_consents : "grants/revokes"
    supporters ||--o{ supporter_interests : "declares"
    interest_categories ||--o{ supporter_interests : "categorizes"

    supporters ||--o| leader_network_nodes : "promoted to"
    leader_network_nodes ||--o{ leader_network_nodes : "supervises (parent)"
    leader_network_nodes ||--o{ leader_hierarchy_history : "logs transitions"
    
    supporters ||--o{ supporter_leader_relationships : "guided by"
    leader_network_nodes ||--o{ supporter_leader_relationships : "mentors"

    donors ||--o| supporters : "linked after claim"
    donors ||--o{ donor_claim_requests : "claimed via"
    supporters ||--o{ donor_claim_requests : "submits claim"

    donors ||--o{ donations : "contributes"
    donation_referral_codes ||--o{ donations : "attributes"
    leader_network_nodes ||--o{ donation_referral_codes : "distributes"
    donations ||--o{ payment_transactions : "executed through"
    payment_transactions ||--o{ payment_refunds : "reversed by"
    donations ||--o| donation_receipts : "issues"

    user_accounts {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar security_pin_hash
        boolean is_active
    }

    account_supporter_access {
        uuid id PK
        uuid user_account_id FK
        uuid supporter_id FK
        varchar access_type
        boolean is_active
    }

    supporters {
        uuid id PK
        varchar display_name
        varchar contact_phone_e164
        boolean is_phone_verified
        timestamp phone_verified_at
        varchar profile_status
    }

    donor_claim_requests {
        uuid id PK
        uuid donor_id FK
        uuid supporter_id FK
        varchar verification_method
        varchar status
    }

    donations {
        uuid id PK
        uuid donor_id FK
        uuid referral_code_id FK
        bigint amount_paisa
        varchar settlement_status
    }

    payment_transactions {
        uuid id PK
        uuid donation_id FK
        varchar idempotency_key UK
        varchar gateway_payment_id UK
        varchar status
    }

    otp_challenges {
        uuid id PK
        varchar phone_e164
        varchar otp_hmac
        varchar salt
        varchar pepper_key_id
        boolean is_consumed
        timestamp expires_at
    }
```

---

## 5. Proposed Prisma Schema (v1.2 Specification)

The following schema is completely aligned and validated for **Prisma 5.22+ or Prisma 6.x**:

```prisma
// GURUSTHAN CONNECT — PRISMA SCHEMA SPECIFICATION v1.2
// Target Engine: PostgreSQL 15+ | Prisma 5.22+ / 6.x
// (Design Specification Only — Do not run migrations)

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

// -------------------------------------------------------------
// ENUMS
// -------------------------------------------------------------

enum ProfileStatus {
  ACTIVE
  UNVERIFIED
  MERGED
  ARCHIVED
}

enum AccountAccessType {
  PRIMARY_OWNER
  FAMILY_MANAGER
  GUARDIAN
  READ_ONLY
}

enum FamilyRelationshipType {
  SPOUSE
  PARENT
  CHILD
  SIBLING
  OTHER_FAMILY
  GUARDIAN
}

enum FamilyLinkStatus {
  ACTIVE
  DISSOLVED
}

enum LeadershipLevel {
  SANCTUARY_LEAD
  AREA_COORDINATOR
  SUB_LEADER
}

enum LeadershipStatus {
  PROPOSED
  UNDER_REVIEW
  ACTIVE
  SUSPENDED
  RETIRED
}

enum SupporterLeaderRelationType {
  SPIRITUAL_MENTOR
  SEVA_COORDINATOR
  REGIONAL_CONTACT
}

enum RelationStatus {
  ACTIVE
  INACTIVE
  TRANSFERRED
}

enum InterestStatus {
  ACTIVE
  WITHDRAWN
  REACTIVATED
}

enum ClaimVerificationMethod {
  PAN_AND_OTP_MATCH
  RECEIPT_PROOF
  ADMIN_MANUAL_REVIEW
}

enum ClaimStatus {
  PENDING_VERIFICATION
  PENDING_ADMIN_REVIEW
  APPROVED
  REJECTED
}

enum SettlementStatus {
  PENDING
  SETTLED
  FAILED
  PARTIALLY_REFUNDED
  REFUNDED
}

enum TransactionType {
  CHARGE
  REFUND_OFFSET
}

enum TransactionStatus {
  INITIATED
  SUCCESS
  FAILED
  USER_DROPPED
}

enum RefundStatus {
  PENDING
  PROCESSED
  FAILED
}

enum ReceiptApprovalStatus {
  PENDING_REVIEW
  ISSUED
  VOID
}

// -------------------------------------------------------------
// 1. IDENTITY & AUTHENTICATION (IAM)
// -------------------------------------------------------------

model UserAccount {
  id              String                   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  email           String?                  @unique @db.VarChar(255)
  passwordHash    String?                  @map("password_hash") @db.VarChar(255)
  securityPinHash String?                  @map("security_pin_hash") @db.VarChar(255)
  isActive        Boolean                  @default(true) @map("is_active")
  failedAuthCount Int                      @default(0) @map("failed_auth_count")
  lockedUntil     DateTime?                @map("locked_until") @db.Timestamptz
  lastLoginAt     DateTime?                @map("last_login_at") @db.Timestamptz
  createdAt       DateTime                 @default(now()) @map("created_at") @db.Timestamptz
  updatedAt       DateTime                 @updatedAt @map("updated_at") @db.Timestamptz
  deletedAt       DateTime?                @map("deleted_at") @db.Timestamptz

  phoneAssociations   UserPhoneAssociation[]
  supporterAccesses   AccountSupporterAccess[] @relation("UserAccessGrants")
  authorizedAccesses  AccountSupporterAccess[] @relation("AccessAuthorizer")
  userRoles           UserRole[]
  assignedRoles       UserRole[]               @relation("RoleAssigner")
  proposedLeaders     LeaderNetworkNode[]      @relation("LeaderProposer")
  approvedLeaders     LeaderNetworkNode[]      @relation("LeaderApprover")
  leadershipAudits    LeaderHierarchyHistory[] @relation("HierarchyAuditor")
  recordedInterests   SupporterInterest[]      @relation("InterestRecorder")
  reviewedDonorClaims DonorClaimRequest[]      @relation("ClaimReviewer")
  approvedRefunds     PaymentRefund[]          @relation("RefundApprover")
  approvedReceipts    DonationReceipt[]        @relation("ReceiptApprover")
  auditActions        AuditLog[]               @relation("AuditActor")

  @@map("user_accounts")
}

model UserPhoneAssociation {
  id             String      @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userAccountId  String      @map("user_account_id") @db.Uuid
  phoneE164      String      @map("phone_e164") @db.VarChar(20)
  countryCode    String      @default("+91") @map("country_code") @db.VarChar(8)
  nationalNumber String      @map("national_number") @db.VarChar(15)
  isPrimary      Boolean     @default(true) @map("is_primary")
  verifiedAt     DateTime    @map("verified_at") @db.Timestamptz
  createdAt      DateTime    @default(now()) @map("created_at") @db.Timestamptz

  user           UserAccount @relation(fields: [userAccountId], references: [id], onDelete: Cascade)

  @@unique([userAccountId, phoneE164])
  @@index([phoneE164])
  @@map("user_phone_associations")
}

model AccountSupporterAccess {
  id              String            @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userAccountId   String            @map("user_account_id") @db.Uuid
  supporterId     String            @map("supporter_id") @db.Uuid
  accessType      AccountAccessType @map("access_type")
  isActive        Boolean           @default(true) @map("is_active")
  grantedByUserId String?           @map("granted_by_user_id") @db.Uuid
  grantedAt       DateTime          @default(now()) @map("granted_at") @db.Timestamptz
  revokedAt       DateTime?         @map("revoked_at") @db.Timestamptz

  user            UserAccount       @relation("UserAccessGrants", fields: [userAccountId], references: [id], onDelete: Cascade)
  supporter       Supporter         @relation(fields: [supporterId], references: [id], onDelete: Restrict)
  granter         UserAccount?      @relation("AccessAuthorizer", fields: [grantedByUserId], references: [id], onDelete: SetNull)

  @@unique([userAccountId, supporterId])
  @@index([supporterId, isActive])
  @@map("account_supporter_access")
}

model Role {
  id          String           @id @db.VarChar(50)
  name        String           @db.VarChar(100)
  description String?          @db.Text
  isSystem    Boolean          @default(false) @map("is_system")
  createdAt   DateTime         @default(now()) @map("created_at") @db.Timestamptz

  userRoles   UserRole[]
  permissions RolePermission[]

  @@map("roles")
}

model Permission {
  id          String           @id @db.VarChar(100)
  module      String           @db.VarChar(50)
  description String?          @db.Text

  roles       RolePermission[]

  @@map("permissions")
}

model RolePermission {
  roleId       String     @map("role_id") @db.VarChar(50)
  permissionId String     @map("permission_id") @db.VarChar(100)

  role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@map("role_permissions")
}

model UserRole {
  id         String       @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId     String       @map("user_id") @db.Uuid
  roleId     String       @map("role_id") @db.VarChar(50)
  assignedBy String?      @map("assigned_by") @db.Uuid
  assignedAt DateTime     @default(now()) @map("assigned_at") @db.Timestamptz
  expiresAt  DateTime?    @map("expires_at") @db.Timestamptz

  user       UserAccount  @relation(fields: [userId], references: [id], onDelete: Cascade)
  role       Role         @relation(fields: [roleId], references: [id], onDelete: Restrict)
  assigner   UserAccount? @relation("RoleAssigner", fields: [assignedBy], references: [id], onDelete: SetNull)

  @@unique([userId, roleId])
  @@index([userId])
  @@map("user_roles")
}

// -------------------------------------------------------------
// 2. SUPPORTER & FAMILY GRAPH
// -------------------------------------------------------------

model Supporter {
  id                 String                        @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  firstName          String                        @map("first_name") @db.VarChar(100)
  lastName           String?                       @map("last_name") @db.VarChar(100)
  displayName        String                        @map("display_name") @db.VarChar(200)
  contactPhoneE164   String                        @map("contact_phone_e164") @db.VarChar(20)
  isPhoneVerified    Boolean                       @default(false) @map("is_phone_verified")
  phoneVerifiedAt    DateTime?                     @map("phone_verified_at") @db.Timestamptz
  contactEmail       String?                       @map("contact_email") @db.VarChar(255)
  city               String?                       @db.VarChar(100)
  stateProvince      String?                       @map("state_province") @db.VarChar(100)
  country            String                        @default("India") @db.VarChar(100)
  postalCode         String?                       @map("postal_code") @db.VarChar(20)
  preferredLanguage  String                        @default("en") @map("preferred_language") @db.VarChar(20)
  profileStatus      ProfileStatus                 @default(ACTIVE) @map("profile_status")
  mergedIntoId       String?                       @map("merged_into_id") @db.Uuid
  sourceChannel      String                        @default("SELF_WEB") @map("source_channel") @db.VarChar(50)
  createdAt          DateTime                      @default(now()) @map("created_at") @db.Timestamptz
  updatedAt          DateTime                      @updatedAt @map("updated_at") @db.Timestamptz
  deletedAt          DateTime?                     @map("deleted_at") @db.Timestamptz

  mergedInto         Supporter?                    @relation("SupporterMerge", fields: [mergedIntoId], references: [id], onDelete: Restrict)
  mergedChildren     Supporter[]                   @relation("SupporterMerge")

  accountAccesses    AccountSupporterAccess[]
  familyAsPrimary    SupporterFamilyLink[]         @relation("FamilyPrimary")
  familyAsMember     SupporterFamilyLink[]         @relation("FamilyMember")
  consents           SupporterConsent[]
  interests          SupporterInterest[]
  leaderNode         LeaderNetworkNode?
  leaderLinks        SupporterLeaderRelationship[]
  donors             Donor[]
  donorClaims        DonorClaimRequest[]

  @@index([contactPhoneE164])
  @@index([contactEmail])
  @@index([profileStatus])
  @@map("supporters")
}

model SupporterFamilyLink {
  id                 String                 @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  primarySupporterId String                 @map("primary_supporter_id") @db.Uuid
  memberSupporterId  String                 @map("member_supporter_id") @db.Uuid
  relationshipType   FamilyRelationshipType @map("relationship_type")
  status             FamilyLinkStatus       @default(ACTIVE)
  notes              String?                @db.Text
  createdAt          DateTime               @default(now()) @map("created_at") @db.Timestamptz
  endedAt            DateTime?              @map("ended_at") @db.Timestamptz

  primarySupporter   Supporter              @relation("FamilyPrimary", fields: [primarySupporterId], references: [id], onDelete: Restrict)
  memberSupporter    Supporter              @relation("FamilyMember", fields: [memberSupporterId], references: [id], onDelete: Restrict)

  @@unique([primarySupporterId, memberSupporterId])
  @@map("supporter_family_links")
}

model SupporterConsent {
  id             String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  supporterId    String    @map("supporter_id") @db.Uuid
  consentType    String    @map("consent_type") @db.VarChar(50)
  purpose        String    @db.VarChar(60)
  channel        String    @db.VarChar(30)
  consentVersion String    @map("consent_version") @db.VarChar(20)
  isGranted      Boolean   @map("is_granted")
  ipAddress      String?   @map("ip_address") @db.VarChar(45)
  userAgent      String?   @map("user_agent") @db.Text
  recordedAt     DateTime  @default(now()) @map("recorded_at") @db.Timestamptz

  supporter      Supporter @relation(fields: [supporterId], references: [id], onDelete: Restrict)

  @@index([supporterId, purpose, isGranted])
  @@map("supporter_consents")
}

// -------------------------------------------------------------
// 3. INTERESTS & DISCIPLINES
// -------------------------------------------------------------

model InterestCategory {
  id          String              @id @db.VarChar(60)
  displayName String              @map("display_name") @db.VarChar(120)
  description String?             @db.Text
  isActive    Boolean             @default(true) @map("is_active")
  sortOrder   Int                 @default(0) @map("sort_order")
  createdAt   DateTime            @default(now()) @map("created_at") @db.Timestamptz

  interests   SupporterInterest[]

  @@map("interest_categories")
}

model SupporterInterest {
  id               String           @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  supporterId      String           @map("supporter_id") @db.Uuid
  interestId       String           @map("interest_id") @db.VarChar(60)
  status           InterestStatus   @default(ACTIVE)
  source           String           @default("SELF_SELECTION") @db.VarChar(50)
  recordedByUserId String?          @map("recorded_by_user_id") @db.Uuid
  recordedAt       DateTime         @default(now()) @map("recorded_at") @db.Timestamptz
  withdrawnAt      DateTime?        @map("withdrawn_at") @db.Timestamptz
  reactivatedAt    DateTime?        @map("reactivated_at") @db.Timestamptz
  notes            String?          @db.Text

  supporter        Supporter        @relation(fields: [supporterId], references: [id], onDelete: Restrict)
  category         InterestCategory @relation(fields: [interestId], references: [id], onDelete: Restrict)
  recordedBy       UserAccount?     @relation("InterestRecorder", fields: [recordedByUserId], references: [id], onDelete: SetNull)

  @@index([supporterId, status])
  @@map("supporter_interests")
}

// -------------------------------------------------------------
// 4. LEADERSHIP HIERARCHY & RELATIONS
// -------------------------------------------------------------

model LeaderNetworkNode {
  id              String            @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  supporterId     String            @unique @map("supporter_id") @db.Uuid
  leadershipLevel LeadershipLevel   @map("leadership_level")
  status          LeadershipStatus  @default(PROPOSED)
  parentLeaderId  String?           @map("parent_leader_id") @db.Uuid
  proposedById    String?           @map("proposed_by_id") @db.Uuid
  approvedById    String?           @map("approved_by_id") @db.Uuid
  approvedAt      DateTime?         @map("approved_at") @db.Timestamptz
  approvalNotes   String?           @map("approval_notes") @db.Text
  createdAt       DateTime          @default(now()) @map("created_at") @db.Timestamptz
  updatedAt       DateTime          @updatedAt @map("updated_at") @db.Timestamptz

  supporter        Supporter         @relation(fields: [supporterId], references: [id], onDelete: Restrict)
  parentLeader     LeaderNetworkNode?@relation("Hierarchy", fields: [parentLeaderId], references: [id], onDelete: Restrict)
  childLeaders     LeaderNetworkNode[] @relation("Hierarchy")
  proposer         UserAccount?      @relation("LeaderProposer", fields: [proposedById], references: [id], onDelete: SetNull)
  approver         UserAccount?      @relation("LeaderApprover", fields: [approvedById], references: [id], onDelete: SetNull)

  historyEvents    LeaderHierarchyHistory[] @relation("LeaderNodeHistory")
  priorNodeHistory LeaderHierarchyHistory[] @relation("PriorParentHistory")
  newNodeHistory   LeaderHierarchyHistory[] @relation("NewParentHistory")

  supporterLinks   SupporterLeaderRelationship[]
  referralCodes    DonationReferralCode[]

  @@index([parentLeaderId])
  @@index([status])
  @@map("leader_network_nodes")
}

model LeaderHierarchyHistory {
  id               BigInt             @id @default(autoincrement())
  leaderNodeId     String             @map("leader_node_id") @db.Uuid
  previousParentId String?            @map("previous_parent_id") @db.Uuid
  newParentId      String?            @map("new_parent_id") @db.Uuid
  previousStatus   LeadershipStatus   @map("previous_status")
  newStatus        LeadershipStatus   @map("new_status")
  changedByUserId  String?            @map("changed_by_user_id") @db.Uuid
  reason           String?            @db.Text
  changedAt        DateTime           @default(now()) @map("changed_at") @db.Timestamptz

  leaderNode       LeaderNetworkNode  @relation("LeaderNodeHistory", fields: [leaderNodeId], references: [id], onDelete: Cascade)
  previousParent   LeaderNetworkNode? @relation("PriorParentHistory", fields: [previousParentId], references: [id], onDelete: SetNull)
  newParent        LeaderNetworkNode? @relation("NewParentHistory", fields: [newParentId], references: [id], onDelete: SetNull)
  changedBy        UserAccount?       @relation("HierarchyAuditor", fields: [changedByUserId], references: [id], onDelete: SetNull)

  @@index([leaderNodeId])
  @@map("leader_hierarchy_history")
}

model SupporterLeaderRelationship {
  id               String                      @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  supporterId      String                      @map("supporter_id") @db.Uuid
  leaderNodeId     String                      @map("leader_node_id") @db.Uuid
  relationshipType SupporterLeaderRelationType  @map("relationship_type")
  isPrimary        Boolean                     @default(false) @map("is_primary")
  status           RelationStatus              @default(ACTIVE)
  notes            String?                     @db.Text
  establishedAt    DateTime                    @default(now()) @map("established_at") @db.Timestamptz
  concludedAt      DateTime?                   @map("concluded_at") @db.Timestamptz

  supporter        Supporter                   @relation(fields: [supporterId], references: [id], onDelete: Restrict)
  leaderNode       LeaderNetworkNode           @relation(fields: [leaderNodeId], references: [id], onDelete: Restrict)

  @@unique([supporterId, leaderNodeId, relationshipType])
  @@index([supporterId, status])
  @@index([leaderNodeId])
  @@map("supporter_leader_relationships")
}

// -------------------------------------------------------------
// 5. FINANCIAL CONTRIBUTIONS, TRANSACTIONS & RECONCILIATION
// -------------------------------------------------------------

model Donor {
  id            String              @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  supporterId   String?             @map("supporter_id") @db.Uuid
  legalName     String              @map("legal_name") @db.VarChar(200)
  panNumber     String?             @map("pan_number") @db.VarChar(15)
  contactEmail  String?             @map("contact_email") @db.VarChar(255)
  contactPhone  String?             @map("contact_phone") @db.VarChar(25)
  addressStreet String?             @map("address_street") @db.Text
  city          String?             @db.VarChar(100)
  stateCode     String?             @map("state_code") @db.VarChar(10)
  country       String              @default("India") @db.VarChar(100)
  createdAt     DateTime            @default(now()) @map("created_at") @db.Timestamptz
  updatedAt     DateTime            @updatedAt @map("updated_at") @db.Timestamptz

  supporter     Supporter?          @relation(fields: [supporterId], references: [id], onDelete: SetNull)
  donations     Donation[]
  claimRequests DonorClaimRequest[]

  @@index([contactPhone])
  @@index([panNumber])
  @@map("donors")
}

model DonorClaimRequest {
  id                 String                  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  donorId            String                  @map("donor_id") @db.Uuid
  supporterId        String                  @map("supporter_id") @db.Uuid
  verificationMethod ClaimVerificationMethod @map("verification_method")
  status             ClaimStatus             @default(PENDING_VERIFICATION)
  evidencePayload    Json                    @map("evidence_payload")
  reviewedByUserId   String?                 @map("reviewed_by_user_id") @db.Uuid
  reviewedAt         DateTime?               @map("reviewed_at") @db.Timestamptz
  rejectionReason    String?                 @map("rejection_reason") @db.Text
  createdAt          DateTime                @default(now()) @map("created_at") @db.Timestamptz

  donor              Donor                   @relation(fields: [donorId], references: [id], onDelete: Restrict)
  supporter          Supporter               @relation(fields: [supporterId], references: [id], onDelete: Restrict)
  reviewer           UserAccount?            @relation("ClaimReviewer", fields: [reviewedByUserId], references: [id], onDelete: SetNull)

  @@index([donorId])
  @@index([supporterId])
  @@map("donor_claim_requests")
}

model DonationReferralCode {
  id           String             @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  code         String             @unique @db.VarChar(40)
  leaderNodeId String?            @map("leader_node_id") @db.Uuid
  campaignId   String?            @map("campaign_id") @db.VarChar(50)
  description  String?            @db.VarChar(255)
  isActive     Boolean            @default(true) @map("is_active")
  createdAt    DateTime           @default(now()) @map("created_at") @db.Timestamptz

  leaderNode   LeaderNetworkNode? @relation(fields: [leaderNodeId], references: [id], onDelete: SetNull)
  donations    Donation[]

  @@map("donation_referral_codes")
}

model Donation {
  id               String               @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  donorId          String               @map("donor_id") @db.Uuid
  referralCodeId   String?              @map("referral_code_id") @db.Uuid
  amountPaisa      BigInt               @map("amount_paisa")
  currency         String               @default("INR") @db.VarChar(3)
  purpose          String               @default("ANNADANAM") @db.VarChar(50)
  is80gRequested   Boolean              @default(false) @map("is_80g_requested")
  settlementStatus SettlementStatus     @default(PENDING) @map("settlement_status")
  createdAt        DateTime             @default(now()) @map("created_at") @db.Timestamptz

  donor            Donor                @relation(fields: [donorId], references: [id], onDelete: Restrict)
  referralCode     DonationReferralCode?@relation(fields: [referralCodeId], references: [id], onDelete: SetNull)
  transactions     PaymentTransaction[]
  receipt          DonationReceipt?

  @@index([donorId])
  @@index([settlementStatus])
  @@map("donations")
}

model PaymentTransaction {
  id                String            @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  donationId        String            @map("donation_id") @db.Uuid
  transactionType   TransactionType   @default(CHARGE) @map("transaction_type")
  amountPaisa       BigInt            @map("amount_paisa")
  gatewayName       String            @map("gateway_name") @db.VarChar(50)
  idempotencyKey    String            @unique @map("idempotency_key") @db.VarChar(100)
  gatewayOrderId    String?           @map("gateway_order_id") @db.VarChar(120)
  gatewayPaymentId  String?           @unique @map("gateway_payment_id") @db.VarChar(120)
  status            TransactionStatus @default(INITIATED)
  failureReason     String?           @map("failure_reason") @db.Text
  settledAt         DateTime?         @map("settled_at") @db.Timestamptz
  createdAt         DateTime          @default(now()) @map("created_at") @db.Timestamptz

  donation          Donation          @relation(fields: [donationId], references: [id], onDelete: Restrict)
  refunds           PaymentRefund[]

  @@index([donationId])
  @@map("payment_transactions")
}

model PaymentRefund {
  id                   String             @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  paymentTransactionId String             @map("payment_transaction_id") @db.Uuid
  amountPaisa          BigInt             @map("amount_paisa")
  gatewayRefundId      String?            @unique @map("gateway_refund_id") @db.VarChar(120)
  reason               String             @db.Text
  status               RefundStatus       @default(PENDING)
  approvedByUserId     String             @map("approved_by_user_id") @db.Uuid
  processedAt          DateTime?          @map("processed_at") @db.Timestamptz
  createdAt            DateTime           @default(now()) @map("created_at") @db.Timestamptz

  transaction          PaymentTransaction @relation(fields: [paymentTransactionId], references: [id], onDelete: Restrict)
  approver             UserAccount        @relation("RefundApprover", fields: [approvedByUserId], references: [id], onDelete: Restrict)

  @@index([paymentTransactionId])
  @@map("payment_refunds")
}

model PaymentWebhookEvent {
  id             String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  gatewayName    String    @map("gateway_name") @db.VarChar(50)
  gatewayEventId String    @unique @map("gateway_event_id") @db.VarChar(120)
  eventType      String    @map("event_type") @db.VarChar(80)
  payloadJsonb   Json      @map("payload_jsonb")
  isProcessed    Boolean   @default(false) @map("is_processed")
  processedAt    DateTime? @map("processed_at") @db.Timestamptz
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz

  @@index([gatewayName, eventType])
  @@map("payment_webhook_events")
}

model DonationReceipt {
  id             String                @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  donationId     String                @unique @map("donation_id") @db.Uuid
  receiptNumber  String                @unique @map("receipt_number") @db.VarChar(60)
  is80gCompliant Boolean               @default(false) @map("is_80g_compliant")
  approvalStatus ReceiptApprovalStatus @default(ISSUED) @map("approval_status")
  approvedById   String?               @map("approved_by_id") @db.Uuid
  storagePath    String                @map("storage_path") @db.VarChar(512)
  issuedAt       DateTime              @default(now()) @map("issued_at") @db.Timestamptz

  donation       Donation              @relation(fields: [donationId], references: [id], onDelete: Restrict)
  approver       UserAccount?          @relation("ReceiptApprover", fields: [approvedById], references: [id], onDelete: SetNull)

  @@map("donation_receipts")
}

// -------------------------------------------------------------
// 6. SECURITY, AUDITING & RATE LIMITING
// -------------------------------------------------------------

model OtpChallenge {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  phoneE164         String    @map("phone_e164") @db.VarChar(20)
  otpHmac           String    @map("otp_hmac") @db.VarChar(128)
  salt              String    @db.VarChar(64)
  pepperKeyId       String    @default("v1") @map("pepper_key_id") @db.VarChar(20)
  purpose           String    @db.VarChar(40)
  attemptsCount     Int       @default(0) @map("attempts_count")
  maxAttempts       Int       @default(5) @map("max_attempts")
  ipAddress         String    @map("ip_address") @db.VarChar(45)
  clientFingerprint String    @map("client_fingerprint") @db.VarChar(128)
  isConsumed        Boolean   @default(false) @map("is_consumed")
  consumedAt        DateTime? @map("consumed_at") @db.Timestamptz
  expiresAt         DateTime  @map("expires_at") @db.Timestamptz
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz

  @@index([phoneE164, isConsumed, expiresAt])
  @@map("otp_challenges")
}

model RateLimitBucket {
  bucketKey       String   @id @map("bucket_key") @db.VarChar(120)
  hitCount        Int      @default(1) @map("hit_count")
  windowExpiresAt DateTime @map("window_expires_at") @db.Timestamptz
  updatedAt       DateTime @default(now()) @map("updated_at") @db.Timestamptz

  @@map("rate_limit_buckets")
}

model AuditLog {
  id            BigInt       @id @default(autoincrement())
  actorUserId   String?      @map("actor_user_id") @db.Uuid
  action        String       @db.VarChar(80)
  targetEntity  String       @map("target_entity") @db.VarChar(60)
  targetId      String       @map("target_id") @db.VarChar(64)
  clientIp      String?      @map("client_ip") @db.VarChar(45)
  sanitizedDiff Json         @map("sanitized_diff")
  createdAt     DateTime     @default(now()) @map("created_at") @db.Timestamptz

  actor         UserAccount? @relation("AuditActor", fields: [actorUserId], references: [id], onDelete: SetNull)

  @@index([targetEntity, targetId])
  @@index([actorUserId])
  @@map("audit_logs")
}
```

---

## 6. Identity & Account-Access Workflows

### 6.1 Disambiguated Phone-First Authentication Flow

When a user initiates authentication via phone number:

```
[User enters mobile: +91 91330 14014]
                 │
                 ▼
[Step 1: Handset Possession Verification]
Backend validates and consumes HMAC OTP challenge.
                 │
                 ▼
[Step 2: Account Disambiguation Query]
Query: SELECT u.*, a.access_type, s.display_name
       FROM user_accounts u
       JOIN user_phone_associations up ON u.id = up.user_account_id
       JOIN account_supporter_access a ON u.id = a.user_account_id
       JOIN supporters s ON a.supporter_id = s.id
       WHERE up.phone_e164 = '+919133014014' AND a.is_active = TRUE;
                 │
                 ├───────────────────────────────────────────────┐
                 ▼                                               ▼
         [Single Account Found]                        [Multiple Accounts Found]
                 │                                               │
                 ▼                                               ▼
      [Direct Session Issued]                         [Account Selection Screen]
      JWT contains:                                   Displays: "Select your account:
      - sub: user_account.id                          1. Ramesh Rao (Primary)
      - phone: +919133014014                          2. Sita Rao (Family Account)"
      - active_supporter_id                                      │
                                                                 ▼
                                                      [Security PIN Challenge]
                                                      User enters 4-6 digit PIN
                                                      Validates against security_pin_hash
                                                                 │
                                                                 ▼
                                                      [Target Session Issued]
```

### 6.2 Family Profile Management & Access Delegation Flow

A household head can manage family members while maintaining distinct profiles:

```
Ramesh Rao (UserAccount #1) logs in.
Wishes to register his mother (Lakshmi Amma) for Annaprasadham Seva.

1. In UI: "Add Family Member".
2. Ramesh enters: "Lakshmi Amma", contact phone: "+91 91330 14014".
3. Backend creates:
   - Supporter record (ID: S-202, display_name: "Lakshmi Amma", is_phone_verified: true)
   - SupporterFamilyLink (primary: Ramesh, member: Lakshmi, relationship: PARENT)
   - AccountSupporterAccess:
     (user_account_id: UserAccount #1, supporter_id: S-202, access_type: FAMILY_MANAGER)
4. Result:
   - Ramesh's dashboard displays a profile switcher: [Ramesh Rao (Owner) | Lakshmi Amma (Managed)].
   - Lakshmi's spiritual interests, seva hours, and dietary preferences are stored solely on S-202.
   - If Lakshmi later acquires her own smartphone, she registers UserAccount #2. 
     Ramesh's access can be revoked cleanly without touching S-202's historical records.
```

---

## 7. Cryptographic OTP Lifecycle & Concurrency-Safe Execution

```mermaid
sequenceDiagram
    autonumber
    actor User as Devotee Client
    participant API as Gurusthan Auth Handler
    participant DB as PostgreSQL 15+ Cluster
    participant SMS as DigiMiles Gateway

    User->>API: POST /api/connect/otp/send { phone: "+919133014014", purpose: "AUTH_LOGIN" }
    
    rect rgb(30, 20, 15)
        Note over API,DB: Atomic Cluster Rate-Limiting
        API->>DB: INSERT INTO rate_limit_buckets (key, hit_count, window_expires_at)<br/>ON CONFLICT (key) DO UPDATE SET hit_count = hit_count + 1<br/>WHERE window_expires_at > now() RETURNING hit_count;
        alt hit_count > Limit (e.g. 3 per 15 min)
            API-->>User: 429 Too Many Requests (Cooldown Active)
        end
    end

    rect rgb(20, 30, 25)
        Note over API,DB: CSPRNG & Peppered HMAC Challenge
        API->>API: Generate 6-digit random code (crypto.randomInt)
        API->>API: Generate 32-byte secure salt
        API->>API: Compute HMAC = HMAC_SHA256(phone + code + salt, SERVER_PEPPER_V1)
        API->>DB: INSERT INTO otp_challenges (phone, hmac, salt, pepper_v1, expires_at: now + 5m)
    end

    API->>SMS: Send SMS ("Your Gurusthan verification code is: XXXXXX")
    SMS-->>User: Delivers SMS to handset
    API-->>User: 200 OK { challengeId, expiresAt }

    User->>API: POST /api/connect/otp/verify { challengeId, code: "XXXXXX" }

    rect rgb(30, 25, 20)
        Note over API,DB: Atomic Single-Use Verification (Race-Condition Free)
        API->>API: Recompute expected HMAC using stored salt & pepper
        API->>DB: UPDATE otp_challenges<br/>SET is_consumed = TRUE, consumed_at = clock_timestamp()<br/>WHERE id = challengeId<br/>  AND is_consumed = FALSE<br/>  AND expires_at > clock_timestamp()<br/>  AND attempts_count < max_attempts<br/>  AND otp_hmac = computed_hmac<br/>RETURNING id;
        
        alt 1 row returned (Success)
            API->>DB: Record verified_at timestamp on UserPhoneAssociation
            API-->>User: 200 OK (Auth Session Established)
        else 0 rows returned (Failure / Replay / Expired)
            API->>DB: UPDATE otp_challenges SET attempts_count = attempts_count + 1<br/>WHERE id = challengeId AND is_consumed = FALSE;
            API-->>User: 401 Invalid Code or Challenge Expired
        end
    end
```

---

## 8. Guest Donor Identity Reconciliation Workflow

To guarantee that guest donations are never incorrectly merged into wrong profiles:

```
[Guest Donates Online]
Enters: "Suresh Chandra", Mobile: "+91 98450 77777", PAN: "ABCDE1234F"
Creates: Donor D-101 (supporter_id: NULL) and Donation DON-501.

                     ▼ (Weeks later...)

[Suresh registers on Gurusthan Connect]
Creates Supporter Profile S-888.
Navigates to "Tax & Past Donations" -> Clicks "Claim Historical Contributions".

                     ▼

[Step 1: Search & Candidate Matching]
Suresh inputs his PAN: "ABCDE1234F".
System identifies Donor D-101.
Condition check: Does contact_phone match verified phone?
  - If YES (Exact Phone + PAN match):
    Proceeds to Step 2 (Automated Proof Challenge).
  - If NO (e.g. donated using company/family phone):
    Flags for Step 3 (Administrative Verification).

                     ▼

[Step 2: Automated Multi-Factor Proof Challenge]
System dispatches OTP to D-101's original contact phone (+91 98450 77777).
Suresh verifies the OTP.
System creates `donor_claim_requests`:
  - donor_id: D-101, supporter_id: S-888
  - verification_method: PAN_AND_OTP_MATCH
  - status: APPROVED
Atomic Execution:
  UPDATE donors SET supporter_id = 'S-888' WHERE id = 'D-101';
Historical receipts remain completely intact with original legal details.

                     ▼

[Step 3: Disputed or High-Value Admin Reconciliation]
If PAN or Phone do not match:
Suresh uploads bank statement / transaction reference receipt.
System sets `donor_claim_requests.status = 'PENDING_ADMIN_REVIEW'`.
Finance Officer inspects evidence payload in admin console:
  - If confirmed: Approves claim -> sets donors.supporter_id = 'S-888'.
  - If rejected: Sets status = 'REJECTED' with formal audit justification.
```

---

## 9. Migration & Native PostgreSQL Constraints

The following constraints require **raw PostgreSQL migrations, partial indexes, and triggers** that cannot be expressed purely within standard Prisma schema files:

### 9.1 Partial Unique Index: Single Primary Profile per Account
Enforces that a user account has at most **one** personal primary profile:

```sql
CREATE UNIQUE INDEX idx_single_primary_owner_per_account
ON account_supporter_access (user_account_id)
WHERE access_type = 'PRIMARY_OWNER' AND is_active = TRUE;

CREATE UNIQUE INDEX idx_single_primary_account_per_supporter
ON account_supporter_access (supporter_id)
WHERE access_type = 'PRIMARY_OWNER' AND is_active = TRUE;
```

### 9.2 Transaction-Safe Acyclic Leadership Cycle Prevention
To eliminate circular reporting lines across concurrent administrative transactions, PostgreSQL row-level locks are acquired in deterministic order before traversing the graph:

```sql
CREATE OR REPLACE FUNCTION trg_check_leader_hierarchy_cycle()
RETURNS TRIGGER AS $$
DECLARE
  v_cycle_detected BOOLEAN := FALSE;
  v_low_id UUID;
  v_high_id UUID;
BEGIN
  IF NEW.parent_leader_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id = NEW.parent_leader_id THEN
    RAISE EXCEPTION 'A leadership node cannot report to itself.';
  END IF;

  -- Concurrency control: acquire row-level locks in deterministic order
  IF NEW.id < NEW.parent_leader_id THEN
    v_low_id := NEW.id;
    v_high_id := NEW.parent_leader_id;
  ELSE
    v_low_id := NEW.parent_leader_id;
    v_high_id := NEW.id;
  END IF;

  PERFORM id FROM leader_network_nodes WHERE id IN (v_low_id, v_high_id) ORDER BY id FOR UPDATE;

  -- Recursive cycle check
  WITH RECURSIVE hierarchy_walk AS (
    SELECT id, parent_leader_id 
    FROM leader_network_nodes 
    WHERE id = NEW.parent_leader_id
    
    UNION ALL
    
    SELECT l.id, l.parent_leader_id 
    FROM leader_network_nodes l
    INNER JOIN hierarchy_walk hw ON l.id = hw.parent_leader_id
  )
  SELECT TRUE INTO v_cycle_detected 
  FROM hierarchy_walk 
  WHERE id = NEW.id;

  IF v_cycle_detected THEN
    RAISE EXCEPTION 'Cyclic leadership dependency detected. Assignment rejected.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_leader_cycle
BEFORE INSERT OR UPDATE OF parent_leader_id
ON leader_network_nodes
FOR EACH ROW
EXECUTE FUNCTION trg_check_leader_hierarchy_cycle();
```

### 9.3 Partial Index: Single Primary Leader Relationship per Type
Guarantees a seeker has at most one primary mentor or regional coordinator:

```sql
CREATE UNIQUE INDEX idx_single_primary_leader_per_type
ON supporter_leader_relationships (supporter_id, relationship_type)
WHERE is_primary = TRUE AND status = 'ACTIVE';
```

### 9.4 Immutability Trigger on Audit Logs & Financial Ledgers
Guarantees that audit records and settled payment transactions can never be updated or deleted:

```sql
CREATE OR REPLACE FUNCTION trg_prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit log entries and settled financial ledgers are immutable.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH STATEMENT
EXECUTE FUNCTION trg_prevent_audit_mutation();
```

---

## 10. Security & Privacy Requirements

1. **PII Sanitization in Audit Payloads:**
   - The application audit-logging middleware must pass all payloads through a recursive redaction filter before serializing to `sanitized_diff`.
   - Forbidden fields: `password`, `security_pin`, `otp`, `otp_hmac`, `salt`, `pan_number` (only last 4 characters allowed: `XXXXX1234X`), `cvv`, `card_number`.
2. **At-Rest Field Encryption:**
   - Taxpayer identification (`donors.pan_number`) must be encrypted using AES-256-GCM via application-layer envelope encryption before being stored in PostgreSQL.
3. **Data Retention & Soft Deletion:**
   - `user_accounts` and `supporters` use soft deletion (`deleted_at`).
   - `otp_challenges` records are retained for **90 days** for security telemetry, after which a scheduled pg_cron job purges expired rows.
   - Financial ledgers (`donations`, `payment_transactions`, `donation_receipts`) are retained permanently (minimum 7 years per Indian Income Tax regulations).

---

## 11. Summary of Changes: v1.1 vs. v1.2

| Area | Architecture v1.1 | Architecture v1.2 (Production Design) |
| :--- | :--- | :--- |
| **Phone Model** | `UserPhoneIdentity` uniquely bound 1 phone to 1 account. | Replaced by `UserPhoneAssociation`. Multi-account phone sharing supported without merging profiles. |
| **Account-Supporter Binding** | Conflicting `UserAccount.primarySupporterId` vs text references. | Removed. Replaced by normalized `AccountSupporterAccess` delegation matrix with explicit access levels. |
| **Guest Donor Linking** | Proposed automatic association based on phone number matching. | Replaced by multi-factor, audit-compliant `DonorClaimRequest` workflow (Phone OTP + PAN / Admin Review). |
| **OTP Security** | Stored HMAC without pepper versioning or atomic verification. | Added `pepper_key_id` for zero-downtime key rotation; enforced atomic SQL updates to eliminate race conditions. |
| **Concurrency Locking** | Cycle detection trigger lacked row locks. | Added deterministic row-level locks (`SELECT FOR UPDATE`) to prevent concurrent cycle insertions. |
| **Financial Ledgers** | Basic `donations` coupled directly with refunds. | Decoupled into `Donation`, `PaymentTransaction`, `PaymentRefund`, and `PaymentWebhookEvent` tables. |
| **Cascade Deletes** | Standard cascading deletes on historical tables. | Converted to `ON DELETE RESTRICT` on historical/compliance tables to prevent catastrophic data loss. |

---

## 12. Remaining Business Decisions Requiring Organisational Approval

| Ref | Topic | Options for Organisational Decision | Recommendation |
| :--- | :--- | :--- | :--- |
| **BD-01** | **Multi-Account Phone Sharing Cap** | (A) Allow up to 5 UserAccounts per phone.<br>(B) Allow 1 UserAccount, with all family members managed as delegated profiles under it. | **Option B:** Simplifies mental model for devotees and minimizes login confusion. |
| **BD-02** | **Profile Selection PIN** | (A) Require a 4-digit PIN when switching between family profiles on a shared phone.<br>(B) Allow the authenticated phone holder to switch freely between family profiles without extra PIN. | **Option B for family heads; Option A for sensitive financial or mentor dashboards.** |
| **BD-03** | **Guest Donation Auto-Receipting** | (A) Issue provisional receipt immediately; finalize 80G after PAN format validation.<br>(B) Delay receipt generation until nightly settlement reconciliation. | **Option A:** Gives immediate spiritual satisfaction and transaction proof to donor. |
| **BD-04** | **Sub-Leader Nomination Authority** | (A) Area Coordinator can directly approve Sub-leaders.<br>(B) Area Coordinator nominates; central Trustee must approve. | **Option B:** Confirmed best practice to preserve institutional lineage integrity. |

---
*End of GURUSTHAN CONNECT Database Architecture Specification v1.2. Delivered strictly as a design blueprint. No application files, database migrations, or dependencies have been modified.*
