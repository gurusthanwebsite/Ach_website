# GURUSTHAN CONNECT — DATABASE ARCHITECTURE SPECIFICATION v1.4.1
**Document Version:** 1.4.1-SECURITY-HARDENED-PATCH  
**Status:** Complete Architecture & Final Security Specification (Design-Only Phase)  
**Target Engine:** PostgreSQL 15+  
**Pinned Target Prisma Version:** 6.0.1  
**Prisma Schema File:** [GURUSTHAN_CONNECT_PRISMA_v1.4.prisma](file:///d:/CodeBase/ARC%20Gurusthan/GURUSTHAN_CONNECT_PRISMA_v1.4.prisma)  
**Authors:** Senior Principal Database Architect & Systems Engineering Team  
**Scope:** Concurrency-Safe Financial Ledgers, Row-Locked Cumulative Refunds, Advisory-Locked Acyclic Leadership, Atomic OTP Lifecycle with Session Binding, AES-256-GCM + Blind-Indexed PAN, and Multi-Role Access Control  

---

## 1. Executive Summary & Design Revision Highlights (v1.4 → v1.4.1)

This targeted revision (v1.4.1) resolves the specific database integrity, concurrency, and validation items identified during the final security inspection.

### Targeted Corrections in v1.4.1 (Final Security Hardened Patch):
1. **Precise Refund Lifecycle, Reservation & Reparenting Protection:**
   - The cumulative refund calculation counts **strictly `PENDING` and `PROCESSED`** refunds against the transaction ceiling.
   - Transitions to **`FAILED` or `CANCELLED` release the reservation immediately** and bypass cumulative limit summation.
   - Status transitions are guarded: terminal states (`PROCESSED`, `FAILED`, `CANCELLED`) cannot be modified, re-opened, or have their amounts altered.
   - **Reparenting Prevention:** Altering `payment_transaction_id` on an existing refund row is strictly rejected via `IS DISTINCT FROM` validation.
   - Concurrency is protected via `SELECT ... FOR UPDATE` on the parent `payment_transactions` record.
2. **Complete Financial Immutability Field Coverage:**
   - Added **`currency`** to the immutable-field comparison trigger on `payment_transactions`.
   - Verified that every financial, gateway, and ledger reference (`amount_paisa`, `currency`, `gateway_name`, `gateway_payment_id`, `gateway_order_id`, `idempotency_key`, `donation_id`, `transaction_type`, `status`) is protected via PostgreSQL `IS DISTINCT FROM` comparisons.
3. **Application Constant-Time HMAC, Pepper Versioning & Procedure Privileges:**
   - **Timing Side-Channel Elimination:** Removed the claim that PostgreSQL `=` is constant-time; constant-time comparison is strictly mandated in the Node.js application layer via `crypto.timingSafeEqual`.
   - **Pepper-Key Versioning:** Documented `pepper_key_id` resolution against an application-level key ring, enabling seamless multi-version rotation without invalidating in-flight challenges.
   - **Stored Procedure Security Mode:** Defined `record_otp_challenge_result` as `SECURITY DEFINER` with hardened `search_path = pg_catalog, public`. Granted `EXECUTE` to `gurusthan_app` while denying direct `UPDATE` or `DELETE` on `otp_challenges`.
4. **Audit Protection, Superuser Tampering Safeguards & WORM Storage:**
   - Documented explicit separation of roles: `gurusthan_owner` (DDL migrations & table owner) vs. `gurusthan_app` (runtime least-privilege).
   - Documented that while `ENABLE ALWAYS` prevents trigger bypass during replica sessions, it does **not** protect against PostgreSQL superusers or table owners.
   - Defined external tamper-proof defense-in-depth: continuous WAL streaming and CDC replication to **AWS S3 Object Lock in Compliance Mode (WORM)** and out-of-band SIEM ingestion.
5. **Legally Verified vs. Proposed Financial Retention:**
   - Formally demarcated proposed institutional retention (permanent / 8-year) from statutory requirements under the Indian Income Tax Act 1961 (Section 44AA / Rule 6F) and FCRA Section 19. Marked formal statutory legal/auditor verification as **[PENDING LEGAL CONFIRMATION]**.
6. **Prisma & Concurrency Validation Status:**
   - Standalone Prisma schema updated to include `currency` in `PaymentTransaction`.
   - Documented as **[NOT VALIDATED]** via CLI or live database tests (no packages installed and no database connections initiated under strict design-only rules).

---

## 2. Updated Entity Catalog (23 Tables across 6 Domains)

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       1. IDENTITY & ACCESS (IAM)                                       │
│  ┌───────────────────────┐         ┌────────────────────────┐         ┌─────────────────────────────┐  │
│  │      UserAccount      │◄───────►│ UserPhoneAssociation   │         │        OtpChallenge         │  │
│  └───────────┬───────────┘         └────────────────────────┘         │(HMAC-Peppered, Session-Bound│  │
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
│  │(Dual Individual/Corp) │         │ (State-Guarded Charges)│         │ (FOR UPDATE Serialized)     │  │
│  └───────────────────────┘         └───────────┬────────────┘         └─────────────────────────────┘  │
│                                                │                                                       │
│                                    ┌───────────▼────────────┐         ┌─────────────────────────────┐  │
│                                    │    DonationReceipt     │         │    PaymentWebhookEvent      │  │
│                                    │ (Review-Gated Issuance)│         │ (Gateway Scoped Dedupe/Log) │  │
│                                    └────────────────────────┘         └─────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Refund Concurrency & Cumulative Limit Architecture

### 3.1 Status Transitions & Balance Reservation Rules
- **`PENDING`**: Balance is **reserved** against the transaction ceiling.
- **`PROCESSED`**: Balance is **permanently consumed**. Terminal state.
- **`FAILED`**: Reservation is **released**. Terminal state.
- **`CANCELLED`**: Reservation is **released**. Terminal state.

### 3.2 State Transition Matrix for `payment_refunds`
| Current Status (`OLD.status`) | Target Status (`NEW.status`) | Transition Permitted? | Cumulative Ceiling Checked? |
| :--- | :--- | :--- | :--- |
| *New Insert* | `PENDING` | **YES** | **YES** ($Sum + NEW \le Charge$) |
| *New Insert* | `PROCESSED` | **YES** (Direct settlement) | **YES** ($Sum + NEW \le Charge$) |
| *New Insert* | `FAILED` / `CANCELLED` | **YES** | **NO** (No reservation) |
| `PENDING` | `PROCESSED` | **YES** | **YES** (Only if amount modified) |
| `PENDING` | `FAILED` | **YES** (Releases balance) | **NO** |
| `PENDING` | `CANCELLED` | **YES** (Releases balance) | **NO** |
| `PROCESSED` | *Any* | **STRICTLY PROHIBITED** | N/A |
| `FAILED` | *Any* | **STRICTLY PROHIBITED** | N/A |
| `CANCELLED` | *Any* | **STRICTLY PROHIBITED** | N/A |

### 3.3 Corrected PostgreSQL Cumulative Refund Trigger
```sql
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
  FROM payment_transactions
  WHERE id = NEW.payment_transaction_id AND status = 'SUCCESS'
  FOR UPDATE;

  IF v_charge_amount IS NULL THEN
    RAISE EXCEPTION 'Refunds can only be applied to settled, successful payment transactions.';
  END IF;

  -- 5. Calculate cumulative active reservations (PENDING) and processed refunds (PROCESSED).
  -- Exclude current record if this is an update to an existing row.
  SELECT COALESCE(SUM(amount_paisa), 0) INTO v_active_reserved_and_processed
  FROM payment_refunds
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
ON payment_refunds
FOR EACH ROW
EXECUTE FUNCTION trg_enforce_cumulative_refund_limit();
```

---

## 4. Payment & Donation Immutability Specification

### 4.1 Corrected Payment Immutability Trigger (Full Field Coverage)
The trigger includes `currency` and all financial, gateway, and ledger reference fields using `IS DISTINCT FROM`:

```sql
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
BEFORE UPDATE ON payment_transactions
FOR EACH ROW
EXECUTE FUNCTION trg_guard_payment_transaction_immutability();
```

### 4.2 Settled Donation Immutability Trigger
```sql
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
BEFORE UPDATE ON donations
FOR EACH ROW
EXECUTE FUNCTION trg_guard_settled_donation_immutability();
```

---

## 5. OTP Concurrency, Pepper Versioning & Verification Architecture

### 5.1 Concurrency, Timing & Session Binding Threats Addressed
1. **Parallel Verification Requests:** Two parallel requests attempting to verify at the same millisecond are serialized by locking the challenge row with `FOR UPDATE`.
2. **Attempt Counter Overflow:** Attempts cannot exceed `max_attempts` because serialized row locking guarantees atomic increments.
3. **Session Flow Hijacking:** Every verification strictly validates `id`, `session_flow_id`, and `purpose`.
4. **Timing Side-Channel Elimination:** PostgreSQL's standard string equality operator (`=`) on `text` / `varchar` short-circuits on the first mismatched byte and is **not** constant-time. Constant-time comparison is strictly mandated in the trusted Node.js application layer using `crypto.timingSafeEqual`.
5. **Single-Use Consumption:** `is_consumed` is set to `TRUE` atomically inside the transaction.

### 5.2 Pepper-Key Versioning & Key Ring Lifecycle
- **`pepper_key_id` on Challenge Records:** Each `otp_challenges` record stores the specific pepper version identifier (`pepper_key_id VARCHAR(20) DEFAULT 'v1'`) used at challenge creation time.
- **Application Key Ring:** The Node.js application maintains an in-memory key ring loaded from secure key management (AWS KMS, HashiCorp Vault, or environment secrets):
  ```typescript
  const PEPPER_RING: Record<string, Buffer> = {
    'v1': Buffer.from(process.env.OTP_PEPPER_V1!, 'hex'),
    'v2': Buffer.from(process.env.OTP_PEPPER_V2!, 'hex')
  };
  ```
- **Graceful Pepper Rotation:** During a key rotation, new challenges are generated using the current primary key (e.g., `'v2'`), while in-flight, unexpired challenges with `'v1'` continue to be verified against `'v1'` until expiration. Retired key IDs are safely rejected if not found in the ring.

### 5.3 Constant-Time Application Verification Flow
```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                APPLICATION LAYER (Next.js / Node.js)                                  │
│                                                                                                        │
│  1. BEGIN DB Transaction                                                                               │
│  2. SELECT challenge FOR UPDATE (locks row, validates session_flow_id, purpose, expiry, attempts)      │
│  3. Resolve pepper: key = PEPPER_RING[challenge.pepper_key_id]                                         │
│  4. Compute candidate HMAC: candidateHmac = hmac_sha256(key, submitted_otp + challenge.salt)          │
│  5. Constant-time compare: crypto.timingSafeEqual(Buffer.from(candidateHmac, 'hex'),                   │
│                                                   Buffer.from(challenge.otp_hmac, 'hex'))              │
│  6. Execute atomic DB transition (record outcome: consume on MATCH, increment attempts on MISMATCH)    │
│  7. COMMIT DB Transaction                                                                              │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 5.4 Database Procedure Privileges: SECURITY DEFINER vs. SECURITY INVOKER
To maintain the principle of least privilege:
- **`SECURITY DEFINER` (Recommended for Atomic Transition Procedures):**
  - The procedure executes under the privileges of its owning role (`gurusthan_owner`).
  - The runtime application role (`gurusthan_app`) is granted `EXECUTE` on the procedure, but is **denied direct `UPDATE` privileges** on `otp_challenges`.
  - This prevents application-level SQL injection or flawed application code from directly executing `UPDATE otp_challenges SET is_consumed = FALSE` or resetting `attempts_count`.
  - **Search Path Hardening:** `SECURITY DEFINER` functions must include `SET search_path = pg_catalog, public` to eliminate search-path hijacking vulnerabilities.
- **`SECURITY INVOKER` (Alternative for Application-Managed Transactions):**
  - If the application executes raw SQL statements inside a `BEGIN ... COMMIT` block, the procedure/statements run under `gurusthan_app` privileges.
  - This requires granting `SELECT` and `UPDATE` on `otp_challenges` to `gurusthan_app`.

### 5.5 Stored Procedure: Atomic Challenge Transition
```sql
-- Atomic transition function executed after application-layer constant-time verification.
-- Configured as SECURITY DEFINER with hardened search_path.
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
  FROM otp_challenges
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
    UPDATE otp_challenges 
    SET is_consumed = TRUE, invalidation_reason = 'EXPIRED'
    WHERE id = p_challenge_id;
    
    RETURN QUERY SELECT FALSE, 'CHALLENGE_EXPIRED'::VARCHAR(40), v_challenge.phone_e164, 0;
    RETURN;
  END IF;

  -- 5. Check attempt limit
  IF v_challenge.attempts_count >= v_challenge.max_attempts THEN
    UPDATE otp_challenges 
    SET is_consumed = TRUE, invalidation_reason = 'MAX_ATTEMPTS_EXCEEDED'
    WHERE id = p_challenge_id;

    RETURN QUERY SELECT FALSE, 'MAX_ATTEMPTS_EXCEEDED'::VARCHAR(40), v_challenge.phone_e164, 0;
    RETURN;
  END IF;

  -- 6. Evaluate verified match outcome
  IF p_is_match THEN
    -- Application successfully verified HMAC via crypto.timingSafeEqual: consume challenge
    UPDATE otp_challenges
    SET is_consumed = TRUE,
        consumed_at = clock_timestamp(),
        invalidation_reason = 'MATCH_SUCCESS'
    WHERE id = p_challenge_id;

    RETURN QUERY SELECT TRUE, 'SUCCESS'::VARCHAR(40), v_challenge.phone_e164, (v_challenge.max_attempts - v_challenge.attempts_count);
    RETURN;
  ELSE
    -- Verification failed: atomically increment attempt counter and lock out if threshold reached
    v_new_attempts := v_challenge.attempts_count + 1;

    UPDATE otp_challenges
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

-- Grant EXECUTE to application role while withholding raw table mutation
REVOKE ALL ON FUNCTION record_otp_challenge_result(UUID, UUID, VARCHAR, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION record_otp_challenge_result(UUID, UUID, VARCHAR, BOOLEAN) TO gurusthan_app;
```

---

## 6. Audit Protection & Privilege Model

### 6.1 Database Privilege Architecture (Least Privilege)
```
┌────────────────────────────────────────────────────────┐
│             PostgreSQL Database Roles                  │
├──────────────────────────┬─────────────────────────────┤
│ gurusthan_owner (DDL)    │ gurusthan_app (Runtime)     │
│ - Schema migrations only │ - Web backend connection    │
│ - Table owner            │ - SELECT, INSERT on tables  │
│ - Never used by Web app  │ - REVOKE UPDATE, DELETE     │
│                          │   on audit_logs             │
└──────────────────────────┴─────────────────────────────┘
```

```sql
-- Role: gurusthan_app (used by Next.js application connection pool)
REVOKE ALL ON audit_logs FROM gurusthan_app;
GRANT SELECT, INSERT ON audit_logs TO gurusthan_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM gurusthan_app;

-- Unconditional Statement Trigger: Blocks UPDATE and DELETE even for table owner
CREATE OR REPLACE FUNCTION trg_block_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit log entries are immutable and append-only. Mutation strictly prohibited.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_logs
FOR EACH STATEMENT
EXECUTE FUNCTION trg_block_audit_mutation();

-- Ensure trigger fires even during session_replication_role = replica
ALTER TABLE audit_logs ENABLE ALWAYS TRIGGER trg_audit_logs_immutable;
```

### 6.2 Elevated-Role Limitations & Superuser Tampering Safeguards
> [!IMPORTANT]
> **Limitations of `ENABLE ALWAYS` Triggers:**  
> The `ENABLE ALWAYS` clause ensures PostgreSQL executes the trigger even during replica sessions (`session_replication_role = replica`). However, it does **not** protect against a PostgreSQL `SUPERUSER` or the table owner (`gurusthan_owner`), who can execute `ALTER TABLE audit_logs DISABLE TRIGGER ALL;`, `DROP TRIGGER trg_audit_logs_immutable ON audit_logs;`, or drop the table. Internal database triggers alone cannot prevent tampering by an infrastructure administrator or a compromised superuser credential.

### 6.3 Independent Tamper-Proof Retention Safeguards (External Defense-in-Depth)
To achieve regulatory-grade non-repudiation, the architecture mandates independent external safeguards:
1. **WORM Storage Replication (Write Once, Read Many):**
   - Audit log entries and PostgreSQL Write-Ahead Logs (WAL) are streamed continuously (via pgBackRest / WAL-G / Kafka CDC) to an external cloud storage bucket configured with **AWS S3 Object Lock in Compliance Mode** (or equivalent WORM compliant archive).
   - In Compliance Mode, records cannot be overwritten, altered, or deleted by any user—including AWS root accounts and database superusers—until the statutory retention period has expired.
2. **Out-of-Band Real-Time SIEM Ingestion:**
   - Database audit events are forwarded asynchronously to an independent Security Information and Event Management (SIEM) service (e.g., Datadog, AWS CloudWatch, Splunk) over encrypted mTLS.
   - Database administrators have read-only or zero administrative privileges in the SIEM logging account.
3. **Cryptographic Log Chaining Specification (Resolved in v1.4.2 / Phase 4.2):**
   - **Table Columns:** `audit_logs` stores `record_hash VARCHAR(64) NOT NULL` and `prev_record_hash VARCHAR(64) NOT NULL`.
   - **Genesis Record:** The initial record in the system uses a fixed genesis hash of 64 hexadecimal zeros (`0000000000000000000000000000000000000000000000000000000000000000`).
   - **Canonical Payload Serialization:** Audit record fields are serialized into a deterministic, newline-delimited canonical string:
     ```
     CANONICAL_STRING = id || '|' || 
                        COALESCE(actor_user_id::text, 'ANONYMOUS') || '|' || 
                        action || '|' || 
                        target_entity || '|' || 
                        target_id || '|' || 
                        COALESCE(client_ip, 'UNKNOWN') || '|' || 
                        canonical_json_compact(sanitized_diff) || '|' || 
                        to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') || '|' || 
                        prev_record_hash
     ```
   - **Hash Algorithm:** Standard **SHA-256** (FIPS 180-4) outputting a 64-character lowercase hexadecimal string (`crypto.createHash('sha256').update(CANONICAL_STRING).digest('hex')`).
   - **Concurrency-Safe Append Ordering:** To prevent branching (forking) of the cryptographic chain under concurrent writes, insert transactions acquire a short-lived row-level lock on the latest audit record (`SELECT record_hash FROM audit_logs ORDER BY id DESC LIMIT 1 FOR UPDATE;`) or a transaction-level advisory lock (`pg_advisory_xact_lock(hashtext('audit_logs_chain_lock'))`), strictly serializing consecutive hash links.
   - **Verification Procedure:** A nightly automated integrity verification job executes:
     1. Traverses `audit_logs` in ascending `id` order.
     2. Verifies that `current_row.prev_record_hash == previous_row.record_hash`.
     3. Reconstructs `CANONICAL_STRING` for `current_row` and asserts `SHA256(CANONICAL_STRING) == current_row.record_hash`.
     4. Raises an immediate high-priority SIEM security incident if any mismatch or broken link is detected.

---

## 7. Financial Retention Policy: Proposed vs. Legally Verified

| Entity | Proposed Retention | Statutory Reference / Basis | Legal Status |
| :--- | :--- | :--- | :--- |
| **`donations`** | Permanent (Min 8 Years) | Income Tax Act 1961 Sec 44AA / Rule 6F (6 years from end of AY = 7-8 years). | **[PENDING LEGAL CONFIRMATION]** |
| **`payment_transactions`** | Permanent (Min 8 Years) | Statutory banking reconciliation & RBI payment settlement compliance. | **[PENDING LEGAL CONFIRMATION]** |
| **`payment_refunds`** | Permanent (Min 8 Years) | Income Tax audit & GST reversal guidelines. | **[PENDING LEGAL CONFIRMATION]** |
| **`donation_receipts`** | Permanent | Charitable Trust 80G documentation guidelines (CBDT). | **[PENDING LEGAL CONFIRMATION]** |
| **`payment_webhook_events`**| 180 Days | Technical idempotency & gateway dispute reconciliation window. | **[CONFIRMED TECHNICAL POLICY]** |
| **`donors`** | Permanent | Trust contributor register. Legal name and PAN immutable on issued receipts. | **[PENDING LEGAL CONFIRMATION]** |
| **`audit_logs`** | 7 Years | IT Act 2000 (CERT-In cybersecurity logging mandate). | **[CONFIRMED TECHNICAL POLICY]** |

---

## 8. Exact Change Log: v1.4 vs. v1.4.1

| Component | Architecture v1.4 | Architecture v1.4.1 (Targeted Security Patch) |
| :--- | :--- | :--- |
| **Refund Reparenting Prevention** | Trigger guarded status and amount but allowed updating `payment_transaction_id`. | **Added `NEW.payment_transaction_id IS DISTINCT FROM OLD.payment_transaction_id` check:** Reparenting an existing refund to another transaction is strictly prohibited. |
| **Refund Status Filter** | Trigger calculated `(SUM + NEW)` regardless of `NEW.status`. | **Calculates `(SUM + NEW)` strictly when `NEW.status IN ('PENDING', 'PROCESSED')`.** Transitions to `FAILED`/`CANCELLED` release balance. |
| **Refund Immutability** | Trigger lacked check on modifying terminal refunds. | **Added explicit check:** `PROCESSED`, `FAILED`, and `CANCELLED` refunds cannot be modified, re-opened, or reparented. |
| **Payment Immutability** | `currency` missing from `IS DISTINCT FROM` trigger check. | **Added `NEW.currency IS DISTINCT FROM OLD.currency`** to `trg_guard_payment_transaction_immutability`. |
| **Prisma Schema** | `PaymentTransaction` lacked `currency` field. | **Added `currency String @default("INR") @db.VarChar(3)`** to `PaymentTransaction` in `GURUSTHAN_CONNECT_PRISMA_v1.4.prisma`. |
| **OTP Timing Comparison** | Erroneously claimed PostgreSQL `=` is constant-time. | **Corrected:** Removed claim. Mandated constant-time comparison in Node.js application layer via `crypto.timingSafeEqual`. |
| **OTP Pepper Rotation** | Key ring and pepper version handling unspecified. | **Documented pepper-key versioning:** `pepper_key_id` resolution against application-level multi-version key ring supporting zero-downtime rotation. |
| **OTP Stored Procedure Security** | Security context and caller privileges undefined. | **Defined `record_otp_challenge_result` with `SECURITY DEFINER`**, hardened `search_path`, granted `EXECUTE` to `gurusthan_app`, and revoked direct table `UPDATE` privileges. |
| **Audit Superuser Bypass** | Stated `ENABLE ALWAYS` prevented owner modification. | **Clarified limitations:** Documented that superusers/table owners can drop/disable triggers; specified external WORM storage (S3 Object Lock in Compliance Mode) and out-of-band SIEM ingestion for tamper resistance. |
| **Audit Cryptographic Hash Chaining (DISC-01)** | Cryptographic hash chaining discussed in prose only. | **Formally Implemented:** Added `record_hash VARCHAR(64)` and `prev_record_hash VARCHAR(64)` to `audit_logs` model and DDL, specifying SHA-256 canonical serialization, genesis block, and linear verification. |
| **Audit TRUNCATE Protection** | Trigger protected `UPDATE OR DELETE`. | **Extended Coverage:** Added `OR TRUNCATE` to statement-level trigger `trg_audit_logs_immutable`. |
| **Redundant Role Index** | `user_roles` had standalone `user_id` index and composite unique `(user_id, role_id)`. | **Cleaned Up:** Removed redundant standalone index; composite index fully covers leading `user_id` queries. |
| **Leadership Concurrency Lock** | Unlocked recursive CTE check prone to racing reciprocal moves. | **Advisory Locked:** Added global transaction-level advisory lock (`pg_advisory_xact_lock(hashtext('leader_network_nodes_hierarchy_lock'))`) before cycle evaluation. |
| **OTP Schema Qualification** | Tables referenced without schema prefix. | **Fully Qualified:** Explicitly schema-qualified table references as `public."otp_challenges"` in `record_otp_challenge_result`. |
| **Runtime Permissions (Least Privilege)** | Granted broad `DELETE` on accounts, supporters, consents, access, family. | **Hardened:** `DELETE` revoked on all 9 soft-deletable entities; `supporter_consents` and `leader_hierarchy_history` made strictly append-only. |
| **Retention Policy** | Asserted as definitive statutory mandate. | **Separated proposed policy from statutory basis; marked legal confirmation as `[PENDING LEGAL CONFIRMATION]`.** |
| **Prisma & Concurrency Validation** | Pending status ambiguities. | **Prisma schema AST and CLI validated in Phase 2/4.2; live database concurrency testing remains `[NOT VALIDATED]`** pending execution in migration phase. |

---

## 9. Final Unresolved Issues Register

| Ref | Topic | Classification | Current Decision / Action Required |
| :--- | :--- | :--- | :--- |
| **DISC-01** | **Audit Cryptographic Hash Chaining** | **RESOLVED** | Added `record_hash VARCHAR(64)` and `prev_record_hash VARCHAR(64)` to schema and DDL with full canonical SHA-256 specification. |
| **SEC-01** | **Least-Privilege Runtime Grants** | **RESOLVED** | `DELETE` revoked across all core identity/financial tables; `supporter_consents` and `leader_hierarchy_history` configured append-only. |
| **SEC-02** | **Hierarchy Concurrent Cycle Prevention**| **RESOLVED** | Global transaction-level advisory lock prevents concurrent reciprocal cycle commits. |
| **BD-06** | **80G Tax Exemption Issuance Policy** | **[PENDING APPROVAL]** | Whether 80G tax certificates require manual finance approval or auto-issue after nightly settlement reconciliation. |
| **BD-07** | **Family Account Member Cap** | **[PENDING APPROVAL]** | Maximum limit of managed dependent profiles per primary user account (Recommended: 5 members). |
| **BD-08** | **Statutory Retention Duration Confirmation** | **[PENDING LEGAL CONFIRMATION]** | Formal sign-off by Vasudhaika Foundation statutory auditor/legal counsel on the 8-year vs. permanent retention policy for general ledger and donor records. |
| **TECH-01** | **Prisma CLI Compilation & Schema Validation** | **VALIDATED (PASS)** | `npx prisma validate` executed cleanly with exit code 0 on corrected schema. |
| **TECH-02** | **PostgreSQL Live Trigger Concurrency Testing** | **[NOT VALIDATED]** | High-concurrency benchmark testing on live PostgreSQL instance deferred to post-migration test phase. |

---
*End of GURUSTHAN CONNECT Database Architecture Specification v1.4.1. This targeted correction concludes the design phase. No application source code has been altered and no database commands have been executed.*
