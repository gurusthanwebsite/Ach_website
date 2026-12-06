-- =====================================================================
-- ISOLATED TEST SUITE: PHASE 9 SCHEMA, INTEGRITY & SAFETY VERIFICATION
-- Target: Temporary isolated database ONLY (gurusthan_test_p9_isolated)
-- =====================================================================

\set ON_ERROR_STOP on

-- TEST 1: Table Counts
DO $$
DECLARE
  v_table_count INT;
  v_p9_tables TEXT[] := ARRAY['events', 'event_registrations', 'event_volunteers', 'seva_activities', 'event_notification_logs'];
  t TEXT;
BEGIN
  SELECT count(*) INTO v_table_count 
  FROM information_schema.tables 
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
  
  IF v_table_count <> 31 THEN
    RAISE EXCEPTION 'TEST 1 FAILED: Expected 31 total tables (26 pre-Phase 9 + 5 Phase 9), found %', v_table_count;
  END IF;

  FOREACH t IN ARRAY v_p9_tables LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t) THEN
      RAISE EXCEPTION 'TEST 1 FAILED: Phase 9 table % not found', t;
    END IF;
  END LOOP;

  RAISE NOTICE '>>> TEST 1 PASSED: Exactly 31 base tables exist, all 5 Phase 9 tables verified.';
END $$;

-- TEST 2: Enum Counts
DO $$
DECLARE
  v_enum_count INT;
  v_p9_enums TEXT[] := ARRAY[
    'EventCategory', 'EventStatus', 'RegistrationStatus', 'VolunteerStatus',
    'TaskPriority', 'TaskStatus', 'NotificationChannel', 'NotificationSimulatedStatus'
  ];
  e TEXT;
BEGIN
  SELECT count(*) INTO v_enum_count
  FROM pg_type
  WHERE typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
    AND typtype = 'e';

  IF v_enum_count <> 26 THEN
    RAISE EXCEPTION 'TEST 2 FAILED: Expected 26 total enums (18 pre-Phase 9 + 8 Phase 9), found %', v_enum_count;
  END IF;

  FOREACH e IN ARRAY v_p9_enums LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_type 
      WHERE typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') 
        AND typtype = 'e' AND typname = e
    ) THEN
      RAISE EXCEPTION 'TEST 2 FAILED: Phase 9 enum % not found', e;
    END IF;
  END LOOP;

  RAISE NOTICE '>>> TEST 2 PASSED: Exactly 26 enums exist, all 8 Phase 9 enums verified.';
END $$;

-- TEST 3: CHECK Constraints Verification
DO $$
DECLARE
  v_chk_names TEXT[] := ARRAY[
    'chk_events_capacity_non_negative',
    'chk_events_date_order',
    'chk_events_deadline_valid',
    'chk_registrations_attendee_count_positive',
    'chk_registrations_cancelled_after_registered',
    'chk_volunteers_checked_in_after_created',
    'chk_seva_completed_after_created'
  ];
  c TEXT;
BEGIN
  FOREACH c IN ARRAY v_chk_names LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = c) THEN
      RAISE EXCEPTION 'TEST 3 FAILED: CHECK constraint % not found in database', c;
    END IF;
  END LOOP;

  RAISE NOTICE '>>> TEST 3 PASSED: All 7 Phase 9 PostgreSQL CHECK constraints verified.';
END $$;

-- TEST 4: CHECK Constraint Functionality (Rejection of Invalid Values)
DO $$
DECLARE
  v_event_id UUID := gen_random_uuid();
  v_caught BOOLEAN;
BEGIN
  -- 4.1 Negative Capacity
  v_caught := FALSE;
  BEGIN
    INSERT INTO events (id, slug, title, category, venue, start_date, end_date, capacity, updated_at)
    VALUES (v_event_id, 'test-neg-cap', 'Negative Capacity', 'MEDITATION', 'Hall', now(), now() + interval '1 day', -5, now());
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 4.1 FAILED: Negative capacity was not rejected'; END IF;

  -- 4.2 Inverted Dates (end before start)
  v_caught := FALSE;
  BEGIN
    INSERT INTO events (id, slug, title, category, venue, start_date, end_date, updated_at)
    VALUES (v_event_id, 'test-inv-dates', 'Inverted Dates', 'MEDITATION', 'Hall', now() + interval '2 days', now() + interval '1 day', now());
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 4.2 FAILED: Inverted dates were not rejected'; END IF;

  -- 4.3 Zero Attendee Count
  INSERT INTO events (id, slug, title, category, venue, start_date, end_date, capacity, updated_at)
  VALUES (v_event_id, 'valid-event-1', 'Valid Event', 'MEDITATION', 'Hall', now(), now() + interval '1 day', 100, now());

  v_caught := FALSE;
  BEGIN
    INSERT INTO event_registrations (event_id, registration_number, participant_name, contact_phone, attendee_count, updated_at)
    VALUES (v_event_id, 'REG-TEST-ZERO', 'Tester', '+919999999999', 0, now());
  EXCEPTION WHEN check_violation THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 4.3 FAILED: Zero attendee count was not rejected'; END IF;

  -- Cleanup test event
  DELETE FROM events WHERE id = v_event_id;
  RAISE NOTICE '>>> TEST 4 PASSED: CHECK constraints actively block invalid data rows.';
END $$;

-- TEST 5: Foreign-Key ON DELETE RESTRICT Enforcement
DO $$
DECLARE
  v_event_id UUID := gen_random_uuid();
  v_supporter_id UUID := gen_random_uuid();
  v_reg_id UUID := gen_random_uuid();
  v_vol_id UUID := gen_random_uuid();
  v_task_id UUID := gen_random_uuid();
  v_donor_id UUID := gen_random_uuid();
  v_donation_id UUID := gen_random_uuid();
  v_notif_id UUID := gen_random_uuid();
  v_caught BOOLEAN;
BEGIN
  -- Insert base valid event
  INSERT INTO events (id, slug, title, category, venue, start_date, end_date, capacity, updated_at)
  VALUES (v_event_id, 'restrict-test-event', 'Restrict Test Event', 'MEDITATION', 'Main Hall', now(), now() + interval '2 days', 50, now());

  -- 5.1 Test Deletion Restriction with Registration
  INSERT INTO event_registrations (id, event_id, registration_number, participant_name, contact_phone, attendee_count, updated_at)
  VALUES (v_reg_id, v_event_id, 'REG-RESTRICT-1', 'Test User', '+919876543210', 1, now());

  v_caught := FALSE;
  BEGIN
    DELETE FROM events WHERE id = v_event_id;
  EXCEPTION WHEN SQLSTATE '23001' OR SQLSTATE '23503' THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 5.1 FAILED: Event deletion was NOT restricted by registration'; END IF;
  DELETE FROM event_registrations WHERE id = v_reg_id;

  -- 5.2 Test Deletion Restriction with Volunteer
  INSERT INTO event_volunteers (id, event_id, volunteer_name, contact_phone, seva_area, updated_at)
  VALUES (v_vol_id, v_event_id, 'Volunteer 1', '+919876543211', 'Annadanam', now());

  v_caught := FALSE;
  BEGIN
    DELETE FROM events WHERE id = v_event_id;
  EXCEPTION WHEN SQLSTATE '23001' OR SQLSTATE '23503' THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 5.2 FAILED: Event deletion was NOT restricted by volunteer'; END IF;
  DELETE FROM event_volunteers WHERE id = v_vol_id;

  -- 5.3 Test Deletion Restriction with Seva Task
  INSERT INTO seva_activities (id, event_id, title, seva_category, priority, status, updated_at)
  VALUES (v_task_id, v_event_id, 'Prepare Hall', 'Logistics', 'HIGH', 'PENDING', now());

  v_caught := FALSE;
  BEGIN
    DELETE FROM events WHERE id = v_event_id;
  EXCEPTION WHEN SQLSTATE '23001' OR SQLSTATE '23503' THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 5.3 FAILED: Event deletion was NOT restricted by seva task'; END IF;
  DELETE FROM seva_activities WHERE id = v_task_id;

  -- 5.4 Test Deletion Restriction with Notification Log
  INSERT INTO event_notification_logs (id, event_id, channel, recipient, template_id, payload, simulation_notice)
  VALUES (v_notif_id, v_event_id, 'SMS', '+919876543210', 'REG_CONFIRM', '{"test": true}'::jsonb, 'SIMULATION ONLY');

  v_caught := FALSE;
  BEGIN
    DELETE FROM events WHERE id = v_event_id;
  EXCEPTION WHEN SQLSTATE '23001' OR SQLSTATE '23503' THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 5.4 FAILED: Event deletion was NOT restricted by notification log'; END IF;
  DELETE FROM event_notification_logs WHERE id = v_notif_id;

  -- 5.5 Test Deletion Restriction with Financial Donation
  INSERT INTO donors (id, legal_name, donor_type, updated_at)
  VALUES (v_donor_id, 'Test Donor Individual', 'INDIVIDUAL', now());

  INSERT INTO donations (id, donor_id, event_id, amount_paisa, currency, purpose, settlement_status)
  VALUES (v_donation_id, v_donor_id, v_event_id, 100000, 'INR', 'ANNADANAM', 'PENDING');

  v_caught := FALSE;
  BEGIN
    DELETE FROM events WHERE id = v_event_id;
  EXCEPTION WHEN SQLSTATE '23001' OR SQLSTATE '23503' THEN
    v_caught := TRUE;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'TEST 5.5 FAILED: Event deletion was NOT restricted by linked donation'; END IF;

  -- Cleanup donation & donor & event
  DELETE FROM donations WHERE id = v_donation_id;
  DELETE FROM donors WHERE id = v_donor_id;
  DELETE FROM events WHERE id = v_event_id;

  RAISE NOTICE '>>> TEST 5 PASSED: ON DELETE RESTRICT actively blocks event deletion across registrations, volunteers, seva tasks, notifications, and donations.';
END $$;

-- TEST 6: Financial Immutability Triggers Intact
DO $$
DECLARE
  v_donor_id UUID := gen_random_uuid();
  v_donation_id UUID := gen_random_uuid();
  v_caught BOOLEAN;
BEGIN
  INSERT INTO donors (id, legal_name, donor_type, updated_at)
  VALUES (v_donor_id, 'Immutability Test Donor', 'INDIVIDUAL', now());

  INSERT INTO donations (id, donor_id, amount_paisa, currency, purpose, settlement_status)
  VALUES (v_donation_id, v_donor_id, 500000, 'INR', 'ANNADANAM', 'SETTLED');

  -- Attempt to mutate settled donation amount (must be blocked by trg_prevent_donation_mutation)
  v_caught := FALSE;
  BEGIN
    UPDATE donations SET amount_paisa = 600000 WHERE id = v_donation_id;
  EXCEPTION WHEN others THEN
    v_caught := TRUE;
  END;

  IF NOT v_caught THEN 
    RAISE EXCEPTION 'TEST 6 FAILED: Mutation of settled donation was NOT blocked by immutability trigger'; 
  END IF;

  RAISE NOTICE '>>> TEST 6 PASSED: Phase 1–8 financial immutability triggers remain active and impenetrable.';
END $$;

SELECT 'ALL ISOLATED DATABASE TESTS COMPLETED SUCCESSFULLY' AS status;
