DO $$
DECLARE
  v_event_id UUID := gen_random_uuid();
  v_reg_id UUID := gen_random_uuid();
  v_sqlstate TEXT;
  v_msg TEXT;
BEGIN
  INSERT INTO events (id, slug, title, category, venue, start_date, end_date, capacity, updated_at)
  VALUES (v_event_id, 'test-slug', 'Test', 'MEDITATION', 'Hall', now(), now() + interval '1 day', 10, now());

  INSERT INTO event_registrations (id, event_id, registration_number, participant_name, contact_phone, attendee_count, updated_at)
  VALUES (v_reg_id, v_event_id, 'REG-TEST-1', 'Name', '+911234567890', 1, now());

  BEGIN
    DELETE FROM events WHERE id = v_event_id;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT;
    RAISE NOTICE 'Caught SQLSTATE: %, Message: %', v_sqlstate, v_msg;
  END;

  DELETE FROM event_registrations WHERE id = v_reg_id;
  DELETE FROM events WHERE id = v_event_id;
END $$;
