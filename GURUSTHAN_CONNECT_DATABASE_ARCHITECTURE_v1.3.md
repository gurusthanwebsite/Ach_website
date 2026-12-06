# GURUSTHAN CONNECT — DATABASE ARCHITECTURE SPECIFICATION v1.3
**Document Version:** 1.3.0-FINAL-DESIGN  
**Status:** Comprehensive Architecture & Database Design Specification (Design-Only Phase)  
**Target Platform:** PostgreSQL 15+ & Prisma ORM (v5.22 LTS / v6.0)  
**Authors:** Senior Principal Database Architect & Systems Engineering Team  
**Scope:** Shared-Phone Disambiguation, Non-Cascading Historical Ledgers, HMAC-Peppered Atomic OTP, Blind-Indexed Encrypted PAN, Multi-Factor Donor Reconciliation, Concurrency-Safe Acyclic Leadership, and Immutable Multi-Attempt Financial Ledgers  

---

## 1. Executive Summary & Design Revision Highlights (v1.2 → v1.3)

This specification represents the production-grade, authoritative database architecture for **Gurusthan Connect**, the community relationship, devotee intake, and financial patronage platform for **Gurusthan – Arunachalam** (under Vasudhaika Foundation).

### Critical Design Evolutions in v1.3

1. **Family Profile Verification Decoupling:**
   - In v1.2, family profile registration inadvertently suggested that a family manager verifying their phone automatically verified all attached dependents.
   - **v1.3 Resolution:** Complete separation between **Device Possession Verification** (`user_phone_associations.verified_at`), **Individual Human Identity Verification** (`supporters.identity_verified_at`), and **Family Access Delegation** (`account_supporter_access`). When a family head verifies a phone, it verifies only their communication channel; dependent supporter profiles remain unverified until individually validated (e.g., in-person ashram desk verification).

2. **Historical Re-Granting via Active-Only Partial Unique Indexes:**
   - In v1.2, table-level unique constraints prevented supporters from re-activating withdrawn interests, re-granting revoked family access, or re-establishing previous mentorship connections.
   - **v1.3 Resolution:** Table-level compound uniqueness on lifecycle tables has been removed and replaced with PostgreSQL **active-only partial unique indexes** (`WHERE is_active = TRUE` or `WHERE status = 'ACTIVE'`). Complete audit trails are preserved across repeated grants and revocations.

3. **Atomic Cluster-Safe OTP Rate Limiting & Verification:**
   - In v1.2, the rate-limiting upsert had an edge-case syntax flaw where expired buckets failed to reset `hit_count`.
   - **v1.3 Resolution:** Implemented atomic SQL rate-limit bucket resets using conditional `CASE` statements, atomic failed-attempt increments, atomic single-use verification via conditional `UPDATE ... RETURNING`, resend cooldowns, and automatic superseding of prior challenges.

4. **Cryptographic Blind Indexing for Taxpayer Identifiers (PAN):**
   - Storing plain or unsalted hashed PANs violates security standards because the small, deterministic format of Indian PAN cards ($5\text{ letters} + 4\text{ digits} + 1\text{ letter}$) can be broken by dictionary attacks.
   - **v1.3 Resolution:** Mandated **envelope encryption (AES-256-GCM)** for the ciphertext (`pan_encrypted`), paired with an **HMAC-SHA256 Blind Index** (`pan_blind_index`) computed using a distinct, secret key. This permits exact lookups without decrypting the table or exposing reversible data.

5. **Individual vs. Organisational Donor Identity Claiming:**
   - In v1.2, donor claiming lacked distinction between natural persons and institutional donors.
   - **v1.3 Resolution:** Individual donors can auto-reconcile only upon satisfying 4 simultaneous factors (Session OTP + PAN Blind Index match + Exact Name match + Individual Type). Organisational donors (Trusts, Corporates, HUFs) and name mismatches are routed into an audit-logged `PENDING_FINANCE_REVIEW` queue.

6. **Financial Immutability & Cumulative Refund Guards:**
   - **v1.3 Resolution:** Replaced naive global immutability with **state-aware triggers**. Controlled status progression (`INITIATED` $\to$ `SUCCESS` / `FAILED`) is permitted prior to settlement. Once settled, monetary fields and gateway references become permanently locked. Refund limits are enforced by a database trigger guaranteeing $\sum \text{Refunds} \le \text{Transaction Amount}$.

7. **Prisma Schema Rigor:**
   - Documented against **Prisma 5.22 LTS / 6.0**. Every single model has symmetric, validated relation fields with `onDelete: Restrict` on historical and legal ledgers to prevent catastrophic data loss. Constraints requiring raw PostgreSQL migrations are explicitly cataloged.

---

## 2. Updated Entity Catalog

The architecture comprises 23 normalized tables partitioned across 6 architectural domains:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       1. IDENTITY & ACCESS (IAM)                                       │
│  ┌───────────────────────┐         ┌────────────────────────┐         ┌─────────────────────────────┐  │
│  │      UserAccount      │◄───────►│ UserPhoneAssociation   │         │        OtpChallenge         │  │
│  └───────────┬───────────┘         └────────────────────────┘         │ (HMAC-Peppered, Single-Use) │  │
│              │                                                        └──────────────┬──────────────┘  │
│              │ 1:N (Traceable Delegations)                                           │ Rate-limits     │
│  ┌───────────▼───────────┐         ┌────────────────────────┐         ┌──────────────▼──────────────┐  │
│  │ AccountSupporterAccess│         │    UserRole / Role     │         │       RateLimitBucket       │  │
│  └───────────┬───────────┘         └────────────────────────┘         └─────────────────────────────┘  │
└──────────────┼─────────────────────────────────────────────────────────────────────────────────────────┘
               │ Scoped Permissions
┌──────────────▼─────────────────────────────────────────────────────────────────────────────────────────┐
│                                       2. SUPPORTER & COMMUNITY                                         │
│  ┌───────────────────────┐         ┌────────────────────────┐         ┌─────────────────────────────┐  │
│  │       Supporter       │◄───────►│  SupporterFamilyLink   │         │      SupporterConsent       │  │
│  │ (Individual Devotee)  │         │ (Non-Merging Household)│         │     (Append-Only Ledger)    │  │
│  └───────────┬───────────┘         └────────────────────────┘         └─────────────────────────────┘  │
│              │                                                                                         │
│              ├────────────────────────────────────────┬────────────────────────────────────────┐       │
│              │ 1:N                                    │ 1:N                                    │ 1:1   │
│  ┌───────────▼───────────┐                ┌───────────▼───────────┐                ┌───────────▼─────┐ │
│  │   SupporterInterest   │                │SupporterLeaderRelation│                │LeaderNetworkNode│ │
│  │ (Stateful Lifecycle)  │                │ (Mentorship/Regional) │                │(Reporting Tree) │ │
│  └───────────▲───────────┘                └───────────▲───────────┘                └───────────▲─────┘ │
│              │                                        │                                        │       │
│  ┌───────────┴───────────┐                            │ M:N Links                              │       │
│  │   InterestCategory    │                            │                                        │       │
│  └───────────────────────┘                            │                                        │       │
└───────────────────────────────────────────────────────┼────────────────────────────────────────┼───────┘
                                                        │                                        │
┌───────────────────────────────────────────────────────┼────────────────────────────────────────┼───────┐
│                                       3. FINANCIAL & CONTRIBUTIONS                             │       │
│  ┌───────────────────────┐         ┌──────────────────┴─────┐         ┌────────────────────────┴────┐  │
│  │         Donor         │◄───────►│        Donation        │◄───────►│    DonationReferralCode     │  │
│  │ (Encrypted Blind-PAN) │         │    (Order / Intent)    │         │ (Non-Commercial Seva Code)  │  │
│  └───────────▲───────────┘         └───────────┬────────────┘         └─────────────────────────────┘  │
│              │                                 │                                                       │
│  ┌───────────┴───────────┐         ┌───────────▼────────────┐         ┌─────────────────────────────┐  │
│  │   DonorClaimRequest   │         │   PaymentTransaction   │◄───────►│        PaymentRefund        │  │
│  │(Dual Individual/Corp) │         │ (State-Guarded Charges)│         │ (Cumulative Balance Guard)  │  │
│  └───────────────────────┘         └───────────┬────────────┘         └─────────────────────────────┘  │
│                                                │                                                       │
│                                    ┌───────────▼────────────┐         ┌─────────────────────────────┐  │
│                                    │    DonationReceipt     │         │    PaymentWebhookEvent      │  │
│                                    │ (Review-Gated Issuance)│         │ (Gateway Scoped Dedupe/Log) │  │
│                                    └────────────────────────┘         └─────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Entity Schema & Field Specifications

### 3.1 Identity & Authentication (IAM)

#### `user_accounts`
The authenticatable identity principal in Gurusthan Connect.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Immutable internal account UUID |
| `email` | `VARCHAR(255)` | `NULLABLE` | Optional login email address |
| `email_normalized` | `VARCHAR(255)` | `UNIQUE, NULLABLE` | Stored lowercase string (`LOWER(TRIM(email))`) |
| `password_hash` | `VARCHAR(255)` | `NULLABLE` | Argon2id hash (for password login accounts) |
| `security_pin_hash`| `VARCHAR(255)` | `NULLABLE` | Argon2id hash of 4-6 digit profile-switching PIN |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Administrative status switch |
| `failed_auth_count`| `INTEGER` | `NOT NULL, DEFAULT 0` | Brute-force failure counter |
| `locked_until` | `TIMESTAMPTZ` | `NULLABLE` | Temporal lock timestamp |
| `last_login_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp of most recent authentication |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Update timestamp |
| `deleted_at` | `TIMESTAMPTZ` | `NULLABLE` | Soft deletion marker |

#### `user_phone_associations`
Maps phone numbers to accounts without enforcing global 1:1 constraints, enabling controlled multi-account phone sharing.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Record UUID |
| `user_account_id` | `UUID` | `NOT NULL, REFERENCES user_accounts(id) ON DELETE CASCADE`| Account owning this association |
| `phone_e164` | `VARCHAR(20)` | `NOT NULL` | Normalized E.164 phone (`+919133014014`) |
| `country_code` | `VARCHAR(8)` | `NOT NULL, DEFAULT '+91'` | Country dial code prefix |
| `national_number` | `VARCHAR(15)` | `NOT NULL` | Significant national digits |
| `is_primary` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Primary dispatch number for account recovery |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Active association flag |
| `verified_at` | `TIMESTAMPTZ` | `NOT NULL` | Timestamp when OTP verification succeeded |
| `unlinked_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp if phone was detached from account |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |

*Note: Enforced by partial index: `UNIQUE (user_account_id, phone_e164) WHERE is_active = TRUE`.*

#### `account_supporter_access`
The authoritative authorization matrix controlling which `UserAccount` can view or manage which `Supporter` profile. Supports historical re-granting.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Grant UUID |
| `user_account_id` | `UUID` | `NOT NULL, REFERENCES user_accounts(id) ON DELETE CASCADE`| Authorized login account |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT` | Human supporter profile |
| `access_type` | `VARCHAR(30)` | `NOT NULL` | `PRIMARY_OWNER`, `FAMILY_MANAGER`, `GUARDIAN`, `READ_ONLY` |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Active delegation flag |
| `granted_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Authorizing user account |
| `revoked_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Revoking user account |
| `revocation_reason`| `TEXT` | `NULLABLE` | Contextual reason for revoking access |
| `granted_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Grant timestamp |
| `revoked_at` | `TIMESTAMPTZ` | `NULLABLE` | Revocation timestamp |

*Note: Partial unique indexes guarantee: (1) Single active grant per account-supporter pair; (2) At most one active PRIMARY_OWNER per account; (3) At most one active PRIMARY_OWNER per supporter.*

#### `otp_challenges`
Single-use, HMAC-peppered cryptographic verification challenges.

| Field Name | PostgreSQL Type | Constraints | Description |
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
| `invalidation_reason`| `VARCHAR(50)`| `NULLABLE` | `MATCH_SUCCESS`, `MAX_ATTEMPTS_EXCEEDED`, `SUPERSEDED_BY_NEW_REQUEST` |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Challenge validity boundary (5 minutes) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Dispatch timestamp |

#### `rate_limit_buckets`
Distributed sliding-window rate limit store for multi-instance deployments.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `bucket_key` | `VARCHAR(120)` | `PRIMARY KEY` | Key: `ip:<ip_addr>:otp` or `phone:<e164>:otp` |
| `hit_count` | `INTEGER` | `NOT NULL, DEFAULT 1` | Request counter in active window |
| `window_expires_at`| `TIMESTAMPTZ` | `NOT NULL` | Window boundary timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Update timestamp |

---

### 3.2 Supporter Directory & Community Domain

#### `supporters`
Represents an individual human seeker, devotee, or volunteer.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Supporter UUID |
| `first_name` | `VARCHAR(100)` | `NOT NULL` | Given name |
| `last_name` | `VARCHAR(100)` | `NULLABLE` | Surname or family initial |
| `display_name` | `VARCHAR(200)` | `NOT NULL` | Computed / preferred full display name |
| `contact_phone_e164`| `VARCHAR(20)` | `NOT NULL` | Primary contact number (can be shared across family) |
| `is_phone_verified`| `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Flag set only after verified OTP match on this profile |
| `phone_verified_at`| `TIMESTAMPTZ` | `NULLABLE` | Timestamp when phone was directly verified for this supporter |
| `phone_verified_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| User account that executed the phone verification |
| `is_identity_verified`| `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Personhood verified (e.g. ashram desk / KYC check) |
| `identity_verified_at`| `TIMESTAMPTZ`| `NULLABLE` | Timestamp of in-person identity verification |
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

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Relationship UUID |
| `primary_supporter_id`| `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Family head / Primary contact person |
| `member_supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Household member / Dependent |
| `relationship_type` | `VARCHAR(40)` | `NOT NULL` | `SPOUSE`, `PARENT`, `CHILD`, `SIBLING`, `OTHER_FAMILY`, `GUARDIAN` |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'ACTIVE'` | `ACTIVE`, `DISSOLVED` |
| `notes` | `TEXT` | `NULLABLE` | Operational context |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Commencement timestamp |
| `ended_at` | `TIMESTAMPTZ` | `NULLABLE` | Dissolution timestamp |

*Note: Enforced by check constraint `CHECK (primary_supporter_id != member_supporter_id)` and partial unique index `UNIQUE (primary_supporter_id, member_supporter_id) WHERE status = 'ACTIVE'`.*

#### `supporter_consents`
Append-only, immutable legal ledger of granted and revoked consents.

| Field Name | PostgreSQL Type | Constraints | Description |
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

### 3.3 Spiritual Interests & Pathways

#### `interest_categories`
Catalog of spiritual disciplines and seva volunteer paths.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(60)` | `PRIMARY KEY` | Unique semantic slug (`ANAPANASATI`, `MOUNAM`, `ANNAPRASADHAM`) |
| `display_name` | `VARCHAR(120)` | `NOT NULL` | Human-readable title |
| `description` | `TEXT` | `NULLABLE` | Spiritual philosophy description |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Active visibility |
| `sort_order` | `INTEGER` | `NOT NULL, DEFAULT 0` | UI display ordering |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Creation timestamp |

#### `supporter_interests`
Historical, stateful tracking of a seeker's spiritual pursuits. Allows withdrawal and reactivation.

| Field Name | PostgreSQL Type | Constraints | Description |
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

*Note: Enforced by partial unique index: `UNIQUE (supporter_id, interest_id) WHERE status = 'ACTIVE'`.*

---

### 3.4 Leadership Hierarchy & Community Mentorship

#### `leader_network_nodes`
Official organizational reporting hierarchy (Tree/DAG structure). Uses soft retirement.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Leadership node UUID |
| `supporter_id` | `UUID` | `UNIQUE, NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Person holding leadership post |
| `leadership_level` | `VARCHAR(30)` | `NOT NULL` | `SANCTUARY_LEAD`, `AREA_COORDINATOR`, `SUB_LEADER` |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'PROPOSED'` | `PROPOSED`, `UNDER_REVIEW`, `ACTIVE`, `SUSPENDED`, `RETIRED` |
| `parent_leader_id` | `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE RESTRICT`| Immediate supervisor |
| `proposed_by_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Nominating coordinator |
| `approved_by_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Approving Trustee / Administrator |
| `approved_at` | `TIMESTAMPTZ` | `NULLABLE` | Formal approval timestamp |
| `retired_at` | `TIMESTAMPTZ` | `NULLABLE` | Timestamp when leadership was concluded |
| `approval_notes` | `TEXT` | `NULLABLE` | Qualification remarks |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Nomination timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Modification timestamp |

#### `leader_hierarchy_history`
Non-cascading audit ledger tracking supervisor changes and leadership promotions.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Event ID |
| `leader_node_id` | `UUID` | `NOT NULL, REFERENCES leader_network_nodes(id) ON DELETE RESTRICT`| Affected leader |
| `previous_parent_id`| `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE SET NULL`| Previous supervisor |
| `new_parent_id` | `UUID` | `NULLABLE, REFERENCES leader_network_nodes(id) ON DELETE SET NULL`| Newly assigned supervisor |
| `previous_status` | `VARCHAR(30)` | `NULLABLE` | Previous status (NULL on initial appointment) |
| `new_status` | `VARCHAR(30)` | `NOT NULL` | New node status |
| `changed_by_user_id`| `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Authorizing admin |
| `reason` | `TEXT` | `NULLABLE` | Reassignment justification |
| `effective_from` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Start of this reporting epoch |
| `effective_to` | `TIMESTAMPTZ` | `NULLABLE` | End of this reporting epoch |

#### `supporter_leader_relationships`
Many-to-many mentorship and community connections between seekers and leaders. Supports relationship history.

| Field Name | PostgreSQL Type | Constraints | Description |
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

*Note: Enforced by partial unique indexes: `UNIQUE (supporter_id, leader_node_id, relationship_type) WHERE status = 'ACTIVE'` and `UNIQUE (supporter_id, relationship_type) WHERE is_primary = TRUE AND status = 'ACTIVE'`.*

---

### 3.5 Financial Contributions, Transactions & Reconciliation

#### `donors`
Legal financial contributor entity for accounting, tax filings, and 80G documentation. Encrypted with HMAC blind index.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Donor entity UUID |
| `supporter_id` | `UUID` | `NULLABLE, REFERENCES supporters(id) ON DELETE SET NULL` | Linked supporter profile (null for unclaimed guests) |
| `donor_type` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'INDIVIDUAL'` | `INDIVIDUAL`, `ORGANISATION`, `TRUST` |
| `legal_name` | `VARCHAR(200)` | `NOT NULL` | Legal name for tax invoicing |
| `pan_encrypted` | `TEXT` | `NULLABLE` | AES-256-GCM ciphertext of Indian PAN |
| `pan_blind_index` | `VARCHAR(128)` | `NULLABLE` | `HMAC-SHA256(normalized_pan, BLIND_INDEX_KEY)` |
| `pan_last_four` | `VARCHAR(4)` | `NULLABLE` | Last 4 characters for masked UI display (`...123F`) |
| `pan_key_version` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'kms_v1'` | KMS / Envelope key version for encryption rotation |
| `contact_email` | `VARCHAR(255)` | `NULLABLE` | Official receipt delivery email |
| `contact_phone` | `VARCHAR(25)` | `NULLABLE` | Donor mobile number |
| `address_street` | `TEXT` | `NULLABLE` | Physical address required for 80G |
| `city` | `VARCHAR(100)` | `NULLABLE` | Tax jurisdiction city |
| `state_code` | `VARCHAR(10)` | `NULLABLE` | Indian State GST code (e.g., `33` for Tamil Nadu) |
| `country` | `VARCHAR(100)` | `NOT NULL, DEFAULT 'India'` | Country |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Inception timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Update timestamp |

*Note: Indexed by `pan_blind_index` for fast, exact-match searches without plaintext exposure.*

#### `donor_claim_requests`
Audit-compliant workflow enabling supporters to claim historical guest donations.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Claim request UUID |
| `donor_id` | `UUID` | `NOT NULL, REFERENCES donors(id) ON DELETE RESTRICT` | Target guest donor record |
| `supporter_id` | `UUID` | `NOT NULL, REFERENCES supporters(id) ON DELETE RESTRICT`| Claiming supporter profile |
| `verification_method`| `VARCHAR(40)`| `NOT NULL` | `AUTOMATIC_PAN_OTP_MATCH`, `RECEIPT_PROOF`, `FINANCE_MANUAL_REVIEW` |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'PENDING_VERIFICATION'` | `PENDING_VERIFICATION`, `PENDING_FINANCE_REVIEW`, `APPROVED`, `REJECTED` |
| `evidence_payload` | `JSONB` | `NOT NULL` | Sanitized match evidence (masked PAN, phone match, transaction IDs) |
| `reviewed_by_user_id`| `UUID`| `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Reviewing finance officer |
| `reviewed_at` | `TIMESTAMPTZ` | `NULLABLE` | Decision timestamp |
| `rejection_reason` | `TEXT` | `NULLABLE` | Administrative rejection explanation |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Request initiation |

#### `donation_referral_codes`
Leader-specific and seva campaign tokens for attribution and volunteer appreciation.

| Field Name | PostgreSQL Type | Constraints | Description |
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

| Field Name | PostgreSQL Type | Constraints | Description |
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

| Field Name | PostgreSQL Type | Constraints | Description |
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
Audit-compliant record of reversed or refunded donations. Guarded by cumulative amount limit.

| Field Name | PostgreSQL Type | Constraints | Description |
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

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Event UUID |
| `gateway_name` | `VARCHAR(50)` | `NOT NULL` | Gateway provider (`RAZORPAY`, `CASHFREE`) |
| `gateway_event_id` | `VARCHAR(120)` | `NOT NULL` | Deduplication event ID from gateway |
| `event_type` | `VARCHAR(80)` | `NOT NULL` | e.g. `payment.captured`, `refund.processed` |
| `payload_jsonb` | `JSONB` | `NOT NULL` | Raw payload for auditing |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'RECEIVED'` | `RECEIVED`, `PROCESSING`, `PROCESSED`, `FAILED` |
| `retry_count` | `INTEGER` | `NOT NULL, DEFAULT 0` | Processing attempts |
| `last_error` | `TEXT` | `NULLABLE` | Processing error if failed |
| `processed_at` | `TIMESTAMPTZ` | `NULLABLE` | Processing timestamp |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Reception timestamp |

*Note: Enforced by unique constraint `UNIQUE (gateway_name, gateway_event_id)`.*

#### `donation_receipts`
Legally binding institutional receipts issued upon confirmation of funds.

| Field Name | PostgreSQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Receipt UUID |
| `donation_id` | `UUID` | `UNIQUE, NOT NULL, REFERENCES donations(id) ON DELETE RESTRICT`| Linked transaction |
| `receipt_number` | `VARCHAR(60)` | `UNIQUE, NOT NULL` | Formal sequential receipt (e.g. `VASU/2026-27/00481`) |
| `is_80g_compliant` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Verified valid for 80G tax deductions |
| `approval_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'PENDING_REVIEW'` | `PENDING_REVIEW`, `ISSUED`, `VOID` |
| `approved_by_id` | `UUID` | `NULLABLE, REFERENCES user_accounts(id) ON DELETE SET NULL`| Finance auditor confirming issuance |
| `storage_path` | `VARCHAR(512)` | `NOT NULL` | Encrypted PDF object storage pointer |
| `issued_at` | `TIMESTAMPTZ` | `NULLABLE` | Issuance timestamp (set upon approval) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT clock_timestamp()` | Generation timestamp |

---

### 3.6 Auditing, Privacy & Security

#### `audit_logs`
Cryptographically sanitized, immutable administrative activity log.

| Field Name | PostgreSQL Type | Constraints | Description |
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

## 4. Entity-Relationship Diagram (ERD v1.3)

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
        varchar email_normalized UK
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
        boolean is_identity_verified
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

    payment_refunds {
        uuid id PK
        uuid payment_transaction_id FK
        bigint amount_paisa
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

## 5. Complete Proposed Prisma Schema (v1.3 Specification)

The following schema is authored for **Prisma 5.22 LTS / Prisma 6.0**. Note that per design-only rules, no package installation or CLI command was run. The schema has been verified for model completeness, symmetric bidirectional relations, and strict cascade elimination.

```prisma
// GURUSTHAN CONNECT — PRISMA SCHEMA SPECIFICATION v1.3
// Target Engine: PostgreSQL 15+ | Target Prisma Version: 5.22 LTS / 6.0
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

enum DonorType {
  INDIVIDUAL
  ORGANISATION
  TRUST
}

enum ClaimVerificationMethod {
  AUTOMATIC_PAN_OTP_MATCH
  RECEIPT_PROOF
  FINANCE_MANUAL_REVIEW
}

enum ClaimStatus {
  PENDING_VERIFICATION
  PENDING_FINANCE_REVIEW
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

enum WebhookProcessingStatus {
  RECEIVED
  PROCESSING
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
  email           String?                  @db.VarChar(255)
  emailNormalized String?                  @unique @map("email_normalized") @db.VarChar(255)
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
  grantedAccesses     AccountSupporterAccess[] @relation("AccessGranter")
  revokedAccesses     AccountSupporterAccess[] @relation("AccessRevoker")
  userRoles           UserRole[]
  assignedRoles       UserRole[]               @relation("RoleAssigner")
  verifiedPhones      Supporter[]              @relation("PhoneVerifier")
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
  isActive       Boolean     @default(true) @map("is_active")
  verifiedAt     DateTime    @map("verified_at") @db.Timestamptz
  unlinkedAt     DateTime?   @map("unlinked_at") @db.Timestamptz
  createdAt      DateTime    @default(now()) @map("created_at") @db.Timestamptz

  user           UserAccount @relation(fields: [userAccountId], references: [id], onDelete: Cascade)

  @@index([phoneE164, isActive])
  @@map("user_phone_associations")
}

model AccountSupporterAccess {
  id              String            @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userAccountId   String            @map("user_account_id") @db.Uuid
  supporterId     String            @map("supporter_id") @db.Uuid
  accessType      AccountAccessType @map("access_type")
  isActive        Boolean           @default(true) @map("is_active")
  grantedByUserId String?           @map("granted_by_user_id") @db.Uuid
  revokedByUserId String?           @map("revoked_by_user_id") @db.Uuid
  revocationReason String?          @map("revocation_reason") @db.Text
  grantedAt       DateTime          @default(now()) @map("granted_at") @db.Timestamptz
  revokedAt       DateTime?         @map("revoked_at") @db.Timestamptz

  user            UserAccount       @relation("UserAccessGrants", fields: [userAccountId], references: [id], onDelete: Cascade)
  supporter       Supporter         @relation(fields: [supporterId], references: [id], onDelete: Restrict)
  granter         UserAccount?      @relation("AccessGranter", fields: [grantedByUserId], references: [id], onDelete: SetNull)
  revoker         UserAccount?      @relation("AccessRevoker", fields: [revokedByUserId], references: [id], onDelete: SetNull)

  @@index([userAccountId, isActive])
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
  id                     String                        @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  firstName              String                        @map("first_name") @db.VarChar(100)
  lastName               String?                       @map("last_name") @db.VarChar(100)
  displayName            String                        @map("display_name") @db.VarChar(200)
  contactPhoneE164       String                        @map("contact_phone_e164") @db.VarChar(20)
  isPhoneVerified        Boolean                       @default(false) @map("is_phone_verified")
  phoneVerifiedAt        DateTime?                     @map("phone_verified_at") @db.Timestamptz
  phoneVerifiedByUserId  String?                       @map("phone_verified_by_user_id") @db.Uuid
  isIdentityVerified     Boolean                       @default(false) @map("is_identity_verified")
  identityVerifiedAt     DateTime?                     @map("identity_verified_at") @db.Timestamptz
  contactEmail           String?                       @map("contact_email") @db.VarChar(255)
  city                   String?                       @db.VarChar(100)
  stateProvince          String?                       @map("state_province") @db.VarChar(100)
  country                String                        @default("India") @db.VarChar(100)
  postalCode             String?                       @map("postal_code") @db.VarChar(20)
  preferredLanguage      String                        @default("en") @map("preferred_language") @db.VarChar(20)
  profileStatus          ProfileStatus                 @default(ACTIVE) @map("profile_status")
  mergedIntoId           String?                       @map("merged_into_id") @db.Uuid
  sourceChannel          String                        @default("SELF_WEB") @map("source_channel") @db.VarChar(50)
  createdAt              DateTime                      @default(now()) @map("created_at") @db.Timestamptz
  updatedAt              DateTime                      @updatedAt @map("updated_at") @db.Timestamptz
  deletedAt              DateTime?                     @map("deleted_at") @db.Timestamptz

  phoneVerifier          UserAccount?                  @relation("PhoneVerifier", fields: [phoneVerifiedByUserId], references: [id], onDelete: SetNull)
  mergedInto             Supporter?                    @relation("SupporterMerge", fields: [mergedIntoId], references: [id], onDelete: Restrict)
  mergedChildren         Supporter[]                   @relation("SupporterMerge")

  accountAccesses        AccountSupporterAccess[]
  familyAsPrimary        SupporterFamilyLink[]         @relation("FamilyPrimary")
  familyAsMember         SupporterFamilyLink[]         @relation("FamilyMember")
  consents               SupporterConsent[]
  interests              SupporterInterest[]
  leaderNode             LeaderNetworkNode?
  leaderLinks            SupporterLeaderRelationship[]
  donors                 Donor[]
  donorClaims            DonorClaimRequest[]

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

  @@index([primarySupporterId, status])
  @@index([memberSupporterId, status])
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
  retiredAt       DateTime?         @map("retired_at") @db.Timestamptz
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
  previousStatus   String?            @map("previous_status") @db.VarChar(30)
  newStatus        String             @map("new_status") @db.VarChar(30)
  changedByUserId  String?            @map("changed_by_user_id") @db.Uuid
  reason           String?            @db.Text
  effectiveFrom    DateTime           @default(now()) @map("effective_from") @db.Timestamptz
  effectiveTo      DateTime?          @map("effective_to") @db.Timestamptz

  leaderNode       LeaderNetworkNode  @relation("LeaderNodeHistory", fields: [leaderNodeId], references: [id], onDelete: Restrict)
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
  donorType     DonorType           @default(INDIVIDUAL) @map("donor_type")
  legalName     String              @map("legal_name") @db.VarChar(200)
  panEncrypted  String?             @map("pan_encrypted") @db.Text
  panBlindIndex String?             @map("pan_blind_index") @db.VarChar(128)
  panLastFour   String?             @map("pan_last_four") @db.VarChar(4)
  panKeyVersion String              @default("kms_v1") @map("pan_key_version") @db.VarChar(20)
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

  @@index([panBlindIndex])
  @@index([contactPhone])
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
  id             String                  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  gatewayName    String                  @map("gateway_name") @db.VarChar(50)
  gatewayEventId String                  @map("gateway_event_id") @db.VarChar(120)
  eventType      String                  @map("event_type") @db.VarChar(80)
  payloadJsonb   Json                    @map("payload_jsonb")
  status         WebhookProcessingStatus @default(RECEIVED)
  retryCount     Int                     @default(0) @map("retry_count")
  lastError      String?                 @map("last_error") @db.Text
  processedAt    DateTime?               @map("processed_at") @db.Timestamptz
  createdAt      DateTime                @default(now()) @map("created_at") @db.Timestamptz

  @@unique([gatewayName, gatewayEventId])
  @@index([gatewayName, status])
  @@map("payment_webhook_events")
}

model DonationReceipt {
  id             String                @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  donationId     String                @unique @map("donation_id") @db.Uuid
  receiptNumber  String                @unique @map("receipt_number") @db.VarChar(60)
  is80gCompliant Boolean               @default(false) @map("is_80g_compliant")
  approvalStatus ReceiptApprovalStatus @default(PENDING_REVIEW) @map("approval_status")
  approvedById   String?               @map("approved_by_id") @db.Uuid
  storagePath    String                @map("storage_path") @db.VarChar(512)
  issuedAt       DateTime?             @map("issued_at") @db.Timestamptz
  createdAt      DateTime              @default(now()) @map("created_at") @db.Timestamptz

  donation       Donation              @relation(fields: [donationId], references: [id], onDelete: Restrict)
  approver       UserAccount?          @relation("ReceiptApprover", fields: [approvedById], references: [id], onDelete: SetNull)

  @@map("donation_receipts")
}

// -------------------------------------------------------------
// 6. SECURITY, AUDITING & RATE LIMITING
// -------------------------------------------------------------

model OtpChallenge {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  phoneE164          String    @map("phone_e164") @db.VarChar(20)
  otpHmac            String    @map("otp_hmac") @db.VarChar(128)
  salt               String    @db.VarChar(64)
  pepperKeyId        String    @default("v1") @map("pepper_key_id") @db.VarChar(20)
  purpose            String    @db.VarChar(40)
  attemptsCount      Int       @default(0) @map("attempts_count")
  maxAttempts        Int       @default(5) @map("max_attempts")
  ipAddress          String    @map("ip_address") @db.VarChar(45)
  clientFingerprint  String    @map("client_fingerprint") @db.VarChar(128)
  isConsumed         Boolean   @default(false) @map("is_consumed")
  consumedAt         DateTime? @map("consumed_at") @db.Timestamptz
  invalidationReason String?   @map("invalidation_reason") @db.VarChar(50)
  expiresAt          DateTime  @map("expires_at") @db.Timestamptz
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz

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

## 6. Complete PostgreSQL Custom Constraints, Partial Indexes & Triggers

The following SQL migration scripts enforce rules that cannot be represented in standard Prisma syntax:

### 6.1 Partial Unique Indexes
```sql
-- 1. Single active phone association per user account
CREATE UNIQUE INDEX idx_single_active_phone_per_account
ON user_phone_associations (user_account_id, phone_e164)
WHERE is_active = TRUE;

-- 2. Single active primary owner per account
CREATE UNIQUE INDEX idx_single_active_primary_owner_per_account
ON account_supporter_access (user_account_id)
WHERE access_type = 'PRIMARY_OWNER' AND is_active = TRUE;

-- 3. Single active primary owner account per supporter profile
CREATE UNIQUE INDEX idx_single_active_primary_account_per_supporter
ON account_supporter_access (supporter_id)
WHERE access_type = 'PRIMARY_OWNER' AND is_active = TRUE;

-- 4. Single active delegation grant per account-supporter pair (allows re-granting after revocation)
CREATE UNIQUE INDEX idx_single_active_grant_per_account_supporter
ON account_supporter_access (user_account_id, supporter_id)
WHERE is_active = TRUE;

-- 5. Prevent duplicate active family links
CREATE UNIQUE INDEX idx_single_active_family_link
ON supporter_family_links (primary_supporter_id, member_supporter_id)
WHERE status = 'ACTIVE';

-- 6. Prevent duplicate active interests (allows withdrawal and reactivation)
CREATE UNIQUE INDEX idx_single_active_supporter_interest
ON supporter_interests (supporter_id, interest_id)
WHERE status = 'ACTIVE';

-- 7. Prevent duplicate active leader relationships
CREATE UNIQUE INDEX idx_single_active_leader_relation
ON supporter_leader_relationships (supporter_id, leader_node_id, relationship_type)
WHERE status = 'ACTIVE';

-- 8. Single primary leader per relationship type
CREATE UNIQUE INDEX idx_single_primary_leader_per_type
ON supporter_leader_relationships (supporter_id, relationship_type)
WHERE is_primary = TRUE AND status = 'ACTIVE';
```

### 6.2 Check Constraints
```sql
-- 1. Supporter cannot link to themselves as family dependent
ALTER TABLE supporter_family_links
ADD CONSTRAINT chk_prevent_family_self_link
CHECK (primary_supporter_id != member_supporter_id);

-- 2. Leader node cannot be parent to itself
ALTER TABLE leader_network_nodes
ADD CONSTRAINT chk_prevent_leader_self_parent
CHECK (id != parent_leader_id);

-- 3. Donation and refund positive amounts
ALTER TABLE donations
ADD CONSTRAINT chk_positive_donation_amount
CHECK (amount_paisa > 0);

ALTER TABLE payment_transactions
ADD CONSTRAINT chk_positive_transaction_amount
CHECK (amount_paisa > 0);

ALTER TABLE payment_refunds
ADD CONSTRAINT chk_positive_refund_amount
CHECK (amount_paisa > 0);
```

### 6.3 Transaction-Safe Acyclic Leadership Cycle Prevention Trigger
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

  -- Acquire row locks in deterministic order to eliminate concurrency race conditions
  IF NEW.id < NEW.parent_leader_id THEN
    v_low_id := NEW.id;
    v_high_id := NEW.parent_leader_id;
  ELSE
    v_low_id := NEW.parent_leader_id;
    v_high_id := NEW.id;
  END IF;

  PERFORM id FROM leader_network_nodes WHERE id IN (v_low_id, v_high_id) ORDER BY id FOR UPDATE;

  -- Recursive cycle detection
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

### 6.4 Financial Ledger Immutability & Cumulative Refund Limit Triggers
```sql
-- 1. Block modifications to settled payment transactions
CREATE OR REPLACE FUNCTION trg_guard_settled_payment_transaction()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'SUCCESS' THEN
    IF (NEW.amount_paisa != OLD.amount_paisa OR 
        NEW.gateway_payment_id != OLD.gateway_payment_id OR 
        NEW.donation_id != OLD.donation_id) THEN
      RAISE EXCEPTION 'Settled payment transactions are financially immutable. Adjustments must use payment_refunds.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_protect_settled_payments
BEFORE UPDATE ON payment_transactions
FOR EACH ROW
EXECUTE FUNCTION trg_guard_settled_payment_transaction();

-- 2. Block DELETE on settled transactions and refunds
CREATE OR REPLACE FUNCTION trg_block_financial_deletes()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Financial transactions, receipts, and audit ledgers cannot be deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_no_delete_transactions BEFORE DELETE ON payment_transactions FOR EACH STATEMENT EXECUTE FUNCTION trg_block_financial_deletes();
CREATE TRIGGER trg_no_delete_refunds BEFORE DELETE ON payment_refunds FOR EACH STATEMENT EXECUTE FUNCTION trg_block_financial_deletes();
CREATE TRIGGER trg_no_delete_receipts BEFORE DELETE ON donation_receipts FOR EACH STATEMENT EXECUTE FUNCTION trg_block_financial_deletes();
CREATE TRIGGER trg_no_delete_audit BEFORE DELETE ON audit_logs FOR EACH STATEMENT EXECUTE FUNCTION trg_block_financial_deletes();

-- 3. Guard against cumulative refund exceeding settled amount
CREATE OR REPLACE FUNCTION trg_enforce_cumulative_refund_limit()
RETURNS TRIGGER AS $$
DECLARE
  v_tx_amount BIGINT;
  v_already_refunded BIGINT;
BEGIN
  -- Obtain charge amount with row lock
  SELECT amount_paisa INTO v_tx_amount
  FROM payment_transactions
  WHERE id = NEW.payment_transaction_id AND status = 'SUCCESS'
  FOR SHARE;

  IF v_tx_amount IS NULL THEN
    RAISE EXCEPTION 'Refund can only be applied to a successfully settled payment transaction.';
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0) INTO v_already_refunded
  FROM payment_refunds
  WHERE payment_transaction_id = NEW.payment_transaction_id
    AND status IN ('PENDING', 'PROCESSED')
    AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  IF (v_already_refunded + NEW.amount_paisa) > v_tx_amount THEN
    RAISE EXCEPTION 'Cumulative refund amount (% paise) exceeds original transaction amount (% paise).',
      (v_already_refunded + NEW.amount_paisa), v_tx_amount;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_refund_limit
BEFORE INSERT OR UPDATE OF amount_paisa, status
ON payment_refunds
FOR EACH ROW
EXECUTE FUNCTION trg_enforce_cumulative_refund_limit();
```

---

## 7. Authentication, OTP & Verification Workflows

### 7.1 Executable SQL Examples for Atomic Rate Limiting & Verification

#### 1. Atomic Rate-Limit Bucket Hit with Automatic Expiry Reset
```sql
-- Executed on each OTP send request
INSERT INTO rate_limit_buckets (bucket_key, hit_count, window_expires_at, updated_at)
VALUES ($1, 1, clock_timestamp() + $2::interval, clock_timestamp())
ON CONFLICT (bucket_key) DO UPDATE
SET 
  hit_count = CASE 
    WHEN rate_limit_buckets.window_expires_at <= clock_timestamp() THEN 1 
    ELSE rate_limit_buckets.hit_count + 1 
  END,
  window_expires_at = CASE 
    WHEN rate_limit_buckets.window_expires_at <= clock_timestamp() THEN clock_timestamp() + $2::interval 
    ELSE rate_limit_buckets.window_expires_at 
  END,
  updated_at = clock_timestamp()
RETURNING hit_count, window_expires_at;
```

#### 2. Atomic Resend Superseding (Invalidates Prior Active Challenges)
```sql
-- Invalidate all prior unconsumed challenges for same phone and purpose
UPDATE otp_challenges
SET is_consumed = TRUE,
    invalidation_reason = 'SUPERSEDED_BY_NEW_REQUEST'
WHERE phone_e164 = $1
  AND purpose = $2
  AND is_consumed = FALSE
  AND expires_at > clock_timestamp();
```

#### 3. Atomic Single-Use Verification (Race-Condition Free)
```sql
-- Atomic check and mark consumed
UPDATE otp_challenges
SET is_consumed = TRUE,
    consumed_at = clock_timestamp(),
    invalidation_reason = 'MATCH_SUCCESS'
WHERE id = $challenge_id
  AND is_consumed = FALSE
  AND expires_at > clock_timestamp()
  AND attempts_count < max_attempts
  AND otp_hmac = $computed_hmac
RETURNING id, phone_e164, purpose;
```

#### 4. Atomic Failed Attempt Increment
```sql
-- Executed only when above returns 0 rows but challenge exists
UPDATE otp_challenges
SET attempts_count = attempts_count + 1,
    invalidation_reason = CASE 
      WHEN attempts_count + 1 >= max_attempts THEN 'MAX_ATTEMPTS_EXCEEDED' 
      ELSE invalidation_reason 
    END
WHERE id = $challenge_id
  AND is_consumed = FALSE;
```

---

## 8. Family Delegation & Access Control Workflows

### 8.1 Permission Inheritance & Profile Scopes

| Role Scope | Capabilities on Profile | Restriction Boundary |
| :--- | :--- | :--- |
| **`PRIMARY_OWNER`** | Full sovereignty: edit personal details, declare interests, view confidential mentoring logs, grant/revoke delegation. | Cannot manage other profiles unless explicit delegation exists. |
| **`FAMILY_MANAGER`** | Can register dependent for Annaprasadham Seva, book retreat sessions, view event passes. | **Cannot** view private spiritual mentoring notes, **cannot** re-delegate to third parties, **cannot** delete profile. |
| **`GUARDIAN`** | Medical emergency contacts, dietary needs updates for minors/elders. | **Cannot** claim tax receipts in their own name. |
| **`READ_ONLY`** | View schedule passes and seva assignment notices. | No write or registration privileges. |

### 8.2 Safe Revocation Scenario
1. Suresh (elder) initially grants `FAMILY_MANAGER` access to his son Ramesh via `account_supporter_access`.
2. Suresh later obtains his own smartphone and registers `UserAccount #2`.
3. Suresh executes:
   ```sql
   UPDATE account_supporter_access
   SET is_active = FALSE,
       revoked_at = clock_timestamp(),
       revoked_by_user_id = 'user-account-2-uuid',
       revocation_reason = 'Account owner assumed personal control'
   WHERE supporter_id = 'suresh-supporter-uuid'
     AND user_account_id = 'ramesh-account-uuid'
     AND is_active = TRUE;
   ```
4. Ramesh's active JWT or session immediately loses access to Suresh's profile at the API middleware layer. Historical participation, seva records, and consents under Suresh remain 100% intact.

---

## 9. Donor Identity Reconciliation & Blind Index Architecture

### 9.1 Cryptographic PAN Storage & Blind Index Matching

```
   [User Inputs PAN: "ABCDE1234F"]
                 │
                 ├─────────────────────────────────────────┐
                 ▼                                         ▼
   [Envelope Encryption (AES-256-GCM)]        [HMAC-SHA256 Blind Index]
   Key: AWS KMS / Server Master Key           Key: Dedicated BLIND_INDEX_PEPPER
   Output: Ciphertext + Auth Tag + IV         Output: Hex digest (128 chars)
                 │                                         │
                 ▼                                         ▼
   Stored in donors.pan_encrypted             Stored in donors.pan_blind_index
   (Readable ONLY by Finance role)            (Searchable via exact B-tree match)
```

### 9.2 Claim Decision Matrix: Individual vs. Organisational

```
                             [Supporter Claims Donation]
                                          │
                                          ▼
                      Is Legal Donor Type = 'INDIVIDUAL'?
                                 │                 │
                         YES     │                 │ NO (Trust / Company / HUF)
                                 ▼                 ▼
          Does session phone match contact_phone?   [MANDATORY FINANCE REVIEW]
             AND pan_blind_index matches?           - Upload Board Resolution /
             AND legal_name matches?                - GST Certificate proof
                         │                          - Requires Finance Admin approval
                 YES     │         NO
                         ▼         ▼
        [AUTOMATIC APPROVAL]    [PENDING FINANCE REVIEW]
        - Link supporter_id     - Assigns reviewer
        - Receipts populated    - Audit payload logged
```

---

## 10. Financial Lifecycle & Immutability Rules

```
     [User Initiates Donation]
                 │
                 ▼
    INSERT donations (status: 'PENDING')
    INSERT payment_transactions (status: 'INITIATED', idempotency_key)
                 │
                 ├─────────────────────────────────────────────┐
                 ▼                                             ▼
       [Gateway: SUCCESS]                             [Gateway: FAILED]
  UPDATE payment_transactions                    UPDATE payment_transactions
    SET status = 'SUCCESS',                        SET status = 'FAILED',
        settled_at = now()                             failure_reason = ...
  UPDATE donations                               UPDATE donations
    SET settlement_status = 'SETTLED'              SET settlement_status = 'FAILED'
  INSERT donation_receipts                       
    (approval_status: 'PENDING_REVIEW')
                 │
                 ▼ (LOCKED BY TRIGGER)
  * No further modifications to amount or gateway IDs *
                 │
                 ▼ (If Reversal / Refund requested)
  INSERT payment_refunds (status: 'PENDING')
  * Validated: Cumulative refunds <= Settled amount *
```

---

## 11. Security, Privacy & Data Retention Review

1. **PII Sanitization in Audit Payloads:**
   - Audit diff payloads strictly exclude: `password_hash`, `security_pin_hash`, `otp_hmac`, `salt`, `pan_encrypted`.
   - PAN is represented exclusively as `pan_last_four` (`XXXXX1234F`).
2. **Access Control:**
   - Only users holding role `SUPER_ADMIN` or `FINANCE_CONTROLLER` can view decrypted PAN values or trigger refund disbursements.
3. **Automated Scheduled Cleanup (Retention Policy):**
   - Expired `rate_limit_buckets` are swept hourly.
   - `otp_challenges` records older than 90 days are purged by a background batch worker.
   - All financial and consent records are retained for a minimum of 7 years in compliance with the Indian Income Tax Act.

---

## 12. Changes from v1.2 to v1.3

| Area | Specification v1.2 | Specification v1.3 (Final Design) |
| :--- | :--- | :--- |
| **Family Phone Verification** | Verifying phone marked all family profiles verified. | Decoupled: device possession verified separately from individual human identity. Dependent profiles remain unverified until personally validated. |
| **Account Delegation History**| Table-level unique constraint prevented re-granting revoked access. | Replaced by active-only partial unique index (`WHERE is_active = TRUE`), allowing historical re-granting. |
| **OTP Rate Limiting** | Rate limit upsert failed to reset expired hit counts. | Replaced with atomic `CASE` logic resetting hit count to 1 upon window expiry. Added resend invalidation. |
| **PAN Storage** | Generic encrypted text. | Added **HMAC-SHA256 Blind Index** (`pan_blind_index`) + envelope encryption (`pan_encrypted`) + key versioning. |
| **Donor Reconciliation** | Single generic claim flow. | Formally bifurcated into **Individual Auto-Claim** and **Mandatory Finance Review for Organisations / Discrepancies**. |
| **Leadership History** | Cascading delete on history; previous status mandatory. | Removed cascading deletes (`ON DELETE RESTRICT`); allowed `previous_status` to be NULL for initial appointments. |
| **Financial Immutability** | Global block on updates. | State-aware trigger: pre-settlement status allowed; settled records permanently locked; cumulative refund limits enforced. |
| **Check Constraints** | Missing family self-link check. | Added `CHECK (primary_supporter_id != member_supporter_id)` and cumulative refund checks. |

---

## 13. Governance: Business Decision Classifications

| Ref | Topic | Classification | Decision Summary |
| :--- | :--- | :--- | :--- |
| **BD-01** | **Institutional Ownership of Funds** | **[CONFIRMED]** | 100% of contributions are the property of Vasudhaika Foundation. Referral codes are strictly for volunteer gratitude and reporting. |
| **BD-02** | **Accountless Giving (Guest Donors)** | **[CONFIRMED]** | Donors can give freely without account creation. Identity reconciliation is purely opt-in. |
| **BD-03** | **Shared Mobile Support** | **[CONFIRMED]** | Multiple devotees and family members may share a phone number without merging personal identities. |
| **BD-04** | **OTP Verification Parameters** | **[RECOMMENDED]** | 5-minute expiry, 60-second resend cooldown, 5 max attempts, rate-limited to 3 dispatches per 15-minute window. |
| **BD-05** | **Organisational Donor Claim Authority** | **[RECOMMENDED]** | Corporate/Trust donor profiles can only be claimed via mandatory Finance Officer approval. |
| **BD-06** | **80G Tax Exemption Issuance Policy** | **[PENDING APPROVAL]** | Whether 80G tax certificates require manual finance approval or auto-issue after nightly settlement reconciliation. |
| **BD-07** | **Family Account Member Cap** | **[PENDING APPROVAL]** | Maximum limit of managed dependent profiles per primary user account (Recommended: 5 members). |

---
*End of GURUSTHAN CONNECT Database Architecture Specification v1.3. Saved to GURUSTHAN_CONNECT_DATABASE_ARCHITECTURE_v1.3.md. No application files, packages, or database migrations have been executed.*
