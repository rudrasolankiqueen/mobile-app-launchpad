CREATE OR REPLACE FUNCTION public.save_looking_to_join_card(payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  uid uuid := auth.uid();
  card_payload jsonb;
  skill_item jsonb;
  card_id uuid;
  ltj_id uuid;
  skill_position integer := 0;
  looking_for_value text;
  availability_value text;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to publish a Looking to Join card';
  END IF;
  IF jsonb_typeof(payload) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid Looking to Join card';
  END IF;

  looking_for_value := trim(coalesce(payload->>'lookingFor', ''));
  availability_value := trim(coalesce(payload->>'availability', ''));
  IF length(looking_for_value) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Add what kind of team you are looking for';
  END IF;
  IF length(availability_value) > 200 THEN
    RAISE EXCEPTION 'Availability must be 200 characters or fewer';
  END IF;

  card_payload := payload->'card';
  IF jsonb_typeof(card_payload) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Add your Finder Card';
  END IF;
  IF jsonb_typeof(card_payload->'displayName') IS DISTINCT FROM 'string'
     OR length(trim(coalesce(card_payload->>'displayName', ''))) NOT BETWEEN 1 AND 60
     OR length(coalesce(card_payload->>'college', '')) > 100
     OR length(coalesce(card_payload->>'personalNote', '')) > 300 THEN
    RAISE EXCEPTION 'Check your Finder Card details';
  END IF;
  IF jsonb_typeof(card_payload->'skills') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Add at least one skill';
  END IF;
  IF jsonb_array_length(card_payload->'skills') NOT BETWEEN 1 AND 15 THEN
    RAISE EXCEPTION 'Add between 1 and 15 skills';
  END IF;
  FOR skill_item IN SELECT value FROM jsonb_array_elements(card_payload->'skills') LOOP
    IF jsonb_typeof(skill_item) IS DISTINCT FROM 'object'
       OR jsonb_typeof(skill_item->'name') IS DISTINCT FROM 'string'
       OR length(trim(coalesce(skill_item->>'name', ''))) NOT BETWEEN 1 AND 40
       OR length(coalesce(skill_item->>'evidence', '')) > 200
       OR length(coalesce(skill_item->>'evidenceUrl', '')) > 300
       OR (coalesce(skill_item->>'evidenceUrl', '') <> '' AND skill_item->>'evidenceUrl' !~* '^https?://[^[:space:]]+$') THEN
      RAISE EXCEPTION 'Check the skill names and evidence links on your Finder Card';
    END IF;
  END LOOP;

  ltj_id := nullif(payload->>'id', '')::uuid;
  IF ltj_id IS NULL THEN
    INSERT INTO public.finder_cards(user_id, display_name, college, personal_note, is_saved)
    VALUES (uid, trim(card_payload->>'displayName'), nullif(trim(card_payload->>'college'), ''), nullif(trim(card_payload->>'personalNote'), ''), false)
    RETURNING id INTO card_id;
  ELSE
    SELECT finder_card_id INTO card_id
    FROM public.looking_to_join_cards
    WHERE id = ltj_id AND user_id = uid
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Looking to Join card not found or not yours';
    END IF;

    IF card_id IS NULL THEN
      INSERT INTO public.finder_cards(user_id, display_name, college, personal_note, is_saved)
      VALUES (uid, trim(card_payload->>'displayName'), nullif(trim(card_payload->>'college'), ''), nullif(trim(card_payload->>'personalNote'), ''), false)
      RETURNING id INTO card_id;
      UPDATE public.looking_to_join_cards SET finder_card_id = card_id WHERE id = ltj_id AND user_id = uid;
    ELSE
      UPDATE public.finder_cards
      SET display_name = trim(card_payload->>'displayName'),
          college = nullif(trim(card_payload->>'college'), ''),
          personal_note = nullif(trim(card_payload->>'personalNote'), ''),
          is_saved = false
      WHERE id = card_id AND user_id = uid;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Finder Card not found or not yours';
      END IF;
      DELETE FROM public.skill_evidence WHERE finder_card_id = card_id;
    END IF;
  END IF;

  FOR skill_item IN SELECT value FROM jsonb_array_elements(card_payload->'skills') LOOP
    INSERT INTO public.skill_evidence(finder_card_id, skill_name, evidence, evidence_url, position)
    VALUES (card_id, trim(skill_item->>'name'), nullif(trim(skill_item->>'evidence'), ''), nullif(trim(skill_item->>'evidenceUrl'), ''), skill_position);
    skill_position := skill_position + 1;
  END LOOP;

  IF ltj_id IS NULL THEN
    INSERT INTO public.looking_to_join_cards(user_id, finder_card_id, looking_for, availability, status)
    VALUES (uid, card_id, looking_for_value, nullif(availability_value, ''), 'active')
    RETURNING id INTO ltj_id;
  ELSE
    UPDATE public.looking_to_join_cards
    SET finder_card_id = card_id,
        looking_for = looking_for_value,
        availability = nullif(availability_value, ''),
        status = 'active'
    WHERE id = ltj_id AND user_id = uid;
  END IF;

  RETURN ltj_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.save_looking_to_join_card(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_looking_to_join_card(jsonb) TO authenticated;